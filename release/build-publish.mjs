#!/usr/bin/env node
// release/build-publish.mjs —— 从研发仓库导出一份干净的独立发行工作区（不复制 .git，不改写研发仓库，不提交、不推送）。
//
// 做什么：
//   1. 按显式清单（INCLUDE / EXCLUDE）挑出要分发的源码与文档；
//   2. 只在导出副本里，把 Markdown 文档中的本机路径替换成占位符（研发仓库里的原文件不动）；
//   3. 追加发行仓库专用的 .gitignore 规则（压缩包不进提交，放在 GitHub Release）；
//   4. 写出 release/PUBLISH-MANIFEST.json（每个文件的 sha256 与字节数），供 --check 校验；
//   5. --with-artifacts 时，复制指定版本的发行包及其 .sha256 / .manifest.txt，并生成汇总校验文件。
// 不做什么：不运行构建、不调用模型、不联网、不读写任何用户配置。
//
// 用法：
//   node release/build-publish.mjs --out <目标目录> [--with-artifacts] [--dry-run]
//   node release/build-publish.mjs --check <目录>        校验目录与其中清单是否一致
// 目标目录不为空且不含本工具写出的清单时，拒绝写入；含清单时只覆盖清单内的文件，不删除任何东西（.git 永不触碰）。
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOOL = 'aidev-os/build-publish';
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const OUT = opt('--out') ? resolve(opt('--out')) : undefined;
const CHECK = opt('--check') ? resolve(opt('--check')) : undefined;
const DRY = argv.includes('--dry-run');
const WITH_ARTIFACTS = argv.includes('--with-artifacts');
if (!OUT && !CHECK) { console.error('用法: node release/build-publish.mjs --out <目录> [--with-artifacts] [--dry-run] | --check <目录>'); process.exit(2); }
if (OUT && (OUT === ROOT || ROOT.startsWith(OUT + sep))) { console.error('拒绝：目标目录不能是研发仓库本身或它的上级目录'); process.exit(2); }

// ---- 清单 ----
// 要分发的文件或目录（相对研发仓库根目录）
const INCLUDE = [
  '.gitattributes', '.gitignore', 'CHANGELOG.md', 'README.md', 'VERSION', 'install.ps1', 'install.sh', 'tech-selection.md',
  'adapters/', 'deploy/', 'design/', 'design-lab/', 'experience/', 'global/', 'project-template/', 'tools/', 'docs/',
  'release/build-plugin.mjs', 'release/build-director-pack.mjs', 'release/zip.mjs', 'release/PORTABLE-README.md', 'release/build-publish.mjs',
];
// 明确不分发：内部审计、内部任务书与状态、测试证据、实验素材、发行准备报告
const EXCLUDE = [
  'PHASE-00-AUDIT.md', 'specs/', 'tests/evidence/', 'tests/efficiency-bench/', 'docs/efficiency-benchmark/', 'docs/pilot-review/',
  'docs/RELEASE-GITHUB.md', 'docs/RELEASE-READINESS.md', 'docs/PUBLISH-WORKSPACE-REPORT.md', 'release/artifacts/', 'dist/',
];
// tests/ 只取顶层的测试脚本和总指挥验收材料
const TESTS_TOP = /^tests\/[^/]+\.(sh|mjs|js)$/;
const TESTS_DIR = /^tests\/director-acceptance\//;
// 无论在哪个目录都不分发的文件形态（密钥、会话记录、缓存、编辑器文件）
const DENY = /(^|\/)(node_modules|\.idea|\.vscode|dist|__pycache__|sandbox|session-sandbox)(\/|$)|(^|\/)\.env(\.|$)|\.(jsonl|log|bak|key|pem|ppk|tmp|orig|rej)$|(^|\/)Thumbs\.db$|(^|\/)\.DS_Store$|settings\.local\.json$|(^|\/)\*?credentials?[^\w-]|(^|\/)[^/]*secret[^/]*$|(^|\/)id_(rsa|ed25519)/i;
const isExcluded = (rel) => EXCLUDE.some((x) => (x.endsWith('/') ? rel.startsWith(x) : rel === x));
const isDenied = (rel) => { if (/^docs\/MODEL-CREDENTIALS\.md$/.test(rel)) return false; return DENY.test(rel); };
const inScope = (rel) => {
  if (isExcluded(rel) || isDenied(rel)) return false;
  if (rel.startsWith('tests/')) return TESTS_TOP.test(rel) || TESTS_DIR.test(rel);
  return INCLUDE.some((x) => (x.endsWith('/') ? rel.startsWith(x) : rel === x));
};

