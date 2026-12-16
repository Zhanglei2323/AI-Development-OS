import { useEffect, useMemo, useRef, useState } from "react";
import { bezierPath, interpolate, layoutForce, layoutLayered, layoutRadial, pathLength, type GEdge, type GNode, type LayoutName, type Pos } from "./graph";

/**
 * 交互图谱画布：M08 聚焦 / M09 描线 / M10 流动 / M11 布局切换 / M12 相机缩放平移。
 * 纯 SVG + rAF 实现，零图形库依赖。
 */
export function GraphCanvas(props: {
  nodes: GNode[];
  edges: GEdge[];
  width: number;
  height: number;
  layout: LayoutName;
  onNodeClick?: (n: GNode | null) => void;
  showLayerBands?: boolean;
  layerNames?: string[];
  compact?: boolean; // 移动端紧凑：小节点、少标签
}) {
  const { nodes, edges, width, height, layout, onNodeClick, showLayerBands, layerNames, compact } = props;
  const [focusId, setFocusId] = useState<string | null>(null);
  const [camera, setCamera] = useState({ x: 0, y: 0, k: 1 });
  const [drawn, setDrawn] = useState(false); // M09 首次描线
  const posRef = useRef<Map<string, Pos>>(new Map());
  const [displayPos, setDisplayPos] = useState<Map<string, Pos>>(new Map());
  const svgRef = useRef<SVGSVGElement | null>(null);

  // 布局计算 + M11 平滑切换
  const target = useMemo(() => {
    if (layout === "layered") return layoutLayered(nodes, width, height);
    if (layout === "radial") return layoutRadial(nodes, width, height);
    return layoutForce(nodes, edges, width, height);
  }, [layout, nodes, edges, width, height]);

  useEffect(() => {
    const from = posRef.current.size ? new Map(posRef.current) : target;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || from === target) {
      posRef.current = target; setDisplayPos(new Map(target)); return;
    }
    const t0 = performance.now(); let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 600);
      const cur = interpolate(from, target, p);
      posRef.current = cur; setDisplayPos(new Map(cur));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  useEffect(() => { const id = setTimeout(() => setDrawn(true), 60); return () => clearTimeout(id); }, []);

  // 邻接
  const adj = useMemo(() => {
    const m = new Map<string, Set<string>>();
    edges.forEach((e) => {
      m.set(e.from, new Set([...(m.get(e.from) ?? []), e.to]));
      m.set(e.to, new Set([...(m.get(e.to) ?? []), e.from]));
    });
    return m;
  }, [edges]);

  const neighbors = focusId ? adj.get(focusId) ?? new Set<string>() : null;

  // M12 相机：滚轮缩放（以指针为中心）+ 拖拽平移
  const dragRef = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const onWheel = (ev: React.WheelEvent) => {
    ev.preventDefault();
    const svg = svgRef.current; if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = ((ev.clientX - rect.left) / rect.width) * width;
    const my = ((ev.clientY - rect.top) / rect.height) * height;
    setCamera((c) => {
      const k2 = Math.min(2.5, Math.max(0.4, c.k * (ev.deltaY < 0 ? 1.12 : 0.89)));
      return { k: k2, x: mx - ((mx - c.x) * k2) / c.k, y: my - ((my - c.y) * k2) / c.k };
    });
  };
  const onPointerDown = (ev: React.PointerEvent) => {
    if ((ev.target as Element).classList.contains("gnode")) return;
    dragRef.current = { x: ev.clientX, y: ev.clientY, cx: camera.x, cy: camera.y };
    (ev.target as Element).setPointerCapture?.(ev.pointerId);
  };
  const onPointerMove = (ev: React.PointerEvent) => {
    const d = dragRef.current; if (!d || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = width / rect.width, sy = height / rect.height;
    setCamera((c) => ({ ...c, x: d.cx - (ev.clientX - d.x) * sx, y: d.cy - (ev.clientY - d.y) * sy }));
  };
  const onPointerUp = () => { dragRef.current = null; };

  const catColor = (cat: string) =>
    ({ 算力: "var(--si-node-1)", 模型: "var(--si-node-2)", 平台: "var(--si-node-5)", 数据: "var(--si-node-4)", 应用: "var(--si-node-3)", 资本: "var(--si-node-other)", 生态: "var(--si-node-other)" } as Record<string, string>)[cat] ?? "var(--si-node-1)";

  const hit = (id: string) => !focusId || id === focusId || neighbors!.has(id);

  return (
    <svg
      ref={svgRef}
      viewBox={`${camera.x - width / (2 * camera.k)} ${camera.y - height / (2 * camera.k)} ${width / camera.k} ${height / camera.k}`}
      className="graph-canvas w-full h-full select-none"
      style={{ background: "var(--si-canvas-radial)" }}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      onClick={(e) => { if (e.target === svgRef.current) { setFocusId(null); onNodeClick?.(null); } }}
    >
      {showLayerBands && layout === "layered" && layerNames?.map((name, i) => {
        const bandH = height / 4;
        return (
          <g key={name} opacity={0.9}>
            <rect x={0} y={i * bandH} width={width} height={bandH} fill="rgba(148,163,184,0.03)" />
            <text x={16} y={i * bandH + 24} fontSize={13} fill="rgba(148,163,184,0.55)" style={{ fontFamily: "var(--si-font-mono)" }}>{name}</text>
            <line x1={0} y1={i * bandH} x2={width} y2={i * bandH} stroke="var(--si-grid-line)" />
          </g>
        );
      })}
      {/* 边 M09/M10 */}
      {edges.map((e, i) => {
        const a = displayPos.get(e.from), b = displayPos.get(e.to);
        if (!a || !b) return null;
        const active = focusId ? e.from === focusId || e.to === focusId : false;
        const dimmed = focusId ? !active : false;
        const d = bezierPath(a, b, 0.22);
        const len = pathLength(a, b);
        const stroke = active ? (e.kind === "invest" ? "var(--si-node-2)" : "var(--si-edge-flow)") : "var(--si-edge)";
        return (
          <path key={i} d={d} fill="none" stroke={stroke}
            strokeWidth={Math.max(1, e.weight * 0.8)} opacity={dimmed ? 0.1 : active ? 0.95 : 0.55}
            strokeDasharray={e.kind === "invest" ? "2 6" : undefined}
            className={`gedge draw-line${drawn ? " in" : ""}${active && e.kind !== "invest" ? " flow-line" : ""}`}
            style={{ ["--len" as string]: len, transitionDuration: "700ms" }} />
        );
      })}
      {/* 节点 */}
      {nodes.map((n) => {
        const p = displayPos.get(n.id); if (!p) return null;
        const r = (compact ? 9 : 12) + n.weight * (compact ? 1.6 : 2.4);
        const isF = n.id === focusId;
        const on = hit(n.id);
        const color = catColor(n.category);
        return (
          <g key={n.id} transform={`translate(${p.x},${p.y})`} opacity={on ? 1 : 0.22} className="gnode"
            style={{ cursor: "pointer", transition: "opacity 240ms ease" }}
            onClick={(ev) => { ev.stopPropagation(); setFocusId(isF ? null : n.id); onNodeClick?.(isF ? null : n); }}>
            {isF && <circle r={r + 8} fill="none" stroke={color} strokeWidth={1} opacity={0.5} className="breath" style={{ ["--glow" as string]: "transparent" }} />}
            <circle r={r} fill={color} opacity={isF ? 1 : 0.92}
              style={{ filter: isF ? `drop-shadow(0 0 12px ${color})` : undefined, transition: "r 300ms var(--si-ease-spatial), opacity 240ms ease" }} />
            {camera.k > 0.7 && (
              <text y={r + 14} textAnchor="middle" fontSize={compact ? 10 : 12} fill={on ? "var(--si-ink)" : "rgba(148,163,184,0.4)"} style={{ fontFamily: "var(--si-font-ui)", pointerEvents: "none" }}>
                {n.name.replace("（演示）", "")}
              </text>
            )}
          </g>
        );
      })}
      {/* 复位按钮（SVG 内，右下） */}
      <g transform={`translate(${width - 74},${height - 30})`} style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); setCamera({ x: width / 2, y: height / 2, k: 1 }); setFocusId(null); onNodeClick?.(null); }}>
        <rect x={-34} y={-14} width={68} height={28} rx={6} fill="rgba(13,17,23,0.85)" stroke="var(--si-panel-border)" />
        <text textAnchor="middle" dominantBaseline="middle" fontSize={12} fill="var(--si-ink-2)">复位视图</text>
      </g>
    </svg>
  );
}

/** 图例 */
export function GraphLegend({ nodes }: { nodes: GNode[] }) {
  const cats = [...new Set(nodes.map((n) => n.category))];
  const colorOf = (c: string) =>
    ({ 算力: "var(--si-node-1)", 模型: "var(--si-node-2)", 平台: "var(--si-node-5)", 数据: "var(--si-node-4)", 应用: "var(--si-node-3)", 资本: "var(--si-node-other)", 生态: "var(--si-node-other)" } as Record<string, string>)[c] ?? "var(--si-node-1)";
  return (
    <div className="flex flex-wrap gap-2 text-[11px]" style={{ color: "var(--si-ink-2)" }}>
      {cats.map((c) => (
        <span key={c} className="inline-flex items-center gap-1.5">
          <i className="w-2 h-2 rounded-full inline-block" style={{ background: colorOf(c) }} />{c}
        </span>
      ))}
    </div>
  );
}
