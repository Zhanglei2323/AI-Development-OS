import { useMemo, useState } from "react";
import { GraphCanvas } from "../lib/GraphCanvas";
import type { LayoutName } from "../lib/graph";
import { fmt, useCountUp, useInView } from "../lib/motion";
import { adminFilters, adminRows, aiWorkbench, DEMO_NOTE, ecoEdges, ecoLayerNames, ecoNodes, ecoRegions } from "../lib/data";

/** 三个设计参考案例（全部为虚构演示数据）：
 *  A 高级AI产品工作台 → Apple Spatial；B 现代企业管理后台 → Precision Workspace；
 *  C AI产业生态图谱移动端 → Spatial Intelligence × Refined Mobile 组合。 */

export function CasesView({ which }: { which: "A" | "B" | "C" }) {
  if (which === "A") return <CaseA />;
  if (which === "B") return <CaseB />;
  return <CaseC />;
}

/* ================= 案例A：AI 产品工作台（Apple Spatial） ================= */
function CaseA() {
  const nav = ["概览", "模型", "数据集", "评估", "工作流", "用量"];
  const [navAct, setNavAct] = useState(0);
  return (
    <div className="min-h-[720px] p-6 rounded-[24px]" style={{ background: "var(--as-bg)" }}>
      <div className="flex gap-6 max-w-[1200px] mx-auto">
        {/* 侧栏 */}
        <aside className="w-[210px] shrink-0">
          <div className="lab-card p-4 mb-4" style={{ background: "var(--as-surface)", backdropFilter: "var(--as-material)", borderRadius: 18 }}>
            <div className="text-[15px] font-semibold mb-3" style={{ fontFamily: "var(--as-font)" }}>Nebula 平台<span className="text-[10px] align-top ml-1" style={{ color: "var(--as-ink-3)" }}>演示</span></div>
            {nav.map((n, i) => (
              <button key={n} onClick={() => setNavAct(i)} className="w-full text-left px-3 py-2 mb-1 lab-btn text-[13.5px]"
                style={{ borderRadius: 12, background: navAct === i ? "color-mix(in srgb, var(--as-accent) 10%, transparent)" : "transparent", color: navAct === i ? "var(--as-accent)" : "var(--as-ink-2)", fontWeight: navAct === i ? 600 : 400 }}>
                {n}
              </button>
            ))}
          </div>
          <div className="lab-card p-4" style={{ background: "var(--as-surface)", backdropFilter: "var(--as-material)", borderRadius: 18 }}>
            <div className="text-[12px] mb-2" style={{ color: "var(--as-ink-2)" }}>本周健康度</div>
            <div className="text-[24px] font-semibold" style={{ color: "var(--as-success)" }}>98.6%</div>
          </div>
        </aside>
        {/* 主区 */}
        <main className="flex-1 min-w-0">
          <div className="m-enter in mb-5">
            <h2 className="text-[26px] font-semibold tracking-tight" style={{ fontFamily: "var(--as-font)" }}>早上好，今天有 2 个实验在跑</h2>
            <p className="text-[14px] mt-1" style={{ color: "var(--as-ink-2)" }}>{DEMO_NOTE}</p>
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5 m-stagger in">
            {aiWorkbench.stats.map((s) => <ASStat key={s.label} {...s} />)}
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <ASChart />
            <ASChat />
          </div>
          <div className="mt-4"><ASTasks /></div>
        </main>
      </div>
    </div>
  );
}

function ASStat(p: { label: string; value: number; unit: string; delta: number }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const v = useCountUp(p.value, inView);
  const up = p.delta > 0;
  return (
    <div ref={ref} className="lab-card m01-hover p-5" style={{ background: "var(--as-surface)", backdropFilter: "var(--as-material)", borderRadius: 18, boxShadow: "var(--as-shadow-sm)" }}>
      <div className="text-[12.5px] mb-2" style={{ color: "var(--as-ink-2)" }}>{p.label}</div>
      <div className="text-[27px] font-semibold tracking-tight">{fmt.int(v)}<span className="text-[13px] ml-1" style={{ color: "var(--as-ink-3)" }}>{p.unit}</span></div>
      <div className="text-[12px] mt-1.5" style={{ color: up ? "var(--as-success)" : "var(--as-danger)" }}>{fmt.pct(p.delta)} vs 昨日</div>
    </div>
  );
}

