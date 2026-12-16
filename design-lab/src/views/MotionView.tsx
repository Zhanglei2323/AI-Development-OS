import { useEffect, useRef, useState } from "react";
import { easings, useFlip, useInView } from "../lib/motion";

/** 动效实验室：MOTION-SYSTEM 14 项模式逐一实机运行（对应 design/motion/MOTION-SYSTEM.md 编号） */

function Slot({ id, name, desc, children }: { id: string; name: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="lab-card p-4 flex flex-col gap-3 min-h-[168px]">
      <div className="flex items-baseline gap-2">
        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded" style={{ background: "var(--lab-surface-2)", color: "var(--lab-accent)" }}>{id}</span>
        <span className="text-[13px] font-semibold">{name}</span>
      </div>
      <span className="text-[11.5px] leading-snug" style={{ color: "var(--lab-ink-3)" }}>{desc}</span>
      <div className="flex-1 flex items-center justify-center">{children}</div>
    </div>
  );
}

const Btn = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button {...p} className={`lab-btn px-3 py-1.5 text-[12px] ${p.className ?? ""}`} />
);

/* M03/M04 FLIP 简易演示：位移过渡 */
function FlipDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative w-[240px] h-[92px]">
      <div className="absolute inset-0 grid place-items-center">
        <div data-flip-key="c" className="lab-card grid place-items-center text-[12px]"
          style={{
            width: open ? 220 : 96, height: open ? 80 : 40,
            transition: `width 360ms ${easings.spring}, height 360ms ${easings.spring}, box-shadow 360ms ${easings.spring}`,
            boxShadow: open ? "var(--lab-shadow-hover)" : "var(--lab-shadow-card)",
          }}>
          {open ? "卡片展开 Card Expanded" : "Card"}
        </div>
      </div>
      <Btn className="absolute -bottom-1 left-1/2 -translate-x-1/2 lab-btn-ghost" onClick={() => setOpen(!open)}>{open ? "收起" : "展开"}</Btn>
    </div>
  );
}

/* M06 列表重排 */
function ReorderDemo() {
  const [list, setList] = useState([1, 2, 3, 4, 5]);
  const ref = useFlip([list]);
  return (
    <div className="text-center">
      <div ref={ref as React.RefObject<HTMLDivElement>} className="flex gap-1.5 mb-2 justify-center">
        {list.map((n) => (
          <div key={n} data-flip-key={n} className="lab-card w-9 h-9 grid place-items-center text-[13px] font-medium"
            style={{ background: n === 3 ? "var(--lab-accent)" : "var(--lab-surface)", color: n === 3 ? "#fff" : "var(--lab-ink)" }}>{n}</div>
        ))}
      </div>
      <Btn className="lab-btn-ghost" onClick={() => setList([...list].sort(() => Math.random() - 0.5))}>打乱重排</Btn>
    </div>
  );
}

/* M07 数据变化 */
function DataDemo() {
  const [v, setV] = useState(64);
  const [tick, setTick] = useState(0);
  const shown = useRef(64);
  useEffect(() => {
    const t0 = performance.now(); let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 700);
      shown.current = shown.current + (v - shown.current) * (1 - Math.pow(1 - p, 3));
      setTick(tick + p);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [v]); // eslint-disable-line
  const bars = [0.4, 0.7, 0.55, 0.9, 0.75];
  return (
    <div className="text-center w-[220px]">
      <div className="text-[26px] font-semibold mb-1" style={{ fontFamily: "var(--si-font-mono, monospace)" }}>{Math.round(shown.current)}%</div>
      <div className="flex gap-1 items-end h-10 mb-2 justify-center">
        {bars.map((b, i) => (
          <div key={i} className="w-5 rounded-t grow-bar" style={{ height: `${b * (shown.current / 64)}px`, background: i === 3 ? "var(--lab-accent)" : "color-mix(in srgb, var(--lab-ink-3) 40%, transparent)", transitionDelay: `${i * 40}ms` }} />
        ))}
      </div>
      <Btn className="lab-btn-ghost" onClick={() => setV(40 + Math.round(Math.random() * 60))}>数据更新</Btn>
    </div>
  );
}

/* M10 流动线 */
function FlowDemo() {
  return (
    <svg viewBox="0 0 200 60" width={200} height={60}>
      <path d="M 10 30 C 60 30, 60 12, 100 12 S 150 48, 190 44" fill="none" stroke="var(--si-edge)" strokeWidth={1.5} />
      <path d="M 10 30 C 60 30, 60 12, 100 12 S 150 48, 190 44" fill="none" stroke="var(--si-edge-flow)" strokeWidth={1.5} className="flow-line" />
      <circle r={5} fill="var(--si-node-1)" cx={10} cy={30} /><circle r={4} fill="var(--si-node-2)" cx={100} cy={12} /><circle r={4} fill="var(--si-node-3)" cx={190} cy={44} />
    </svg>
  );
}

/* M12 相机缩放 */
function CameraDemo() {
  const [k, setK] = useState(1);
  return (
    <div className="text-center">
      <div className="w-[200px] h-[92px] rounded-lg overflow-hidden mx-auto mb-2" style={{ background: "var(--si-canvas-radial)", border: "1px solid var(--lab-border)" }}>
        <div className="w-full h-full flex items-center justify-center gap-3" style={{ transform: `scale(${k})`, transition: `transform 280ms ${easings.out}` }}>
          <span className="w-3 h-3 rounded-full" style={{ background: "var(--si-node-1)" }} />
          <span className="w-5 h-5 rounded-full" style={{ background: "var(--si-node-2)", boxShadow: "0 0 16px var(--si-node-2)" }} />
          <span className="w-3 h-3 rounded-full" style={{ background: "var(--si-node-3)" }} />
        </div>
      </div>
      <div className="flex gap-1 justify-center">
        <Btn className="lab-btn-ghost" onClick={() => setK(Math.min(2.2, k + 0.3))}>缩放 +</Btn>
        <Btn className="lab-btn-ghost" onClick={() => setK(Math.max(0.6, k - 0.3))}>缩放 −</Btn>
      </div>
    </div>
  );
}

