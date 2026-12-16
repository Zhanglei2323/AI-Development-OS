import { useState } from "react";
import { fmt, useCountUp, useInView } from "../lib/motion";

/** 组件资产库：12 类代表组件，全部消费 --lab-* 语义令牌（一套代码，六套风格皮肤）。
 *  组件源码即资产本体；入库归档时按 design/assets/components/README.md 格式登记。 */

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.2);
  return (
    <section ref={ref} className={`m-enter${inView ? " in" : ""} mb-10`}>
      <div className="flex items-baseline gap-3 mb-3">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        <span className="text-[12px]" style={{ color: "var(--lab-ink-3)" }}>{note}</span>
      </div>
      {children}
    </section>
  );
}

/* 1. 导航及侧边栏 */
function SideNav() {
  const items = ["概览", "数据分析", "模型服务", "工作流", "设置"];
  const [act, setAct] = useState(0);
  return (
    <div className="lab-card p-3 w-[220px]" style={{ background: "var(--lab-surface)" }}>
      {items.map((it, i) => (
        <button key={it} onClick={() => setAct(i)}
          className="w-full text-left px-3 py-2 mb-0.5 lab-btn text-[13px] flex items-center gap-2"
          style={{ borderRadius: "calc(var(--lab-r-btn) * 0.9)", background: act === i ? "color-mix(in srgb, var(--lab-accent) 12%, transparent)" : "transparent", color: act === i ? "var(--lab-accent)" : "var(--lab-ink-2)", fontWeight: act === i ? 600 : 400 }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: act === i ? "var(--lab-accent)" : "var(--lab-ink-3)" }} />
          {it}
        </button>
      ))}
    </div>
  );
}

/* 2. 信息卡片（hover 上浮 M01） */
function InfoCard() {
  return (
    <div className="lab-card m01-hover p-5 max-w-[320px]">
      <div className="flex justify-between items-start mb-3">
        <span className="text-[11px] px-2 py-0.5 lab-chip" data-on="1">进行中</span>
        <span className="text-[12px]" style={{ color: "var(--lab-ink-3)" }}>12-08</span>
      </div>
      <div className="text-[15px] font-semibold mb-1.5">模型 B 流量灰度</div>
      <div className="text-[13px] mb-4" style={{ color: "var(--lab-ink-2)" }}>将 20% 推理流量切换至新版本，观察 P95 延迟与拒绝率变化。</div>
      <div className="flex gap-2">
        <button className="lab-btn lab-btn-primary px-3 py-1.5 text-[13px]">查看进度</button>
        <button className="lab-btn lab-btn-ghost px-3 py-1.5 text-[13px]">回滚</button>
      </div>
    </div>
  );
}

/* 3. 搜索及筛选 */
function SearchFilter() {
  const [q, setQ] = useState("");
  const chips = ["全部", "模型", "数据", "应用"];
  const [on, setOn] = useState(0);
  return (
    <div className="lab-card p-4 max-w-[420px] space-y-3">
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索组件、资产…" className="lab-input flex-1 px-3 py-2 text-[13px]" />
        <button className="lab-btn lab-btn-primary px-4 py-2 text-[13px]">搜索</button>
      </div>
      <div className="flex gap-2">
        {chips.map((c, i) => (
          <button key={c} className="lab-chip px-3 py-1 text-[12px]" data-on={on === i ? 1 : 0} onClick={() => setOn(i)}>{c}</button>
        ))}
      </div>
    </div>
  );
}

