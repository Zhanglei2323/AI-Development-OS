#!/usr/bin/env node
// tests/release-readme-check.mjs —— 发布首页检查（TASK-RELEASE-001；只读）。检查 README.md：
//   R1 相对链接与锚点：链接的文件必须存在，并且在发行允许清单覆盖的范围内（不指向不随发行提交的本地证据）；
//   R2 安装器命令：README 里出现的 .\install.ps1 / ./install.sh 命令与选项，必须在 tools/aidev.mjs 的用法说明里存在；
//   R3 必备内容：任务书要求的十项各有对应的章节或段落；
//   R4 诚实性：不出现伪造的下载链接、徽章、Release 链接；候选版本没有被写成已安装或已通过真实使用验收。
// 用法: node tests/release-readme-check.mjs   结果: tests/evidence/release-001/README-CHECK.txt
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EV = join(ROOT, 'tests', 'evidence', 'release-001'); mkdirSync(EV, { recursive: true });
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const ALLOWLIST = join(ROOT, 'specs', 'RELEASE-001-ALLOWLIST.txt');
const allow = existsSync(ALLOWLIST)
  ? readFileSync(ALLOWLIST, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  : [];
const tracked = new Set(spawnSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\n').filter(Boolean));
const others = allow.length
  ? spawnSync('git', ['ls-files', '--others', '--exclude-standard', '--', ...allow], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
  : [];
const covered = new Set([...tracked, ...others]);
const out = []; let fail = 0;
const check = (id, title, ok, detail = '') => { if (!ok) fail++; out.push(`${id}: ${ok ? 'PASS' : 'FAIL'} — ${title}${detail ? `｜${detail}` : ''}`); };

// R1 链接
const links = [...readme.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).filter((h) => !/^[a-z]+:/i.test(h));
const anchors = links.filter((h) => h.startsWith('#')); const files = links.filter((h) => !h.startsWith('#'));
const heads = new Set(readme.split('\n').filter((l) => /^#+ /.test(l)).map((l) => l.replace(/^#+ /, '').trim()));
const badAnchor = anchors.filter((a) => !heads.has(decodeURIComponent(a.slice(1))));
const missing = files.filter((f) => !existsSync(join(ROOT, f.split('#')[0])));
const notInRelease = files.filter((f) => existsSync(join(ROOT, f.split('#')[0])) && !covered.has(f.split('#')[0]));
check('R1a', `README 的 ${anchors.length} 个页内锚点都能对上标题`, badAnchor.length === 0, badAnchor.join('、'));
check('R1b', `README 的 ${files.length} 个相对链接指向的文件都存在`, missing.length === 0, missing.join('、'));
if (!allow.length && !existsSync(join(ROOT, '.git'))) {
  out.push(`R1c: SKIP — README 链接的文件都在发行允许清单或已跟踪文件的范围内｜跳过：没有允许清单，目录也还没有纳入 Git（git init 并提交后再查）`);
} else {
  check('R1c', 'README 链接的文件都在发行允许清单或已跟踪文件的范围内', notInRelease.length === 0, notInRelease.join('、'));
}

// R2 安装器命令（只查以安装器开头的命令行，不查正文里提到的名字）
const usage = readFileSync(join(ROOT, 'tools', 'aidev.mjs'), 'utf8').split('const USAGE = `')[1].split('`')[0];
const cmds = new Set([...usage.matchAll(/^  (\w+)\s/gm)].map((m) => m[1]));
const opts = new Set([...usage.matchAll(/--[a-z-]+/g)].map((m) => m[0]));
const lines = readme.split('\n');
const bad = [];
lines.forEach((line, i) => { for (const m of line.matchAll(/^\s*\.\\install\.ps1|^\s*\.\/install\.sh/g)) { const rest = line.slice(m.index + m[0].length); const c = rest.match(/^\s+(\w+)/); if (!c || !cmds.has(c[1])) { bad.push(`第 ${i + 1} 行：命令 ${c ? c[1] : '(空)'}`); continue; } for (const o of rest.matchAll(/(--[a-z-]+)/g)) if (!opts.has(o[1])) bad.push(`第 ${i + 1} 行：选项 ${o[1]}`); } });
check('R2', 'README 里的安装器命令与选项都在 tools/aidev.mjs 的用法说明中', bad.length === 0, bad.join('；') || `命令 ${[...cmds].join('/')}，选项 ${opts.size} 个`);

// R3 必备内容
const need = [
  ['定位与版本', /AI Development OS/], ['Beta 警示', /Beta 预览版/], ['适用人群', /先选你的用法/],
  ['角色关系图', /研发总指挥（Director）[\s\S]*执行者（Executor）/], ['总指挥快速开始', /快速开始 1：研发总指挥/], ['执行者快速开始', /快速开始 2：Claude Code 执行者/],
  ['逐文件上传的说明', /逐个上传文件/], ['虚构案例', /一个虚构例子[\s\S]*提出需求[\s\S]*立项[\s\S]*核心原型确认[\s\S]*分阶段执行[\s\S]*独立审查[\s\S]*修复与验收[\s\S]*交付/],
  ['简单任务轻量流程', /简单任务走轻量流程/], ['跨会话恢复', /跨会话恢复/],
  ['状态矩阵', /能力与平台状态[\s\S]*已验证[\s\S]*计划中/], ['设计资产', /设计资产/], ['经验库与证据等级', /证据等级/], ['七项效率规则', /七项效率规则/],
  ['安装与排查链接', /安装、自检、升级、回滚与排查/], ['不要求 API Key', /不需要你提供 API Key/], ['发行包区别', /发行包与下载/], ['私有仓库需授权', /私有仓库/],
  ['未来团队包与跨工具适配标为规划', /规划中、尚未提供/], ['贡献与脱敏', /提交经验，先脱敏/], ['后续路线', /后续路线/],
];
check('R3', `任务书要求的十项内容都有对应段落（拆成 ${need.length} 个要点）`, need.every(([, re]) => re.test(readme)), need.filter(([, re]) => !re.test(readme)).map(([n]) => n).join('、') || need.map(([n]) => n).join('；'));

// R4 诚实性
const fake = readme.split('\n').map((l, i) => ({ l, i })).filter(({ l }) => /github\.com\/|releases\/(download|tag)|shields\.io|img\.shields|\!\[/.test(l)).map(({ i }) => `第 ${i + 1} 行`);
check('R4a', 'README 没有伪造的下载链接、Release 链接或徽章', fake.length === 0, fake.join('、'));
const version = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
check('R4b', `README 写明的候选版本（${version}）与 VERSION 一致`, readme.includes(version));
const over = readme.split('\n').map((l, i) => ({ l, i })).filter(({ l }) => /(0\.3\.0-beta\.2)[^\n]{0,40}(已安装|正式版|稳定版|已通过盲测)/.test(l)).map(({ i }) => `第 ${i + 1} 行`);
check('R4c', '候选版本没有被写成已安装、正式版、稳定版或已通过盲测', over.length === 0, over.join('、'));

const txt = `# 发布首页检查（只读）｜${new Date().toISOString()}\n允许清单 specs/RELEASE-001-ALLOWLIST.txt：${allow.length ? `${allow.length} 条 pathspec` : '不存在（按已跟踪文件检查）'}；覆盖文件 ${covered.size} 个\n\n${out.join('\n')}\n\n== 汇总: ${out.filter((l) => l.includes(': PASS')).length} PASS / ${fail} FAIL ==\n`;
writeFileSync(join(EV, 'README-CHECK.txt'), txt); console.log(txt);
process.exit(fail ? 1 : 0);
