#!/usr/bin/env node
// tests/knowledge-check.mjs —— TASK-KNOWLEDGE-RELEASE-001 第一阶段的静态检查（不调用模型、不写真实配置）。
// 用法: node tests/knowledge-check.mjs [--with-plugin]   （--with-plugin：先构建插件与总指挥能力包，再检查产物）
// 结果: 逐项打印，并写入 tests/evidence/knowledge-phase1/SUMMARY.txt
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EV = join(ROOT, 'tests', 'evidence', 'knowledge-phase1');
mkdirSync(EV, { recursive: true });
const WITH_PLUGIN = process.argv.includes('--with-plugin');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const lines = [];
let fail = 0;
const check = (id, title, ok, detail = '') => { if (!ok) fail++; lines.push(`${id}: ${ok ? 'PASS' : 'FAIL'} — ${title}${detail ? `｜${detail}` : ''}`); };

// ---- K01 统一知识源的位置与映射 ----
const SOURCE = ['global/support/collaboration-modes.md', 'project-template/specs/phase/BRIEF.md', 'project-template/specs/phase/PHASE-TASK.md', 'project-template/specs/phase/PHASE-REPORT.md', 'project-template/specs/phase/REVIEW.md', 'project-template/specs/phase/RECOVERY.md', 'project-template/specs/phase/EXPERIENCE-CARD.md', 'experience/README.md', 'experience/CARDS.md', 'experience/ENVIRONMENT-APPENDIX.md', 'experience/CASE-association-graph.md', 'adapters/README.md', 'adapters/development-director/START-HERE.md', 'adapters/development-director/DIRECTOR-START.md', 'adapters/development-director/DIRECTOR.md', 'adapters/development-director/METHOD.md', 'release/build-director-pack.mjs', 'release/zip.mjs'];
check('K01', '统一知识源文件齐备（协作方式 1、交接模板 6、经验库 4、适配层 5、生成与打包脚本 2）', SOURCE.every((f) => existsSync(join(ROOT, f))), `${SOURCE.filter((f) => !existsSync(f)).join('、') || '缺失 0'}`);

// ---- K02 模板的必备内容 ----
const T = Object.fromEntries(readdirSync(join(ROOT, 'project-template/specs/phase')).map((f) => [f, read(`project-template/specs/phase/${f}`)]));
const need = (f, words) => words.every((w) => T[f].includes(w));
check('K02a', '简版立项简报：真实目标、不做什么、数据边界、带默认答案的问题、确认点', need('BRIEF.md', ['真实目标', '不做什么', '数据边界', '默认答案', '确认点']));
check('K02b', '阶段任务书：十节俱全，含唯一核心交付、开工检查、验收门禁、本阶段不做、停止', need('PHASE-TASK.md', ['唯一核心交付', '开工检查与数据保护', '功能要求', '分批执行', '验收门禁', '本阶段不做', '交付与停止', '连续两轮有效修复仍失败']));
check('K02c', '交付包：通过 / 失败 / 未验证三值矩阵、证据位置、没做的验证、脱敏要求、自检声明', need('PHASE-REPORT.md', ['通过 / 失败 / 未验证', '证据位置', '没有做的验证', '不得含凭据', '执行者自检，未做独立审查']));
check('K02d', '审查意见：门禁核验、发现分级、对交付包的纠正、四选一结论、独立性声明、下一步指令', need('REVIEW.md', ['门禁核验', '阻断', '对交付包的纠正', '通过', '有条件通过', '退回', '阻塞', '独立性声明', '下一步指令']));
check('K02e', '恢复简报与经验卡片字段齐全', need('RECOVERY.md', ['已经完成并且有证据', '没有验证的', '阻塞与重复失败', '下一步的第一件事', '需要负责人确认吗']) && need('EXPERIENCE-CARD.md', ['触发条件', '症状', '原因', '建议动作', '怎么知道动作有效', '证据等级', '状态', '适用范围与不适用']));

