// tests/release-scan.mjs — 发布前敏感信息扫描（Beta 套件 B15；只输出计数与键名，绝不输出任何敏感值）
// 用法: node tests/release-scan.mjs <真实 settings.json 路径 | -（跳过已知值比对）> <待扫目录或文件>...
// 检查项：
//   1) 通用密钥特征（sk-…、GitHub/AWS 令牌、私钥块、Bearer、TOKEN/API_KEY 赋值形态）
//   2) 本机已知敏感值：settings.json 的 env 中长度 ≥12 的值（令牌、私有地址等）在待扫文件中的精确命中数
//   3) 禁入内容：node_modules / backups / .git / 会话记录(*.jsonl) / .env / 密钥文件
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, basename } from 'node:path';

const [settingsPath, ...targets] = process.argv.slice(2);
if (!targets.length) { console.error('用法: release-scan.mjs <settings.json|-> <目录或文件>...'); process.exit(2); }
const SKIP_DIR = new Set(['.git', 'node_modules', 'dist']);
const TEXT = /\.(md|json|sh|ps1|mjs|txt|css|ts|tsx|html)$/i;
const walk = (p, out = []) => {
  const s = statSync(p);
  if (s.isDirectory()) { for (const n of readdirSync(p)) if (!SKIP_DIR.has(n)) walk(join(p, n), out); } else out.push(p);
  return out;
};
const PAT = /sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|Bearer [A-Za-z0-9._-]{24,}|(?:ANTHROPIC_AUTH_TOKEN|ANTHROPIC_API_KEY|OPENAI_API_KEY|CLAUDE_CODE_OAUTH_TOKEN)["']?\s*[:=]\s*["']?(?!process\.)[A-Za-z0-9._-]{12,}/g;

// 已知敏感值只在内存中比对；模型 ID 与模型描述（*MODEL、*MODEL_NAME、*MODEL_DESCRIPTION）不是秘密，不参与
const known = [];
if (settingsPath && settingsPath !== '-') {
  try {
    const env = (JSON.parse(readFileSync(settingsPath, 'utf8')).env) || {};
    for (const [k, v] of Object.entries(env)) if (typeof v === 'string' && v.length >= 12 && !/MODEL(_NAME|_DESCRIPTION)?$/i.test(k)) known.push({ key: k, value: v });
  } catch { console.log('警告：无法读取 settings.json，跳过已知值比对'); }
}

let files = 0, textFiles = 0, patHits = 0; const patFiles = []; const knownHits = {}; const forbidden = []; const exts = {};
for (const t of targets) {
  for (const f of walk(t)) {
    files++;
    const rel = f.split(/[\\/]/).slice(-3).join('/');
    if (/(^|[\\/])(node_modules|backups|\.git|history|transcripts|session-logs)([\\/]|$)/.test(f) || /\.(jsonl|pem|key|ppk)$/i.test(f) || /(^|[\\/])\.env/i.test(f)) forbidden.push(rel);
    const ext = extname(f) || '(无扩展名)'; exts[ext] = (exts[ext] || 0) + 1;
    if (!TEXT.test(f) && !/\.(sha256)$/.test(f) && !/manifest\.txt$/.test(f) && !/^(install\.(ps1|sh)|VERSION)$/.test(basename(f))) continue;
    textFiles++;
    const s = readFileSync(f).toString('utf8');
    const m = s.match(PAT);
    if (m) { patHits += m.length; patFiles.push(`${rel}（${m.length} 处）`); }
    for (const k of known) if (s.includes(k.value)) knownHits[k.key] = (knownHits[k.key] || 0) + 1;
  }
}
console.log(`扫描文件数: ${files}（文本 ${textFiles}）`);
console.log(`文件类型: ${Object.entries(exts).sort((a, b) => b[1] - a[1]).map(([e, n]) => `${e}×${n}`).join(' ')}`);
console.log(`[1] 通用密钥特征命中: ${patHits}${patFiles.length ? `\n    ${patFiles.join('\n    ')}` : ''}`);
console.log(`[2] 本机已知敏感值精确比对: ${known.length ? known.map((k) => `${k.key}=${knownHits[k.key] || 0}`).join('，') + '（命中文件数；只显示计数）' : '无（未提供或无长度 ≥12 的敏感值）'}`);
console.log(`[3] 禁入内容（node_modules/backups/.git/会话记录/.env/密钥文件）: ${forbidden.length}${forbidden.length ? `\n    ${forbidden.slice(0, 10).join('\n    ')}` : ''}`);
const bad = patHits > 0 || Object.values(knownHits).some((n) => n > 0) || forbidden.length > 0;
console.log(`结论: ${bad ? 'FAIL——存在需处理的命中' : 'PASS——未发现密钥特征、本机敏感值或禁入内容'}`);
process.exit(bad ? 1 : 0);
