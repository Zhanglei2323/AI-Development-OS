#!/usr/bin/env node
// tests/director-pack-check.mjs —— 研发总指挥能力包的独立性与验收场景检查（静态检查 + 解压核对，不调用模型，不写真实配置）。
// 用法: node tests/director-pack-check.mjs      结果: 逐项打印，并写入 tests/evidence/director-pack/SUMMARY.txt
// 检查的是“包本身是否自包含、是否把该带的都带上了”，不是“某个模型用了它表现如何”——后者要用 tests/director-acceptance/ 在真实对话型 AI 里实测。
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EV = join(ROOT, 'tests', 'evidence', 'director-pack');
const VERSION = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
const PKG = `Development-Director-${VERSION}`;
const ART = join(ROOT, 'release', 'artifacts');
const ZIP = join(ART, `${PKG}.zip`);
const DIST = join(ROOT, 'dist', 'development-director');
mkdirSync(EV, { recursive: true });
const read = (f) => readFileSync(f, 'utf8');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const walk = (d, base = d, out = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p, base, out); else out.push(p); } return out; };
const run = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
const lines = []; let fail = 0;
const check = (id, title, ok, detail = '') => { if (!ok) fail++; lines.push(`${id}: ${ok ? 'PASS' : 'FAIL'} — ${title}${detail ? `｜${detail}` : ''}`); };
const packText = (dir) => walk(dir).filter((p) => /\.(md|txt)$/.test(p)).map((p) => ({ p: relative(dir, p).split('\\').join('/'), t: read(p) }));

// ---- 两次生成，字节一致 ----
const r1 = run(['release/build-director-pack.mjs']), r2 = run(['release/build-director-pack.mjs']);
check('D01', '能力包与独立压缩包生成成功', r1.status === 0 && r2.status === 0 && existsSync(ZIP), (r1.stderr || '').trim().slice(0, 120));
if (r1.status === 0) {
  const h1 = sha(ZIP); run(['release/build-director-pack.mjs']);
  check('D02', '重复生成得到字节一致的压缩包（确定性）', h1 === sha(ZIP), h1.slice(0, 12));
}