// ---- K03 经验卡片 ----
const cards = read('experience/CARDS.md');
const cardBlocks = cards.split(/^### EXP-/m).slice(1);
const cardOk = (b) => ['**状态**', '**证据等级**', '触发与症状', '建议动作', '怎么验证', '来源'].every((w) => b.includes(w));
const ledger = read('experience/README.md');
const refs = [...cards.matchAll(/\b([FOH]\d{2})\b/g)].map((m) => m[1]);
const missingRefs = [...new Set(refs)].filter((r) => !new RegExp(`\\| ${r} \\|`).test(ledger));
const levels = { 已验证事实: 0, 方向性观察: 0, 待验证假设: 0, 已知边界: 0 };
for (const b of cardBlocks) { const m = b.match(/\*\*证据等级\*\* ([^｜\n]+)/); if (m) { const k = Object.keys(levels).find((l) => m[1].includes(l)); if (k) levels[k]++; } }
check('K03a', `经验卡片 ${cardBlocks.length} 张，每张字段齐全`, cardBlocks.length >= 20 && cardBlocks.every(cardOk));
check('K03b', '每张卡片都标了三档证据等级之一', Object.values(levels).reduce((a, b) => a + b, 0) === cardBlocks.length, JSON.stringify(levels));
check('K03c', '卡片引用的证据编号都在证据台账里（F/O/H）', missingRefs.length === 0, missingRefs.join('、') || `${new Set(refs).size} 个编号`);
check('K03d', '证据台账分三档，并写明缺失材料与入库规则', ['已验证事实', '方向性观察', '待验证假设', '标记为缺失的材料', '经验怎样进入稳定规则'].every((w) => ledger.includes(w)) && ledger.includes('执行者不得自动改写'));

// ---- K04 两端数值一致 ----
const wf = read('global/skills/aidev-workflow/SKILL.md'), cm = read('global/support/collaboration-modes.md'), method = read('adapters/development-director/METHOD.md');
const points = ['业务范围', '核心体验方向', '最终验收', '高风险'];
check('K04a', 'workflow 已接入协作方式，并指向协作方式规则', wf.includes('Guided 引导式 / Autonomous 自主式') && wf.includes('global/support/collaboration-modes.md'));
check('K04b', '四个默认确认点在协作规则与总指挥口径里一致', points.every((p) => cm.includes(p) && method.includes(p)));
check('K04c', '连续失败 3 次、L0-L4、P0/P1/P2 在 workflow 与总指挥口径里一致', ['连续修复失败 **3 次**', 'L0', 'L4', 'P0'].every((w) => wf.includes(w)) && ['连续失败 3 次', 'L0', 'L4', 'P0', 'P1', 'P2'].every((w) => method.includes(w)));
check('K04d', '简单任务不强制走完整流程（规则与模板都写明）', cm.includes('L0/L1 不使用') && T['PHASE-TASK.md'].includes('L0/L1 不使用') && cm.includes('L2 的 Autonomous 任务也不用'));

// ---- K05 脱敏 ----
const sensitive = /西安市|陕西|1[3-9]\d{9}|\d{17}[\dXx]|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Za-z]:\\Users\\|[A-Za-z]:\\vscode_work|\.(docx|xlsx)\b.*会员单位名称/;
const openDocs = ['experience/CASE-association-graph.md', 'experience/CARDS.md', 'experience/README.md', 'experience/ENVIRONMENT-APPENDIX.md', 'adapters/development-director/START-HERE.md', 'adapters/development-director/DIRECTOR-START.md', 'adapters/development-director/DIRECTOR.md', 'adapters/development-director/METHOD.md', ...Object.keys(T).map((f) => `project-template/specs/phase/${f}`)];
const hits = openDocs.filter((f) => sensitive.test(read(f)));
check('K05a', '对外文档不含真实地名与机构、手机号、证件号、邮箱、个人路径', hits.length === 0, hits.join('、') || `${openDocs.length} 个文件 0 命中`);
check('K05b', '教学案例声明了虚构与脱敏，且不含真实项目路径', read('experience/CASE-association-graph.md').includes('名称、人物、城市全部虚构') && !/AI-Industry-Graph|vscode_work\/project/.test(read('experience/CASE-association-graph.md')));

