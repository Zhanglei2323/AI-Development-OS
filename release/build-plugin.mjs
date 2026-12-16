#!/usr/bin/env node
// release/build-plugin.mjs —— 从框架源文件生成 aidev-os 原生插件的全部发布产物（单一事实源，无第二套副本）。
// 产物：
//   dist/aidev-os/                      插件本体（仓库内 --plugin-dir / 安装器默认源）
//   dist/marketplace/                   私有市场目录（可整体作为私有 GitHub 仓库根）
//   release/artifacts/aidev-os-plugin-<ver>.zip        原生插件（单顶层目录 aidev-os/）
//   release/artifacts/aidev-os-portable-<ver>.zip      完整离线迁移包（插件 + 安装器 + 校验 + 说明）
//   以及各自的 .sha256 与 .manifest.txt
// 构建时强制：源片段存在（防静默漂移）、产物内不含任何本机路径（强制可移植）。
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipDir } from './zip.mjs';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PLUGIN = join(DIST, 'aidev-os');
const MARKET = join(DIST, 'marketplace');
const PORTABLE = join(DIST, 'portable', 'aidev-os-portable');
const ARTIFACTS = join(ROOT, 'release', 'artifacts');
const VERSION = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
const PR = '${CLAUDE_PLUGIN_ROOT}';
const RENAME = { 'aidev-bootstrap': 'bootstrap', 'aidev-workflow': 'workflow', 'aidev-design': 'design' };
// 随插件分发的可运行设计资产源（宿主：design-lab/src → 插件内 design/assets/lab）
const LAB_SOURCES = [
  ['src/views/Components.tsx', 'Components.tsx'],
  ['src/lib/GraphCanvas.tsx', 'GraphCanvas.tsx'],
  ['src/lib/graph.ts', 'graph.ts'],
  ['src/lib/motion.ts', 'motion.ts'],
  ['src/styles/lab.css', 'lab.css'],
];
// 任何产物文件都不得出现的本机路径特征（防“换台机器就失效”）
const MACHINE_PATH = /vscode_work|[A-Za-z]:\\Users\\|\/c\/Users\/|\/d\/vscode|D:\\|D:\/|C:\\Users\\PC/g;
const DESC = 'AI Development OS——自然语言需求到产品交付的研发框架：L0-L4 任务分级与研发模式路由、研发宪法与安全红线、六套 17 维设计体系与 14 项动效模式、非侵入项目初始化与状态恢复、研发效率与熔断规范。';

function swap(text, from, to, label) {
  if (!text.includes(from)) throw new Error(`[build] 源文件缺少预期片段（${label}），已中止——请同步更新构建脚本`);
  return text.split(from).join(to);
}
function spliceBetween(text, startMarker, endMarker, replacement, label) {
  const s = text.indexOf(startMarker), e = text.indexOf(endMarker, s + 1);
  if (s < 0 || e < 0) throw new Error(`[build] 源文件缺少区段标记（${label}），已中止——请同步更新构建脚本`);
  return text.slice(0, s) + replacement + text.slice(e);
}
const transformDoc = (text) => {
  let t = text;
  for (const [long, short] of Object.entries(RENAME)) t = t.split(long).join(`aidev-os:${short}`);
  return t.split('<框架>/').join(`${PR}/`).split('<框架>').join(PR);
};

