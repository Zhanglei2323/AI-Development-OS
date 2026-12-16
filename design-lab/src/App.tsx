import { useEffect, useState } from "react";
import { ComponentsView } from "./views/Components";
import { MotionView } from "./views/MotionView";
import { GraphView } from "./views/GraphView";
import { TokensView } from "./views/TokensView";
import { CasesView } from "./views/CasesView";

export const STYLES = [
  { id: "apple-spatial", name: "Apple Spatial", zh: "空间极简" },
  { id: "precision-workspace", name: "Precision Workspace", zh: "精密工作台" },
  { id: "spatial-intelligence", name: "Spatial Intelligence", zh: "空间智能" },
  { id: "refined-mobile", name: "Refined Mobile", zh: "精致移动端" },
  { id: "immersive-motion", name: "Immersive Motion", zh: "沉浸式动态" },
  { id: "editorial-modernism", name: "Editorial Modernism", zh: "现代主义排版" },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];

const NAV = [
  { id: "overview", label: "总览" },
  { id: "components", label: "组件库" },
  { id: "motion", label: "动效实验室" },
  { id: "graph", label: "图谱·可视化·3D" },
  { id: "tokens", label: "Tokens" },
  { id: "caseA", label: "案例A·AI工作台" },
  { id: "caseB", label: "案例B·管理后台" },
  { id: "caseC", label: "案例C·产业图谱" },
] as const;
type ViewId = (typeof NAV)[number]["id"] | "styles";

const CASE_STYLE: Record<string, StyleId> = { caseA: "apple-spatial", caseB: "precision-workspace", caseC: "spatial-intelligence" };
const DARK_DEFAULT: StyleId[] = ["precision-workspace", "spatial-intelligence", "immersive-motion"];