function ASChart() {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  const W = 460, H = 150, max = 50;
  const pts = aiWorkbench.spark.map((d, i) => [(i / 11) * W, H - (d / max) * H]);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return (
    <div ref={ref} className="lab-card p-6" style={{ background: "var(--as-surface)", backdropFilter: "var(--as-material)", borderRadius: 18 }}>
      <div className="flex justify-between items-baseline mb-4">
        <span className="text-[15px] font-semibold">推理量趋势</span>
        <span className="text-[12px] px-2 py-0.5" style={{ background: "color-mix(in srgb, var(--as-accent) 10%, transparent)", color: "var(--as-accent)", borderRadius: 999 }}>近 12 周 · 演示</span>
      </div>
      <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} width="100%" height={H}>
        {[0.25, 0.5, 0.75].map((g) => <line key={g} x1={0} x2={W} y1={H * g} y2={H * g} stroke="var(--as-hairline)" />)}
        <path d={`${path} L ${W} ${H} L 0 ${H} Z`} fill="color-mix(in srgb, var(--as-accent) 8%, transparent)" style={{ opacity: inView ? 1 : 0, transition: "opacity 800ms ease 200ms" }} />
        <path d={path} fill="none" stroke="var(--as-accent)" strokeWidth={2.5} strokeLinecap="round"
          style={{ strokeDasharray: 900, strokeDashoffset: inView ? 0 : 900, transition: "stroke-dashoffset 1s cubic-bezier(0.32,0.72,0,1)" }} />
      </svg>
    </div>
  );
}

function ASChat() {
  const [streaming, setStreaming] = useState(false);
  return (
    <div className="lab-card p-6" style={{ background: "var(--as-surface)", backdropFilter: "var(--as-material)", borderRadius: 18 }}>
      <div className="text-[15px] font-semibold mb-4">AI 助手</div>
      <div className="space-y-3 mb-4">
        <div className="max-w-[80%] px-4 py-2.5 text-[13.5px]" style={{ background: "var(--as-surface-sunken)", borderRadius: "16px 16px 16px 5px" }}>{aiWorkbench.chat[0].text}</div>
        <div className="max-w-[80%] ml-auto px-4 py-2.5 text-[13.5px] text-white" style={{ background: "var(--as-accent)", borderRadius: "16px 16px 5px 16px" }}>
          {streaming ? <span className="inline-block w-1.5 h-4 align-middle rounded-sm animate-pulse" style={{ background: "#fff" }} /> : aiWorkbench.chat[1].text}
        </div>
      </div>
      <div className="flex gap-2">
        <input className="lab-input flex-1 px-4 py-2.5 text-[13.5px]" style={{ background: "var(--as-surface-sunken)", border: "none", height: 44 }} placeholder="询问任何分析问题…" />
        <button className="lab-btn lab-btn-primary px-5 text-[13px]" style={{ height: 44 }} onClick={() => { setStreaming(true); setTimeout(() => setStreaming(false), 1400); }}>发送</button>
      </div>
    </div>
  );
}