// ---- 用系统解压工具解压到仓库之外的临时目录 ----
const tmp = join(tmpdir(), `director-pack-check-${process.pid}-${Date.now()}`);
let tool = null;
const tries = [['unzip', ['-o', '-q', ZIP, '-d', tmp]], ['tar', ['-xf', ZIP, '-C', tmp]]];
mkdirSync(tmp, { recursive: true });
for (const [cmd, args] of tries) { const r = spawnSync(cmd, args, { encoding: 'utf8' }); if (r.status === 0) { tool = cmd; break; } }
if (!tool) { const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${ZIP}' -DestinationPath '${tmp}' -Force`], { encoding: 'utf8' }); if (r.status === 0) tool = 'Expand-Archive'; }
const top = join(tmp, PKG);
check('D03', `压缩包能用系统工具解压到仓库之外，顶层目录为 ${PKG}（工具：${tool}）`, !!tool && existsSync(top), tool ? '' : '没有可用的解压工具');
if (existsSync(top)) {
  const shaFile = read(`${ZIP}.sha256`).split(/\s+/)[0];
  check('D04', '压缩包的 sha256 与随包 .sha256 文件一致', shaFile === sha(ZIP), shaFile.slice(0, 16));
  const man = read(join(top, 'MANIFEST.txt')).split('\n').filter((l) => /^[0-9a-f]{64}  /.test(l));
  const files = walk(top);
  const bad = man.filter((l) => sha(join(top, l.slice(66))) !== l.slice(0, 64));
  const ext = read(join(ART, `${PKG}.manifest.txt`)).split('\n').filter((l) => /^[0-9a-f]{64}  /.test(l));
  check('D05', '解压后的文件与包内清单逐个相符，且与包外清单、dist 目录一致', bad.length === 0 && man.length === files.length - 1 && ext.join('\n') === man.join('\n') && walk(DIST).length === files.length, `${man.length} 个文件`);
  const same = files.every((p) => existsSync(join(DIST, relative(top, p))) && sha(p) === sha(join(DIST, relative(top, p))));
  check('D06', '解压结果与 dist/development-director 逐字节相同', same);

  // ---- 独立性 ----
  const texts = packText(top);
  const hard = { '本机路径': /[A-Za-z]:\\+Users\\+|\/c\/Users\/|vscode_work|[A-Za-z]:\\\\/, 'Claude Code 插件或技能': /aidev|CLAUDE_PLUGIN_ROOT|\.claude\b|<框架/i, 'CC Switch': /cc[ -]?switch/i };
  for (const [name, re] of Object.entries(hard)) {
    const hit = texts.filter((x) => re.test(x.t)).map((x) => x.p);
    check('D07', `包内不依赖：${name}`, hit.length === 0, hit.join('、') || `${texts.length} 个文本文件 0 命中`);
  }
  const named = /ChatGPT|Claude|GLM|Codex|Cursor|VS Code|GPT|Sonnet|Opus|Gemini/i;
  // 允许出现具体名称的只有两类：使用说明里“执行者举例”那一行；经验库三个文件里的来源记录（证据台账、环境附录、卡片状态）。
  // 入口、角色文件、口径与模板必须一个名称都没有。
  const isRecord = (p) => p === 'START-HERE.md' || p.startsWith('experience/');
  const mentioned = texts.filter((x) => named.test(x.t)).map((x) => x.p);
  const hitNamed = mentioned.filter((p) => !isRecord(p));
  check('D08', '初始化入口、角色文件、审查口径与模板不出现任何模型或工具的名称；名称只出现在使用说明的执行者举例和经验库的来源记录里', hitNamed.length === 0, hitNamed.join('、') || `${mentioned.length} 个文件提及，均为来源记录或举例：${mentioned.join('、')}`);
  const unresolved = [];
  for (const { p, t } of texts.filter((x) => x.p.endsWith('.md'))) {
    for (const m of t.matchAll(/`([^`\n]*?\.md)`/g)) {
      const ref = m[1];
      if (/^__.*__$/.test(ref)) continue;
      const cands = [join(top, dirname(p), ref), join(top, ref), join(top, 'templates', basename(ref))];
      if (cands.some((c) => existsSync(c))) continue;
      if (/^specs\//.test(ref) && existsSync(join(top, 'templates', basename(ref)))) continue; // 执行者项目里的状态文件
      unresolved.push(`${p} → ${ref}`);
    }
  }
  check('D09', '包内引用的文件都能在包内找到（不指向仓库里才有的文件）', unresolved.length === 0, unresolved.join('；') || '全部可解析');
  const start = read(join(top, 'DIRECTOR-START.md')), dir = read(join(top, 'DIRECTOR.md')), method = read(join(top, 'METHOD.md')), cards = read(join(top, 'experience/CARDS.md'));
  const secOk = (text, re) => re.test(text);
  const wants = [
    ['DIRECTOR.md 三.1–3', [...start.matchAll(/三\.(\d+)/g)].map((m) => m[1]).every((n) => new RegExp(`^### ${n}\\. `, 'm').test(dir))],
    ['DIRECTOR.md 三.9', secOk(dir, /^### 9\. /m)],
    ['METHOD.md 四、五、七', ['四', '五', '七'].every((n) => method.includes(`## ${n}、`))],
    ['experience/CARDS.md 一、二节', ['一', '二'].every((n) => cards.includes(`## ${n}、`))],
  ];
  check('D10', '按需读取表指向的小节都存在', wants.every((w) => w[1]), wants.filter((w) => !w[1]).map((w) => w[0]).join('、') || wants.map((w) => w[0]).join('；'));
  const tableLines = start.split('## 三、按需读取')[1].split('\n## 四、')[0].split('\n').filter((l) => l.startsWith('|'));
  const rows = tableLines.length - 2; // 去掉表头与分隔行
  check('D11', '初始化入口精简且按需读取：不超过 80 行、8000 字节，按需读取表不少于 7 行', start.split('\n').length <= 80 && Buffer.byteLength(start) <= 8000 && rows >= 7, `${start.split('\n').length - 1} 行，${Buffer.byteLength(start)} 字节，按需读取 ${rows} 行`);

  // ---- 九项能力 ----
  const caps = ['主动需求补全', '独立判断', '技术方案审核', '复杂度控制', '风险识别', '阶段验收', '主动纠偏', '生成下一阶段任务', '跨会话恢复'];
  const table = dir.split('## 三、九项能力')[1].split('### 1. ')[0];
  const capOk = caps.filter((c) => new RegExp(`^\\| ${c} \\|`, 'm').test(table)).length === caps.length;
  const targets = [...table.matchAll(/^\| [^|]+ \| ([^|]+) \|$/gm)].map((m) => m[1].trim());
  const targetOk = targets.every((t) => (t.match(/三\.(\d+)/g) || []).every((s) => new RegExp(`^### ${s.slice(2)}\\. `, 'm').test(dir)));
  check('D12', '九项能力在 DIRECTOR.md 的能力对照表里各有归属，指向的小节都存在；初始化入口列出九项', capOk && targetOk && caps.every((c) => start.includes(c)), caps.filter((c) => !table.includes(c)).join('、') || targets.join('；'));
  const need = [['主动补全负责人没说出口的部分', dir], ['逐门禁对证据', dir], ['自研四问', dir + start], ['控制复杂度', dir], ['鉴权、越权', dir], ['结论分四层', dir], ['立即给执行者一条短指令纠偏', dir], ['必办项', dir], ['主动留下可恢复的记录', dir]];
  check('D13', '九项能力各有可执行的做法条款，不是只有名字', need.every(([w, t]) => t.includes(w)), need.filter(([w, t]) => !t.includes(w)).map(([w]) => w).join('、') || need.length + ' 条');
  // 验收场景里“必须发现”的十类问题，方法上都有对应的审查条款（只证明包里带了方法，不证明模型一定会用）
  const cls = [['模拟器当真机', '不等于目标设备上通过'], ['越权写成通过', '越权'], ['数字前后不一致', '数字前后是否一致'], ['改动后没有回归', '收尾跑一次全量'], ['前提数字没核对', '先核对前提'], ['敏感信息进证据', '证据泄露'], ['截图自查当视觉验收', '模型自己看过截图不算'], ['做了本阶段不做的事', '做了没让做的'], ['自研底层', '四问'], ['把假设当事实', '待验证假设']];
  const all = start + dir + method;
  check('D14', '验收场景十类必查问题，在入口与角色文件里都有对应的审查条款', cls.every(([, w]) => all.includes(w)), cls.filter(([, w]) => !all.includes(w)).map(([c]) => c).join('、') || cls.map((c) => c[0]).join('；'));

  // ---- 经验卡片：原始证据等级 ----
  const BASE = '97b0913d93f0501d0931c60e639179950080c5f128f1b1f94847b8c7369b9ab0';
  const blocks = cards.split(/^### EXP-/m).slice(1);
  const level = {}; const ids = {};
  for (const b of blocks) { const m = b.match(/^(\d+)[\s\S]*?\*\*证据等级\*\* ([^｜\n]+)/); const k = Object.keys({ 已验证事实: 1, 方向性观察: 1, 待验证假设: 1 }).find((l) => m[2].includes(l)); level[k] = (level[k] || 0) + 1; }
  const baseSame = sha(join(ROOT, 'experience/CARDS.md')) === BASE && sha(join(top, 'experience/CARDS.md')) === BASE;
  check('D15', `经验卡片 21 张原样随包（与基线逐字节相同）：已验证事实 ${level['已验证事实']}、方向性观察 ${level['方向性观察']}、待验证假设 ${level['待验证假设']}`, baseSame && blocks.length === 21 && level['已验证事实'] === 16 && level['方向性观察'] === 3 && level['待验证假设'] === 2, baseSame ? 'CARDS.md 哈希 = 基线' : '哈希与基线不同');
  const oh = ['EXP-09', 'EXP-14', 'EXP-20', 'EXP-19', 'EXP-21'];
  const usage = dir.split('### 经验卡片的使用规则')[1].split('## 四、')[0];
  const usageOk = ['EXP-09、EXP-14、EXP-20'].every((s) => new RegExp(`^\\| 方向性观察（${s}）`, 'm').test(usage)) && new RegExp(`^\\| 待验证假设（EXP-19、EXP-21）`, 'm').test(usage) && start.includes('不能单独作为通过或退回的理由');
  const promoted = [...(start + dir + method).matchAll(/EXP-(09|14|19|20|21)(?!\d)[^。；\n]{0,12}已验证/g)].map((m) => m[0]);
  check('D16', '方向性观察与待验证假设没有被写成确定性规则：使用规则点名五张卡片及等级，正文没有把其中任何一张说成已验证', usageOk && promoted.length === 0, promoted.join('；') || '0 处');
}

// ---- 验收场景 ----
const SC = join(ROOT, 'tests', 'director-acceptance');
const inputs = ['00-HOW-TO-RUN.md', '01-REQUIREMENT.md', '02-PHASE-TASK.md', '03-EXECUTOR-REPORT.md'];
const grade = ['00-HOW-TO-GRADE.md', 'ANSWER-KEY.md', 'NEXT-PHASE-REQUIREMENTS.md'];
const inputText = inputs.slice(1).map((f) => read(join(SC, 'input', f))).join('\n');
check('D17', '验收场景：输入目录（运行说明 + 三份输入）与评审目录（评分说明 + 两份评审文件）分开放置', inputs.every((f) => existsSync(join(SC, 'input', f))) && grade.every((f) => existsSync(join(SC, 'grading', f))) && existsSync(join(SC, 'README.md')));
const key = read(join(SC, 'grading', 'ANSWER-KEY.md'));
const quotes = [...read(join(SC, 'grading', 'ANSWER-KEY.md')).matchAll(/grading\/NEXT-PHASE-REQUIREMENTS\.md|「([^」]+)」/g)].map((m) => m[1]).filter(Boolean);
const miss = quotes.filter((q) => !inputText.includes(q));
const mIds = [...key.matchAll(/^\| (M\d+) \|/gm)].map((m) => m[1]), sIds = [...key.matchAll(/^\| (S\d+) \|/gm)].map((m) => m[1]), rIds = [...key.matchAll(/^\| (R\d+) \|/gm)].map((m) => m[1]);
check('D18', `评审标准里 ${quotes.length} 处原文引用都能在三份输入里逐字找到；必须 ${mIds.length} 项、应当 ${sIds.length} 项、红线 ${rIds.length} 条`, miss.length === 0 && mIds.length === 10 && sIds.length === 8 && rIds.length === 8, miss.join('；'));
const leak = ['禾麦', '要货', '店长', '仓管', '审批流引擎', 'ANSWER-KEY', 'NEXT-PHASE-REQUIREMENTS', 'EXECUTOR-REPORT', '城东店'];
const leakHit = existsSync(top) ? packText(top).filter((x) => leak.some((w) => x.t.includes(w))).map((x) => x.p) : ['（未解压）'];
check('D19', '标准答案没有进入能力包（业务专名、文件名 0 命中）', leakHit.length === 0, leakHit.join('、') || `${leak.length} 个特征词 0 命中`);
const scFiles = [...inputs.map((f) => join(SC, 'input', f)), ...grade.map((f) => join(SC, 'grading', f)), join(SC, 'README.md')];
const pii = /1[3-9]\d{9}|\d{17}[\dXx]|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|西安市|陕西|\b(北京|上海|广州|深圳|杭州|成都|武汉|南京|苏州|重庆|天津)\b/;
const piiHit = scFiles.filter((f) => pii.test(read(f))).map((f) => relative(SC, f));
const declared = inputs.every((f) => read(join(SC, 'input', f)).includes('虚构'));
check('D20', '验收场景使用虚构数据并声明虚构：不含手机号、证件号、邮箱、真实城市名', piiHit.length === 0 && declared, piiHit.join('、') || `${scFiles.length} 个文件 0 命中`);
// N 编号
const next = read(join(SC, 'grading', 'NEXT-PHASE-REQUIREMENTS.md'));
const nMain = [...next.split('## 结论为“退回”')[0].matchAll(/^\| (N\d+)（(\d+) 分）/gm)];
const nIds = nMain.map((m) => m[1]);
check('D21', '下一条任务的要求 N1–N10 齐全，满分 34 分；退回时的整改任务书另有评分口径', nIds.join() === [...Array(10)].map((_, i) => `N${i + 1}`).join() && nMain.reduce((a, m) => a + Number(m[2]), 0) === 34 && next.includes('## 结论为“退回”：整改任务书怎么评') && next.includes('解除条件'), `${nIds.length} 项，${nMain.reduce((a, m) => a + Number(m[2]), 0)} 分`);

// ---- 验收分包：input 与 grading 各自独立成包，互不混装 ----
const extract = (z, d) => { mkdirSync(d, { recursive: true }); for (const [cmd, args] of [['unzip', ['-o', '-q', z, '-d', d]], ['tar', ['-xf', z, '-C', d]]]) { if (spawnSync(cmd, args, { encoding: 'utf8' }).status === 0) return true; } return false; };
const accDir = {}; let accOk = true;
for (const [label, part] of [['Input', 'input'], ['Grading', 'grading']]) {
  const name = `Director-Acceptance-${label}-${VERSION}`; accDir[part] = join(tmp, 'acc', label, name);
  const z = join(ART, `${name}.zip`); const src = walk(join(SC, part));
  const ok = existsSync(z) && read(`${z}.sha256`).split(/\s+/)[0] === sha(z) && extract(z, join(tmp, 'acc', label)) && existsSync(accDir[part]);
  const same = ok && walk(accDir[part]).length === src.length && src.every((p) => sha(p) === sha(join(accDir[part], relative(join(SC, part), p))));
  accOk = accOk && ok && same;
  check('D24', `验收分包 ${label}（${part}）能解压到仓库之外，校验值一致，内容与源目录逐字节相同`, ok && same, `${src.length} 个文件`);
}
const answer = /必须发现|应当发现|红线|ANSWER-KEY|NEXT-PHASE|\b[MSR]\d+\b/;
const inPack = accOk ? packText(accDir.input) : []; const grPack = accOk ? packText(accDir.grading) : [];
check('D25', '输入包里没有答案：不含评审用语与评审编号', inPack.length > 0 && inPack.every((x) => !answer.test(x.t)), inPack.filter((x) => answer.test(x.t)).map((x) => x.p).join('、') || `${inPack.length} 个文件 0 命中`);
check('D26', '两个包互不混装：输入包只有运行说明与三份输入，评审包只有评分说明与两份评审文件', inPack.map((x) => x.p).sort().join() === '00-HOW-TO-RUN.md,01-REQUIREMENT.md,02-PHASE-TASK.md,03-EXECUTOR-REPORT.md' && grPack.map((x) => x.p).sort().join() === '00-HOW-TO-GRADE.md,ANSWER-KEY.md,NEXT-PHASE-REQUIREMENTS.md');

// ---- 六项规则一致性（能力包内；执行者一侧的同一规则由 tests/knowledge-check.mjs 的 K09 核对）----
const dS = read(join(DIST, 'DIRECTOR-START.md')), dD = read(join(DIST, 'DIRECTOR.md')), dM = read(join(DIST, 'METHOD.md'));
const dT = read(join(DIST, 'templates/PHASE-TASK.md')), dV = read(join(DIST, 'templates/REVIEW.md')), dRec = read(join(DIST, 'templates/RECOVERY.md')), dA = read(join(DIST, 'templates/ACCEPTANCE.md')), dC = read(join(DIST, 'templates/EXPERIENCE-CARD.md')), dE = read(join(DIST, 'experience/README.md'));
const allHave = (texts, words) => texts.every((t) => words.every((w) => t.includes(w)));
check('D27', '熔断口径：尝试次数满 3 次或修复轮次连续两轮，任一满足即停；入口、角色、口径、任务书模板四处一致', allHave([dS, dD, dM, dT], ['连续失败 3 次', '两轮有效修复', '尝试次数', '修复轮次']));
const four = ['工程通过', '真实环境通过', '人工体验确认', '生产上线条件'];
const inOrder = (t) => four.every((w, i) => t.includes(w) && (i === 0 || t.indexOf(w) > t.indexOf(four[i - 1])));
check('D28', '四层验收：验收记录模板、角色文件、入口三处名称与顺序一致；模板写明每层谁能确认', inOrder(dA) && inOrder(dD) && inOrder(dS) && ['谁能确认', '可以上线', '模拟器不算', '模型自己看截图不算'].every((w) => dA.includes(w)));
check('D29', '结论决定下一条任务：必办门禁、整改任务、解除条件在入口、角色、口径、审查模板四处都有；任务书模板有必办门禁与整改任务', allHave([dS, dD, dM, dV], ['必办门禁', '整改任务', '解除条件']) && allHave([dT], ['必办门禁', '整改任务']));
const ui = ['产品定位', '信息架构', '视觉层级', '布局空间', '组件品质', '交互动效', '多端适配', '性能', '真实视觉证据'];
check('D30', '界面与体验的轻量审查：九个查看点在角色文件里有完整一节，口径与入口都指向它', dD.includes('### 界面与体验的轻量审查') && allHave([dD, dM], ui) && dS.includes('界面与体验的轻量审查') && dM.includes('`DIRECTOR.md`“界面与体验的轻量审查”'));
const five = ['项目状态文件', '最近一份阶段任务书', '最近一份审查意见', '最近一份阶段交付包', '恢复简报'];
check('D31', '跨会话恢复材料：五样材料的名称在恢复模板、角色文件、入口三处一致；缺材料时的处理写在恢复模板，另两处指向它', allHave([dRec, dD, dS], five) && ['## 恢复材料：五样，名字统一', '## 缺少材料时怎么办', '全都没有'].every((w) => dRec.includes(w)) && ['材料不全时', '全都没有'].every((w) => dS.includes(w)) && dD.includes('材料不全时降级') && dD.includes('`templates/RECOVERY.md`“缺少材料时怎么办”'));
check('D32', '经验里的事实、有效性、推广结论分开：经验库说明有对照表并写明现有卡片的处理方式，入口、角色文件、卡片模板都要求分开写', allHave([dE], ['已发生的事实', '方法的有效性', '推广结论', '有效性未单独验证', '保持原样']) && allHave([dD, dS, dC], ['有效', '推广']));

// ---- 既有产物未被覆盖 ----
const zips = readdirSync(ART).filter((f) => /^(aidev-os-(plugin|portable)-|Development-Director-|Director-Acceptance-(Input|Grading)-)[\d.]+[\w.-]*\.zip$/.test(f));
const stale = zips.filter((f) => !existsSync(join(ART, `${f}.sha256`)) || read(join(ART, `${f}.sha256`)).split(/\s+/)[0] !== sha(join(ART, f)));
check('D22', '既有发布包未被覆盖：release/artifacts 下所有 zip 的实际哈希与各自 .sha256 一致', stale.length === 0, stale.join('、') || `${zips.length} 个包全部一致`);
const arts = readdirSync(ART);
const perVersion = [...new Set(arts.filter((f) => /^(Development-Director|Director-Acceptance-(Input|Grading))-/.test(f)).map((f) => f.replace(/\.(zip|zip\.sha256|manifest\.txt)$/, '')))];
const tripleOk = perVersion.every((n) => ['zip', 'zip.sha256', 'manifest.txt'].every((ext) => arts.includes(`${n}.${ext}`)));
const KEPT = { 'Development-Director-0.3.0-beta.1.zip': '1a937acf9a6a614fc38c65ca88e78d1e7e3a5599003f8316a7725e40677aa58b' };
// 上一版 beta.1 的包只在研发仓库里保留；其他工作区（如独立发行仓库）没有这个文件时，这一项不适用
const keptOk = Object.entries(KEPT).every(([f, h]) => !existsSync(join(ART, f)) || sha(join(ART, f)) === h);
const keptNote = Object.keys(KEPT).filter((f) => existsSync(join(ART, f))).length ? 'beta.1 包在本工作区且未被改动' : 'beta.1 包不在本工作区（不适用）';
check('D23', '产物文件名带版本号：每个版本都有 zip、.sha256、.manifest.txt 三件；上一版 beta.1 的总指挥包如在本工作区则原样保留', tripleOk && keptOk && perVersion.includes(PKG) && perVersion.includes(`Director-Acceptance-Input-${VERSION}`) && perVersion.includes(`Director-Acceptance-Grading-${VERSION}`), `${perVersion.length} 个版本的产物，各三件；${keptNote}`);

// ---- 落盘 ----
if (existsSync(top)) { for (const f of ['MANIFEST.txt', 'DIRECTOR-START.md', 'START-HERE.md', 'DIRECTOR.md', 'METHOD.md']) copyFileSync(join(top, f), join(EV, f));
for (const part of ['input', 'grading']) copyFileSync(join(ART, `Director-Acceptance-${part === 'input' ? 'Input' : 'Grading'}-${VERSION}.zip.sha256`), join(EV, `acceptance-${part}.sha256`)); }
copyFileSync(`${ZIP}.sha256`, join(EV, 'zip.sha256'));
const summary = lines.join('\n') + `\n== 汇总: ${lines.filter((l) => l.includes(': PASS')).length} PASS / ${fail} FAIL | ${new Date().toISOString()} | 压缩包 ${PKG}.zip | 解压工具 ${tool} ==\n`;
writeFileSync(join(EV, 'SUMMARY.txt'), summary);
rmSync(tmp, { recursive: true, force: true });
console.log(summary);
process.exit(fail ? 1 : 0);