// —— 技能：frontmatter 短名 + bootstrap 的“定位/识别/初始化”改为插件模式 ——
const PLUGIN_BOOTSTRAP = `## 第 1 步：确认框架（即本插件）

框架根目录 = \`${PR}\`（若该变量未展开，则为本 SKILL.md 所在 \`skills/bootstrap/\` 目录的上两级），版本见 \`${PR}/VERSION\`。不依赖 aidev.json，不依赖任何本机固定路径。框架版本低于项目档案记录 → 提示用户用安装器更新（\`node tools/aidev.mjs update\`），不自动升级。

## 第 2 步：识别项目状态

| 状态 | 判据 | 动作 |
|---|---|---|
| 已接入 | CLAUDE.md 含 AIDEV 标记块，或 specs/STATE.md 存在 | 有待续任务且用户未提新需求 → 恢复流程（第 4 步）；否则按新需求定级 |
| 空白项目 | 目录为空或仅有空目录 | 直接初始化（第 3 步）→ 立项 |
| 未接入 | 有内容但无 AIDEV 标记块与 STATE.md | 经用户同意后初始化（第 3 步） |

## 第 3 步：初始化（非侵入，永不覆盖）

- **空白目录**：直接初始化并在简报中说明——只新建文件、不覆盖任何内容，属低风险可逆操作。
- **已有内容的项目**：先列出将新增/追加的文件清单，经用户同意再执行。

由 Claude 直接从 \`${PR}/project-template/\` 复制完成（跨平台，无 shell 依赖）：

1. 项目档案：无 CLAUDE.md → 复制 \`CLAUDE.md\` 并替换 \`__PROJECT_NAME__\`、\`__PROJECT_TYPE__\`、\`__PROJECT_LEVEL__\`、\`__PROJECT_STACK__\`、\`__FRAMEWORK_VERSION__\`（填插件版本）、\`__DATE__\`；已有 CLAUDE.md → 仅追加 \`aidev-block.md\` 的 AIDEV 块。
2. 状态文件：\`specs/STATE.md\`、\`specs/DECISIONS.md\`、\`specs/ACCEPTANCE.md\`、\`CHANGELOG.md\`（替换 \`__DATE__\`；已存在则跳过）。
3. 项目级安全防护（可选）：\`.claude/settings.json\` 与 \`.claude/hooks/guard-dangerous.sh\`（防误删根目录、强推主分支、读取密钥文件）。\`.claude/\` 下属 Claude Code 敏感文件，写入需用户批准；无法批准或被拒绝时跳过，并在简报注明"项目级安全防护未启用"，不阻塞后续流程。

**插件模式不复制 \`.claude/skills/\` 与 \`.claude/agents/\`**：技能与 ui-designer 由插件全局提供，复制会重复加载。初始化后立即可用，无需新开会话。

**衔接**：用户提出的是新产品研发需求 → 初始化后直接进入 aidev-os:workflow 的**立项简报**（级别、模式、选型、设计体系、最小交付计划），不在初始化处停下等待下一条指令。

---

`;
function transformSkill(text, short) {
  let t = text;
  const longName = Object.entries(RENAME).find(([, s]) => s === short)?.[0];
  t = swap(t, `name: ${longName}`, `name: ${short}`, `frontmatter name ${longName}`);
  if (short === 'bootstrap') t = spliceBetween(t, '## 第 1 步：定位框架仓库', '## 第 4 步：恢复协议', PLUGIN_BOOTSTRAP, 'bootstrap 第 1-3 步');
  if (short === 'design') {
    t = swap(t,
      '- 功能断言 ≠ 视觉审查；**当前 CC Switch→GLM 路由不支持图片输入（P2-T10 实测）**，因此视觉审查默认路径 = **人工验收清单**（列出需核对要点与预期）；或经用户批准接入具备视觉能力的兼容模型。',
      `- 功能断言 ≠ 视觉审查；当前模型路由是否支持图片输入以 \`${PR}/docs/MODEL-COMPATIBILITY.md\` 的记录方法为准——不支持时视觉审查默认路径 = **人工验收清单**（列出需核对要点与预期）；支持时直接截图审查；或经用户批准接入具备视觉能力的兼容模型。`,
      'design 视觉验收路径');
  }
  t = transformDoc(t);
  return t.replace(/^# (.+)$/m, `# $1\n\n> 插件模式：\`${PR}\` 即本插件根目录；若该变量未按字面展开，按本文件所在 \`skills/${short}/\` 上两级解析。下文所有插件内路径同此规则。`);
}
function transformConstitution(text) {
  let t = text;
  t = swap(t, '> 定位：全局宪法**源文件**（P6 前不安装到 ~/.claude）。由 aidev-bootstrap 在项目会话中按需加载。',
    '> 定位：aidev-os 原生插件自带宪法，由 aidev-os:bootstrap 在项目会话中按需加载（保持精简纪律不变）。', 'constitution header');
  t = swap(t, '- 框架仓库路径：项目 `.claude/aidev.json` 的 `framework_path` 字段；缺失或失效时由 aidev-bootstrap 定位（候选路径搜索 → 询问用户 → 更新记录）。',
    `- 框架能力随 aidev-os 插件分发：根目录 \`${PR}\`，版本读 \`${PR}/VERSION\`；不依赖本机固定路径或盘符。`, 'constitution locate');
  return transformDoc(t);
}
function transformTreeMd(dir, extra = null) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) transformTreeMd(p, extra);
    else if (e.name.endsWith('.md')) {
      let t = readFileSync(p, 'utf8');
      if (extra) t = extra(t, p);
      writeFileSync(p, transformDoc(t.split('__FRAMEWORK_PATH__').join(PR)));
    }
  }
}
// 必须命中的替换：未命中即构建失败（防源文件演化后静默产出错误插件）
function mustSwap(text, from, to, label, file) {
  if (!text.includes(from)) throw new Error(`[build] 源文件缺少预期片段（${label}）于 ${file}——请同步更新构建脚本`);
  return text.split(from).join(to);
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(PLUGIN, '.claude-plugin'), { recursive: true });
mkdirSync(ARTIFACTS, { recursive: true });

