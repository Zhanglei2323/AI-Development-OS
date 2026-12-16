# 动效系统总纲｜MOTION SYSTEM

> 全局动效宪法：14 项可复用模式的完整定义（触发/时长/缓动/过程/结束/取消/降级）。各风格差异化参数见各风格 MOTION.md；可运行实现位于 design-lab（`src/lib/motion/`），一一对应。

## 0. 全局原则

1. 每个动效必须有**明确目的**（确认/引导/连贯/空间表达），禁止装饰性动画。
2. 只动 transform 与 opacity（合成层）；禁 layout 属性动画（width/top）。
3. 一切动效响应 `prefers-reduced-motion`（见 §降级）；用户动效开关优先级最高。
4. 同屏同时活动动画 ≤3；循环动画每页 ≤1。
5. 触发即跟手：手势驱动的动画进度=手势进度（无预测播放）。
6. 实现优先级：CSS transition/keyframes > Web Animations API > JS rAF > 动效库（Motion/GSAP 仅在 CSS 无法表达时引入，且按需 tree-shake）。3D/WebGL（Three.js）仅当产品核心体验需要时引入。
7. 中断友好：任何进行中动画可被新输入打断并从当前值续算。

## 1. 十四项动效模式（参数基线；风格差异覆盖 duration/easing）

| # | 模式 | 触发 | 时长 | 缓动（基线） | 过程 | 结束态 | 取消 |
|---|---|---|---|---|---|---|---|
| M01 | 按钮及组件微交互 | pointerdown/hover/focus | 100-160ms | ease-out | 按压 scale 0.97+暗化；hover 上浮/亮化 | 原位原样 | pointerleave 即回弹 |
| M02 | 页面渐进入场 | 路由/首屏 IO¹ | 300-500ms | 风格主缓动 | opacity 0→1 + translateY 12→0（+scale 0.98→1 视风格） | 布局位 | 新路由即让位 |
| M03 | 页面切换及共享元素过渡 | 路由 | 250-400ms | 主缓动 | 旧页淡出下沉 4px；共享元素 FLIP² 位置/尺寸插值 | 新页就位 | 返回键反向播放 |
| M04 | 卡片展开及收起 | 点击卡片 | 300-450ms | 主缓动 | FLIP：卡片→详情容器高度/圆角/阴影插值，内容交叉淡入 | 详情全开 | 点击收起反向 |
| M05 | 底部浮层及弹窗 | 唤起 | 280-400ms | 主缓动 | Sheet 自底滑入+遮罩渐深；弹窗=scale 0.96→1+淡入 | 全开/居中 | 遮罩点击/Esc/下拉跟手关闭 |
| M06 | 列表重排及筛选 | 筛选/排序变更 | 250-400ms | 主缓动 | FLIP：现存项位移到新位；移除项淡出收缩；新增项淡入 | 新序稳定 | 连续筛选即时续算 |
| M07 | 数据增长及变化过渡 | 数据更新 | 400-800ms | ease-out | 数值计数滚动；柱高/弧度插值；旧值→新值 | 新值定格 | 新数据到达即从当前值续算 |
| M08 | 节点聚焦及关联高亮 | 图谱节点点击 | 300-450ms | spatial 缓动 | 相机居中+目标放大+辉光增强；一跳邻居保持、余者雾化 | 聚焦态 | Esc/空白点击复位 |
| M09 | 贝塞尔关系线绘制 | 图谱首次渲染/聚焦 | 400-800ms | ease-in-out | stroke-dasharray 描线（源→汇方向） | 线完整 | 布局切换即时跟随端点 |
| M10 | 方向粒子及关系线流动 | 常驻（活跃关系） | 循环 1.6-2.4s | linear | dashoffset 循环位移（方向=关系方向）；粒子=沿线小圆 offset 动画 | 持续 | 页面不可见时暂停³；≤60 条并发 |
| M11 | 图谱布局平滑切换 | 视图切换（分层⇄径向⇄力导向） | 500-700ms | spatial 缓动 | 全节点位置插值，边实时跟随端点 | 新布局稳定 | 再切换即时续算 |
| M12 | 空间相机移动及缩放 | 手势/聚焦 | 200-400ms | ease-out | scale+translate 插值（transform-origin=手势中心） | 目标倍率 | 新手势即时续算；惯性=速度衰减 |
| M13 | 呼吸光晕及轻量粒子 | 聚焦强调/氛围 | 循环 2-3s | ease-in-out | 辉光半径/透明度正弦呼吸；粒子 ≤24 个低频漂浮 | 持续 | 仅 1 个对象；动效开关关 |
| M14 | 3D 物体交互及空间转场 | 指针/滚动 | 400-700ms | spatial 缓动 | CSS 3D：rotateX/Y ±10°、perspective 800-1200、层间距 translateZ 20-60；转场=整场景 Z 推进 | 姿态稳定 | 指针离开回正；reduced-motion 直接切换 |

