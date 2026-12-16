# Refined Mobile｜动效规范 MOTION

> 通用原则见 design/motion/MOTION-SYSTEM.md。本风格动效灵魂：**跟手与贴手感**——动画是手势的延续，不是演给观众看的。

## 核心参数

| 项 | 值 |
|---|---|
| 主缓动 | cubic-bezier(0.32,0.72,0,1)（与 Apple Spatial 同源的弹簧） |
| 按压反馈 | 120ms：scale 0.97 + opacity 0.9；松手 180ms 回弹 |
| Sheet 出场 | 360ms 主缓动，自底部 translateY(100%)→0；遮罩 240ms 渐深 |
| Sheet 跟手拖拽 | 1:1 跟随手指（无动画）；松手：<120px 位移回弹 240ms，≥120px 继续关闭 240ms |
| 页面推入 | 280ms：新页自右滑入 + 底层页缩至 0.96/前移 r16（层级暗示）；返回反向 |
| 大标题收起 | 滚动驱动（scroll-linked，非定时）：34px→17px 随滚动渐变 |
| 列表入场 | stagger 24ms×≤10 项：fade+translateY 16px，420ms |
| 下拉刷新 | 跟手拉伸 → 阈值后指示器旋转 → 完成回弹 |
| Toast | 顶部浮入 240ms，停留 2.4s，浮出 200ms |

## 手势-动画对应表（必须跟手）

下拉刷新/Sheet 拖拽/滑动返回/开关 Toggle（260ms 弹簧过半程）——这四类动画进度=手势进度，松手后按速度与位移决定续完或回弹（速度阈值 0.4px/ms）。

## 降级

reduced-motion：跟手类保留（用户主动）、自动播放入场改 120ms 淡化、stagger 关。低端安卓：blur 关、页面推入改 200ms 纯滑动。
