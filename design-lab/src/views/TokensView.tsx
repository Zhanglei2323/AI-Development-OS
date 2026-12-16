import appleTokens from "../../../design/styles/apple-spatial/tokens.json";
import pwTokens from "../../../design/styles/precision-workspace/tokens.json";
import siTokens from "../../../design/styles/spatial-intelligence/tokens.json";
import rmTokens from "../../../design/styles/refined-mobile/tokens.json";
import imTokens from "../../../design/styles/immersive-motion/tokens.json";
import emTokens from "../../../design/styles/editorial-modernism/tokens.json";
import { STYLES, type StyleId } from "../App";

// Design Tokens 参数展示：直接 import 框架各风格 tokens.json（单一事实源）

const ALL: Record<StyleId, { color: Record<string, { value?: string }>; motion?: Record<string, unknown>; radius?: Record<string, unknown> }> = {
  "apple-spatial": appleTokens as never, "precision-workspace": pwTokens as never, "spatial-intelligence": siTokens as never,
  "refined-mobile": rmTokens as never, "immersive-motion": imTokens as never, "editorial-modernism": emTokens as never,
};

const cssVarOf: Record<StyleId, string> = {
  "apple-spatial": "--as", "precision-workspace": "--pw", "spatial-intelligence": "--si",
  "refined-mobile": "--rm", "immersive-motion": "--im", "editorial-modernism": "--em",
};

export function TokensView() {
  return (
    <div>
      <div className="m-enter in mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-1.5">Design Tokens</h1>
        <p className="text-[14px]" style={{ color: "var(--lab-ink-2)" }}>
          六套令牌对照（数据直接读取 design/styles/*/tokens.json 与 tokens.css，与规范文档同源）。品牌覆盖：tokens.json 中标记 brandable 的字段可被项目 DESIGN.md 覆盖。
        </p>
      </div>
      <div className="space-y-8">
        {STYLES.map((s) => {
          const t = ALL[s.id];
          const prefix = cssVarOf[s.id];
          const colors = Object.entries(t.color ?? {}).filter(([, v]) => typeof v?.value === "string" && (v.value.startsWith("#") || v.value.startsWith("rgba")));
          const motion = t.motion as Record<string, string> | undefined;
          return (
            <div key={s.id} className="lab-card p-5">
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-[16px] font-semibold">{s.name} <span className="text-[13px] font-normal" style={{ color: "var(--lab-ink-3)" }}>{s.zh}</span></h3>
                <code className="text-[11px]" style={{ color: "var(--lab-ink-3)" }}>{prefix}-* · {s.id}</code>
              </div>
              <div className="flex flex-wrap gap-2 mb-4">
                {colors.slice(0, 14).map(([k, v]) => (
                  <div key={k} className="flex flex-col items-center gap-1">
                    <span className="w-11 h-11 rounded-lg" style={{ background: v.value as string, border: "1px solid var(--lab-border)" }} />
                    <span className="text-[10px]" style={{ color: "var(--lab-ink-3)" }}>{k}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11.5px]" style={{ color: "var(--lab-ink-2)" }}>
                <div>动效主缓动：<code style={{ color: "var(--lab-accent)" }}>{String(motion?.easeMain ?? motion?.ease ?? "—")}</code></div>
                <div>入场时长：<code>{String(motion?.enter ?? motion?.feedback ?? "—")}ms</code></div>
                <div>交错 stagger：<code>{String(motion?.stagger ?? "—")}ms</code></div>
                <div>JSON：design/styles/{s.id}/tokens.json</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