// ---- K06 研发总指挥的九项能力（前八项各有独立小节；跨会话恢复见第三节第 9 小节）----
const dir = read('adapters/development-director/DIRECTOR.md');
const caps = ['需求分析', '技术路线审核', '阶段规划', '独立审查', '主动纠偏', '风险识别', '验收判断', '生成下一阶段任务文件'];
check('K06a', '八项能力各有独立小节', caps.every((c) => new RegExp(`^### \\d\\. ${c}`, 'm').test(dir)));
check('K06b', '不是复述需求或接受自我评价：有立场条款、逐门禁对证据、对交付包的纠正、叫停信号', ['证据先于陈述', '逐门禁对证据', '找三类问题', '反模式', '立即给执行者一条短指令纠偏'].every((w) => dir.includes(w)) && (dir.match(/反模式/g) || []).length >= 6);
check('K06c', '验收四层口径与视觉规则', ['工程通过', '真实环境通过', '人工体验确认', '可以上线', '模型自己看过截图不算'].every((w) => dir.includes(w)));
check('K06d', '九项能力：主动需求补全与复杂度控制有可执行条款，跨会话恢复有独立小节，能力对照表齐全', ['主动补全负责人没说出口的部分', '控制复杂度', '### 9. 跨会话恢复'].every((w) => dir.includes(w)) && ['主动需求补全', '独立判断', '技术方案审核', '复杂度控制', '风险识别', '阶段验收', '主动纠偏', '生成下一阶段任务', '跨会话恢复'].every((c) => new RegExp('^\\| ' + c + ' \|', 'm').test(dir)));

// ---- K07 / K08 生成产物（先构建插件；插件构建的末尾会生成能力包，因为构建开头会清空 dist/）----
const listFiles = (d, out = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) listFiles(p, out); else out.push(p); } return out; };
if (WITH_PLUGIN) {
  const r = spawnSync('node release/build-plugin.mjs', { cwd: ROOT, shell: true, encoding: 'utf8' });
  check('K07-构建', '插件与研发总指挥能力包生成成功', r.status === 0, (r.stdout || '').trim().split('\n').slice(-2).join(' ').slice(0, 160));
}
const PACK = join(ROOT, 'dist', 'development-director');
if (existsSync(PACK)) {
  const packFiles = listFiles(PACK);
  const refsIn = (text) => [...text.matchAll(/`((?:templates|experience)\/[A-Za-z0-9._-]+)`/g)].map((m) => m[1]);
  const wanted = new Set(['START-HERE.md', 'DIRECTOR-START.md', 'DIRECTOR.md', 'METHOD.md'].flatMap((f) => refsIn(readFileSync(join(PACK, f), 'utf8'))));
  const unresolved = [...wanted].filter((f) => !existsSync(join(PACK, f)));
  check('K07a', '能力包内引用的模板与经验文件都存在', unresolved.length === 0, unresolved.join('、') || `${wanted.size} 处引用`);
  const { createHash } = await import('node:crypto');
  const man = readFileSync(join(PACK, 'MANIFEST.txt'), 'utf8').split('\n').filter((l) => /^[0-9a-f]{64}  /.test(l));
  const bad = man.filter((l) => createHash('sha256').update(readFileSync(join(PACK, l.slice(66)))).digest('hex') !== l.slice(0, 64));
  check('K07b', '能力包清单与文件逐个相符', bad.length === 0 && man.length === packFiles.length - 1, `${man.length} 个文件`);
  const leftover = packFiles.filter((p) => /<框架>|CLAUDE_PLUGIN_ROOT|aidev-os:(bootstrap|workflow|design)/.test(readFileSync(p, 'utf8')));
  check('K07c', '能力包不依赖 Claude Code 专有占位符', leftover.length === 0, leftover.map((p) => relative(PACK, p)).join('、') || '0 命中');
} else check('K07', '能力包尚未生成（加 --with-plugin 生成后再查）', false);

// ---- K08 插件产物包含新内容，且文档里的路径与技能名都已改写 ----
const PLUG = join(ROOT, 'dist', 'aidev-os');
if (existsSync(join(PLUG, 'experience'))) {
  const pv = readFileSync(join(PLUG, 'VERSION'), 'utf8').trim();
  const pw = readFileSync(join(PLUG, 'skills/workflow/SKILL.md'), 'utf8');
  const cmP = readFileSync(join(PLUG, 'global/support/collaboration-modes.md'), 'utf8');
  const phase = readdirSync(join(PLUG, 'project-template/specs/phase'));
  const exp = readdirSync(join(PLUG, 'experience'));
  check('K08a', `插件产物含协作方式规则、六个交接模板、经验库（v${pv}）`, pw.includes('Guided 引导式 / Autonomous 自主式') && cmP.includes('Guided') && phase.length === 6 && exp.length === 4, `模板 ${phase.length}，经验 ${exp.length}`);
  const md = listFiles(PLUG).filter((p) => p.endsWith('.md'));
  const raw = md.filter((p) => /<框架>|(?<!aidev-os:)aidev-(bootstrap|workflow|design)/.test(readFileSync(p, 'utf8')));
  check('K08b', '产物内全部 Markdown 的框架路径与技能名都已改写', cmP.includes('${CLAUDE_PLUGIN_ROOT}/project-template/specs/phase/') && raw.length === 0, raw.map((p) => relative(PLUG, p)).join('、') || `${md.length} 个文件 0 命中`);
} else check('K08', '插件产物尚未构建（加 --with-plugin）', false);