// ---- 本机路径占位符（只作用于 Markdown 导出副本）----
const PLACEHOLDER = [
  [/D:[\\/]vscode_work[\\/]AI-Development-OS-Publish(?![A-Za-z0-9_-])/gi, '<发行工作区>'],
  [/(?:D:[\\/]vscode_work[\\/]|\/d\/vscode_work\/)AI-Development-OS(?![A-Za-z0-9_-])/gi, '<仓库>'],
  [/D:[\\/]vscode_work|\/d\/vscode_work/gi, '<工作区>'],
  [/[A-Za-z]:\\Users\\PC(?![A-Za-z0-9_-])|\/[a-z]\/Users\/PC(?![A-Za-z0-9_-])/gi, '<用户目录>'],
  [/C:[\\/]aidev-os/gi, '<安装包目录>'],
];
// 验收材料里的路径是虚构的测试输入，必须原样保留
const NO_REDACT = /^tests\/director-acceptance\//;
// 替换后不允许再出现的本机路径形态（`~/vscode_work/...` 是相对用户主目录的通用写法，允许）
const RESIDUAL = /[A-Za-z]:\\Users\\|\/[a-z]\/Users\/|(?<!~\/)vscode_work|[A-Za-z]:[\\/]aidev-os/i;

// ---- 放进发行目录的发行包（zip、.sha256、.manifest.txt 三件套）----
const ASSETS = [
  'Development-Director-0.3.0-beta.2', 'Director-Acceptance-Input-0.3.0-beta.2',
  'aidev-os-portable-0.3.0-beta.2', 'aidev-os-plugin-0.3.0-beta.2',
  'aidev-os-portable-0.2.3-beta.1', 'aidev-os-plugin-0.2.3-beta.1',
];
const SUMS_NAME = 'SHA256SUMS.txt';
// 发行仓库专用的忽略规则
const GITIGNORE_EXTRA = `
# ---- 独立发行仓库专用（由 release/build-publish.mjs 追加）----
# 发行压缩包放在 GitHub Release，不进提交；仓库里只保留 .sha256 与 .manifest.txt
release/artifacts/*.zip
# 验证记录只留在本机
tests/evidence/
`;

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const slash = (p) => p.split(sep).join('/');
const walk = (d, base = d, out = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.name === '.git' || e.name === 'node_modules') continue; const p = join(d, e.name); if (e.isDirectory()) walk(p, base, out); else out.push(p); } return out; };

