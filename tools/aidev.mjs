#!/usr/bin/env node
// tools/aidev.mjs —— AI Development OS 安装器（Windows PowerShell / Git Bash / Linux / macOS 通用，Node ≥18）
// 命令：doctor | verify | install | update | rollback | uninstall | validate
// 安全承诺：不写任何明文凭据；不开启 bypassPermissions；不修改 CC Switch；安装器自身不改写 settings.json
//（marketplace 模式由 Claude Code 官方 CLI 写入它自己的键）；真实 ~/.claude 默认拒绝写入（--dry-run 为只读预览，批准前即可执行）；
// 未获批准时不对真实配置目录执行任何 claude CLI 命令（官方只读命令也会在配置目录生成状态文件；版本探测一律用临时目录）。
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, statSync, renameSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import os from 'node:os';

const PLUGIN = 'aidev-os';
const MARKET = 'aidev-marketplace';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOME = process.env.USERPROFILE || process.env.HOME || os.homedir();
// 最低版本依据 Claude Code 官方 changelog
const MIN_CC_SKILLS_DIR = '2.1.157'; // "Plugins in .claude/skills directories are now automatically loaded, no marketplace required"
const MIN_CC_PLUGIN_ZIP = '2.1.128'; // "--plugin-dir now accepts .zip plugin archives in addition to directories"
const LEGACY_DIRECT = ['aidev-bootstrap', 'aidev-workflow', 'aidev-design'];
const MARK_BEGIN = '<!-- AIDEV:BEGIN -->';
const MARK_END = '<!-- AIDEV:END -->';
const MUTATING = ['install', 'update', 'rollback', 'uninstall'];

if (Number(process.versions.node.split('.')[0]) < 18) { console.error('[aidev][ERROR] 安装器需要 Node.js ≥ 18'); process.exit(3); }

const USAGE = `用法: aidev <command> [options]
  doctor    [--json]                 环境与安装状态自检（只读）
  verify    [--plugin <dir|zip>]     包完整性 + 官方 claude plugin validate + 加载探测（只读）
  install   [--plugin <dir|zip>] [--mode skills-dir|marketplace] [--no-entry] [--dry-run]
  update    [--plugin <dir|zip>] [--no-entry] [--dry-run]
  rollback  [--dry-run]              回到上一检查点（插件 + 用户级入口块）
  uninstall [--purge] [--dry-run]    移除插件与用户级入口块；--purge 连检查点一起删
  validate  [--plugin <dir>]         官方 claude plugin validate（临时配置目录执行）
通用: --config-dir <目录>（或 CLAUDE_CONFIG_DIR）｜--allow-real-global（批准写真实 ~/.claude；--dry-run 只读预览无需批准）｜--no-probe
安全: 不写 API Key、不开 bypassPermissions、不改 CC Switch；skills-dir 模式不改 settings.json`;

// ---------- 参数（命令与选项可任意顺序） ----------
const argv = process.argv.slice(2);
function flag(name) {
  const i = argv.indexOf(name);
  if (i < 0) return undefined;
  const v = argv.splice(i, 2)[1];
  if (v === undefined || String(v).startsWith('--')) { console.error(`[aidev][ERROR] ${name} 需要一个值\n\n${USAGE}`); process.exit(1); }
  return v;
}
const OPT = { plugin: flag('--plugin'), configDir: flag('--config-dir'), mode: String(flag('--mode') || 'skills-dir') };
const cmd = argv[0];
const BOOL_FLAGS = ['--dry-run', '--allow-real-global', '--purge', '--no-entry', '--json', '--no-probe'];
const has = (name) => { const i = argv.indexOf(name); if (i >= 0) argv.splice(i, 1); return i >= 0; };
const DRY = has('--dry-run');
const ALLOW_REAL = has('--allow-real-global') || process.env.AIDEV_ALLOW_REAL_GLOBAL === '1';
const PURGE = has('--purge');
const NO_ENTRY = has('--no-entry');
const JSON_OUT = has('--json');
const NO_PROBE = has('--no-probe');
const unknown = argv.slice(1);
if (unknown.length) { console.error(`[aidev][ERROR] 未知参数：${unknown.join(' ')}\n\n${USAGE}`); process.exit(1); }

// ---------- 基础工具 ----------
const log = (m) => console.log(`[aidev] ${m}`);
const warn = (m) => console.warn(`[aidev][WARN] ${m}`);
const die = (m, c = 1) => { console.error(`[aidev][ERROR] ${m}`); process.exit(c); };
const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const str = (b) => (b == null ? '' : Buffer.isBuffer(b) ? b.toString('utf8') : String(b));
const tailOut = (e) => [str(e.stdout), str(e.stderr)].filter(Boolean).join('\n').split('\n').filter(Boolean).slice(-3).join('\n');
const now = () => new Date().toISOString();