writeFileSync(join(PLUGIN, '.claude-plugin', 'plugin.json'), JSON.stringify({ name: 'aidev-os', description: DESC, version: VERSION, author: { name: 'AI Development OS' } }, null, 2) + '\n');

// 1) 技能
for (const [long, short] of Object.entries(RENAME)) {
  mkdirSync(join(PLUGIN, 'skills', short), { recursive: true });
  writeFileSync(join(PLUGIN, 'skills', short, 'SKILL.md'), transformSkill(readFileSync(join(ROOT, 'global', 'skills', long, 'SKILL.md'), 'utf8'), short));
}
// 2) Agent、宪法与 support、用户级入口模板
cpSync(join(ROOT, 'project-template', '.claude', 'agents'), join(PLUGIN, 'agents'), { recursive: true });
mkdirSync(join(PLUGIN, 'global', 'support'), { recursive: true });
writeFileSync(join(PLUGIN, 'global', 'CLAUDE.md'), transformConstitution(readFileSync(join(ROOT, 'global', 'CLAUDE.md'), 'utf8')));
for (const f of ['task-routing.md', 'context-budget.md', 'security-boundary.md', 'collaboration-modes.md']) {
  writeFileSync(join(PLUGIN, 'global', 'support', f), transformDoc(readFileSync(join(ROOT, 'global', 'support', f), 'utf8')));
}
cpSync(join(ROOT, 'global', 'USER-ENTRY.md'), join(PLUGIN, 'global', 'USER-ENTRY.md'));

// 3) 设计体系 + 资产索引 + 可运行资产源 + 技术选型
cpSync(join(ROOT, 'design'), join(PLUGIN, 'design'), { recursive: true });
const registry = JSON.parse(readFileSync(join(ROOT, 'design', 'assets', 'registry.json'), 'utf8'));
mkdirSync(join(PLUGIN, 'design', 'assets', 'lab'), { recursive: true });
for (const [src, name] of LAB_SOURCES) cpSync(join(ROOT, 'design-lab', src), join(PLUGIN, 'design', 'assets', 'lab', name));
// 插件内索引：路径改写为插件内实际位置，去掉对框架仓库的依赖表述
for (const s of registry.sources) { s.file = s.plugin_file; delete s.plugin_file; }
registry.note = '设计资产索引（aidev-design 第 4 步先读此文件）。路径相对插件根；status 非 delivered 的项不得当作已有资产使用。';
registry.framework_version = VERSION;
registry.preview = { design_lab: 'Design Lab 属框架仓库可选组件，不在插件内；仅有插件时在项目内实现并真实预览自测' };
writeFileSync(join(PLUGIN, 'design', 'assets', 'registry.json'), JSON.stringify(registry, null, 2) + '\n');
const SKILL_DESIGN = join(PLUGIN, 'skills', 'design', 'SKILL.md');
transformTreeMd(join(PLUGIN, 'design'));
writeFileSync(SKILL_DESIGN, (() => {
  let t = readFileSync(SKILL_DESIGN, 'utf8');
  t = mustSwap(t, '仓库内位于 `design-lab/src`，原生插件内随插件分发于 `design/assets/lab/`', '随插件分发于 `design/assets/lab/`', 'design 技能资产位置', 'aidev-design SKILL');
  return mustSwap(t, '仓库内可用 Design Lab（`design-lab/` pnpm dev）实际预览确认', '在项目内实现后用真实预览确认', 'design 技能预览方式', 'aidev-design SKILL');
})());
cpSync(join(ROOT, 'tech-selection.md'), join(PLUGIN, 'tech-selection.md'));
// 经验库（卡片、环境附录、教学案例、证据台账）：与源文件同一份；阶段交接模板随 project-template/specs/phase 一并复制
cpSync(join(ROOT, 'experience'), join(PLUGIN, 'experience'), { recursive: true });
transformTreeMd(join(PLUGIN, 'experience'));   // 与其他文档一样：框架路径与技能名改写为插件内引用