/* 4. 数据表格（高密度样式按当前风格自适应） */
function DataTable() {
  const rows = [
    ["INV-1208", "青航动力（演示）", "¥76,400.50", "已付款"],
    ["INV-1207", "星尘智造（演示）", "¥128,000.00", "待付款"],
    ["INV-1206", "澜舟材料（演示）", "¥253,000.00", "已付款"],
    ["INV-1205", "鸣涧声学（演示）", "¥19,800.00", "已逾期"],
  ];
  const [sel, setSel] = useState(0);
  const colorOf = (s: string) => s === "已付款" ? "var(--lab-success)" : s === "待付款" ? "var(--lab-warn)" : "var(--lab-danger)";
  return (
    <div className="lab-card overflow-hidden max-w-[560px]">
      <table className="w-full text-[13px]">
        <thead>
          <tr style={{ color: "var(--lab-ink-3)" }}>
            {["单号", "客户", "金额", "状态"].map((h) => <th key={h} className="text-left font-medium px-4 py-2.5" style={{ borderBottom: "1px solid var(--lab-border)" }}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r[0]} onClick={() => setSel(i)} style={{ background: sel === i ? "color-mix(in srgb, var(--lab-accent) 10%, transparent)" : "transparent", cursor: "pointer" }}>
              <td className="px-4 py-2.5" style={{ fontFamily: "var(--si-font-mono, monospace)", borderBottom: "1px solid var(--lab-border)", boxShadow: sel === i ? "inset 2px 0 0 var(--lab-accent)" : undefined }}>{r[0]}</td>
              <td className="px-4 py-2.5" style={{ borderBottom: "1px solid var(--lab-border)" }}>{r[1]}</td>
              <td className="px-4 py-2.5 text-right" style={{ fontFamily: "var(--si-font-mono, monospace)", borderBottom: "1px solid var(--lab-border)" }}>{r[2]}</td>
              <td className="px-4 py-2.5" style={{ color: colorOf(r[3]), borderBottom: "1px solid var(--lab-border)" }}>● {r[3]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* 5. 弹窗及底部浮层（M05） */
function DialogSheet() {
  const [dlg, setDlg] = useState(false);
  const [sheet, setSheet] = useState(false);
  return (
    <div className="flex gap-3">
      <button className="lab-btn lab-btn-primary px-4 py-2 text-[13px]" onClick={() => setDlg(true)}>打开弹窗</button>
      <button className="lab-btn lab-btn-ghost px-4 py-2 text-[13px]" onClick={() => setSheet(true)}>打开底部浮层</button>
      <div className="relative w-[520px] h-[300px] lab-card overflow-hidden" style={{ background: "var(--lab-surface-2)" }}>
        <div className="absolute inset-0 p-4 text-[12px]" style={{ color: "var(--lab-ink-3)" }}>容器画布（演示浮层挂载区）</div>
        {dlg && (
          <div className="absolute inset-0 flex items-center justify-center m-sheet-mask in" onClick={() => setDlg(false)}>
            <div className={`m-dialog in lab-card p-5 w-[300px]`} style={{ boxShadow: "var(--lab-shadow-overlay)" }} onClick={(e) => e.stopPropagation()}>
              <div className="font-semibold mb-2 text-[14px]">删除确认</div>
              <div className="text-[13px] mb-4" style={{ color: "var(--lab-ink-2)" }}>此操作不可撤销，确认删除「演示项目」？</div>
              <div className="flex gap-2 justify-end">
                <button className="lab-btn lab-btn-ghost px-3 py-1.5 text-[13px]" onClick={() => setDlg(false)}>取消</button>
                <button className="lab-btn px-3 py-1.5 text-[13px] text-white" style={{ background: "var(--lab-danger)" }} onClick={() => setDlg(false)}>删除</button>
              </div>
            </div>
          </div>
        )}
        {sheet && (
          <div className="absolute inset-0 flex items-end m-sheet-mask in" onClick={() => setSheet(false)}>
            <div className={`m-sheet in w-full lab-card p-4`} style={{ borderRadius: "var(--lab-r-card) var(--lab-r-card) 0 0", boxShadow: "var(--lab-shadow-overlay)" }} onClick={(e) => e.stopPropagation()}>
              <div className="w-9 h-1 rounded-full mx-auto mb-3" style={{ background: "var(--lab-border)" }} />
              <div className="font-medium text-[14px] mb-1">底部浮层 Sheet</div>
              <div className="text-[13px]" style={{ color: "var(--lab-ink-2)" }}>适合移动端与轻量操作；下拉或点遮罩关闭。</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* 6. 表单及输入控件 */
function FormInputs() {
  const [v, setV] = useState("");
  const bad = v.length > 0 && v.length < 3;
  return (
    <div className="lab-card p-5 max-w-[360px] space-y-4">
      <label className="block">
        <span className="text-[12px] block mb-1.5" style={{ color: "var(--lab-ink-2)" }}>项目名称</span>
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder="至少 3 个字符" className={`lab-input w-full px-3 py-2.5 text-[14px]`} />
        {bad && <span className="text-[12px] mt-1 block" style={{ color: "var(--lab-danger)" }}>名称过短（{v.length}/3）</span>}
      </label>
      <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
        <input type="checkbox" defaultChecked className="accent-current" style={{ accentColor: "var(--lab-accent)" }} />
        同意以演示数据运行设计验证
      </label>
      <div className="flex gap-2">
        <span className="text-[12px] px-2.5 py-1 lab-chip" data-on="1">标签一</span>
        <span className="text-[12px] px-2.5 py-1 lab-chip">标签二</span>
      </div>
    </div>
  );
}

/* 7. 加载、空状态及错误状态 */
function States() {
  return (
    <div className="grid grid-cols-3 gap-4 max-w-[640px]">
      <div className="lab-card p-5 text-center">
        <div className="w-8 h-8 mx-auto mb-3 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--lab-accent)", borderTopColor: "transparent" }} />
        <div className="text-[13px]" style={{ color: "var(--lab-ink-2)" }}>加载中…</div>
      </div>
      <div className="lab-card p-5 text-center">
        <div className="w-10 h-10 mx-auto mb-3 rounded-full flex items-center justify-center text-[18px]" style={{ background: "var(--lab-surface-2)", color: "var(--lab-ink-3)" }}>∅</div>
        <div className="text-[13px] font-medium mb-0.5">暂无资产</div>
        <div className="text-[12px]" style={{ color: "var(--lab-ink-3)" }}>从第一个组件开始沉淀</div>
      </div>
      <div className="lab-card p-5 text-center" style={{ borderColor: "color-mix(in srgb, var(--lab-danger) 40%, var(--lab-border))" }}>
        <div className="w-10 h-10 mx-auto mb-3 rounded-full flex items-center justify-center text-[18px]" style={{ background: "color-mix(in srgb, var(--lab-danger) 12%, transparent)", color: "var(--lab-danger)" }}>!</div>
        <div className="text-[13px] font-medium" style={{ color: "var(--lab-danger)" }}>加载失败</div>
        <button className="lab-btn lab-btn-ghost px-3 py-1 text-[12px] mt-2">重试</button>
      </div>
    </div>
  );
}

/* 8. 空间感数据卡片（M07 计数） */
function StatCard(props: { label: string; value: number; unit: string; delta: number }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const v = useCountUp(props.value, inView);
  const up = props.delta > 0;
  return (
    <div ref={ref} className="lab-card m01-hover p-5 min-w-[180px]">
      <div className="text-[12px] mb-2" style={{ color: "var(--lab-ink-2)" }}>{props.label}</div>
      <div className="text-[28px] font-semibold tracking-tight" style={{ fontFamily: "var(--si-font-mono, var(--lab-font))" }}>
        {fmt.int(v)}<span className="text-[13px] ml-1" style={{ color: "var(--lab-ink-3)" }}>{props.unit}</span>
      </div>
      <div className="text-[12px] mt-1.5" style={{ color: up ? "var(--lab-success)" : "var(--lab-danger)" }}>{fmt.pct(props.delta)} vs 昨日</div>
    </div>
  );
}

/* 9. 动态统计图表（SVG，入场生长 M07） */
function ChartCard() {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  const data = [12, 18, 15, 24, 22, 30, 28, 36, 33, 42, 39, 48];
  const W = 320, H = 120, max = 50;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * W, H - (d / max) * H]);
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return (
    <div ref={ref} className="lab-card p-5 max-w-[360px]">
      <div className="flex justify-between mb-3">
        <span className="text-[13px] font-medium">推理量趋势（演示）</span>
        <span className="text-[12px]" style={{ color: "var(--lab-ink-3)" }}>近 12 周</span>
      </div>
      <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} width={W} height={H}>
        <path d={`${path} L ${W} ${H} L 0 ${H} Z`} fill="color-mix(in srgb, var(--lab-accent) 10%, transparent)" style={{ opacity: inView ? 1 : 0, transition: "opacity 700ms ease 200ms" }} />
        <path d={path} fill="none" stroke="var(--lab-accent)" strokeWidth={2} strokeLinecap="round"
          className="draw-line" style={{ ["--len" as string]: 640, strokeDashoffset: inView ? 0 : 640, transition: "stroke-dashoffset 900ms ease" }} />
        {pts.map((p, i) => i === pts.length - 1 && (
          <circle key={i} cx={p[0]} cy={p[1]} r={3.5} fill="var(--lab-accent)" style={{ opacity: inView ? 1 : 0, transition: "opacity 300ms ease 900ms" }} />
        ))}
      </svg>
      <div className="flex gap-1.5 mt-2">
        {data.slice(-7).map((d, i) => (
          <div key={i} className="flex-1 grow-bar rounded-t" style={{ height: inView ? `${(d / max) * 34 + 4}px` : "2px", background: i === 6 ? "var(--lab-accent)" : "color-mix(in srgb, var(--lab-ink-3) 45%, transparent)", transitionDelay: `${i * 50}ms` }} />
        ))}
      </div>
    </div>
  );
}

/* 10. 节点及关系线（静态展示，交互版在图谱页） */
function NodeEdge() {
  const nodes = [{ x: 30, y: 40, r: 10, c: "var(--si-node-1)" }, { x: 110, y: 20, r: 7, c: "var(--si-node-2)" }, { x: 120, y: 70, r: 8, c: "var(--si-node-3)" }, { x: 190, y: 45, r: 12, c: "var(--si-node-1)" }];
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3]];
  return (
    <div className="lab-card p-4" style={{ background: "var(--si-canvas-radial)" }}>
      <svg viewBox="0 0 220 90" width={220} height={90}>
        {edges.map(([a, b], i) => (
          <line key={i} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y} stroke="var(--si-edge)" strokeWidth={1.5} className={i === 1 ? "flow-line" : undefined} strokeDasharray={i === 1 ? "5 7" : undefined} />
        ))}
        {nodes.map((n, i) => <circle key={i} cx={n.x} cy={n.y} r={n.r} fill={n.c} opacity={0.9} />)}
      </svg>
    </div>
  );
}

