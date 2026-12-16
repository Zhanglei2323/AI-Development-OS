/** 图谱引擎：三种布局（分层/径向/力导向）+ 演示数据模型（M08-M12 的实现基础） */

export interface GNode {
  id: string;
  name: string;
  layer: number;          // 0=上游 1=中游 2=下游 3=应用/其它
  category: string;
  region: string;
  weight: number;         // 1-5 重要度
}
export interface GEdge { from: string; to: string; kind: "supply" | "invest" | "coop"; weight: number }
export interface Pos { x: number; y: number }

export type LayoutName = "layered" | "radial" | "force";

/** 分层布局：上中下游行排布（产业链标准视图） */
export function layoutLayered(nodes: GNode[], w: number, h: number): Map<string, Pos> {
  const m = new Map<string, Pos>();
  const rows = new Map<number, GNode[]>();
  nodes.forEach((n) => rows.set(n.layer, [...(rows.get(n.layer) ?? []), n]));
  const rowGap = h / Math.max(rows.size, 1);
  rows.forEach((row, layer) => {
    const y = rowGap * layer + rowGap / 2;
    const gap = w / Math.max(row.length, 1);
    row.forEach((n, i) => m.set(n.id, { x: gap * i + gap / 2, y }));
  });
  return m;
}

/** 径向布局：核心环 + 外环 */
export function layoutRadial(nodes: GNode[], w: number, h: number): Map<string, Pos> {
  const m = new Map<string, Pos>();
  const cx = w / 2, cy = h / 2;
  const byLayer = new Map<number, GNode[]>();
  nodes.forEach((n) => byLayer.set(n.layer, [...(byLayer.get(n.layer) ?? []), n]));
  const rings = [...byLayer.keys()].sort((a, b) => a - b);
  rings.forEach((layer, ri) => {
    const row = byLayer.get(layer)!;
    const r = ri === 0 ? 0 : (Math.min(w, h) / 2.4) * (ri / Math.max(rings.length - 1, 1));
    row.forEach((n, i) => {
      const a = (i / row.length) * Math.PI * 2 - Math.PI / 2 + (ri * 0.5);
      m.set(n.id, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    });
  });
  return m;
}

/** 力导向（简化弹簧模型，迭代收敛） */
export function layoutForce(nodes: GNode[], edges: GEdge[], w: number, h: number, iterations = 220): Map<string, Pos> {
  const idx = new Map(nodes.map((n, i) => [n.id, i]));
  const px = nodes.map((_, i) => w / 2 + Math.cos((i / nodes.length) * Math.PI * 2) * (Math.min(w, h) / 3));
  const py = nodes.map((_, i) => h / 2 + Math.sin((i / nodes.length) * Math.PI * 2) * (Math.min(w, h) / 3));
  const REP = 26000, SPRING = 0.012, LEN = 130, CENTER = 0.008, DAMP = 0.86;
  let vx = new Array(nodes.length).fill(0), vy = new Array(nodes.length).fill(0);
  for (let it = 0; it < iterations; it++) {
    const fx = new Array(nodes.length).fill(0), fy = new Array(nodes.length).fill(0);
    for (let i = 0; i < nodes.length; i++) {
      fx[i] += (w / 2 - px[i]) * CENTER; fy[i] += (h / 2 - py[i]) * CENTER;
      for (let j = i + 1; j < nodes.length; j++) {
        let dx = px[i] - px[j], dy = py[i] - py[j];
        let d2 = dx * dx + dy * dy || 1;
        const f = REP / d2;
        const d = Math.sqrt(d2);
        fx[i] += (dx / d) * f; fy[i] += (dy / d) * f;
        fx[j] -= (dx / d) * f; fy[j] -= (dy / d) * f;
      }
    }
    edges.forEach((e) => {
      const i = idx.get(e.from)!, j = idx.get(e.to)!;
      const dx = px[j] - px[i], dy = py[j] - py[i];
      const d = Math.hypot(dx, dy) || 1;
      const f = (d - LEN) * SPRING * (1 + e.weight * 0.15) * 60;
      fx[i] += (dx / d) * f; fy[i] += (dy / d) * f;
      fx[j] -= (dx / d) * f; fy[j] -= (dy / d) * f;
    });
    for (let i = 0; i < nodes.length; i++) {
      vx[i] = (vx[i] + fx[i] * 0.01) * DAMP; vy[i] = (vy[i] + fy[i] * 0.01) * DAMP;
      px[i] = Math.min(w - 30, Math.max(30, px[i] + vx[i]));
      py[i] = Math.min(h - 30, Math.max(30, py[i] + vy[i]));
    }
  }
  const m = new Map<string, Pos>();
  nodes.forEach((n, i) => m.set(n.id, { x: px[i], y: py[i] }));
  return m;
}

/** 平滑布局切换插值（M11）：from→to 位置插值，eased t */
export function interpolate(from: Map<string, Pos>, to: Map<string, Pos>, t: number): Map<string, Pos> {
  const m = new Map<string, Pos>();
  const e = 1 - Math.pow(1 - t, 3);
  to.forEach((p, id) => {
    const f = from.get(id) ?? p;
    m.set(id, { x: f.x + (p.x - f.x) * e, y: f.y + (p.y - f.y) * e });
  });
  return m;
}

/** 三次贝塞尔路径（M09） */
export function bezierPath(a: Pos, b: Pos, curvature = 0.25): string {
  const mx = (a.x + b.x) / 2, dy = (b.y - a.y) * curvature;
  return `M ${a.x} ${a.y} C ${mx} ${a.y + dy}, ${mx} ${b.y - dy}, ${b.x} ${b.y}`;
}
export function pathLength(a: Pos, b: Pos): number {
  return Math.hypot(b.x - a.x, b.y - a.y) * 1.15;
}