// 4) 项目模板（插件模式初始化源；不含 .claude/agents，由插件全局提供）
cpSync(join(ROOT, 'project-template'), join(PLUGIN, 'project-template'), {
  recursive: true,
  filter: (src) => !/[\\/]\.claude[\\/]agents([\\/]|$)/.test(src),
});
transformTreeMd(join(PLUGIN, 'project-template'), (t, file) => {
  if (!t.includes('__FRAMEWORK_PATH__')) return t;
  let r = mustSwap(t, '- 框架路径：`__FRAMEWORK_PATH__`（失效时 aidev-bootstrap 自动重定位）', '- 框架形态：aidev-os 插件（无需框架路径；版本见项目档案 framework_version）', '项目档案框架路径行', file);
  return mustSwap(r, '- 宪法与技术选型：按需读取 `<框架路径>/global/CLAUDE.md` 与 `<框架路径>/tech-selection.md`，勿全量加载', '- 宪法与技术选型：经 aidev-os 技能按需加载，勿全量读取', '项目档案宪法加载行', file);
});

// 5) 随插件携带的规范文档、版本与说明
mkdirSync(join(PLUGIN, 'docs'), { recursive: true });
for (const f of ['DEVELOPMENT-EFFICIENCY.md', 'MODEL-COMPATIBILITY.md']) cpSync(join(ROOT, 'docs', f), join(PLUGIN, 'docs', f));
transformTreeMd(join(PLUGIN, 'docs'));
cpSync(join(ROOT, 'VERSION'), join(PLUGIN, 'VERSION'));
writeFileSync(join(PLUGIN, 'README.md'), `# aidev-os 原生插件 v${VERSION}

AI Development OS 的 Claude Code 原生插件形态（最低 Claude Code 版本 2.1.157）。

- 技能：\`/aidev-os:bootstrap\`（项目引导/初始化/恢复）、\`/aidev-os:workflow\`（L0-L4 分级、研发模式、路由与状态）、\`/aidev-os:design\`（六套设计体系统一入口）
- 子代理：\`ui-designer\`（设计方案与代码级视觉评审）
- 资产：宪法与 support 规范、六套 17 维设计体系（tokens/spec/motion）、14 项动效模式、可运行组件与图谱源码（design/assets/lab，索引 design/assets/registry.json）、技术选型矩阵、项目初始化模板、研发效率与熔断规范
- 协作与经验：Guided / Autonomous 协作方式与研发总指挥交接机制（global/support/collaboration-modes.md）、阶段交接模板（project-template/specs/phase/：简报、阶段任务、交付包、审查意见、恢复简报、经验卡片）、经验库（experience/）
- 用户级入口：安装器把一段轻量 AIDEV 标记块合并进用户级 CLAUDE.md（global/USER-ENTRY.md 为模板），使每个研发会话继承核心原则并主动调用插件能力

安装（任一）：
1. 安装器（推荐）：\`./install.ps1 install\` 或 \`./install.sh install\`——skills-dir 插件，复制即每会话自动加载，不改 settings.json
2. 市场：\`/plugin install aidev-os --marketplace aidev-marketplace\`（先 \`claude plugin marketplace add <市场目录或仓库>\`）
3. 单会话试用：\`claude --plugin-dir <本目录>\`（零写入）

构建自框架源（release/build-plugin.mjs），无第二套副本。Design Lab 为框架仓库可选组件，不在插件内。
`);

// 6) 私有市场目录
mkdirSync(join(MARKET, '.claude-plugin'), { recursive: true });
cpSync(PLUGIN, join(MARKET, 'plugins', 'aidev-os'), { recursive: true });
const marketJson = JSON.stringify({ name: 'aidev-marketplace', owner: { name: 'AI Development OS' }, plugins: [{ name: 'aidev-os', description: DESC, version: VERSION, source: './plugins/aidev-os', category: 'workflow' }] }, null, 2) + '\n';
writeFileSync(join(MARKET, '.claude-plugin', 'marketplace.json'), marketJson);

