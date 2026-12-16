# Editorial Modernism｜动效规范 MOTION

> 通用原则见 design/motion/MOTION-SYSTEM.md。本风格动效哲学：**不存在感**——读者不应意识到有动画。

## 核心参数

| 项 | 值 |
|---|---|
| 缓动 | ease（标准），无弹簧 |
| 内容入场 | 240ms 淡入（opacity 0→1，无位移无缩放）；正文段落一次性整块淡入（不逐段 stagger） |
| 章节切换 | 无过渡（文档直切，像翻书页） |
| 链接 hover | 150ms：下划线自左生长（scaleX 0→1）或颜色 ink→accent |
| 图片揭示 | 200ms 淡入（加载完成即显，无缩放无模糊渐清） |
| 目录锚点跳转 | 平滑滚动 300ms（`scroll-behavior: smooth`，唯一"运动"） |
| 选区 | selection 底色即时 |
| 返回顶部 | 按钮淡入 200ms，点击平滑滚动 |

## 白名单外一律禁止

无循环动画、无交错、无视差、无共享元素、无计数动画、无遮罩转场。

## 降级

reduced-motion：smooth-scroll 关（直跳），淡入改 0ms。本风格动效总预算 = 页面加载时一次 240ms 淡入。
