# 技术选型矩阵｜Tech Selection（D2 决策定稿）

> 原则：**平台自适应、现有项目优先**。按项目规模、运行环境、维护成本、性能、目标平台、实际依赖自动选型；禁止将任何单一技术强制用于所有项目。低风险可逆决策自主决定并记录假设（DECISIONS.md）；L3/L4 的选型结论需用户确认。

## Web 前端

| 场景 | 默认选型 | 备注 |
|---|---|---|
| 普通Web 应用 | React + TypeScript + Vite + Tailwind CSS + shadcn/ui | 组件可深度定制，利于原创设计 |
| 需要 SSR/SEO | Next.js | 内容站、营销页、需要首屏性能 |
| 已有 Vue 项目 | 沿用 Vue3 生态（Vite + Pinia + 现有组件库） | 现有项目优先，不强制迁移 |
| 微信小程序 | Uni-app 或微信原生 | 跨端需求用 Uni-app；纯微信深度能力用原生 |
| 快速视觉原型 | HTML + Tailwind CSS + JavaScript | 单文件优先，不建工程 |

## 动效与可视化（按需引入）

Motion（Framer）、GSAP、SVG 动画、Canvas、WebGL、Three.js、图谱可视化框架（如 AntV/ECharts 场景）。按设计引擎风格与性能预算选择，禁止无脑全量引入。

## 后端

| 场景 | 默认选型 | 备注 |
|---|---|---|
| 普通业务后端 | Node.js + NestJS | 与前端同语言，部署轻 |
| AI Agent / 数据密集型 | Python + FastAPI | 本机未装 Python：项目需要时经用户批准安装，或跑在云服务器 |

## 数据库与缓存

| 场景 | 默认 | 备注 |
|---|---|---|
| 默认 | PostgreSQL | 业务系统首选 |
| 轻量项目/原型 | SQLite | 零运维 |
| 缓存/会话 | Redis | 按需引入 |

## 部署（D3 摘要，详见 deploy/server-conventions.md 于 P5 成文）

轻量应用 PM2/systemd；多服务/数据库/复杂应用服务器侧 Docker Compose；Nginx 按需统一反代。阿里云为首选远程目标但不绑定。

## 选型决策流程

1. 已有项目 → 读项目档案 stack 字段，沿用。
2. 新项目 → 按上表场景匹配 → L2 以下直接采用默认；L3/L4 输入选型结论（含理由与备选）待用户确认。
3. 表未覆盖 → 按规模/环境/维护成本/性能/平台/依赖六维评估，记录于 DECISIONS.md。