¹ IO=IntersectionObserver threshold 0.3-0.4；² FLIP=First-Last-Invert-Play 位移插值技术；³ Page Visibility API。

## 2. 缓动库（全局统一命名）

```
ease-out      cubic-bezier(0,0,0.2,1)     状态确认（工具类）
ease-standard cubic-bezier(0.4,0,0.2,1)   通用
ease-spring   cubic-bezier(0.32,0.72,0,1) 物理感（Apple 系）
ease-reveal   cubic-bezier(0.16,1,0.3,1)  叙事揭示（Immersive）
ease-spatial  cubic-bezier(0.22,1,0.36,1) 空间运动（图谱/3D）
linear                                     仅循环流动（M10）
```
每种风格只允许使用其 MOTION.md 声明的缓动（1-2 种）。

## 3. 时长基准（全局上限）

反馈类 ≤160ms；入场/浮层 200-450ms；转场/布局 400-700ms；叙事类 ≤1400ms（仅 Immersive）；一切 >600ms 的动画必须有进度指示或可中断。

## 4. 降级与减少动态效果模式

| 层级 | 条件 | 行为 |
|---|---|---|
| L0 全量 | 默认 | 全部模式 |
| L1 减弱 | `prefers-reduced-motion: reduce` 或站内开关 | 位移/缩放→opacity 120ms；循环动画（M10/M13）停；跟手类保留（用户主动）；M14 直接切换 |
| L2 静态 | 低端设备检测（deviceMemory<4 / 移动+节点>200）或 L1+性能差 | 全部瞬时态；骨架屏保留 |
| 暂停 | `document.hidden` | 循环动画 pause（省电） |

## 5. 平台兼容矩阵

| 模式 | Web | 微信小程序 | APP（WebView/原生） |
|---|---|---|---|
| M01-M07 | CSS/WAAPI 全支持 | CSS transition 支持；FLIP 用 wx.createAnimation 或 CSS；IO 用 IntersectionObserver（基础库≥2.x） | WebView 同 Web；原生=平台 SDK（iOS UIView.animate / Android Transition） |
| M08-M12 | SVG+transform | SVG 支持（canvas 或 skyline 更佳）；dashoffset 动画 CSS 支持 | WebView 同 Web；原生图形自绘（Core Graphics/Canvas） |
| M13 | box-shadow 动画性能差→用伪元素 opacity | 同左；粒子建议 canvas | 同 Web |
| M14 | CSS 3D 全支持；WebGL 需按需引入 | skyline 支持 3D；webview 渲染下 CSS 3D 可用 | WebView 同 Web；原生=SceneKit/OpenGL ES |
| reduced-motion | 媒体查询 ✓ | wx.getSystemSetting 无直接暴露→读 prefers-reduced-motion CSS 即可 | 原生读 UIAccessibility.isReduceMotionEnabled / Settings.Global |

## 6. 库选型规则

- 默认零依赖（CSS/WAAPI/rAF 实现全部 14 项）。
- 需要高级编排（时间线/复杂弹簧物理）→ Motion（framer）按需引入。
- 需要精细 SVG/滚动叙事 → GSAP 按需引入（许可：标准版免费含商用）。
- 需要 3D 场景 → Three.js（产品核心体验才引入，配 LOD 与降载）。
- 引入任一库须在 DESIGN.md 记录理由与体积预算。
