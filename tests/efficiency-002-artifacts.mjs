#!/usr/bin/env node
// tests/efficiency-002-artifacts.mjs —— TASK-EFFICIENCY-002 候选产物的静态检查（不调用模型；由 efficiency-002-check.sh 调用）
// 用法: node tests/efficiency-002-artifacts.mjs <旧版插件目录> <dist/aidev-os> <插件包解压目录> <迁移包内插件目录> [旧版迁移包解压目录]
//   T03  七条规则是否进入实际构建产物（源码 → dist → 插件 zip → 迁移包），且规则文件不含供应商模型 ID
//   T04  原有能力是否保留：旧版文件一个不少；有改动的文件不超出预期；被改的规则文件标题不减、行数不减；安装器逐字节未变
// 另输出规则文件修改前后的长度表（供报告引用）
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const [oldDir, ...newDirs] = process.argv.slice(2);
if (newDirs.length < 3) { console.error('用法见文件头'); process.exit(2); }
const oldPortable = newDirs.length > 3 ? newDirs.pop() : null;
const listFiles = (dir, base = dir, out = []) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) listFiles(p, base, out); else out.push(relative(base, p).split('\\').join('/')); } return out.sort(); };
const read = (root, f) => readFileSync(join(root, f), 'utf8');

// ---- 规则 → 文件 → 片段（片段取自规则原文；只断言存在，不断言语气） ----
const WF = 'skills/workflow/SKILL.md', DS = 'skills/design/SKILL.md', RT = 'global/support/task-routing.md';
const EN = 'global/USER-ENTRY.md', ST = 'project-template/specs/STATE.md', EF = 'docs/DEVELOPMENT-EFFICIENCY.md';
const RULES = [
  ['R1 推理等级建议', { [WF]: ['推理等级建议', 'L0–L2 默认 Medium', 'Extra high 按需', '不能切换当前会话的模型或 Effort'], [RT]: ['L0–L2 → Medium'], [EN]: ['推理等级只是建议'], [EF]: ['推理等级建议'] }],
  ['R2 子 Agent 按需委派', { [WF]: ['子 Agent 按需委派', '简单任务默认不派', '不写死模型 ID', '默认并发 1–3', 'ui-designer` 不一律降档', '环境不支持指定模型时明确说明并沿用主模型', '遇 429 减少并发'], [EN]: ['子 Agent 按需委派', '并发不超过 3'], [EF]: ['子 Agent 按需委派'] }],
  ['R3 精确使用工具', { [WF]: ['查阅、定位普通文本优先 Read/Grep/Glob', '局部修改优先 Edit', '允许合理批量', '不用大段 heredoc 整文件覆写', '以宿主为准', '待实测'], [EN]: ['查看与修改文件优先 Read/Grep/Edit/Write'] }],
  ['R4 分级测试', { [WF]: ['最小有效测试', '相关回归', '无变化不重复跑同一全量套件', '不靠修改验收标准提高通过率'], [EN]: ['按变更范围跑最小有效测试，无改动不重复跑全量'] }],
  ['R5 截图与设计资产复用', { [WF]: ['快速审查可用缩小的预览图', '原始分辨率或局部裁图', '同一画面无变化不重复读'], [DS]: ['复用留痕', '规范、token 还是源码', '不为凑复用引入不适配资产', '待人工审查'] }],
  ['R6 完成与停止', { [WF]: ['先定义验收条件', '功能验收通过不等于视觉验收通过', '补遗漏证据', '最后一次适用的验证', '有限轮次', 'L0/L1 不强制建整套文档'], [EN]: ['功能验收通过不等于视觉验收通过', '补遗漏证据与最后一次验证'] }],
  ['R7 熔断记录', { [WF]: ['`failures` 记根因', '替代方案或阻塞'], [RT]: ['failures'], [ST]: ['根因、已试方案与替代方案或阻塞'], [EN]: ['记录根因与替代方案'] }],
];
// 规则与代理文件不得出现供应商模型 ID（规则不依赖特定供应商；证据里的模型名只允许出现在报告与实验记录中）
const NO_VENDOR_ID = [WF, DS, EN, RT, 'agents/ui-designer.md'];

let t3 = true;
for (const [i, dir] of newDirs.entries()) {
  const where = ['dist/aidev-os', '插件包', '迁移包内插件'][i] || `目录${i}`;
  const missing = []; let hits = 0;
  for (const [name, files] of RULES) {
    for (const [f, phrases] of Object.entries(files)) {
      if (!existsSync(join(dir, f))) { missing.push(`${name}: 缺文件 ${f}`); continue; }
      const text = read(dir, f);
      for (const p of phrases) { if (text.includes(p)) hits++; else missing.push(`${name}: ${f} 缺“${p}”`); }
    }
  }
  const vendor = NO_VENDOR_ID.filter((f) => existsSync(join(dir, f)) && /glm-|claude-(opus|sonnet|haiku|fable)/i.test(read(dir, f)));
  const total = RULES.reduce((n, [, files]) => n + Object.values(files).reduce((m, ps) => m + ps.length, 0), 0);
  console.log(`  ${where}: 规则片段 ${hits}/${total} 命中${missing.length ? `；缺 ${missing.length}` : ''}${vendor.length ? `；含供应商模型 ID：${vendor.join(', ')}` : '；规则文件无供应商模型 ID'}`);
  for (const m of missing) console.log(`    ✗ ${m}`);
  if (missing.length || vendor.length) t3 = false;
}
console.log(`T03: ${t3 ? 'PASS' : 'FAIL'} — 七条规则在 ${newDirs.length} 个产物位置全部命中，且不含供应商模型 ID`);