// 7) 完整离线迁移包（包根 = 安装器根 = 市场目录；插件唯一一份）
mkdirSync(join(PORTABLE, 'plugins', '.claude-plugin'), { recursive: true });
mkdirSync(join(PORTABLE, '.claude-plugin'), { recursive: true });
mkdirSync(join(PORTABLE, 'tools'), { recursive: true });
mkdirSync(join(PORTABLE, 'docs'), { recursive: true });
cpSync(PLUGIN, join(PORTABLE, 'plugins', 'aidev-os'), { recursive: true });
writeFileSync(join(PORTABLE, '.claude-plugin', 'marketplace.json'), marketJson);
for (const f of ['install.ps1', 'install.sh']) cpSync(join(ROOT, f), join(PORTABLE, f));
cpSync(join(ROOT, 'tools', 'aidev.mjs'), join(PORTABLE, 'tools', 'aidev.mjs'));
cpSync(join(ROOT, 'VERSION'), join(PORTABLE, 'VERSION'));
for (const f of ['INSTALL-WINDOWS.md', 'MIGRATION-NEWMACHINE.md', 'CLI-GUIDE.md', 'DESKTOP-GUIDE.md', 'LINUX-SERVER-GUIDE.md', 'MODEL-CREDENTIALS.md']) {
  cpSync(join(ROOT, 'docs', f), join(PORTABLE, 'docs', f));
}
writeFileSync(join(PORTABLE, 'README.md'), readFileSync(join(ROOT, 'release', 'PORTABLE-README.md'), 'utf8').split('{{VERSION}}').join(VERSION));
// 包内校验文件（自身除外）
const listFiles = (dir, base = dir, out = []) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) listFiles(p, base, out); else out.push(p); } return out; };
const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
writeFileSync(join(PORTABLE, 'checksums.sha256'), listFiles(PORTABLE).map((p) => `${sha256(p)}  ${relative(PORTABLE, p).split('\\').join('/')}`).sort().join('\n') + '\n');

// 8) 可移植性强制检查：任何产物文本不得含本机路径
const textFile = (p) => /\.(md|json|sh|ps1|mjs|txt|css|ts|tsx)$/i.test(p);
for (const root of [PLUGIN, MARKET, PORTABLE]) {
  for (const p of listFiles(root)) {
    if (!textFile(p)) continue;
    const m = readFileSync(p, 'utf8').match(MACHINE_PATH);
    if (m) throw new Error(`[build] 产物含本机路径特征“${m[0]}”：${relative(DIST, p)}——请改为相对路径或运行时解析`);
  }
}

// 9) zip（Node 内置确定性写入：固定时间戳、固定顺序、无额外字段——同一环境重复构建字节一致；不依赖系统 zip/tar）+ sha256 + manifest
mkdirSync(join(DIST, 'plugin-stage'), { recursive: true });
cpSync(PLUGIN, join(DIST, 'plugin-stage', 'aidev-os'), { recursive: true });
zipDir(join(DIST, 'plugin-stage', 'aidev-os'), join(ARTIFACTS, `aidev-os-plugin-${VERSION}.zip`), 'aidev-os');
zipDir(PORTABLE, join(ARTIFACTS, `aidev-os-portable-${VERSION}.zip`), 'aidev-os-portable');
for (const name of ['plugin', 'portable']) {
  const dir = name === 'plugin' ? join(DIST, 'plugin-stage') : join(DIST, 'portable');
  writeFileSync(join(ARTIFACTS, `aidev-os-${name}-${VERSION}.manifest.txt`), `# aidev-os-${name} ${VERSION} 构建清单（源：AI-Development-OS ${VERSION}；构建脚本 release/build-plugin.mjs）\n` + listFiles(dir).map((p) => `${sha256(p)}  ${relative(dir, p).split('\\').join('/')}`).sort().join('\n') + '\n');
}

console.log(`[build] 完成 v${VERSION}：dist/aidev-os（${listFiles(PLUGIN).length} 文件）· dist/marketplace · dist/portable`);
console.log(`[build] 产物：release/artifacts/aidev-os-plugin-${VERSION}.zip · aidev-os-portable-${VERSION}.zip（各含 .sha256 与 .manifest.txt）`);
console.log(`[build] 校验：插件 ${listFiles(PLUGIN).length} 文件；迁移包 ${listFiles(PORTABLE).length} 文件；本机路径特征 0 命中`);

// 10) 研发总指挥能力包：本脚本开头会清空 dist/，所以放在最后生成（源：adapters/development-director + 统一知识源；失败则本次构建判为失败）
{
  const r = spawnSync(process.execPath, [join(ROOT, 'release', 'build-director-pack.mjs')], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('[build] 研发总指挥能力包生成失败'); process.exit(r.status || 1); }
}