// ---- K09 外部文件审核后的六项规则一致性（2026-12-17）：执行者一侧与总指挥一侧写的是同一条规则 ----
{
  const pt = read('project-template/specs/phase/PHASE-TASK.md'), rv = read('project-template/specs/phase/REVIEW.md'), rc = read('project-template/specs/phase/RECOVERY.md'), ec = read('project-template/specs/phase/EXPERIENCE-CARD.md');
  const ac = read('project-template/specs/ACCEPTANCE.md'), ex = read('experience/README.md'), sh = read('adapters/development-director/START-HERE.md'), de = read('docs/DEVELOPMENT-EFFICIENCY.md'), ds = read('adapters/development-director/DIRECTOR-START.md');
  const have = (texts, words) => texts.every((t) => words.every((w) => t.includes(w)));
  check('K09a', '熔断口径：尝试次数满 3 次或修复轮次连续两轮，任一满足即停；workflow、效率规范、任务书模板、METHOD、DIRECTOR、DIRECTOR-START 六处一致', have([wf, de, pt, method, dir, ds], ['3 次', '两轮有效修复', '尝试次数', '修复轮次']));
  const four = ['工程通过', '真实环境通过', '人工体验确认', '生产上线条件'];
  const inOrder = (t) => four.every((w, i) => t.includes(w) && (i === 0 || t.indexOf(w) > t.indexOf(four[i - 1])));
  check('K09b', '四层验收：验收记录模板、DIRECTOR、DIRECTOR-START 的名称与顺序一致', inOrder(ac) && inOrder(dir) && inOrder(ds));
  check('K09c', '结论决定下一条任务：必办门禁、整改任务、解除条件在审查模板、协作规则、DIRECTOR、DIRECTOR-START、METHOD 里都有；任务书模板有必办门禁与整改任务', have([rv, cm, dir, ds, method], ['必办门禁', '整改任务', '解除条件']) && have([pt], ['必办门禁', '整改任务']));
  const ui = ['产品定位', '信息架构', '视觉层级', '布局空间', '组件品质', '交互动效', '多端适配', '性能', '真实视觉证据'];
  check('K09d', '界面与体验的轻量审查：九个查看点在 DIRECTOR 与 METHOD 里一致，DIRECTOR 有独立一节', have([dir, method], ui) && dir.includes('### 界面与体验的轻量审查'));
  const five = ['项目状态文件', '最近一份阶段任务书', '最近一份审查意见', '最近一份阶段交付包', '恢复简报'];
  check('K09e', '跨会话恢复材料五样：恢复模板、协作规则、DIRECTOR、DIRECTOR-START 一致；使用说明用通俗说法列出同样五样；恢复模板写明缺材料时怎么办', have([rc, cm, dir, ds], five) && ['项目状态文件', '任务书', '审查意见', '恢复简报', '交付报告'].every((w) => sh.includes(w)) && rc.includes('## 缺少材料时怎么办'));
  check('K09f', '经验里的事实、有效性、推广结论分开：经验库说明有对照表，卡片模板、DIRECTOR、DIRECTOR-START 都要求分开写', have([ex], ['已发生的事实', '方法的有效性', '推广结论', '有效性未单独验证']) && have([ec, dir, ds], ['有效', '推广']));
}

// ---- 落盘 ----
const summary = lines.join('\n') + `\n== 汇总: ${lines.filter((l) => l.includes(': PASS')).length} PASS / ${fail} FAIL | ${new Date().toISOString()} ==\n`;
writeFileSync(join(EV, 'SUMMARY.txt'), summary);
console.log(summary);
process.exit(fail ? 1 : 0);
