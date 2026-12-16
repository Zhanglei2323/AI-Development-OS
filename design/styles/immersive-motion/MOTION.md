# Immersive Motion｜动效规范 MOTION

> 通用原则见 design/motion/MOTION-SYSTEM.md。本风格是动效系统的最大公约数展示：所有长时长、叙事型模式的规范源。

## 核心参数

| 项 | 值 |
|---|---|
| 主缓动（揭示） | cubic-bezier(0.16, 1, 0.3, 1)（超慢停，电影感） |
| 次缓动（位移） | cubic-bezier(0.65, 0, 0.35, 1)（对称进出） |
| 章节入场 | 900ms 揭示缓动：大字 clip-path inset 自下擦除 + 媒体 scale 1.08→1 同步 |
| 章节转场 | 1200ms：遮罩（accent 或 stage 色）自下扫过 800ms，中点切换内容，余 400ms 扫出 |
| 共享元素飞行 | 1000ms 揭示缓动（标题→详情页 Hero 的位置/字号插值） |
| 滚动差速 | 媒体 0.6×、内容 1×、氛围层 1.2×（rAF 平滑） |
| 数字计数 | 800ms：ease-out，70%→100% 区间（避免从 0 的廉价感，除非表达"从零"叙事） |
| 列表/画廊交错 | 80ms stagger，项 600ms 淡入+16px 位移 |
| CTA hover | 240ms 填充扫入（scaleX 0→1 origin left，文字反色） |
| 下滚指示 | 2.4s 循环：细线自上而下 20px 流动（唯一常驻循环） |
| 进度线 | 滚动映射（无独立时长，scroll-linked） |

## 滚动驱动的实现规范

IntersectionObserver 触发一次性入场（threshold 0.35）；scroll-linked 差速用 rAF 读 scrollTop 计算位移（禁 scroll 事件直写样式）；一切滚动动画随 `prefers-reduced-motion` 与站内动效开关整体禁用。

## 降级

reduced-motion/开关：章节直出、转场改 200ms 淡切、差速停、计数直接显示终值、循环指示停。低端（CPU 4 核以下/低端安卓）：噪点关、差速层数 2→1、遮罩转场改淡切、媒体不预载。