/* 11/12. AI 对话及工作流 */
function ChatWorkflow() {
  const [typing, setTyping] = useState(false);
  return (
    <div className="grid grid-cols-2 gap-4 max-w-[680px]">
      <div className="lab-card p-4 space-y-3">
        <div className="text-[13px] font-medium mb-1">AI 对话</div>
        <div className="max-w-[85%] px-3 py-2 text-[13px]" style={{ background: "var(--lab-surface-2)", borderRadius: "var(--lab-r-btn) var(--lab-r-btn) var(--lab-r-btn) 4px" }}>帮我分析本周活跃用户下降的原因</div>
        <div className="max-w-[85%] ml-auto px-3 py-2 text-[13px] text-white" style={{ background: "var(--lab-accent)", borderRadius: "var(--lab-r-btn) var(--lab-r-btn) 4px var(--lab-r-btn)" }}>
          {typing ? "▍正在生成…" : "下降集中在周三晚高峰，与发布 v2.31 的回归问题相关度 0.82（演示）。"}
        </div>
        <button className="lab-btn lab-btn-ghost px-3 py-1.5 text-[12px]" onClick={() => { setTyping(true); setTimeout(() => setTyping(false), 1200); }}>模拟流式回复</button>
      </div>
      <div className="lab-card p-4">
        <div className="text-[13px] font-medium mb-3">工作流步骤</div>
        {[
          { n: "数据拉取", s: "done" }, { n: "特征分析", s: "run" }, { n: "报告生成", s: "queue" },
        ].map((s) => (
          <div key={s.n} className="flex items-center gap-3 py-1.5">
            <span className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center ${s.s === "run" ? "animate-pulse" : ""}`}
              style={{ background: s.s === "done" ? "var(--lab-success)" : s.s === "run" ? "var(--lab-accent)" : "var(--lab-surface-2)", color: s.s === "queue" ? "var(--lab-ink-3)" : "#fff" }}>
              {s.s === "done" ? "✓" : s.s === "run" ? "…" : "3"}
            </span>
            <span className="text-[13px]" style={{ color: s.s === "queue" ? "var(--lab-ink-3)" : "var(--lab-ink)" }}>{s.n}</span>
          </div>
        ))}
        <div className="h-1.5 rounded-full mt-2 overflow-hidden" style={{ background: "var(--lab-surface-2)" }}>
          <div className="h-full rounded-full" style={{ width: "62%", background: "var(--lab-accent)", transition: "width 600ms ease" }} />
        </div>
      </div>
    </div>
  );
}

export function ComponentsView() {
  return (
    <div>
      <div className="m-enter in mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-1.5">组件资产库</h1>
        <p className="text-[14px]" style={{ color: "var(--lab-ink-2)" }}>12 类代表组件 · 一套代码消费语义令牌，随顶栏风格切换换肤 · 数据均为演示数据</p>
      </div>
      <Section title="① 导航及侧边栏" note="SideNav · 激活态用 accent 语义底"><SideNav /></Section>
      <Section title="② 信息卡片" note="InfoCard · M01 hover 上浮"><InfoCard /></Section>
      <Section title="③ 搜索及筛选" note="SearchFilter · chip 多选态"><SearchFilter /></Section>
      <Section title="④ 数据表格" note="DataTable · 选中行指示条 + 等宽数字"><DataTable /></Section>
      <Section title="⑤ 弹窗及底部浮层" note="Dialog + Sheet · M05 滑入/缩放"><DialogSheet /></Section>
      <Section title="⑥ 表单及输入控件" note="即时校验 + focus 光环"><FormInputs /></Section>
      <Section title="⑦ 加载·空·错误状态" note="States 三态"><States /></Section>
      <Section title="⑧ 空间感数据卡片" note="StatCard · M07 计数动画">
        <div className="flex gap-4 flex-wrap">
          <StatCard label="今日推理量" value={1284600} unit="次" delta={12.4} />
          <StatCard label="平均延迟" value={312} unit="ms" delta={-8.2} />
        </div>
      </Section>
      <Section title="⑨ 动态统计图表" note="ChartCard · 描线 + 生长柱"><ChartCard /></Section>
      <Section title="⑩ 节点及关系线" note="静态展示 · 交互版见图谱页"><NodeEdge /></Section>
      <Section title="⑪ 企业关系图谱交互组件" note="GraphCanvas 完整版 · 见「图谱·可视化·3D」页（聚焦/流动/布局切换/缩放）">
        <div className="lab-card p-4 text-[13px]" style={{ color: "var(--lab-ink-2)" }}>本组件与案例C共用同一 GraphCanvas 引擎（src/lib/Graph.tsx）。</div>
      </Section>
      <Section title="⑫ AI 对话及工作流组件" note="ChatCard + WorkflowSteps"><ChatWorkflow /></Section>
    </div>
  );
}