function ASTasks() {
  const color = { done: "var(--as-success)", run: "var(--as-accent)", queue: "var(--as-ink-3)", warn: "var(--as-warn)" };
  return (
    <div className="lab-card p-6" style={{ background: "var(--as-surface)", backdropFilter: "var(--as-material)", borderRadius: 18 }}>
      <div className="text-[15px] font-semibold mb-4">任务队列</div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {aiWorkbench.tasks.map((t) => (
          <div key={t.name} className="p-4" style={{ background: "var(--as-surface-sunken)", borderRadius: 14 }}>
            <div className="flex items-center gap-2 mb-2">
              <span className={`w-2 h-2 rounded-full ${t.status === "run" ? "animate-pulse" : ""}`} style={{ background: color[t.status as keyof typeof color] }} />
              <span className="text-[13.5px] font-medium">{t.name}</span>
            </div>
            <div className="text-[12px]" style={{ color: "var(--as-ink-3)" }}>{t.meta}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================= 案例B：企业管理后台（Precision Workspace） ================= */
function CaseB() {
  const [filter, setFilter] = useState("全部");
  const [sel, setSel] = useState<string | null>("SO-2026-0841");
  const [q, setQ] = useState("");
  const rows = adminRows.filter((r) =>
    (filter === "全部" || (filter === "已付款" && r.status === "paid") || (filter === "待付款" && r.status === "pending") || (filter === "已逾期" && r.status === "overdue")) &&
    (q === "" || r.company.includes(q) || r.id.includes(q))
  );
  const selRow = adminRows.find((r) => r.id === sel);
  const stMap = { paid: ["已付款", "var(--pw-success)"], pending: ["待付款", "var(--pw-warn)"], overdue: ["已逾期", "var(--pw-danger)"] } as const;
  return (
    <div className="min-h-[720px] p-4" style={{ background: "var(--pw-bg)", fontFamily: "var(--pw-font-ui)", fontSize: 13, color: "var(--pw-ink)" }}>
      <div className="flex gap-3 h-[660px]">
        {/* 侧栏 */}
        <aside className="w-[200px] shrink-0 flex flex-col" style={{ borderRight: "1px solid var(--pw-border)", background: "var(--pw-panel)" }}>
          <div className="h-10 flex items-center px-3 font-semibold text-[13px]" style={{ borderBottom: "1px solid var(--pw-border)" }}>玄武 ERP<span style={{ color: "var(--pw-ink-3)" }}>·演示</span></div>
          {["经营看板", "销售订单", "客户管理", "库存", "财务", "系统设置"].map((n, i) => (
            <button key={n} className="text-left px-3 py-2 lab-btn text-[12.5px]"
              style={{ background: i === 1 ? "var(--pw-accent-tint)" : "transparent", color: i === 1 ? "var(--pw-accent)" : "var(--pw-ink-2)", boxShadow: i === 1 ? "inset 2px 0 0 var(--pw-accent)" : undefined }}>{n}</button>
          ))}
        </aside>
        {/* 主区 */}
        <main className="flex-1 min-w-0 flex flex-col" style={{ background: "var(--pw-panel)" }}>
          {/* 工具栏 */}
          <div className="h-10 flex items-center gap-2 px-3" style={{ borderBottom: "1px solid var(--pw-border)" }}>
            <span className="text-[13px] font-semibold mr-2">销售订单</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索 单号/客户…  ⌘K" className="lab-input px-2.5 py-1 text-[12px] w-[220px]" style={{ background: "var(--pw-bg)", height: 26 }} />
            <div className="flex gap-1">
              {adminFilters.map((f) => (
                <button key={f} onClick={() => setFilter(f)} className="lab-chip px-2 py-0.5 text-[11px]" data-on={filter === f ? 1 : 0}>{f}</button>
              ))}
            </div>
            <div className="ml-auto flex gap-1.5">
              <button className="lab-btn lab-btn-ghost px-2.5 py-1 text-[11.5px]" style={{ height: 26 }}>导出 CSV</button>
              <button className="lab-btn lab-btn-primary px-2.5 py-1 text-[11.5px]" style={{ height: 26 }}>+ 新建订单</button>
            </div>
          </div>
          {/* 表格 */}
          <div className="flex-1 overflow-auto lab-scroll">
            <table className="w-full text-[12.5px]" style={{ borderCollapse: "collapse" }}>
              <thead className="sticky top-0" style={{ background: "var(--pw-panel-raised)" }}>
                <tr style={{ color: "var(--pw-ink-2)" }}>
                  {["单号", "客户", "负责人", "金额（¥）", "趋势", "状态", "日期"].map((h) => (
                    <th key={h} className="text-left font-medium px-3 py-2" style={{ borderBottom: "1px solid var(--pw-border)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const [stName, stColor] = stMap[r.status];
                  return (
                    <tr key={r.id} onClick={() => setSel(r.id)} style={{ background: sel === r.id ? "var(--pw-accent-tint)" : "transparent", cursor: "pointer" }}>
                      <td className="px-3 py-[7px]" style={{ fontFamily: "var(--pw-font-mono)", borderBottom: "1px solid var(--pw-border)", boxShadow: sel === r.id ? "inset 2px 0 0 var(--pw-accent)" : undefined }}>{r.id}</td>
                      <td className="px-3 py-[7px]" style={{ borderBottom: "1px solid var(--pw-border)" }}>{r.company}</td>
                      <td className="px-3 py-[7px]" style={{ color: "var(--pw-ink-2)", borderBottom: "1px solid var(--pw-border)" }}>{r.owner}</td>
                      <td className="px-3 py-[7px] text-right" style={{ fontFamily: "var(--pw-font-mono)", borderBottom: "1px solid var(--pw-border)" }}>{r.amount.toLocaleString("zh-Hans-CN", { minimumFractionDigits: 2 })}</td>
                      <td className="px-3 py-[7px]" style={{ borderBottom: "1px solid var(--pw-border)" }}><Sparkline data={r.trend} w={64} h={18} /></td>
                      <td className="px-3 py-[7px]" style={{ color: stColor, borderBottom: "1px solid var(--pw-border)" }}>● {stName}</td>
                      <td className="px-3 py-[7px]" style={{ fontFamily: "var(--pw-font-mono)", color: "var(--pw-ink-2)", borderBottom: "1px solid var(--pw-border)" }}>{r.date}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* 分页 */}
          <div className="h-9 flex items-center gap-2 px-3 text-[11.5px]" style={{ borderTop: "1px solid var(--pw-border)", color: "var(--pw-ink-2)" }}>
            共 {rows.length} 条（演示）<div className="ml-auto flex gap-1">
              {["‹", "1", "2", "3", "›"].map((p) => <button key={p} className="lab-btn px-2 py-0.5 lab-btn-ghost" style={{ height: 22 }}>{p}</button>)}
            </div>
          </div>
        </main>
        {/* 详情 */}
        <aside className="w-[260px] shrink-0" style={{ borderLeft: "1px solid var(--pw-border)", background: "var(--pw-panel)" }}>
          {selRow ? (
            <div className="p-3">
              <div className="text-[11px] mb-1" style={{ color: "var(--pw-ink-3)" }}>订单详情</div>
              <div className="text-[13px] font-semibold mb-0.5" style={{ fontFamily: "var(--pw-font-mono)" }}>{selRow.id}</div>
              <div className="text-[12px] mb-3">{selRow.company}</div>
              {[
                ["负责人", selRow.owner], ["金额", `¥${selRow.amount.toLocaleString("zh-Hans-CN")}`],
                ["状态", stMap[selRow.status][0]], ["创建日期", selRow.date], ["账期", "30 天"], ["渠道", "直销（演示）"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-1.5 text-[12px]" style={{ borderBottom: "1px solid var(--pw-border)" }}>
                  <span style={{ color: "var(--pw-ink-2)" }}>{k}</span><span style={{ fontFamily: "var(--pw-font-mono)" }}>{v}</span>
                </div>
              ))}
              <div className="flex gap-1.5 mt-3">
                <button className="lab-btn lab-btn-primary flex-1 py-1 text-[11.5px]">核销</button>
                <button className="lab-btn lab-btn-ghost flex-1 py-1 text-[11.5px]">开票</button>
              </div>
            </div>
          ) : <div className="p-3 text-[12px]" style={{ color: "var(--pw-ink-3)" }}>选择行查看详情</div>}
        </aside>
      </div>
    </div>
  );
}

function Sparkline({ data, w, h }: { data: number[]; w: number; h: number }) {
  const max = Math.max(...data);
  const d = data.map((v, i) => `${i ? "L" : "M"} ${(i / (data.length - 1)) * w} ${h - (v / max) * (h - 2)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <path d={d} fill="none" stroke="var(--pw-accent)" strokeWidth={1.5} />
    </svg>
  );
}

/* ================= 案例C：AI 产业生态图谱（移动端原型） ================= */
function CaseC() {
  const [layout, setLayout] = useState<LayoutName>("layered");
  const [region, setRegion] = useState("全部地区");
  const [sheet, setSheet] = useState<string | null>(null);
  const nodes = useMemo(() => ecoNodes.filter((n) => region === "全部地区" || n.region === region), [region]);
  const ids = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const edges = useMemo(() => ecoEdges.filter((e) => ids.has(e.from) && ids.has(e.to)), [nodes]); // eslint-disable-line
  const selNode = ecoNodes.find((n) => n.id === sheet) ?? null;
  const selEdges = selNode ? ecoEdges.filter((e) => e.from === selNode.id || e.to === selNode.id) : [];

  return (
    <div className="min-h-[880px] grid place-items-center py-4" style={{ background: "linear-gradient(160deg,#0B0F16,#07090D)" }}>
      <div>
        <div className="text-center text-[13px] mb-4" style={{ color: "#94A3B8" }}>
          案例C：AI 产业生态图谱 · 移动端原型（Spatial Intelligence × Refined Mobile）· {DEMO_NOTE}
        </div>
        <div className="phone-frame" data-style="spatial-intelligence" style={{ fontFamily: "var(--si-font-ui)" }}>
          {/* 状态栏 */}
          <div className="h-11 flex items-center justify-between px-6 pt-1 text-[12px]" style={{ color: "var(--si-ink)", background: "transparent", position: "relative", zIndex: 5 }}>
            <span>9:41</span><span style={{ fontFamily: "var(--si-font-mono)" }}>演示</span><span>􀛨 100%</span>
          </div>
          {/* 头部：标题 + 筛选 + 视图切换 */}
          <div className="px-4 pb-2" style={{ position: "relative", zIndex: 5 }}>
            <div className="text-[20px] font-semibold mb-2" style={{ color: "var(--si-ink)" }}>AI 产业图谱</div>
            <div className="flex gap-1.5 mb-2 overflow-x-auto lab-scroll">
              {ecoRegions.map((r) => (
                <button key={r} onClick={() => setRegion(r)} className="lab-chip px-2.5 py-1 text-[11px] shrink-0" data-on={region === r ? 1 : 0}
                  style={{ background: region === r ? "var(--si-node-1)" : "rgba(13,17,23,0.8)", color: region === r ? "#06121B" : "var(--si-ink-2)", border: "1px solid var(--si-panel-border)" }}>{r}</button>
              ))}
            </div>
            <div className="flex gap-1.5">
              {([["layered", "上中下游"], ["radial", "径向"], ["force", "关系网"]] as [LayoutName, string][]).map(([id, name]) => (
                <button key={id} onClick={() => setLayout(id)} className="px-2.5 py-1 text-[11px] lab-btn"
                  style={{ borderRadius: 8, background: layout === id ? "rgba(110,231,255,0.14)" : "rgba(13,17,23,0.8)", color: layout === id ? "var(--si-node-1)" : "var(--si-ink-2)", border: "1px solid var(--si-panel-border)" }}>{name}</button>
              ))}
            </div>
          </div>
          {/* 画布 */}
          <div className="absolute inset-0" style={{ top: 168, bottom: 64 }}>
            <GraphCanvas nodes={nodes} edges={edges} width={390} height={640} layout={layout} compact
              showLayerBands={layout === "layered"} layerNames={ecoLayerNames} onNodeClick={(n) => setSheet(n?.id ?? null)} />
          </div>
          {/* 底部 Tab（Refined Mobile） */}
          <div className="absolute bottom-0 inset-x-0 h-16 flex items-center justify-around text-[10.5px]"
            style={{ background: "rgba(10,13,18,0.92)", backdropFilter: "blur(14px)", borderTop: "1px solid var(--si-panel-border)", color: "var(--si-ink-2)" }}>
            {[["图谱", true], ["榜单", false], ["报告", false], ["我的", false]].map(([n, on]) => (
              <button key={n as string} className="flex flex-col items-center gap-1 lab-btn" style={{ color: on ? "var(--si-node-1)" : "var(--si-ink-2)" }}>
                <span className="w-5 h-5 rounded-md" style={{ background: on ? "var(--si-node-1)" : "rgba(148,163,184,0.25)" }} />
                {n as string}
              </button>
            ))}
          </div>
          {/* 详情底部浮层（M05 Sheet · Refined Mobile） */}
          {selNode && (
            <div className="absolute inset-0 z-10" onClick={() => setSheet(null)}>
              <div className="absolute inset-0 m-sheet-mask in" />
              <div className="absolute bottom-0 inset-x-0 m-sheet in" style={{ background: "rgba(13,17,23,0.97)", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 40, boxShadow: "0 -12px 48px rgba(0,0,0,0.6)" }}
                onClick={(e) => e.stopPropagation()}>
                <div className="w-9 h-1 rounded-full mx-auto mt-2.5 mb-3" style={{ background: "rgba(148,163,184,0.3)" }} />
                <div className="px-5 pb-4">
                  <div className="text-[16px] font-semibold mb-1" style={{ color: "var(--si-ink)" }}>{selNode.name}</div>
                  <div className="text-[11.5px] mb-3" style={{ color: "var(--si-ink-2)", fontFamily: "var(--si-font-mono)" }}>
                    {selNode.category} · {selNode.region} · {ecoLayerNames[selNode.layer]}
                  </div>
                  <div className="text-[12px] mb-1.5" style={{ color: "var(--si-ink-2)" }}>关联关系（{selEdges.length} 条 · 点击跳转）</div>
                  <div className="max-h-[180px] overflow-auto lab-scroll space-y-1">
                    {selEdges.map((e, i) => {
                      const other = ecoNodes.find((n) => n.id === (e.from === selNode.id ? e.to : e.from))!;
                      return (
                        <button key={i} className="w-full text-left px-3 py-2 text-[12px] lab-btn" style={{ background: "rgba(148,163,184,0.08)", borderRadius: 8, color: "var(--si-ink)" }}
                          onClick={() => setSheet(other.id)}>
                          <span style={{ color: e.kind === "invest" ? "var(--si-node-2)" : "var(--si-node-1)" }}>{e.kind === "supply" ? "供给" : e.kind === "invest" ? "投资" : "协作"}</span> · {other.name.replace("（演示）", "")}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
