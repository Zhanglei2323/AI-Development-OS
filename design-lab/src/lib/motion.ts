import { useEffect, useRef, useState } from "react";

/** 动效系统缓动库（与 design/motion/MOTION-SYSTEM.md §2 一致） */
export const easings = {
  out: "cubic-bezier(0,0,0.2,1)",
  standard: "cubic-bezier(0.4,0,0.2,1)",
  spring: "cubic-bezier(0.32,0.72,0,1)",
  reveal: "cubic-bezier(0.16,1,0.3,1)",
  spatial: "cubic-bezier(0.22,1,0.36,1)",
} as const;

/** M02/M06 入场：IntersectionObserver 触发一次性入场 */
export function useInView<T extends HTMLElement>(threshold = 0.35) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setInView(true); return; }
    const io = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) { setInView(true); io.disconnect(); } },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/** M07 数据增长：计数动画（rAF，可中断续算） */
export function useCountUp(target: number, active: boolean, duration = 800, fromRatio = 0.7) {
  const [val, setVal] = useState(target * fromRatio);
  const curRef = useRef(target * fromRatio);
  useEffect(() => {
    if (!active) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setVal(target); return; }
    const start = curRef.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      curRef.current = start + (target - start) * eased;
      setVal(curRef.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, duration]);
  return val;
}

/** M06 列表重排：FLIP（First-Last-Invert-Play） */
export function useFlip(deps: unknown[], duration = 360) {
  const ref = useRef<HTMLElement | null>(null);
  const posRef = useRef(new Map<HTMLElement, DOMRect>());
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prev = posRef.current;
    const next = new Map<HTMLElement, DOMRect>();
    root.querySelectorAll<HTMLElement>("[data-flip-key]").forEach((el) => next.set(el, el.getBoundingClientRect()));
    if (!reduce && prev.size > 0) {
      next.forEach((to, el) => {
        const from = prev.get(el);
        if (!from) return;
        const dx = from.left - to.left, dy = from.top - to.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate(
          [{ transform: `translate(${dx}px,${dy}px)` }, { transform: "translate(0,0)" }],
          { duration, easing: easings.spring }
        );
      });
    }
    posRef.current = next;
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

/** 格式化 */
export const fmt = {
  int: (n: number) => Math.round(n).toLocaleString("zh-Hans-CN"),
  pct: (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`,
};
