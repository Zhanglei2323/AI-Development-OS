#!/usr/bin/env node
// release/build-director-pack.mjs —— 从统一知识源生成“研发总指挥”能力包（给对话型 AI 用；不手工维护第二份副本）。
// 产物：dist/development-director/
//   START-HERE.md（给人的使用说明）/ DIRECTOR-START.md（AI 初始化入口）/ DIRECTOR.md / METHOD.md   ← adapters/development-director/
//   templates/                                 ← project-template/specs/（STATE / DECISIONS / ACCEPTANCE 与 phase/ 六个交接模板）
//   experience/                                ← experience/（经验卡片、环境附录、教学案例、证据台账）
//   MANIFEST.txt                               ← 版本与逐文件 sha256
// 生成后强制检查：包内不残留插件专有占位符，不含本机路径。
// 另产出 release/artifacts/Development-Director-<版本>.zip（顶层目录 Development-Director-<版本>）及 .sha256、.manifest.txt。
// 文件名带版本号：重新生成只覆盖同版本的包，旧版本的包不动。
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipDir } from './zip.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist', 'development-director');
const STAGE = join(ROOT, 'dist', 'director-stage');
const ARTIFACTS = join(ROOT, 'release', 'artifacts');
const PKG_NAME = `Development-Director-${readFileSync(join(ROOT, 'VERSION'), 'utf8').trim()}`;
const VERSION = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
const MACHINE_PATH = /vscode_work|[A-Za-z]:\\Users\\|\/c\/Users\/|\/d\/vscode|[A-Za-z]:\\\\/;

const listFiles = (dir, base = dir, out = []) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) listFiles(p, base, out); else out.push(p); } return out; };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'templates'), { recursive: true });
for (const f of ['START-HERE.md', 'DIRECTOR-START.md', 'DIRECTOR.md', 'METHOD.md']) cpSync(join(ROOT, 'adapters', 'development-director', f), join(OUT, f));
for (const f of ['STATE.md', 'DECISIONS.md', 'ACCEPTANCE.md']) cpSync(join(ROOT, 'project-template', 'specs', f), join(OUT, 'templates', f));
for (const f of readdirSync(join(ROOT, 'project-template', 'specs', 'phase'))) cpSync(join(ROOT, 'project-template', 'specs', 'phase', f), join(OUT, 'templates', f));
cpSync(join(ROOT, 'experience'), join(OUT, 'experience'), { recursive: true });

// 能力包内的改写：统一知识源里有三处指向框架仓库内部的文件，而能力包里没有这些文件。包内改写成指向包内的位置。
// 每条原文必须恰好出现一次，找不到即构建失败（防止源文件改动后悄悄失效）。
const PACK_REWRITES = [
  ['experience/README.md', '方法、路由与效率规则的正文在 `global/`（宪法与 `support/`）和 `aidev-workflow` 技能里；这里不重复那些规则，', '方法、路由与效率规则的正文在 AI Development OS 框架里，不在本包内；总指挥用到的做法见 `../DIRECTOR.md` 与 `../METHOD.md`。这里不重复那些规则，'],
  ['experience/README.md', '才考虑写进 `aidev-workflow` 或相关规范，并在 `docs/DEVELOPMENT-EFFICIENCY.md` 登记', '才考虑写进执行者遵循的工作流规则或相关规范（在框架侧登记）'],
  ['templates/STATE.md', '（恢复协议见 aidev-workflow 第 8 步）', '（恢复协议见执行者一侧的工作流规则；总指挥一侧见 `../DIRECTOR.md` 三.9）'],
];
for (const [f, from, to] of PACK_REWRITES) {
  const p = join(OUT, f); const t = readFileSync(p, 'utf8');
  if (t.split(from).length !== 2) { console.error(`[director-pack] 改写点未找到或不唯一：${f}：${from.slice(0, 24)}`); process.exit(1); }
  writeFileSync(p, t.replace(from, () => to));
}

const files = listFiles(OUT);
const problems = [];
for (const p of files) {
  const t = readFileSync(p, 'utf8');
  if (/<框架>|<框架路径>|\$\{CLAUDE_PLUGIN_ROOT\}|aidev-os:(bootstrap|workflow|design)/.test(t)) problems.push(`${relative(OUT, p)}：残留插件专有引用`);
  const m = t.match(MACHINE_PATH);
  if (m) problems.push(`${relative(OUT, p)}：含本机路径特征`);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const lines = files.map((p) => `${sha(p)}  ${relative(OUT, p).split('\\').join('/')}`).sort();
writeFileSync(join(OUT, 'MANIFEST.txt'), `# development-director ${VERSION}（研发总指挥能力包；源：AI-Development-OS ${VERSION}；生成脚本 release/build-director-pack.mjs）\n${lines.join('\n')}\n`);
console.log(`[director-pack] 完成 v${VERSION}：dist/development-director（${lines.length + 1} 文件）`);

// 独立压缩包：顶层目录带版本号，解压后即是一个自包含的文件夹（与 dist/development-director 内容逐字节相同）
rmSync(STAGE, { recursive: true, force: true });
cpSync(OUT, join(STAGE, PKG_NAME), { recursive: true });
zipDir(join(STAGE, PKG_NAME), join(ARTIFACTS, `${PKG_NAME}.zip`), PKG_NAME);
writeFileSync(join(ARTIFACTS, `${PKG_NAME}.manifest.txt`), `# ${PKG_NAME}（研发总指挥能力包；独立于任何代码仓库、本机路径、插件与模型；源：AI-Development-OS ${VERSION}；生成脚本 release/build-director-pack.mjs）\n${lines.join('\n')}\n`);

// 实战验收场景分包：input（给测试人员，不含答案）与 grading（给评分人）各自独立成包，互不混装。
// 源：tests/director-acceptance/<input|grading>/；文件名带版本号；内容是否互相干净由 tests/director-pack-check.mjs 核对。
for (const [part, label] of [['input', 'Input'], ['grading', 'Grading']]) {
  const src = join(ROOT, 'tests', 'director-acceptance', part);
  if (!existsSync(src)) { console.error(`[director-pack] 验收场景目录缺失：tests/director-acceptance/${part}`); process.exit(1); }
  const name = `Director-Acceptance-${label}-${VERSION}`;
  mkdirSync(STAGE, { recursive: true });
  for (const f of readdirSync(src).sort()) cpSync(join(src, f), join(STAGE, name, f));
  const partLines = listFiles(join(STAGE, name)).map((p) => `${sha(p)}  ${relative(join(STAGE, name), p).split('\\').join('/')}`).sort();
  zipDir(join(STAGE, name), join(ARTIFACTS, `${name}.zip`), name);
  writeFileSync(join(ARTIFACTS, `${name}.manifest.txt`), `# ${name}（研发总指挥实战验收场景·${part === 'input' ? '输入与运行说明，不含答案' : '评审标准，不交给总指挥'}；虚构业务数据；源：tests/director-acceptance/${part}）\n${partLines.join('\n')}\n`);
  console.log(`[director-pack] 验收分包：release/artifacts/${name}.zip（${partLines.length} 个文件）`);
}
rmSync(STAGE, { recursive: true, force: true });
console.log(`[director-pack] 压缩包：release/artifacts/${PKG_NAME}.zip（含 .sha256 与 .manifest.txt）`);