// ---- T04 原能力保留 ----
const EXPECT_CHANGED = new Set(['.claude-plugin/plugin.json', 'VERSION', 'README.md', WF, DS, RT, EN, ST, EF, 'design/assets/registry.json']);
const oldFiles = listFiles(oldDir);
let t4 = true; const problems = [];
const newPlugin = newDirs[1]; // 插件包解压目录（与旧版插件包同一形态）
const newFiles = new Set(listFiles(newPlugin));
for (const f of oldFiles) if (!newFiles.has(f)) problems.push(`旧版文件在候选中消失：${f}`);
const changed = [], same = [];
for (const f of oldFiles) {
  if (!newFiles.has(f)) continue;
  (read(oldDir, f) === read(newPlugin, f) ? same : changed).push(f);
}
for (const f of changed) if (!EXPECT_CHANGED.has(f)) problems.push(`出现预期之外的改动：${f}`);
const capDirs = ['design/', 'tech-selection.md', 'agents/', 'skills/bootstrap/', 'global/CLAUDE.md', 'global/support/context-budget.md', 'global/support/security-boundary.md', 'project-template/', 'docs/MODEL-COMPATIBILITY.md'];
for (const c of capDirs) {
  const fs = oldFiles.filter((f) => f.startsWith(c) && f !== 'design/assets/registry.json');
  const bad = fs.filter((f) => changed.includes(f) && f !== ST); // STATE 模板的 failures 注释属预期改动
  if (!fs.length || bad.length) problems.push(`能力目录有改动或缺失：${c}`);
}
const headings = (t) => t.split(/\r?\n/).filter((l) => /^#{1,6} /.test(l));
const lines = (t) => t.split(/\r?\n/).length - (t.endsWith('\n') ? 1 : 0);
const eolOf = (root, f) => (read(root, f).includes('\r\n') ? 'CRLF' : 'LF');
for (const f of [WF, DS, RT, EN, ST, EF]) {
  const a = read(oldDir, f), b = read(newPlugin, f);
  const lost = headings(a).filter((h) => !headings(b).includes(h));
  if (lost.length) problems.push(`${f} 标题被删：${lost.join(' | ')}`);
  if (lines(b) < lines(a)) problems.push(`${f} 行数减少`);
  if (eolOf(oldDir, f) !== eolOf(newPlugin, f)) problems.push(`${f} 行尾变化`);
}
const agent = read(newPlugin, 'agents/ui-designer.md');
if (agent !== read(oldDir, 'agents/ui-designer.md') || /^model:/m.test(agent)) problems.push('ui-designer 定义被改动或新增了 model 声明');
console.log(`  旧版文件 ${oldFiles.length} 个 → 候选 ${newFiles.size} 个；逐字节相同 ${same.length} 个；有改动 ${changed.length} 个：${changed.join('、')}`);
if (oldPortable) {
  const op = listFiles(oldPortable).filter((f) => !f.startsWith('plugins/'));
  const np = newDirs[2].replace(/[\\/]plugins[\\/]aidev-os$/, '');
  const diff = op.filter((f) => !existsSync(join(np, f)) || read(oldPortable, f) !== read(np, f));
  console.log(`  迁移包非插件文件 ${op.length} 个（安装器、入口脚本、环境手册）：${diff.length ? `有改动 ${diff.join('、')}` : '逐字节相同'}`);
  const oldVer = read(oldPortable, 'VERSION').trim(), newVer = read(np, 'VERSION').trim();
  const mj = '.claude-plugin/marketplace.json';
  if (read(np, 'VERSION').trim() !== newVer) problems.push('迁移包 VERSION 文件内容异常');
  if (read(oldPortable, mj).split(oldVer).join(newVer) !== read(np, mj)) problems.push('迁移包 marketplace.json 除版本号外有改动');
  for (const f of diff) if (!['checksums.sha256', 'README.md', 'VERSION', mj].includes(f)) problems.push(`迁移包内安装器/手册被改动：${f}`);
}
for (const p of problems) console.log(`  ✗ ${p}`);
t4 = problems.length === 0;
console.log(`T04: ${t4 ? 'PASS' : 'FAIL'} — 旧版文件一个不少；改动限于版本号与 7 个规则文件；标题与行数不减；宪法、六套设计体系、ui-designer、安装器未动`);

console.log('\n规则文件长度（旧版 → 候选，字节 / 行）：');
for (const f of [WF, DS, RT, EN, ST, EF, 'global/CLAUDE.md', 'agents/ui-designer.md']) {
  const a = read(oldDir, f), b = read(newPlugin, f);
  const ba = Buffer.byteLength(a), bb = Buffer.byteLength(b);
  console.log(`  ${f}: ${ba} / ${lines(a)} → ${bb} / ${lines(b)}（${bb >= ba ? '+' : ''}${bb - ba} 字节，${((bb - ba) / ba * 100).toFixed(1)}%）`);
}
console.log(`RESULT: ${t3 && t4 ? 'PASS' : 'FAIL'}`);
process.exit(t3 && t4 ? 0 : 1);
