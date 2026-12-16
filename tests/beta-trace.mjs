// tests/beta-trace.mjs — 从 Claude Code 会话记录（jsonl）提取证据（Beta 套件 B10 使用；只读）
// 用法: node tests/beta-trace.mjs trace  <记录.jsonl> [沙盒目录名]   工具调用轨迹 + 技能调用序列（assistant 消息，去重）
//       node tests/beta-trace.mjs usage  <记录.jsonl>               最后一次模型响应回传的 usage（输入 token 合计）
//       node tests/beta-trace.mjs entry  <记录.jsonl> <入口特征文本>  入口文本在会话记录中的出现位置（证明由用户级 CLAUDE.md 注入）
//       node tests/beta-trace.mjs newborn <配置目录>/projects <起始毫秒时间戳>   该时刻之后新建的会话记录数（按文件创建时间，不读内容）——红线守卫
// 说明: 记录里的 api-request-blob 行会重复携带 tool_use，故只统计 type === 'assistant' 的消息。
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [mode, file, arg3] = process.argv.slice(2);
if (!mode || !file) { console.error('用法: beta-trace.mjs trace|usage|entry|newborn <文件或目录> [参数]'); process.exit(2); }
// 会话记录行（按需读取：newborn 模式的入参是目录，不读取记录内容）
const loadObjs = () => readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);

if (mode === 'newborn') {
  // 测试会话只允许发生在隔离配置目录：真实配置目录的 projects/ 下，套件开始后新建的会话记录必须为 0
  const since = Number(arg3) || 0; let n = 0, total = 0, unknown = 0;
  for (const d of readdirSync(file)) {
    const dd = join(file, d); if (!statSync(dd).isDirectory()) continue;
    for (const f of readdirSync(dd)) {
      if (!f.endsWith('.jsonl')) continue; total++;
      const b = statSync(join(dd, f)).birthtimeMs;
      if (!(b > 0)) { unknown++; continue; }
      if (b >= since) n++;
    }
  }
  console.log(total === unknown ? 'NA' : String(n) + (unknown ? `（另有 ${unknown} 个文件创建时间不可得）` : ''));
} else if (mode === 'usage') {
  const objs = loadObjs();
  let u = null;
  for (const o of objs) if (o.type === 'assistant' && o.message && o.message.usage) u = o.message.usage;
  if (!u) { console.log('NA（该路由未回传 usage）'); process.exit(0); }
  const a = u.input_tokens || 0, c = u.cache_creation_input_tokens || 0, r = u.cache_read_input_tokens || 0;
  console.log(`${a + c + r} tok（input ${a} + cache_creation ${c} + cache_read ${r}）`);
} else if (mode === 'entry') {
  const needle = arg3 || '默认 Product 模式';
  let n = 0; const types = {}; let ctx = '';
  for (const l of readFileSync(file, 'utf8').split('\n')) {
    if (!l.includes(needle)) continue;
    let o = null; try { o = JSON.parse(l); } catch { /* 非 JSON 行 */ }
    const t = o && o.type ? o.type : '(非 JSON)';
    types[t] = (types[t] || 0) + 1; n++;
    if (!ctx) { const i = l.indexOf(needle); ctx = l.slice(Math.max(0, i - 48), i + 96); }
  }
  console.log('## 会话记录侧证据');
  console.log(`- 沙盒会话记录中入口文本“${needle}”出现次数：${n}（按记录行类型：${JSON.stringify(types)}）`);
  if (ctx) console.log(`- 记录中该文本的上下文片段：\n  ${ctx}`);
  console.log(`- 判定：${n > 0 ? '入口文本存在于会话记录（由用户级 CLAUDE.md 注入会话上下文）' : '会话记录中未找到入口文本'}`);
} else if (mode === 'trace') {
  const objs = loadObjs();
  const sandbox = arg3 || 'aidev-beta 独立验证';
  const norm = (s) => { const i = s.indexOf(sandbox); if (i < 0) return s; let j = i + sandbox.length; while (j < s.length && (s[j] === '\\' || s[j] === '/')) j++; return `<独立目录>/${s.slice(j).replace(/\\/g, '/')}`; };
  let n = 0; const sk = [];
  for (const o of objs) {
    if (o.type !== 'assistant') continue;
    const c = o.message && o.message.content; if (!Array.isArray(c)) continue;
    for (const x of c) {
      if (x.type !== 'tool_use') continue;
      n++; const i = x.input || {}; if (x.name === 'Skill') sk.push(i.skill);
      console.log(`${String(n).padStart(2)}. ${x.name.padEnd(6)}${norm(String(i.file_path || i.pattern || i.command || i.skill || '')).split('\n')[0].slice(0, 150)}`);
    }
  }
  console.log('---');
  console.log(`assistant 工具调用总数: ${n}；技能调用序列: ${sk.join(' → ') || '（未调用技能）'}`);
} else { console.error(`未知模式: ${mode}`); process.exit(2); }