// ================= --check =================
if (CHECK) {
  const mfPath = join(CHECK, 'release', 'PUBLISH-MANIFEST.json');
  if (!existsSync(mfPath)) { console.error(`拒绝：${mfPath} 不存在，不是本工具导出的目录`); process.exit(2); }
  const mf = JSON.parse(readFileSync(mfPath, 'utf8'));
  if (mf.tool !== TOOL) { console.error('拒绝：清单不是本工具写出的'); process.exit(2); }
  const missing = []; const changed = []; const eolOnly = [];
  let bytes = 0;
  // 清单里的哈希按仓库内的字节（LF）计算。Windows 上 Git 检出时可能把文本文件换成 CRLF，
  // 这种情况只差行尾，单独列出，不算不一致。
  for (const [rel, meta] of Object.entries(mf.files)) {
    const full = join(CHECK, rel);
    if (!existsSync(full)) { missing.push(rel); continue; }
    const buf = readFileSync(full); bytes += buf.length;
    if (buf.length === meta.bytes && sha256(buf) === meta.sha256) continue;
    const lf = Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
    if (lf.length === meta.bytes && sha256(lf) === meta.sha256) eolOnly.push(rel); else changed.push(rel);
  }
  const listed = new Set([...Object.keys(mf.files), 'release/PUBLISH-MANIFEST.json']);
  const extra = walk(CHECK).map((p) => slash(relative(CHECK, p))).filter((rel) => !listed.has(rel) && !rel.startsWith('release/artifacts/'));
  const n = Object.keys(mf.files).length;
  console.log(`清单文件 ${n} 个；逐个核对 sha256 与字节数`);
  console.log(`缺失 ${missing.length} 个${missing.length ? `：${missing.slice(0, 20).join('、')}` : ''}`);
  console.log(`内容不一致 ${changed.length} 个${changed.length ? `：${changed.slice(0, 20).join('、')}` : ''}`);
  console.log(`只差行尾（CRLF 与 LF，Git 检出造成，不算不一致）${eolOnly.length} 个${eolOnly.length ? `：${eolOnly.slice(0, 20).join('、')}` : ''}`);
  console.log(`清单之外、release/artifacts 之外的文件 ${extra.length} 个${extra.length ? `：${extra.slice(0, 40).join('、')}` : ''}`);
  if (mf.assets) {
    const wanted = Object.keys(mf.assetSha256 || {});
    const bad = wanted.filter((a) => !existsSync(join(CHECK, 'release', 'artifacts', a)) || sha256(readFileSync(join(CHECK, 'release', 'artifacts', a))) !== mf.assetSha256[a]);
    console.log(`发行包文件 ${wanted.length} 个（压缩包、校验文件、清单、汇总校验），缺失或校验不符 ${bad.length} 个${bad.length ? `：${bad.join('、')}` : ''}`);
    if (bad.length) process.exitCode = 1;
  }
  const ok = !missing.length && !changed.length && !extra.length;
  console.log(ok ? '结论：目录与清单完全一致' : '结论：存在差异（见上）');
  process.exit(ok ? 0 : 1);
}