// 绝对路径免 shell 直执行；Windows 下 PATH 命令用单字符串（避免 args+shell 混用告警）
function sh(bin, a, opts = {}) {
  if (process.platform !== 'win32' || /^[A-Za-z]:[\\/]/.test(bin)) return execFileSync(bin, a, { stdio: 'pipe', maxBuffer: 64 * 1024 * 1024, ...opts });
  const line = [bin, ...a].map((x) => (/[\s"^&|<>]/.test(x) ? `"${String(x).replace(/"/g, '""')}"` : x)).join(' ');
  return execFileSync(line, { stdio: 'pipe', maxBuffer: 64 * 1024 * 1024, shell: true, ...opts });
}

const tmpDirs = [];
process.on('exit', () => { for (const d of tmpDirs) rmSync(d, { recursive: true, force: true }); });
function tempDir(tag) { const d = join(os.tmpdir(), `aidev-${tag}-${process.pid}-${Date.now()}`); mkdirSync(d, { recursive: true }); tmpDirs.push(d); return d; }

function parseVersion(s) { const m = String(s || '').match(/(\d+)\.(\d+)\.(\d+)/); return m ? m.slice(1).map(Number) : null; }
function cmpVersion(a, b) { a = a || [0]; b = b || [0]; for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] - b[i]; } return 0; }
const atLeast = (v, min) => Boolean(v) && cmpVersion(v, parseVersion(min)) >= 0;
const fmtVer = (v) => (v ? v.join('.') : '未知');

// 版本探测一律以临时配置目录执行：官方 CLI 的只读命令也可能在配置目录生成状态文件，
// 所以未获批准时安装器绝不以真实配置目录运行任何 claude 命令（含 --version）。结果缓存，每次运行至多探测一轮。
let CLI_CACHE = null;
function findClaudeCli() {
  if (CLI_CACHE) return CLI_CACHE;
  const verEnv = () => cliEnv(tempDir('version'));
  try { const raw = str(sh('claude', ['--version'], { env: verEnv() })).trim(); CLI_CACHE = { bin: 'claude', version: parseVersion(raw), where: 'PATH' }; return CLI_CACHE; } catch { /* 继续 */ }
  const cands = process.platform === 'win32'
    ? [join(HOME, '.local', 'bin', 'claude.exe'), join(HOME, 'AppData', 'Local', 'Programs', 'claude', 'claude.exe')]
    : ['/usr/local/bin/claude', '/opt/homebrew/bin/claude', join(HOME, '.local', 'bin', 'claude')];
  for (const c of cands) {
    try { if (existsSync(c)) { const raw = str(sh(c, ['--version'], { env: verEnv() })).trim(); CLI_CACHE = { bin: c, version: parseVersion(raw), where: c }; return CLI_CACHE; } } catch { /* 下一候选 */ }
  }
  if (process.platform === 'win32') {
    // VS Code 扩展内置 CLI（未单独安装 CLI 时的来源；版本取自扩展目录名，不运行二进制）
    const extRoot = join(HOME, '.vscode', 'extensions');
    const list = existsSync(extRoot) ? readdirSync(extRoot).filter((d) => /^anthropic\.claude-code-\d/.test(d)) : [];
    list.sort((a, b) => cmpVersion(parseVersion(a), parseVersion(b)));
    for (const ext of list.reverse()) {
      const p = join(extRoot, ext, 'resources', 'native-binary', 'claude.exe');
      if (existsSync(p)) { CLI_CACHE = { bin: p, version: parseVersion(ext), where: `VS Code 扩展内置：${p}` }; return CLI_CACHE; }
    }
  }
  CLI_CACHE = { bin: null, version: null, where: null };
  return CLI_CACHE;
}

// ---------- 配置目录 ----------
function resolveConfigDir() {
  const explicit = OPT.configDir || process.env.CLAUDE_CONFIG_DIR;
  const dir = resolve(explicit || join(HOME, '.claude'));
  const norm = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  const isReal = norm(dir) === norm(resolve(join(HOME, '.claude')));
  // dry-run 为纯只读预览（不写文件、不对目标配置目录执行 claude CLI 命令）：批准前即可针对真实配置目录核对变更清单
  if (isReal && !ALLOW_REAL && MUTATING.includes(cmd) && !DRY) {
    die(`目标为真实用户级配置目录（${dir}）。写入需专项批准：确认后加 --allow-real-global（或环境变量 AIDEV_ALLOW_REAL_GLOBAL=1）；批准前可用 --dry-run 只读预览变更清单。隔离测试请用 --config-dir <目录>。`, 2);
  }
  return { dir, isReal };
}
const REC = (cfg) => join(cfg, 'aidev-os.json');
const BAK = (cfg) => join(cfg, 'aidev-os-backup');
const DEST = (cfg) => join(cfg, 'skills', PLUGIN);
const ENTRY = (cfg) => join(cfg, 'CLAUDE.md');

// ---------- 目录与文件 ----------
function walkFiles(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walkFiles(p, out); else out.push(p); }
  return out;
}
const countFiles = (d) => walkFiles(d).length;
function dirHash(dir) { return createHash('sha256').update(walkFiles(dir).sort().map((p) => `${p.slice(dir.length)}\0${sha256(p)}`).join('\n')).digest('hex'); }
const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
function pluginMeta(dir) {
  const mf = join(dir, '.claude-plugin', 'plugin.json');
  const j = readJson(mf);
  if (!j || typeof j !== 'object') return null;
  const vf = join(dir, 'VERSION');
  const ver = existsSync(vf) ? readFileSync(vf, 'utf8').trim() : j.version;
  return { name: j.name, version: ver, manifestVersion: j.version, dir, consistent: j.name === PLUGIN && Boolean(ver) && (!j.version || j.version === ver) };
}
function needPluginMeta(dir, what = '插件源') {
  const m = pluginMeta(dir);
  if (!m) die(`不是有效的插件目录（缺 .claude-plugin/plugin.json）：${dir}`, 3);
  if (!m.consistent) die(`${what}自检失败：名称=${m.name}，plugin.json 版本=${m.manifestVersion}，VERSION=${m.version}。请重新构建。`, 3);
  return m;
}

// ---------- 安装源定位（便携包 / 框架仓库 / 显式目录或 zip） ----------
function extractZip(zip) {
  const out = tempDir('extract');
  try {
    if (process.platform === 'win32') execFileSync('C:\\Windows\\System32\\tar.exe', ['-x', '-f', resolve(zip), '-C', out], { stdio: 'pipe' });
    else execFileSync('unzip', ['-q', resolve(zip), '-d', out], { stdio: 'pipe' });
  } catch { die('zip 解压失败：系统缺少 bsdtar/unzip。请手动解压后用 --plugin <插件目录>。', 3); }
  if (existsSync(join(out, '.claude-plugin', 'plugin.json'))) return out;
  const inner = readdirSync(out).map((n) => join(out, n)).filter((p) => statSync(p).isDirectory() && existsSync(join(p, '.claude-plugin', 'plugin.json')));
  if (inner.length === 1) return inner[0];
  die('zip 内未找到插件根（.claude-plugin/plugin.json）。完整迁移包（aidev-os-portable）请先解压，再运行其中的 install.ps1 / install.sh。', 3);
}
function findPluginSrc(explicit) {
  const raw = explicit !== undefined ? explicit : process.env.AIDEV_PLUGIN;
  if (raw !== undefined && raw !== true) {
    if (!existsSync(resolve(String(raw)))) die(`插件源不存在：${raw}`, 3);
    return String(raw).endsWith('.zip') ? extractZip(resolve(String(raw))) : resolve(String(raw));
  }
  for (const c of [join(ROOT, 'plugins', PLUGIN), join(ROOT, PLUGIN), join(ROOT, 'dist', PLUGIN)]) {
    if (existsSync(join(c, '.claude-plugin', 'plugin.json'))) return c;
  }
  return null;
}
function resolvePluginSrc(explicit) {
  const s = findPluginSrc(explicit);
  if (!s) die('未找到插件源。框架仓库内请先运行 node release/build-plugin.mjs；或用 --plugin <插件目录|aidev-os-plugin-*.zip> 指定。', 3);
  return s;
}
const isLocalMarket = (m) => existsSync(join(m, '.claude-plugin', 'marketplace.json'));
const isRemoteSpec = (s) => /^(https?:\/\/|ssh:\/\/|git@)/.test(s) || /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(#.*)?$/.test(s);
function resolveMarketplace(explicit) {
  const raw = explicit !== undefined ? explicit : process.env.AIDEV_MARKETPLACE;
  if (raw !== undefined && raw !== true) {
    if (String(raw).endsWith('.zip')) die('完整迁移包请先解压，再对其根目录使用 --mode marketplace。', 3);
    return isRemoteSpec(String(raw)) ? String(raw) : resolve(String(raw));
  }
  if (isLocalMarket(ROOT)) return ROOT;
  if (isLocalMarket(join(ROOT, 'dist', 'marketplace'))) return join(ROOT, 'dist', 'marketplace');
  die('未找到市场目录。请用 --plugin <市场目录|owner/repo|仓库URL> 指定。', 3);
}

// ---------- 包完整性（便携包 checksums.sha256） ----------
function verifyChecksums(root) {
  const f = join(root, 'checksums.sha256');
  if (!existsSync(f)) return null;
  const problems = []; let checked = 0;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const m = line.match(/^([0-9a-f]{64})\s+\*?(.+?)\s*$/);
    if (!m) { problems.push(`格式错误：${line}`); continue; }
    const p = join(root, m[2]);
    if (!existsSync(p)) { problems.push(`缺失：${m[2]}`); continue; }
    if (sha256(p) !== m[1]) problems.push(`校验不一致：${m[2]}`);
    checked++;
  }
  return { checked, problems };
}
function guardPackageIntegrity(action) {
  const v = verifyChecksums(ROOT);
  if (v && v.problems.length) die(`安装包完整性校验失败（${v.problems.length} 项），拒绝${action}。请重新获取完整迁移包并核对 .sha256。\n  ${v.problems.slice(0, 5).join('\n  ')}`, 7);
}

// ---------- 安装审计：同名插件的所有安装形态 ----------
function auditInstalls(cfg) {
  const r = { skillsDir: null, marketplace: [], legacyDirect: [], enabledKeys: [], knownMarket: false, settingsExists: existsSync(join(cfg, 'settings.json')) };
  const sd = pluginMeta(join(cfg, 'skills', PLUGIN));
  if (sd) r.skillsDir = sd;
  const ip = readJson(join(cfg, 'plugins', 'installed_plugins.json'));
  for (const [k, v] of Object.entries((ip && ip.plugins) || {})) {
    if (k.split('@')[0] !== PLUGIN) continue;
    for (const e of Array.isArray(v) ? v : [v]) r.marketplace.push({ key: k, scope: e.scope, version: e.version, installPath: e.installPath, onDisk: e.installPath ? existsSync(e.installPath) : true });
  }
  for (const s of LEGACY_DIRECT) if (existsSync(join(cfg, 'skills', s, 'SKILL.md'))) r.legacyDirect.push(s);
  const st = readJson(join(cfg, 'settings.json'));
  if (st) { r.enabledKeys = Object.keys(st.enabledPlugins || {}).filter((k) => k.split('@')[0] === PLUGIN); r.knownMarket = Boolean(st.extraKnownMarketplaces && st.extraKnownMarketplaces[MARKET]); }
  return r;
}
function guardConflicts(mode, audit) {
  const errs = [];
  if (audit.legacyDirect.length) errs.push(`检测到 P1 直装技能（${audit.legacyDirect.join(', ')}）：与插件能力重复，两套同时加载会重复触发。请先在框架仓库运行 deploy/rollback.sh 移除直装版（或删除 <配置目录>/skills/${audit.legacyDirect.join(', ')}）后再安装。`);
  if (mode === 'skills-dir') {
    for (const m of audit.marketplace) errs.push(`已通过 marketplace 安装 ${m.key}（v${m.version}）：同名插件不得并存两份——Claude Code 只加载一份（marketplace 优先，skills-dir 显示 Not loaded），实际生效版本会不可辨。请先 uninstall。`);
  } else if (audit.skillsDir) {
    errs.push(`已以 skills-dir 方式安装 v${audit.skillsDir.version}：同名插件不得并存两份（Claude Code 只加载 marketplace 一份，skills-dir 被遮蔽）。请先 uninstall。`);
  }
  if (errs.length) die(errs.join('\n'), 5);
}

// ---------- 用户级 CLAUDE.md 入口（AIDEV 标记块：只增删自己的块，不触碰用户规则） ----------
function entryTemplate(pluginDir, version) {
  const f = join(pluginDir, 'global', 'USER-ENTRY.md');
  if (!existsSync(f)) die(`插件缺少入口模板 global/USER-ENTRY.md：${pluginDir}（请重新构建，或加 --no-entry 跳过入口）`, 3);
  return readFileSync(f, 'utf8').replaceAll('{{AIDEV_VERSION}}', version).trim();
}
const wrapBlock = (body) => `${MARK_BEGIN}\n${body}\n${MARK_END}`;
function splitEntry(text) {
  const b = text.indexOf(MARK_BEGIN), e = text.indexOf(MARK_END);
  if (b < 0 && e < 0) return { before: text, block: null, after: '' };
  if (b < 0 || e < b || text.indexOf(MARK_BEGIN, b + MARK_BEGIN.length) >= 0 || text.indexOf(MARK_END, e + MARK_END.length) >= 0) return { corrupt: true };
  return { before: text.slice(0, b), block: text.slice(b, e + MARK_END.length), after: text.slice(e + MARK_END.length) };
}
function entryUpsert(text, body) {
  const blk = wrapBlock(body);
  if (text === null) return `${blk}\n`;
  const s = splitEntry(text);
  if (s.corrupt) die('用户级 CLAUDE.md 中的 AIDEV 标记块不配对（BEGIN/END 缺失或重复）。安装器不猜测修改，请手工检查后重试。', 4);
  if (s.block !== null) return s.before + blk + s.after;
  return text + (text.length === 0 || text.endsWith('\n') ? '' : '\n') + '\n' + blk + '\n';
}
function entryInfo(text) {
  if (text === null) return { exists: false };
  const s = splitEntry(text);
  if (s.corrupt) return { exists: true, corrupt: true };
  const m = s.block && s.block.match(/aidev-os v([\w.\-]+)/);
  return { exists: true, block: s.block, version: m ? m[1] : null, userLines: (s.before + s.after).split('\n').filter((l) => l.trim()).length };
}
const readEntry = (cfg) => (existsSync(ENTRY(cfg)) ? readFileSync(ENTRY(cfg), 'utf8') : null);
function writeEntry(cfg, text) { mkdirSync(dirname(ENTRY(cfg)), { recursive: true }); writeFileSync(ENTRY(cfg), text); }
function entrySet(cfg, body) {
  const cur = readEntry(cfg); const next = entryUpsert(cur, body);
  if (next === cur) return 'unchanged';
  writeEntry(cfg, next);
  return cur === null ? 'created' : entryInfo(cur).block === null ? 'appended' : 'replaced';
}
function entryRemove(cfg) {
  const cur = readEntry(cfg);
  if (cur === null) return 'absent';
  const s = splitEntry(cur);
  if (s.corrupt) die('用户级 CLAUDE.md 中的 AIDEV 标记块不配对，未做修改。请手工检查。', 4);
  if (s.block === null) return 'absent';
  const rest = s.before + s.after;
  if (rest.trim() === '') { rmSync(ENTRY(cfg)); return 'file-removed'; }
  writeEntry(cfg, rest); return 'removed';
}
// 任何写入之前先确认入口块可安全编辑（损坏时零写入退出）
function guardEntryEditable(cfg) {
  const cur = readEntry(cfg);
  if (cur !== null && splitEntry(cur).corrupt) die('用户级 CLAUDE.md 中的 AIDEV 标记块不配对（BEGIN/END 缺失或重复）。安装器不猜测修改，请手工检查后重试。未做任何写入。', 4);
}
function entryRestore(cfg, snapshot) { // 块级还原：只动 AIDEV 块，保留用户在块外的后续修改
  if (!snapshot || !entryInfo(snapshot).block) return entryRemove(cfg);
  const cur = readEntry(cfg); const cs = cur === null ? { before: '', after: '' } : splitEntry(cur);
  if (cs.corrupt) die('用户级 CLAUDE.md 中的 AIDEV 标记块不配对，未做修改。请手工检查。', 4);
  const next = cs.before + entryInfo(snapshot).block + cs.after;
  if (next !== cur) writeEntry(cfg, next);
  return 'restored';
}
function entryPlanLine(cfg, body, verb = '合并') {
  if (body === null) return '用户级入口：跳过（--no-entry）';
  const cur = readEntry(cfg);
  if (cur === null) return `将新建：用户级入口 ${ENTRY(cfg)}（仅含 AIDEV 标记块）`;
  const info = entryInfo(cur);
  if (info.block === wrapBlock(body)) return '用户级入口：已是最新（跳过）';
  return info.block === null ? `将${verb}：AIDEV 标记块 → ${ENTRY(cfg)}（你的现有规则原样保留）` : `将更新：${ENTRY(cfg)} 中的 AIDEV 标记块（块外内容不动）`;
}

// ---------- 安装记录与检查点（每次变更前对“变更前状态”做快照，rollback 据此还原） ----------
const readRecord = (cfg) => readJson(REC(cfg));
const writeRecord = (cfg, rec) => writeFileSync(REC(cfg), JSON.stringify(rec, null, 2) + '\n');
function makeCheckpoint(cfg, action, fromVersion, toVersion) {
  const root = BAK(cfg); mkdirSync(root, { recursive: true });
  const stamp = now().replace(/[:.]/g, '-');
  let dir = join(root, `${stamp}-${action}`);
  for (let i = 2; existsSync(dir); i++) dir = join(root, `${stamp}-${action}-${i}`);
  mkdirSync(dir);
  if (existsSync(DEST(cfg))) cpSync(DEST(cfg), join(dir, PLUGIN), { recursive: true });
  const e = readEntry(cfg);
  if (e !== null) writeFileSync(join(dir, 'CLAUDE.md'), e); else writeFileSync(join(dir, 'CLAUDE.md.absent'), '');
  if (existsSync(REC(cfg))) cpSync(REC(cfg), join(dir, 'record.json'));
  writeFileSync(join(dir, 'checkpoint.json'), JSON.stringify({ action, at: now(), fromVersion: fromVersion ?? null, toVersion: toVersion ?? null }, null, 2) + '\n');
  return dir;
}
function listCheckpoints(cfg) {
  const b = BAK(cfg);
  if (!existsSync(b)) return [];
  return readdirSync(b).filter((n) => existsSync(join(b, n, 'checkpoint.json'))).sort().reverse();
}
function replaceDir(src, dest, restoreFrom) {
  mkdirSync(dirname(dest), { recursive: true });
  // 清理此前异常中断遗留的 staging 目录
  for (const n of readdirSync(dirname(dest))) if (n.startsWith(`.${basename(dest)}.staging-`)) rmSync(join(dirname(dest), n), { recursive: true, force: true });
  const stage = join(dirname(dest), `.${basename(dest)}.staging-${process.pid}`);
  cpSync(src, stage, { recursive: true });
  const hadOld = existsSync(dest);
  try {
    if (hadOld) rmSync(dest, { recursive: true, force: true });
    renameSync(stage, dest);
  } catch (e) {
    rmSync(stage, { recursive: true, force: true });
    if (hadOld && restoreFrom && existsSync(join(restoreFrom, PLUGIN))) { try { cpSync(join(restoreFrom, PLUGIN), dest, { recursive: true }); } catch { /* 自动还原失败：变更前状态仍在检查点，可执行 rollback */ } }
    die(`替换插件目录失败：${e.message}。变更前状态在检查点 ${restoreFrom}，可执行 rollback。`, 8);
  }
}
function removePluginDir(cfg) {
  rmSync(DEST(cfg), { recursive: true, force: true });
  try { if (readdirSync(join(cfg, 'skills')).length === 0) rmSync(join(cfg, 'skills'), { recursive: true, force: true }); } catch { /* skills 目录非空或不存在：保留 */ }
}
// dry-run 结束语：纯只读；针对真实配置目录时同样只是预览
function dryEnd(cfg) { log(`（dry-run：只读预览，未写入任何文件${CFG.isReal && cfg === CFG.dir ? '；真实配置目录未改动，未对其执行任何 claude CLI 命令。正式执行需专项批准：--allow-real-global' : ''}）`); }

// ---------- 官方 CLI（只读探测 + marketplace 模式） ----------
// 注意：官方 CLI 连只读命令都会在配置目录生成 .claude.json 等状态文件，故真实配置目录未经批准不执行任何命令。
function cliEnv(cfg) { return { ...process.env, CLAUDE_CONFIG_DIR: cfg }; }
function probeSkillsDir(cfg) {
  if (NO_PROBE) return { state: 'skipped', note: '已跳过（--no-probe）' };
  const cli = findClaudeCli();
  if (!cli.bin) return { state: 'skipped', note: '未找到 claude CLI，无法探测' };
  let out;
  try { out = str(sh(cli.bin, ['plugin', 'list'], { env: cliEnv(cfg) })); }
  catch (e) { return { state: 'skipped', note: `探测命令失败：${tailOut(e)}` }; }
  const lines = out.split('\n'); const i = lines.findIndex((l) => l.includes(`${PLUGIN}@skills-dir`));
  if (i < 0) return { state: 'fail', note: '官方 CLI 未列出 aidev-os@skills-dir（Claude Code 版本过低或被管理策略限制）' };
  if (/Not loaded/i.test(lines[i])) return { state: 'fail', note: lines[i].replace(/^.*?aidev-os@skills-dir:?\s*/, '').trim() };
  const status = lines.slice(i, i + 8).map((l) => l.match(/^\s*Status:\s*(.+)$/)).find(Boolean);
  if (!status || !/loaded/i.test(status[1])) return { state: 'fail', note: `状态异常：${status ? status[1] : '未找到 Status 行'}` };
  return { state: 'ok', note: status[1].trim() };
}
const reportProbe = (p, cfg) => (p.state === 'ok' ? log(`官方加载探测：aidev-os@skills-dir ${p.note}`) : p.state === 'skipped' ? warn(`官方加载探测${p.note}`) : warn(`官方加载探测未通过：${p.note}\n[aidev][WARN] 处理：确认 Claude Code ≥ ${MIN_CC_SKILLS_DIR}（claude --version）且未被管理策略限制；临时替代 claude --plugin-dir "${cfg ? DEST(cfg) : '<插件目录>'}"`));
// optional=true：失败时返回 null 而不退出（用于“已不存在也无妨”的官方命令）；hint：失败时追加的状态说明
function official(cfg, a, optional = false, hint = '') {
  const cli = findClaudeCli();
  if (!cli.bin) { if (optional) return null; die('marketplace 模式需要 claude CLI，未找到。请安装 Claude Code，或改用默认 skills-dir 模式。', 3); }
  log(`claude ${a.map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(' ')}`);
  try {
    const out = str(sh(cli.bin, a, { env: cliEnv(cfg) })).trim();
    if (out) console.log(out.split('\n').slice(-2).map((l) => `        ${l.trim()}`).join('\n'));
    return out;
  } catch (e) { if (optional) { warn(`官方命令未成功（忽略）：${tailOut(e).split('\n').pop()}`); return null; } die(`官方命令失败：claude ${a.join(' ')}\n${tailOut(e)}${hint ? `\n${hint}` : ''}`, 9); }
}
const CC_SWITCH_NOTE = '检测到 CC Switch：本安装器不读取、不修改它。若 CC Switch 的技能同步以镜像方式改写 ~/.claude/skills，可能移除 aidev-os 目录——切换供应商或同步技能后请运行 doctor 确认；缺失时重新 install 即可（幂等，已有检查点不受影响）。';
function afterChange(cfg, meta, ck, verb) {
  log(`完成：aidev-os v${meta.version} 已${verb}（变更前状态保存在检查点 ${ck}）。`);
  if (!NO_ENTRY) log('用户级入口已合并（仅 AIDEV 标记块）；settings.json、CC Switch、其他 skills 均未修改。');
  if (existsSync(join(HOME, '.cc-switch'))) warn(CC_SWITCH_NOTE);
  reportProbe(probeSkillsDir(cfg), cfg);
  log('新会话自动加载（已开启的会话需重启或 /reload-plugins）。验证：新会话发送一条研发需求，或执行 /aidev-os:bootstrap。');
}

// ---------- doctor ----------
function doctor() {
  const { dir, isReal } = CFG;
  const cli = findClaudeCli(); const audit = auditInstalls(dir); const rec = readRecord(dir);
  const entry = entryInfo(readEntry(dir)); const pkg = verifyChecksums(ROOT);
  const srcRaw = findPluginSrc(OPT.plugin); const src = srcRaw ? pluginMeta(srcRaw) : null;
  const compatible = atLeast(cli.version, MIN_CC_SKILLS_DIR);
  if (JSON_OUT) {
    console.log(JSON.stringify({
      os: `${os.platform()} ${os.release()} ${os.arch()}`, node: process.version, configDir: dir, isRealUserConfig: isReal,
      claudeCode: cli.bin ? { version: fmtVer(cli.version), location: cli.where, minForSkillsDir: MIN_CC_SKILLS_DIR, compatible } : null,
      skillsDir: audit.skillsDir ? { version: audit.skillsDir.version, path: DEST(dir), consistent: audit.skillsDir.consistent } : null,
      marketplace: audit.marketplace, legacyDirect: audit.legacyDirect,
      settings: { exists: audit.settingsExists, enabledKeys: audit.enabledKeys, hasMarketplace: audit.knownMarket },
      record: rec ? { version: rec.version, mode: rec.mode, installedAt: rec.installedAt, updatedAt: rec.updatedAt } : null,
      contentMatchesRecord: Boolean(rec && audit.skillsDir && rec.contentHash === dirHash(DEST(dir))),
      entry: { file: ENTRY(dir), exists: entry.exists, corrupt: Boolean(entry.corrupt), blockVersion: entry.version ?? null, userLines: entry.userLines ?? 0 },
      package: { root: ROOT, portable: Boolean(pkg), checksums: pkg ? { checked: pkg.checked, problems: pkg.problems } : null },
      source: src ? { version: src.version, dir: src.dir, consistent: src.consistent } : null,
      checkpoints: listCheckpoints(dir).length,
      env: { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR || null, CLAUDE_CODE_SUBAGENT_MODEL: process.env.CLAUDE_CODE_SUBAGENT_MODEL ? '(已设置)' : null, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY ? '(已设置,不读取值)' : null },
      ccSwitchPresent: existsSync(join(HOME, '.cc-switch')),
    }, null, 2));
    return;
  }
  log(`OS            : ${os.platform()} ${os.release()} ${os.arch()}`); log(`Node          : ${process.version}`);
  log(`配置目录       : ${dir}${isReal ? '（真实用户级配置）' : '（隔离目录）'}${existsSync(dir) ? '' : '（不存在）'}`);
  if (cli.bin) {
    log(`Claude Code   : ${fmtVer(cli.version)} @ ${cli.where}`);
    if (compatible) log(`兼容性         : ✔ 满足最低版本 ${MIN_CC_SKILLS_DIR}（skills-dir 插件自动加载；依据官方 changelog）`);
    else warn(`兼容性         : ✘ 低于 ${MIN_CC_SKILLS_DIR}，skills-dir 插件不会自动加载 → 升级 Claude Code；临时替代 claude --plugin-dir <插件目录>`);
  } else warn(`Claude Code   : 未找到（可复制插件文件，但需 Claude Code ≥ ${MIN_CC_SKILLS_DIR} 才能加载）`);
  log(`skills-dir    : ${audit.skillsDir ? `aidev-os v${audit.skillsDir.version}${audit.skillsDir.consistent ? '' : '（清单与 VERSION 不一致）'}` : '未安装'}`);
  log(`marketplace   : ${audit.marketplace.length ? audit.marketplace.map((m) => `${m.key} v${m.version}（${m.scope}${m.onDisk ? '' : '，文件缺失'}）`).join('；') : '无'}`);
  log(`P1 直装技能    : ${audit.legacyDirect.length ? audit.legacyDirect.join(', ') + '（与插件重复，安装前需移除）' : '无'}`);
  log(`settings.json : ${audit.settingsExists ? `存在； aidev 相关官方键 ${audit.enabledKeys.length ? audit.enabledKeys.join(', ') : '无'}${audit.knownMarket ? `；含市场声明 ${MARKET}` : ''}（安装器不改写）` : '不存在（skills-dir 模式不会创建）'}`);
  log(`安装记录       : ${rec ? `v${rec.version}（${rec.mode}，${rec.installedAt}）` : '无'}`);
  if (audit.skillsDir && rec) log(`内容一致性     : ${rec.contentHash === dirHash(DEST(dir)) ? '✔ 安装内容与记录一致' : '✘ 与记录不一致（文件被改动或版本漂移），运行 update 修复'}`);
  log(`用户级入口     : ${!entry.exists ? 'CLAUDE.md 不存在' : entry.corrupt ? 'CLAUDE.md 的 AIDEV 标记块损坏，需手工检查' : `CLAUDE.md 存在（块外用户规则 ${entry.userLines} 行）· AIDEV 块 ${entry.block ? 'v' + entry.version : '未安装'}`}`);
  log(`安装包         : ${pkg ? (pkg.problems.length ? `便携包，校验 ✘ ${pkg.problems.length} 项不一致` : `便携包，校验 ✔ ${pkg.checked} 文件一致`) : '框架仓库（无校验文件）'}`);
  if (src) log(`插件源         : v${src.version} @ ${src.dir}${src.consistent ? '' : '（清单与 VERSION 不一致）'}`);
  log(`检查点         : ${listCheckpoints(dir).length} 个（${BAK(dir)}）`);
  if (rec && !audit.skillsDir) warn(`注意           : 有安装记录（v${rec.version}，${rec.mode}）但 skills-dir 插件目录缺失${audit.marketplace.length ? '（当前为 marketplace 安装，属正常）' : '——可能被其他工具清理或手工删除。重新 install 可恢复；不再使用则 uninstall 清理记录与入口块'}。`);
  if (entry.block && !audit.skillsDir && !audit.marketplace.length) warn('注意           : 用户级 CLAUDE.md 仍有 AIDEV 入口块，但插件未安装——块中引用的 /aidev-os:* 技能不可用。重新 install，或 uninstall 清理入口块。');
  const env = [process.env.CLAUDE_CONFIG_DIR && 'CLAUDE_CONFIG_DIR', process.env.CLAUDE_CODE_SUBAGENT_MODEL && 'CLAUDE_CODE_SUBAGENT_MODEL', process.env.ANTHROPIC_API_KEY && 'ANTHROPIC_API_KEY(已设置,不读取值)'].filter(Boolean);
  log(`环境变量       : ${env.join(', ') || '无相关环境变量'}`);
  log(`CC Switch     : ${existsSync(join(HOME, '.cc-switch')) ? '存在（安装器不读取、不修改；其技能同步若写同一 skills 目录，见 INSTALL-WINDOWS.md 的“与 CC Switch 共存”）' : '未检测到'}`);
  if (audit.skillsDir) {
    if (isReal && !ALLOW_REAL) log('官方加载探测   : 跳过（真实配置目录未经批准不执行 claude CLI 命令；加 --allow-real-global 后可探测）');
    else reportProbe(probeSkillsDir(dir), dir);
  }
}

// ---------- verify / validate（只读；未经批准时官方命令一律在临时配置目录执行） ----------
function verify() {
  const { dir, isReal } = CFG; let bad = false;
  const pkg = verifyChecksums(ROOT);
  if (pkg) { if (pkg.problems.length) { bad = true; warn(`包完整性：✘ ${pkg.problems.length} 项问题\n  ${pkg.problems.slice(0, 8).join('\n  ')}`); } else log(`包完整性：✔ ${pkg.checked} 文件与 checksums.sha256 一致`); }
  else log('包完整性：无 checksums.sha256（框架仓库内运行，跳过）');
  const src = resolvePluginSrc(OPT.plugin); const meta = needPluginMeta(src, '插件源');
  log(`插件清单：✔ v${meta.version}，${countFiles(src)} 文件（${src}）`);
  const cli = findClaudeCli();
  if (cli.bin) {
    try { str(sh(cli.bin, ['plugin', 'validate', src], { env: cliEnv(tempDir('validate')) })); log('官方校验  ：✔ claude plugin validate 通过'); }
    catch (e) { bad = true; warn(`官方校验  ：✘ ${tailOut(e)}`); }
  } else warn('官方校验  ：未找到 claude CLI，跳过');
  if (cli.bin && !atLeast(cli.version, MIN_CC_SKILLS_DIR)) { bad = true; warn(`兼容性    ：✘ Claude Code ${fmtVer(cli.version)} 低于 ${MIN_CC_SKILLS_DIR}，skills-dir 插件不会自动加载`); }
  const audit = auditInstalls(dir);
  if (audit.marketplace.length && audit.skillsDir) { bad = true; warn('安装状态  ：✘ skills-dir 与 marketplace 两份同名插件并存（只有 marketplace 一份生效），请 uninstall 其中一份'); }
  if (audit.skillsDir) {
    if (isReal && !ALLOW_REAL) log('加载探测  ：跳过（真实配置目录未经批准不执行 claude CLI 命令；加 --allow-real-global 后可探测）');
    else { const p = probeSkillsDir(dir); reportProbe(p, dir); if (p.state === 'fail') bad = true; }
  } else log('加载探测  ：当前配置目录未以 skills-dir 安装（跳过）');
  if (bad) process.exit(10);
}

// ---------- install / update（skills-dir：默认路径） ----------
function installSkillsDir() {
  const { dir: cfg } = CFG;
  const src = resolvePluginSrc(OPT.plugin); const meta = needPluginMeta(src);
  guardPackageIntegrity('安装');
  guardEntryEditable(cfg);
  const audit = auditInstalls(cfg); guardConflicts('skills-dir', audit);
  const dest = DEST(cfg); const body = NO_ENTRY ? null : entryTemplate(src, meta.version);
  log(`源            : v${meta.version}，${countFiles(src)} 文件（${src}）`); log(`目标          : ${dest}`); log(`方式          : skills-dir 插件（复制即每会话自动加载，不改 settings.json）`);
  if (audit.skillsDir) {
    const cur = audit.skillsDir;
    if (cur.version !== meta.version || dirHash(dest) !== dirHash(src)) die(`已安装 v${cur.version}，源为 v${meta.version}（内容不同）。替换或升级请用 update；安装器不静默覆盖。`, 6);
    const line = entryPlanLine(cfg, body); log(line);
    if (/跳过|已是最新/.test(line)) { log('同版本同内容已安装（幂等），无需操作。'); return; }
    log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-entry/（变更前的入口文件快照）`); log(`将更新       : 安装记录 ${REC(cfg)}`);
    if (DRY) return dryEnd(cfg);
    const rec0 = readRecord(cfg) || { plugin: PLUGIN, version: cur.version, mode: 'skills-dir', installedAt: now(), checkpoints: [] };
    const ck = makeCheckpoint(cfg, 'entry', cur.version, cur.version);
    entrySet(cfg, body);
    writeRecord(cfg, { ...rec0, entry: { file: 'CLAUDE.md', version: meta.version }, updatedAt: now(), checkpoints: [...(rec0.checkpoints || []), ck] });
    afterChange(cfg, meta, ck, '补齐入口'); return;
  }
  log(`将新增       : ${countFiles(src)} 文件 → ${dest}`); log(`将新增       : 安装记录 ${REC(cfg)}`); log(entryPlanLine(cfg, body));
  log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-install/（变更前状态快照，rollback 依据）`);
  log('不修改       : settings.json、CC Switch、plugins/、其他 skills');
  if (DRY) return dryEnd(cfg);
  const ck = makeCheckpoint(cfg, 'install', null, meta.version);
  replaceDir(src, dest, ck);
  const rec = { plugin: PLUGIN, version: meta.version, mode: 'skills-dir', installedAt: now(), updatedAt: now(), source: src, contentHash: dirHash(dest), minClaudeCode: MIN_CC_SKILLS_DIR, checkpoints: [ck] };
  if (body !== null) { entrySet(cfg, body); rec.entry = { file: 'CLAUDE.md', version: meta.version }; }
  writeRecord(cfg, rec);
  afterChange(cfg, meta, ck, '安装');
}
function updateSkillsDir() {
  const { dir: cfg } = CFG;
  const src = resolvePluginSrc(OPT.plugin); const meta = needPluginMeta(src);
  guardPackageIntegrity('更新');
  guardEntryEditable(cfg);
  const audit = auditInstalls(cfg); guardConflicts('skills-dir', audit);
  const rec = readRecord(cfg);
  if (!audit.skillsDir && audit.marketplace.length) die('当前为 marketplace 安装：请用 --mode marketplace update（版本由官方 CLI 更新）。', 6);
  if (!audit.skillsDir) die('未安装，无可更新。请先 install。', 6);
  const cur = audit.skillsDir; const dest = DEST(cfg); const body = NO_ENTRY ? null : entryTemplate(src, meta.version);
  const samePlugin = cur.version === meta.version && dirHash(dest) === dirHash(src);
  const line = entryPlanLine(cfg, body); const sameEntry = /跳过|已是最新/.test(line);
  log(`当前 v${cur.version} → 源 v${meta.version}`);
  if (samePlugin && sameEntry) { log('插件与入口均已是最新（幂等），无需更新。'); return; }
  if (rec && rec.contentHash && rec.contentHash !== dirHash(dest)) warn('已安装文件与安装记录不一致（可能被手工修改）：更新将覆盖，旧内容保存在检查点。');
  log(`将替换       : ${dest}${samePlugin ? '（内容相同，跳过）' : `（${countFiles(src)} 文件）`}`); log(line);
  log(`将更新       : 安装记录 ${REC(cfg)}`); log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-update/（保存被替换的旧版插件 v${cur.version} 与旧入口块）`); log('不修改       : settings.json、CC Switch、plugins/、其他 skills');
  if (DRY) return dryEnd(cfg);
  const ck = makeCheckpoint(cfg, 'update', cur.version, meta.version);
  if (!samePlugin) replaceDir(src, dest, ck);
  const rec2 = rec || { plugin: PLUGIN, mode: 'skills-dir', installedAt: now(), checkpoints: [] };
  if (body !== null) { entrySet(cfg, body); rec2.entry = { file: 'CLAUDE.md', version: meta.version }; }
  Object.assign(rec2, { version: meta.version, previousVersion: cur.version, updatedAt: now(), source: src, contentHash: dirHash(dest), minClaudeCode: MIN_CC_SKILLS_DIR });
  rec2.checkpoints = [...(rec2.checkpoints || []), ck];
  writeRecord(cfg, rec2);
  afterChange(cfg, meta, ck, '更新');
}

// ---------- marketplace 模式（版本分发：官方 CLI marketplace add + plugin install/update） ----------
function installMarketplace(action) {
  const { dir: cfg } = CFG;
  if (!findClaudeCli().bin) die('marketplace 模式需要 claude CLI，未找到。请安装 Claude Code，或改用默认 skills-dir 模式。', 3);
  const market = resolveMarketplace(OPT.plugin); const local = isLocalMarket(market) ? market : null;
  const localMeta = local ? needPluginMeta(join(local, 'plugins', PLUGIN)) : null;
  guardPackageIntegrity(action);
  guardEntryEditable(cfg);
  const audit = auditInstalls(cfg); guardConflicts('marketplace', audit);
  const key = `${PLUGIN}@${MARKET}`; const existing = audit.marketplace.find((m) => m.key === key);
  const ver = localMeta ? localMeta.version : null;
  const op = action === 'update' || (existing && ver && existing.version !== ver) ? 'update' : 'install';
  log(`市场          : ${market}${local ? '（本地目录源：插件原位读取，安装后此目录不可移动或删除）' : ''}`);
  log(`方式          : marketplace（由官方 CLI 写入 settings.json 的 enabledPlugins / extraKnownMarketplaces，安装器不直接改写）`);
  log(`将执行       : claude plugin marketplace add <市场>；claude plugin ${op} ${key}`);
  log(NO_ENTRY ? '用户级入口：跳过（--no-entry）' : `将${existing ? '更新' : '新建'}：用户级入口 ${ENTRY(cfg)} 的 AIDEV 标记块（你的现有规则原样保留）`);
  log(`将新增       : 安装记录 ${REC(cfg)}；检查点 ${BAK(cfg)}/<时间戳>-marketplace-${action}/（变更前的入口文件快照）`);
  log('官方写入     : settings.json 的 enabledPlugins / extraKnownMarketplaces；plugins/ 下的安装与市场登记；.claude.json（均由 claude CLI 完成）');
  if (DRY) return dryEnd(cfg);
  const ck = makeCheckpoint(cfg, `marketplace-${action}`, existing ? existing.version : null, ver);
  official(cfg, ['plugin', 'marketplace', 'add', market]);
  official(cfg, ['plugin', op, key], false, `当前状态：市场 ${MARKET} 已登记，插件未${op === 'update' ? '更新' : '启用'}；用户级入口与安装记录未改动（变更前状态在检查点 ${ck}）。可重试 install，或用 claude plugin marketplace remove ${MARKET} 清理市场登记。`);
  const after = auditInstalls(cfg).marketplace.find((m) => m.key === key);
  if (!after) die('官方 CLI 未记录安装结果，请运行 claude plugin list 检查。', 9);
  const rec = readRecord(cfg) || { plugin: PLUGIN, installedAt: now(), checkpoints: [] };
  Object.assign(rec, { version: after.version || ver, mode: 'marketplace', key, marketplace: market, updatedAt: now(), minClaudeCode: MIN_CC_SKILLS_DIR, checkpoints: [...(rec.checkpoints || []), ck] });
  if (!NO_ENTRY) {
    const from = localMeta ? localMeta.dir : after.installPath;
    if (from && existsSync(join(from, 'global', 'USER-ENTRY.md'))) { entrySet(cfg, entryTemplate(from, rec.version)); rec.entry = { file: 'CLAUDE.md', version: rec.version }; }
    else warn('未能合并用户级入口（找不到入口模板）；插件本身已安装。');
  }
  writeRecord(cfg, rec);
  log(`完成：aidev-os v${rec.version}（marketplace，scope 由官方 CLI 记录；变更前状态保存在检查点 ${ck}）。`);
  warn('版本回滚：marketplace 模式由官方 CLI 管理版本，本安装器的 rollback 只还原用户级入口；需要一键回滚请用默认 skills-dir 模式。');
  log('新会话自动加载。验证：claude plugin list');
}

// ---------- rollback / uninstall ----------
function rollback() {
  const { dir: cfg } = CFG;
  guardEntryEditable(cfg);
  const rec = readRecord(cfg); const audit = auditInstalls(cfg);
  const cks = listCheckpoints(cfg);
  if (!cks.length) die('无检查点，无法回退。', 6);
  const ck = cks[0]; const ckDir = join(BAK(cfg), ck);
  const info = readJson(join(ckDir, 'checkpoint.json')) || {};
  const snap = existsSync(join(ckDir, 'CLAUDE.md')) ? readFileSync(join(ckDir, 'CLAUDE.md'), 'utf8') : null;
  if ((rec && rec.mode === 'marketplace') || (!audit.skillsDir && audit.marketplace.length)) {
    log(`回退到检查点 : ${ck}（${info.action}）`);
    log('marketplace 模式：插件版本由官方 CLI 管理（可用 claude plugin update <key> 指向旧版本市场目录）；本命令只还原用户级入口块。');
    log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-rollback/（保存回退前的入口块，再次 rollback 即撤销）`);
    if (DRY) return dryEnd(cfg);
    makeCheckpoint(cfg, 'rollback', rec ? rec.version : null, rec ? rec.version : null);
    log(`用户级入口     : ${entryRestore(cfg, snap)}`); return;
  }
  const hasPlugin = existsSync(join(ckDir, PLUGIN));
  const target = hasPlugin ? needPluginMeta(join(ckDir, PLUGIN)) : null;
  log(`回退到检查点 : ${ck}（${info.action} 之前的状态）`);
  log(`将还原       : 插件目录 → ${target ? 'v' + target.version : '移除'}；用户级入口按块还原（块外内容不动）；安装记录`);
  log('不修改       : settings.json、CC Switch、其他 skills');
  log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-rollback/（保存回退前状态，再次 rollback 即撤销本次回退）`);
  if (DRY) return dryEnd(cfg);
  const cur = audit.skillsDir;
  const undo = makeCheckpoint(cfg, 'rollback', cur ? cur.version : null, target ? target.version : null);
  if (hasPlugin) replaceDir(join(ckDir, PLUGIN), DEST(cfg), undo); else removePluginDir(cfg);
  const e = entryRestore(cfg, snap);
  if (existsSync(join(ckDir, 'record.json'))) cpSync(join(ckDir, 'record.json'), REC(cfg)); else rmSync(REC(cfg), { force: true });
  log(`已回退（本次回退前的状态保存在 ${undo}，再次 rollback 即撤销本次回退）。用户级入口：${e}`);
  if (target) reportProbe(probeSkillsDir(cfg), cfg);
}
function uninstall() {
  const { dir: cfg } = CFG;
  guardEntryEditable(cfg);
  const rec = readRecord(cfg); const audit = auditInstalls(cfg);
  const hasEntry = Boolean(entryInfo(readEntry(cfg)).block);
  if (!audit.skillsDir && !audit.marketplace.length && !hasEntry) { log('未发现安装（无需卸载）。'); return; }
  const isMarket = Boolean(rec && rec.mode === 'marketplace') || (!audit.skillsDir && audit.marketplace.length > 0);
  const entryLine = `将移除       : 用户级入口 ${ENTRY(cfg)} 的 AIDEV 标记块（变空则删文件，否则保留你的规则）`;
  if (isMarket) {
    const key = (rec && rec.key) || audit.marketplace[0].key;
    log(`方式          : marketplace（官方命令卸载，settings.json 中的官方键由 CLI 同步清理；安装器不直接改写）`);
    log(`将执行       : claude plugin uninstall ${key}；claude plugin marketplace remove ${MARKET}`);
    log(entryLine); log(`将移除       : 安装记录 ${REC(cfg)}`);
    log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-uninstall/（变更前的入口文件快照；--purge 时随后删除）`);
    if (DRY) return dryEnd(cfg);
    makeCheckpoint(cfg, 'uninstall', audit.marketplace[0].version || null, null);
    official(cfg, ['plugin', 'uninstall', key], true);
    official(cfg, ['plugin', 'marketplace', 'remove', MARKET], true);
  } else if (audit.skillsDir) {
    log(`将删除       : ${DEST(cfg)}（v${audit.skillsDir.version}）；安装记录 ${REC(cfg)}`);
    log(entryLine);
    log('不触碰       : settings.json、CC Switch、plugins/、其他 skills、项目文件');
    if (DRY) { log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-uninstall/（保存被移除的插件与入口块；rollback 可撤销卸载）${PURGE ? '，随后连同全部检查点一并删除（--purge，不可恢复）' : ''}`); return dryEnd(cfg); }
    makeCheckpoint(cfg, 'uninstall', audit.skillsDir.version, null);
    removePluginDir(cfg);
  } else {
    log('插件已不存在，仅清理残留的用户级入口块。'); log(entryLine); log(`将移除       : 安装记录 ${REC(cfg)}（如存在）`);
    log(`将新增       : 检查点 ${BAK(cfg)}/<时间戳>-uninstall/（变更前的入口文件快照；rollback 可撤销）`);
    if (DRY) return dryEnd(cfg);
    makeCheckpoint(cfg, 'uninstall', null, null); // 入口块也留检查点：误卸载可 rollback 撤销
  }
  rmSync(REC(cfg), { force: true });
  log(`用户级入口     : ${entryRemove(cfg)}`);
  if (PURGE && existsSync(BAK(cfg))) { rmSync(BAK(cfg), { recursive: true, force: true }); log('检查点         : 已清除（--purge）'); }
  else if (existsSync(BAK(cfg))) log(`检查点         : 保留（${BAK(cfg)}），误卸载可 rollback 撤销`);
  log('卸载完成。已开启的会话需重启后生效。');
}

