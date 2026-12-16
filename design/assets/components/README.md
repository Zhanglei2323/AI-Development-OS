# 组件资产库｜components

> 复用机制：aidev-design 第 4 步实现前先查资产总索引 `../registry.json`，再检索本目录；命中则演进复用，未命中新建并归档。
> 可运行组件资产本体：框架仓库内位于 `design-lab/src/`（views/Components.tsx 的 12 类组件 + lib/GraphCanvas.tsx 图谱组件），原生插件内随插件分发于 `design/assets/lab/`。先实际预览确认，再复用源码。本目录保留登记归档结构（meta/截图/来源）；当前已归档条目 0 条。

## 归档格式

每个组件一个目录：

```
<component-name>/
├── meta.md        # 名称/适用风格/技术栈/关键词（供检索）/来源任务
├── preview.png    # 真实截图（必须，非设计稿）
├── src/           # 组件源码（或指向 design-lab 的路径+commit）
└── usage.md       # 使用说明与参数
```

## 收录标准

真实截图可查｜在至少一个项目中使用并验收通过｜符合所属风格 tokens｜无外部私有依赖。