// ================= --out =================
const git = (args) => { const r = spawnSync('git', args, { cwd: ROOT, maxBuffer: 1 << 26 }); if (r.status !== 0) { console.error('git 命令失败，已停止'); process.exit(1); } return r.stdout.toString('utf8'); };
const version = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
const listed = [...new Set(git(['ls-files', '--cached', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean))].map(slash).sort();
const files = listed.filter((rel) => existsSync(join(ROOT, rel)) && inScope(rel));
const denied = listed.filter((rel) => !isExcluded(rel) && isDenied(rel) && INCLUDE.some((x) => x.endsWith('/') ? rel.startsWith(x) : rel === x));
const testsDropped = listed.filter((rel) => rel.startsWith('tests/') && !isExcluded(rel) && !TESTS_TOP.test(rel) && !TESTS_DIR.test(rel));

// 目标目录保护
const mfRel = 'release/PUBLISH-MANIFEST.json';
let previous = null;
if (existsSync(OUT) && readdirSync(OUT).length) {
  const p = join(OUT, mfRel);
  if (!existsSync(p)) { console.error(`拒绝：目标目录不为空，且没有 ${mfRel}。为避免覆盖未知内容，已停止。请换一个空目录，或确认后自行清空它。`); process.exit(2); }
  previous = JSON.parse(readFileSync(p, 'utf8'));
  if (previous.tool !== TOOL) { console.error('拒绝：目标目录里的清单不是本工具写出的'); process.exit(2); }
}

// 生成导出内容
const entries = {}; // rel -> {buf, redactions}
const redacted = []; let redTotal = 0;
for (const rel of files) {
  const src = join(ROOT, rel);
  let buf = readFileSync(src); let n = 0;
  if (rel.endsWith('.md') && !NO_REDACT.test(rel)) {
    let text = buf.toString('utf8');
    for (const [re, to] of PLACEHOLDER) { text = text.replace(re, () => { n++; return to; }); }
    if (n) { buf = Buffer.from(text, 'utf8'); redacted.push({ rel, n }); redTotal += n; }
    const left = (text.match(new RegExp(RESIDUAL.source, 'gi')) || []).length;
    if (left) { console.error(`拒绝：${rel} 替换后仍有 ${left} 处本机路径形态，需要先补充占位规则`); process.exit(1); }
  }
  if (rel === '.gitignore' && !previous) buf = Buffer.from(buf.toString('utf8').replace(/\s*$/, '\n') + GITIGNORE_EXTRA, 'utf8');
  entries[rel] = { buf, redactions: n };
}
entries[mfRel] = { generated: true };

const manifest = {
  tool: TOOL, builtAt: new Date().toISOString(), sourceVersion: version,
  note: '由研发仓库经 release/build-publish.mjs 导出。files 记录导出文件的 sha256；运行 node release/build-publish.mjs --check . 可核对目录是否与清单一致。Markdown 文档中的本机路径已替换为占位符（<用户目录>、<仓库>、<工作区>、<安装包目录>）。',
  files: Object.fromEntries(Object.entries(entries).filter(([, v]) => !v.generated).map(([rel, v]) => [rel, { sha256: sha256(v.buf), bytes: v.buf.length, ...(v.redactions ? { redactions: v.redactions } : {}) }])),
};
const assetEntries = [];
if (WITH_ARTIFACTS) {
  manifest.assets = ASSETS.flatMap((a) => [`${a}.zip`, `${a}.zip.sha256`, `${a}.manifest.txt`]);
  for (const name of manifest.assets) {
    const src = join(ROOT, 'release', 'artifacts', name);
    if (!existsSync(src)) { console.error(`拒绝：发行包文件不存在：release/artifacts/${name}`); process.exit(1); }
    const buf = readFileSync(src); assetEntries.push({ rel: `release/artifacts/${name}`, buf });
    if (name.endsWith('.zip')) {
      const side = readFileSync(src.replace(/\.zip$/, '.zip.sha256'), 'utf8');
      if (!side.includes(sha256(buf))) { console.error(`拒绝：${name} 与它的 .sha256 文件不一致`); process.exit(1); }
    }
  }
  const sums = ASSETS.map((a) => { const z = assetEntries.find((e) => e.rel === `release/artifacts/${a}.zip`); return `${sha256(z.buf)}  ${a}.zip`; }).join('\n') + '\n';
  assetEntries.push({ rel: `release/artifacts/${SUMS_NAME}`, buf: Buffer.from(sums, 'utf8') });
  manifest.assetSha256 = Object.fromEntries(assetEntries.map((e) => [slash(relative('release/artifacts', e.rel)), sha256(e.buf)]));
}
entries[mfRel] = { buf: Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8') };

// 汇总
const total = Object.values(entries).reduce((a, e) => a + e.buf.length, 0) + assetEntries.reduce((a, e) => a + e.buf.length, 0);
console.log(`研发仓库版本 ${version}；导出文件 ${Object.keys(entries).length} 个（含清单），发行包文件 ${assetEntries.length} 个；合计 ${(total / 1024).toFixed(1)} KB`);
console.log(`Markdown 本机路径替换：${redTotal} 处，涉及 ${redacted.length} 个文件${redacted.length ? `：${redacted.map((r) => `${r.rel}(${r.n})`).join('、')}` : ''}`);
console.log(`不分发的顶层测试子目录或文件：${testsDropped.map((r) => r.replace(/\/[^/]+$/, '/')).filter((v, i, a) => a.indexOf(v) === i).join('、') || '无'}`);
if (denied.length) console.log(`被安全规则拦下、没有导出的文件：${denied.join('、')}`);
if (previous) {
  const stale = Object.keys(previous.files).filter((r) => !(r in entries));
  console.log(`同步模式：只覆盖清单内文件，不删除任何内容。上一份清单里有、这次不再导出的文件 ${stale.length} 个${stale.length ? `（需人工决定是否删除）：${stale.join('、')}` : ''}`);
}
if (DRY) { console.log('预演：没有写入任何文件'); process.exit(0); }

for (const [rel, e] of Object.entries(entries)) { const dst = join(OUT, rel); mkdirSync(dirname(dst), { recursive: true }); writeFileSync(dst, e.buf); }
for (const e of assetEntries) { mkdirSync(dirname(join(OUT, e.rel)), { recursive: true }); writeFileSync(join(OUT, e.rel), e.buf); }
console.log(`已写入：${OUT}`);