if (cmd && !['doctor', 'verify', 'install', 'update', 'rollback', 'uninstall', 'validate'].includes(cmd)) { console.error(`[aidev][ERROR] 未知命令：${cmd}\n\n${USAGE}`); process.exit(1); }
if (!['skills-dir', 'marketplace'].includes(OPT.mode)) die(`--mode 只支持 skills-dir 或 marketplace（收到：${OPT.mode}）`, 1);
// 目标配置目录只解析一次：命令与模式合法后才做真实目录守卫（未知命令只提示用法）
const CFG = resolveConfigDir();

switch (cmd) {
  case 'doctor': doctor(); break;
  case 'verify': verify(); break;
  case 'install': OPT.mode === 'marketplace' ? installMarketplace('install') : installSkillsDir(); break;
  case 'update': OPT.mode === 'marketplace' ? installMarketplace('update') : updateSkillsDir(); break;
  case 'rollback': rollback(); break;
  case 'uninstall': uninstall(); break;
  case 'validate': {
    const src = resolvePluginSrc(OPT.plugin); needPluginMeta(src);
    const cli = findClaudeCli(); if (!cli.bin) die('未找到 claude CLI，无法官方校验', 3);
    try { sh(cli.bin, ['plugin', 'validate', src], { stdio: 'inherit', env: cliEnv(tempDir('validate')) }); }
    catch { process.exitCode = 1; }
    break;
  }
  default: console.log(USAGE); process.exit(0);
}