export default function App() {
  const qv = typeof location !== "undefined" ? new URLSearchParams(location.search).get("v") : null;
  const [view, setViewRaw] = useState<ViewId>(NAV.some((n) => n.id === qv) ? (qv as ViewId) : "overview");
  const [style, setStyle] = useState<StyleId>("apple-spatial");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [errors, setErrors] = useState(0);

  const setView = (v: ViewId) => {
    setViewRaw(v);
    history.replaceState(null, "", `?v=${v}`);
  };

  useEffect(() => {
    if (view in CASE_STYLE) {
      setStyle(CASE_STYLE[view]);
      setTheme(DARK_DEFAULT.includes(CASE_STYLE[view]) ? "dark" : "light");
    }
  }, [view]);

  useEffect(() => {
    const t = setInterval(() => setErrors((window as never as { __labErrors?: string[] }).__labErrors?.length ?? 0), 800);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="lab-root" data-style={style} data-theme={theme}>
      {/* 顶栏 */}
      <header className="sticky top-0 z-40 backdrop-blur" style={{ background: "var(--lab-glass-bg)", backdropFilter: "var(--lab-glass)", borderBottom: "1px solid var(--lab-border)" }}>
        <div className="max-w-[1400px] mx-auto px-5 h-14 flex items-center gap-4">
          <div className="font-semibold tracking-tight flex items-center gap-2 shrink-0" style={{ fontFamily: "var(--lab-font-display, var(--lab-font))" }}>
            <span className="w-2 h-2 rounded-full" style={{ background: "var(--lab-accent)" }} />
            Design Lab
          </div>
          <nav className="flex gap-1 overflow-x-auto lab-scroll text-[13px] flex-1">
            {NAV.map((n) => (
              <button key={n.id} id={`nav-${n.id}-btn`} onClick={() => setView(n.id)} className="px-3 py-1.5 rounded-full whitespace-nowrap lab-btn"
                style={{ background: view === n.id ? "var(--lab-accent)" : "transparent", color: view === n.id ? "#fff" : "var(--lab-ink-2)" }}>
                {n.label}
              </button>
            ))}
          </nav>
          <select value={style} onChange={(e) => { setStyle(e.target.value as StyleId); setTheme(DARK_DEFAULT.includes(e.target.value as StyleId) ? "dark" : "light"); }}
            className="lab-input text-[12px] px-2 py-1.5 shrink-0" aria-label="切换风格">
            {STYLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="lab-btn lab-btn-ghost px-2.5 py-1.5 text-[12px] shrink-0">
            {theme === "dark" ? "☀ 亮" : "☾ 暗"}
          </button>
          <span title="页面运行时错误计数（验收自检）" className="text-[11px] px-2 py-1 rounded-full shrink-0"
            style={{ border: "1px solid var(--lab-border)", color: errors > 0 ? "var(--lab-danger)" : "var(--lab-ink-3)" }}>
            ERR:{errors}
          </span>
        </div>
      </header>

      {/* 视图 */}
      <main className="max-w-[1400px] mx-auto px-5 py-8">
        {view === "overview" && <Overview onOpen={setView} onStyle={setStyle} />}
        {view === "components" && <ComponentsView />}
        {view === "motion" && <MotionView />}
        {view === "graph" && <GraphView />}
        {view === "tokens" && <TokensView />}
        {view === "caseA" && <CasesView which="A" />}
        {view === "caseB" && <CasesView which="B" />}
        {view === "caseC" && <CasesView which="C" />}
      </main>

      <footer className="max-w-[1400px] mx-auto px-5 py-8 text-[12px] flex flex-wrap gap-x-6 gap-y-1" style={{ color: "var(--lab-ink-3)" }}>
        <span>AI Development OS · Design Lab v0.2.0</span>
        <span>六套设计引擎 · 组件/动效/图谱资产 · 数据均为演示数据</span>
        <span>启动：pnpm dev → http://127.0.0.1:5180</span>
      </footer>
    </div>
  );
}

function Overview(props: { onOpen: (v: ViewId) => void; onStyle: (s: StyleId) => void }) {
  const cards = [
    { id: "apple-spatial", desc: "空间即层次·毛玻璃·弹簧动效", demo: { bg: "#F5F5F7", card: "rgba(255,255,255,.9)", accent: "#0071E3", r: 18 } },
    { id: "precision-workspace", desc: "1px 线条·高密度·等宽数据", demo: { bg: "#0F1115", card: "#161A22", accent: "#4C8DFF", r: 6 } },
    { id: "spatial-intelligence", desc: "暗色画布·发光节点·连续空间", demo: { bg: "#07090D", card: "#11161F", accent: "#6EE7FF", r: 12 } },
    { id: "refined-mobile", desc: "拇指热区·Sheet 层级·触觉反馈", demo: { bg: "#F2F2F7", card: "#FFFFFF", accent: "#007AFF", r: 16 } },
    { id: "immersive-motion", desc: "全屏章节·电影节奏·一镜到底", demo: { bg: "#0A0A0B", card: "#16161A", accent: "#FF5C38", r: 8 } },
    { id: "editorial-modernism", desc: "排版即界面·纸与墨·规则线", demo: { bg: "#FAF9F6", card: "#FFFFFF", accent: "#9A3412", r: 0 } },
  ];
  return (
    <div>
      <div className="m-enter in mb-8">
        <h1 className="text-4xl font-bold tracking-tight mb-2" style={{ fontFamily: "var(--lab-font-display, var(--lab-font))" }}>六套设计引擎</h1>
        <p className="text-[15px] max-w-[640px]" style={{ color: "var(--lab-ink-2)" }}>
          每套风格具备独立的设计语言、Tokens、组件与动效参数——不是换色皮肤。点击卡片进入组件库预览，或用顶栏切换全局风格。
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 m-stagger in">
        {cards.map((c) => (
          <button key={c.id} className="lab-card m01-hover text-left overflow-hidden"
            onClick={() => { props.onStyle(c.id as StyleId); props.onOpen("components"); }}>
            <div className="h-36 p-5 flex flex-col justify-between" style={{ background: c.demo.bg }}>
              <div className="flex gap-2">
                <span className="px-3 py-1 text-[11px] font-medium" style={{ background: c.demo.card, color: "#1D1D1F", borderRadius: c.demo.r / 1.5, border: "1px solid rgba(128,128,128,.15)" }}>卡片 Card</span>
                <span className="px-3 py-1 text-[11px] font-medium text-white" style={{ background: c.demo.accent, borderRadius: c.demo.r / 1.5 }}>主按钮</span>
              </div>
              <div className="flex items-end gap-1.5">
                {[36, 24, 44, 18, 30].map((h, i) => (
                  <span key={i} className="w-4 rounded-t" style={{ height: h, background: i === 2 ? c.demo.accent : "rgba(128,128,140,.4)" }} />
                ))}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="font-semibold">{STYLES.find((s) => s.id === c.id)!.name}</div>
              <div className="text-[13px] mt-1" style={{ color: "var(--lab-ink-2)" }}>{c.desc}</div>
            </div>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
        {[
          { id: "motion" as ViewId, t: "动效实验室", d: "14 项模式实机运行" },
          { id: "graph" as ViewId, t: "图谱·可视化·3D", d: "聚焦/流动/布局切换" },
          { id: "caseA" as ViewId, t: "三个参考案例", d: "AI工作台/后台/图谱" },
          { id: "tokens" as ViewId, t: "Design Tokens", d: "六套令牌对照" },
        ].map((x) => (
          <button key={x.t} className="lab-card m01-hover p-4 text-left" onClick={() => props.onOpen(x.id)}>
            <div className="text-[14px] font-medium">{x.t}</div>
            <div className="text-[12px] mt-1" style={{ color: "var(--lab-ink-2)" }}>{x.d}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
