import { useMemo, useState } from "react";
import { GraphCanvas, GraphLegend } from "../lib/GraphCanvas";
import type { LayoutName } from "../lib/graph";
import { DEMO_NOTE, ecoEdges, ecoLayerNames, ecoNodes, ecoRegions } from "../lib/data";

/** 图谱 · 数据可视化 · 3D 空间（GraphCanvas 完整交互 + 分类筛选 + 视图切换 + 详情面板） */

const LAYOUTS: { id: LayoutName; name: string }[] = [
  { id: "layered", name: "分层视图" },
  { id: "radial", name: "径向视图" },
  { id: "force", name: "力导向" },
];

export function GraphView() {
  const [layout, setLayout] = useState<LayoutName>("layered");
  const [region, setRegion] = useState("全部地区");
  const [sel, setSel] = useState<string | null>(null);
  const [cats, setCats] = useState<string[]>([]);

  const allCats = useMemo(() => [...new Set(ecoNodes.map((n) => n.category))], []);
  const nodes = useMemo(() => ecoNodes.filter((n) => (region === "全部地区" || n.region === region) && (cats.length === 0 || cats.includes(n.category))), [region, cats]);
  const ids = new Set(nodes.map((n) => n.id));
  const edges = useMemo(() => ecoEdges.filter((e) => ids.has(e.from) && ids.has(e.to)), [nodes]); // eslint-disable-line
  const selNode = nodes.find((n) => n.id === sel) ?? null;
  const selEdges = selNode ? ecoEdges.filter((e) => e.from === selNode.id || e.to === selNode.id) : [];

  return (
    <div>
      <div className="m-enter in mb-6">
        <h1 className="text-3xl font-bold tracking-tight mb-1.5">图谱 · 数据可视化 · 3D</h1>
        <p className="text-[14px]" style={{ color: "var(--lab-ink-2)" }}>
          交互：点击节点聚焦（M08）· 滚轮缩放/拖拽平移（M12）· 视图切换平滑过渡（M11）· 活跃关系流动（M10）。{DEMO_NOTE}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex gap-1 p-1 rounded-xl lab-card">
          {LAYOUTS.map((l) => (
            <button key={l.id} onClick={() => setLayout(l.id)} className="px-3 py-1.5 text-[12.5px] lab-btn"
              style={{ background: layout === l.id ? "var(--si-node-1)" : "transparent", color: layout === l.id ? "#06121B" : "var(--si-ink-2)", borderRadius: 8 }}>
              {l.name}
            </button>
          ))}
        </div>
        <select value={region} onChange={(e) => setRegion(e.target.value)} className="lab-input px-2.5 py-1.5 text-[12.5px]" aria-label="地区筛选">
          {ecoRegions.map((r) => <option key={r}>{r}</option>)}
        </select>
        <div className="flex gap-1.5">
          {allCats.map((c) => (
            <button key={c} className="lab-chip px-2.5 py-1 text-[11.5px]" data-on={cats.includes(c) ? 1 : 0}
              onClick={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}>{c}</button>
          ))}
        </div>
        <GraphLegend nodes={nodes} />
      </div>

      <div className="flex gap-4 flex-col lg:flex-row">
        <div className="lab-card overflow-hidden flex-1" style={{ height: 520, border: "1px solid var(--si-panel-border)" }}>
          <GraphCanvas nodes={nodes} edges={edges} width={1000} height={640} layout={layout}
            showLayerBands={layout === "layered"} layerNames={ecoLayerNames}
            onNodeClick={(n) => setSel(n?.id ?? null)} />
        </div>
        <div className="w-full lg:w-[300px] space-y-3">
          {selNode ? (
            <div className="lab-card p-4" style={{ background: "var(--si-panel)", border: "1px solid var(--si-panel-border)" }}>
              <div className="text-[15px] font-semibold" style={{ color: "var(--si-ink)" }}>{selNode.name}</div>
              <div className="text-[12px] mt-1 mb-3" style={{ color: "var(--si-ink-2)", fontFamily: "var(--si-font-mono)" }}>
                {selNode.category} · {selNode.region} · 层级 {ecoLayerNames[selNode.layer] ?? selNode.layer}
              </div>
              <div className="text-[12px] mb-1.5" style={{ color: "var(--si-ink-2)" }}>关联关系（{selEdges.length}）</div>
              {selEdges.map((e, i) => {
                const other = ecoNodes.find((n) => n.id === (e.from === selNode.id ? e.to : e.from))!;
                return (
                  <button key={i} className="block w-full text-left px-2 py-1.5 mb-1 rounded-md text-[12px] lab-btn"
                    style={{ background: "rgba(148,163,184,0.08)", color: "var(--si-ink)" }}
                    onClick={() => setSel(other.id)}>
                    <span style={{ color: e.kind === "invest" ? "var(--si-node-2)" : "var(--si-node-1)" }}>{e.kind === "supply" ? "→ 供给" : e.kind === "invest" ? "→ 投资" : "→ 协作"}</span> · {other.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="lab-card p-4 text-[12.5px]" style={{ background: "var(--si-panel)", color: "var(--si-ink-2)", border: "1px solid var(--si-panel-border)" }}>
              点击画布中的节点查看详情；右侧面板列出全部关联关系，可点击跳转聚焦。空白处点击或「复位视图」退出聚焦。
            </div>
          )}
          <div className="lab-card p-4" style={{ background: "var(--si-panel)", border: "1px solid var(--si-panel-border)" }}>
            <div className="text-[13px] font-semibold mb-2" style={{ color: "var(--si-ink)" }}>边语义</div>
            <div className="space-y-1.5 text-[12px]" style={{ color: "var(--si-ink-2)" }}>
              <div>—— 实线：供给关系（粗细=权重）</div>
              <div>− − 虚线（紫）：投资关系</div>
              <div>～～ 流动：当前聚焦的活跃关系</div>
            </div>
          </div>
        </div>
      </div>

      {/* 3D 空间示例（CSS 3D，零 WebGL 依赖；Three.js 为 P3+ 可选升级） */}
      <div className="mt-8 lab-card p-6 overflow-hidden" style={{ background: "var(--si-canvas-radial)", border: "1px solid var(--si-panel-border)" }}>
        <div className="text-[13px] mb-4" style={{ color: "var(--si-ink-2)" }}>3D 空间交互示例（M14 · CSS 3D · 悬停体验层间纵深）</div>
        <div className="scene3d flex gap-5 justify-center py-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card3d w-32 h-40 rounded-xl p-3 flex flex-col justify-between"
              style={{
                background: "var(--si-panel)", border: "1px solid var(--si-panel-border)",
                transform: `rotateY(${(i - 1.5) * 10}deg) translateZ(${Math.abs(i - 1.5) * -30 + 20}px)`,
                boxShadow: "0 20px 50px rgba(0,0,0,0.45)",
              }}>
              <span className="text-[11px]" style={{ color: "var(--si-node-1)", fontFamily: "var(--si-font-mono)" }}>LAYER-{i}</span>
              <div className="w-8 h-8 rounded-full" style={{ background: ["var(--si-node-1)", "var(--si-node-2)", "var(--si-node-3)", "var(--si-node-4)"][i], boxShadow: `0 0 18px ${["var(--si-node-1)", "var(--si-node-2)", "var(--si-node-3)", "var(--si-node-4)"][i]}` }} />
              <span className="text-[11.5px]" style={{ color: "var(--si-ink-2)" }}>{["算力底座", "模型层", "平台层", "应用层"][i]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
