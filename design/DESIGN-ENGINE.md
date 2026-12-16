# 设计引擎接口｜DESIGN ENGINE

> P1 状态：**接口与目录规划完成；详细规范与组件 P2 交付。** 本文件定义统一接口，任何风格引擎必须按此结构交付，保证 aidev-design 统一加载。

## 六套风格引擎

| 目录 | 风格 | 一句话定位 | 状态 |
|---|---|---|---|
| `styles/apple-spatial/` | Apple Spatial | Apple 式空间感：层次、景深、材质、克制动效 | P2 |
| `styles/precision-workspace/` | Precision Workspace | 高密度专业工作台：数据效率、精准对齐、工具感 | P2 |
| `styles/spatial-intelligence/` | Spatial Intelligence | 空间智能：3D/地图/图谱的信息空间组织 | P2 |
| `styles/editorial-modernism/` | Editorial Modernism | 编辑现代主义：排版驱动、阅读体验、内容优先 | P2 |
| `styles/immersive-motion/` | Immersive Motion | 沉浸动效：叙事化运动、全屏体验、转场为核心 | P2 |
| `styles/refined-mobile/` | Refined Mobile | 精致移动端：手势、触觉感、小程序/移动适配 | P2 |

## 每套风格的交付接口（P2 已按此交付；P1 原拟 6 文件方案合并为 5 文件，原因：减少文件数量、按需加载粒度不变、验收标准并入 SPEC）

```
styles/<style>/
├── README.md      # 定位、适用/不适用、核心理念、与他风格差异
├── SPEC.md        # 完整规范：色彩语义/字体/网格间距/布局/材质/层次/图标/组件/数据可视化/响应式/移动端/可访问性/性能/反例/验收标准
├── MOTION.md      # 动效参数与交互模式 + 性能降级
├── tokens.json    # 机器可读设计令牌（DTCG 风格，含品牌覆盖位）
└── tokens.css     # CSS Variables（[data-style] 作用域）
```


## 九维规范维度（每套风格必须覆盖）

1. 使用场景　2. 设计语言　3. 色彩、排版及布局　4. 组件体系　5. 动效模式　6. 数据可视化　7. 移动端及小程序适配　8. 性能及可访问性　9. 真实视觉验收标准

## 风格选择流程（aidev-design 第 1-2 步）

1. L2+ 任务：按需求提出 1-2 个候选风格 + 理由 → 用户确认。
2. L0/L1：沿用项目档案已定风格。
3. 组合允许（如 Apple Spatial 主风格 + Refined Mobile 移动适配），主风格唯一。
4. 选定后写入项目档案 `stack.design` 字段与 spec。

## 扩展规则

新增风格：新建 `styles/<kebab-name>/` 按上述接口交付，并在本表登记。禁止在引擎外加散落规范文件。