/* M13 呼吸辉光 */
function BreathDemo() {
  const [on, setOn] = useState(true);
  return (
    <div className="text-center">
      <div className={`w-14 h-14 rounded-full mx-auto mb-3 grid place-items-center text-white ${on ? "breath" : ""}`}
        style={{ background: "var(--si-node-1)", ["--glow" as string]: "color-mix(in srgb, var(--si-node-1) 55%, transparent)" }}>
        <span className="text-[11px]">AI</span>
      </div>
      <Btn className="lab-btn-ghost" onClick={() => setOn(!on)}>{on ? "停止" : "开始"}</Btn>
    </div>
  );
}

/* M14 3D 空间 */
function Space3DDemo() {
  return (
    <div className="scene3d w-[210px] h-[104px] grid place-items-center">
      <div className="card3d flex gap-2" style={{ transformStyle: "preserve-3d" }}>
        {[1, 2, 3].map((i) => (
          <div key={i} className="lab-card w-14 h-16 grid place-items-center text-[12px]"
            style={{ transform: `translateZ(${(3 - i) * 18}px)`, background: i === 2 ? "color-mix(in srgb, var(--lab-accent) 14%, var(--lab-surface))" : "var(--lab-surface)" }}>
            层{i}
          </div>
        ))}
      </div>
    </div>
  );
}

export function MotionView() {
  const io = useInView<HTMLDivElement>(0.15);
  return (
    <div ref={io.ref}>
      <div className={`m-enter${io.inView ? " in" : ""} mb-8`}>
        <h1 className="text-3xl font-bold tracking-tight mb-1.5">动效实验室</h1>
        <p className="text-[14px]" style={{ color: "var(--lab-ink-2)" }}>
          14 项模式 · 纯 CSS/WAAPI/rAF 零依赖实现 · 触发条件/时长/缓动/降级定义见 design/motion/MOTION-SYSTEM.md · 系统开启「减少动态效果」时全部退化为瞬时态
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        <Slot id="M01" name="组件微交互" desc="按压 0.97 缩放 · hover 上浮（本页所有按钮）"><Btn className="lab-btn-primary">按我试试</Btn></Slot>
        <Slot id="M02" name="页面渐进入场" desc="fade + 12px 上浮 420ms（本页各卡片入场即此模式）">
          <div className="w-16 h-16 rounded-xl" style={{ background: "color-mix(in srgb, var(--lab-accent) 25%, var(--lab-surface-2))" }} />
        </Slot>
        <Slot id="M03/M04" name="卡片展开·共享元素" desc="FLIP 尺寸/圆角/阴影插值 360ms"><FlipDemo /></Slot>
        <Slot id="M05" name="底部浮层及弹窗" desc="Sheet 滑入 + 遮罩渐深（组件库页⑤可交互）">
          <div className="w-[140px] h-[70px] rounded-lg relative overflow-hidden" style={{ background: "var(--lab-surface-2)" }}>
            <div className="absolute bottom-0 inset-x-0 h-9 m-sheet in flex items-center justify-center text-[11px] lab-card" style={{ borderRadius: "10px 10px 0 0" }}>Sheet 已滑入</div>
          </div>
        </Slot>
        <Slot id="M06" name="列表重排及筛选" desc="FLIP 位移 + 交错淡入"><ReorderDemo /></Slot>
        <Slot id="M07" name="数据增长过渡" desc="计数滚动 + 柱高插值 700ms"><DataDemo /></Slot>
        <Slot id="M08" name="节点聚焦及高亮" desc="聚焦放大·邻域保持·余者雾化（图谱页实机）">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full" style={{ background: "var(--si-node-1)", boxShadow: "0 0 14px var(--si-node-1)" }} />
            <span className="w-3 h-3 rounded-full" style={{ background: "var(--si-node-2)" }} />
            <span className="w-3 h-3 rounded-full opacity-25" style={{ background: "var(--si-node-3)" }} />
          </div>
        </Slot>
        <Slot id="M09" name="贝塞尔关系线绘制" desc="dashoffset 描线 700ms（入场已演示）">
          <svg viewBox="0 0 120 40" width={130} height={44}>
            <path d="M 6 20 C 40 20, 40 8, 60 8 S 100 34, 114 30" fill="none" stroke="var(--lab-accent)" strokeWidth={2} className="draw-line in" style={{ ["--len" as string]: 160 }} />
          </svg>
        </Slot>
        <Slot id="M10" name="关系线流动" desc="1.6s 线性循环 · 表达方向与活跃"><FlowDemo /></Slot>
        <Slot id="M11" name="图谱布局切换" desc="分层⇄径向⇄力导向 600ms 插值（图谱页实机）">
          <Btn className="lab-btn-ghost" onClick={() => document.getElementById("nav-graph-btn")?.click()}>去图谱页体验 →</Btn>
        </Slot>
        <Slot id="M12" name="空间相机缩放" desc="以中心缩放 280ms + 惯性"><CameraDemo /></Slot>
        <Slot id="M13" name="呼吸光晕" desc="2.4s 正弦呼吸 · 仅聚焦对象"><BreathDemo /></Slot>
        <Slot id="M14" name="3D 交互及空间转场" desc="CSS 3D 悬停倾斜 + 层深（hover 本卡片组）"><Space3DDemo /></Slot>
      </div>
    </div>
  );
}
