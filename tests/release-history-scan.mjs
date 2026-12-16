#!/usr/bin/env node
// tests/release-history-scan.mjs —— 发布前的本地敏感信息审查（TASK-RELEASE-001）。只读；不调用模型、不联网、不写真实配置。
// 覆盖：① Git 全部引用可达历史的每个文件版本；② 工作区的已跟踪文件与未被忽略的未跟踪文件；③ 工作区 release/artifacts 下全部 zip 的内部文件（含历史中的 zip）。
// 输出：tests/evidence/release-001/SUMMARY.txt（类别计数与文件名）与 HITS-REDACTED.txt（脱敏上下文，命中值一律替换为 ⟨编号⟩）。
// 用法: node tests/release-history-scan.mjs            扫描本仓库的历史与工作区
//       node tests/release-history-scan.mjs --dir <目录>  只扫描指定目录的全部文件（不含 Git 历史；用于检查还没 git init 的导出目录）
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.argv.includes('--dir') ? resolve(process.argv[process.argv.indexOf('--dir') + 1] || '.') : null;
if (DIR && !existsSync(DIR)) { console.error('目录不存在'); process.exit(2); }
const EV = join(ROOT, 'tests', 'evidence', 'release-001');
mkdirSync(EV, { recursive: true });
const SUM_NAME = DIR ? 'SUMMARY-DIR.txt' : 'SUMMARY.txt';
const HITS_NAME = DIR ? 'HITS-REDACTED-DIR.txt' : 'HITS-REDACTED.txt';
const git = (args, input) => spawnSync('git', args, { cwd: ROOT, input, maxBuffer: 1 << 28 });
const SKIP_DIR = new Set(['.git', 'node_modules']);
const gitOut = (args, input) => git(args, input).stdout.toString('utf8');
// [编号, 类别, 正则, 放行条件]。放行条件是正则（整行含示例或占位符）或函数（整行、匹配）时跳过该命中
const RULES = [
  ['K1', '私钥块', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['K2', '供应商密钥形态', /\b(sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35})\b/],
  ['K3', '访问令牌（JWT 形态）', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  ['K4', 'Bearer 凭据', /Bearer\s+[A-Za-z0-9._~+/-]{20,}/],
  ['K5', '密钥或口令赋值', /(api[_-]?key|auth[_-]?token|access[_-]?token|client[_-]?secret|password|passwd|secret[_-]?key|密钥|口令)\s*[:=：]\s*["'`]?[A-Za-z0-9+/_\-.]{16,}/i, /(例|示例|如|<[^>]+>|\*\*|占位|your|YOUR|\.\.\.)/],
  ['K6', '带账号口令的地址', /https?:\/\/[^\s/:@]+:[^\s/@]+@/],
  ['N1', '公网形态的 IP 地址', /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/, (l, m) => /^(127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(m[0]) || /\d+\.\d+\.\d+\.\d+\.\d+/.test(m[0])],
  ['P1', '手机号形态', /\b1[3-9]\d{9}\b/],
  ['P2', '证件号形态', /\b\d{17}[\dXx]\b/],
  ['P3', '邮箱', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, (l, m) => /@(example\.(com|org)|localhost|local|noreply\.anthropic\.com)$/.test(m[0])],
  ['G1', '真实地名或机构线索', /西安市|陕西|省[\u4e00-\u9fa5]{2,8}协会|市[\u4e00-\u9fa5]{2,10}协会|大学|委员会/, (l, m) => /某市|虚构|脱敏/.test(l)],
  ['L1', '本机用户目录路径', /[A-Za-z]:\\+Users\\+[^\s\\'"`<>|*]+|\/c\/Users\/[^\s\/]+|\/home\/[^\s\/]+/],
  ['L2', '本机工作区路径', /vscode_work|C:\\aidev-os/i],
  ['C1', '模型代理配置值', /(ANTHROPIC_[A-Z_]+|OPENAI_[A-Z_]+|CLAUDE_CODE_[A-Z_]+)\s*[:=]\s*["']?[A-Za-z0-9+/_:\-.]{8,}/, (l, m) => /glm-5\.3-flash$/.test(m[0]) && /SUBAGENT_MODEL$/.test(m[1])],
];
const g = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); // matchAll 需要全局标志
const hits = []; // {src, rule, file, line, ctx, value}
const scanText = (src, file, text) => {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => { for (const [id, , re, allow] of RULES) { for (const m of line.matchAll(g(re))) { if (allow && (allow instanceof RegExp ? allow.test(line) : allow(line, m))) continue; const a = Math.max(0, m.index - 34); const b = Math.min(line.length, m.index + m[0].length + 34); hits.push({ src, rule: id, file, line: i + 1, value: m[0], ctx: line.slice(a, m.index) + '⟨' + id + '⟩' + line.slice(m.index + m[0].length, b) }); } } });
};
const isText = (p) => !/\.(png|jpg|jpeg|gif|webp|woff2?|ttf|otf|zip|ico)$/i.test(p);
const walk = (d, base = d, out = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (SKIP_DIR.has(e.name)) continue; const p = join(d, e.name); if (e.isDirectory()) walk(p, base, out); else out.push(p); } return out; };
const scanZip = (src, label, zipPath) => {
  const dir = join(tmpdir(), `aidev-release-scan-${process.pid}-${hits.length}`);
  let ok = false; for (const [cmd, args] of [['unzip', ['-o', '-q', zipPath, '-d', dir]], ['tar', ['-xf', zipPath, '-C', dir]]]) { mkdirSync(dir, { recursive: true }); if (spawnSync(cmd, args, { encoding: 'utf8' }).status === 0) { ok = true; break; } }
  if (!ok) { scanText(src, label, `[[zip 无法解压：${label}]]`); hits.push({ src, rule: 'Z9', file: label, line: 0, value: '', ctx: 'zip 无法解压' }); return 0; }
  const files = walk(dir); let n = 0;
  for (const p of files) { const r = relative(dir, p).split('\\').join('/'); if (isText(p)) { scanText(src, `${label}!${r}`, readFileSync(p, 'utf8')); n++; } else bin.push(`${label}!${r}`); }
  rmSync(dir, { recursive: true, force: true }); return n;
};
const bin = []; const out = [];
if (!DIR) {
// ① 历史
const objs = gitOut(['rev-list', '--all', '--objects']).split('\n').map((l) => l.trim().split(' ')[0]).filter(Boolean);
const uniq = [...new Set(objs)];
const types = gitOut(['cat-file', '--batch-check=%(objectname) %(objecttype)'], uniq.join('\n') + '\n').trim().split('\n').map((l) => l.split(' '));
const blobs = types.filter(([, t]) => t === 'blob').map(([s]) => s);
const pathOf = new Map(gitOut(['rev-list', '--all', '--objects']).split('\n').map((l) => l.trim().split(' ', 2)).filter((a) => a[0]).map(([s, p]) => [s, p || '(无路径)']));
const head = new Set(gitOut(['ls-tree', '-r', '--name-only', 'HEAD']).split('\n'));
const batch = git(['cat-file', '--batch'], blobs.join('\n') + '\n').stdout; let o = 0; let histText = 0; const histBin = [];
while (o < batch.length) {
  const nl = batch.indexOf(10, o); const [sha, , size] = batch.slice(o, nl).toString().split(' '); const n = Number(size);
  const p = pathOf.get(sha) || '(无路径)'; const buf = batch.slice(nl + 1, nl + 1 + n); o = nl + 2 + n;
  const label = `历史:${p}${head.has(p) ? '' : '（仅历史）'}`;
  if (/\.(zip)$/i.test(p)) { const t = join(tmpdir(), `aidev-release-scan-${process.pid}.zip`); writeFileSync(t, buf); histText += scanZip('历史', label, t); rmSync(t, { force: true }); }
  else if (isText(p)) { scanText('历史', label, buf.toString('utf8')); histText++; } else histBin.push(label);
}
out.push(`历史：${gitOut(['rev-list', '--all', '--count']).trim()} 个提交，${blobs.length} 个文件版本，已扫描文本 ${histText} 个，二进制 ${histBin.length} 个（未扫描内容）：${[...new Set(histBin)].join('、') || '无'}`);
} else {
  out.push(`历史：目录模式，不扫描 Git 历史（指定目录：${DIR}）`);
}
// ② 工作区
const treeGit = [...new Set([...gitOut(['ls-files']).split('\n'), ...gitOut(['ls-files', '--others', '--exclude-standard']).split('\n')].filter(Boolean))];
const tree = DIR ? walk(DIR).map((p) => relative(DIR, p).split('\\').join('/')) : treeGit;
let treeText = 0; const treeBin = [];
for (const p of tree) { const full = join(DIR || ROOT, p); if (!existsSync(full)) continue; const label = `工作区:${p}`; if (/\.zip$/i.test(p)) treeText += scanZip('工作区', label, full); else if (isText(p)) { scanText('工作区', label, readFileSync(full, 'utf8')); treeText++; } else treeBin.push(p); }
out.push(`工作区：${tree.length} 个文件（已跟踪 + 未忽略的未跟踪），已扫描文本 ${treeText} 个，二进制 ${treeBin.length} 个（未扫描内容）：${treeBin.map((p) => p.replace(/\/[^/]+$/, '/')).filter((v, i, a) => a.indexOf(v) === i).join('、') || '无'}`);
out.push(`历史中的 zip 与工作区的 zip 解压后共 ${bin.length} 个二进制文件未扫描内容：${bin.length ? [...new Set(bin.map((b) => b.split('!')[0]))].join('、') : '无'}`);
// ③ 汇总（不含命中值）
const byRule = new Map();
for (const h of hits) { if (h.rule === 'Z9') continue; const k = h.rule; if (!byRule.has(k)) byRule.set(k, { srcs: new Set(), files: new Map(), values: new Set() }); const r = byRule.get(k); r.srcs.add(h.src); r.files.set(h.file, (r.files.get(h.file) || 0) + 1); r.values.add(h.value); }
out.push('', '类别｜来源｜命中次数｜不同值的个数｜涉及文件数｜文件（最多列 10 个）');
for (const [id, name] of RULES.map((r) => [r[0], r[1]])) { const r = byRule.get(id); if (!r) { out.push(`${id} ${name}｜—｜0｜0｜0｜`); continue; } const total = [...r.files.values()].reduce((a, b) => a + b, 0); const fl = [...r.files.keys()].sort(); out.push(`${id} ${name}｜${[...r.srcs].join('+')}｜${total}｜${r.values.size}｜${fl.length}｜${fl.slice(0, 10).join('；')}${fl.length > 10 ? ` …另有 ${fl.length - 10} 个` : ''}`); }
writeFileSync(join(EV, HITS_NAME), hits.map((h) => `${h.src}\t${h.rule}\t${h.file}:${h.line}\t${h.ctx}`).join('\n') + '\n');
writeFileSync(join(EV, SUM_NAME), `# 发布前敏感信息审查（只读；本地执行；本文件不含任何命中值）｜${new Date().toISOString()}\n规则 ${RULES.length} 类：${RULES.map((r) => `${r[0]} ${r[1]}`).join('；')}\n\n${out.join('\n')}\n\n注意：扫描无命中不等于没有敏感信息；规则只覆盖已知形态。脱敏上下文见 HITS-REDACTED.txt（供人工分类，同样不含命中值）。\n`);
console.log(out.join('\n')); console.log(`\n证据：tests/evidence/release-001/${SUM_NAME}、${HITS_NAME}（${hits.length} 条脱敏记录）`);
