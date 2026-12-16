# 任务路由表｜Task Routing（按需加载，勿全量注入）

> 加载时机：aidev-workflow 判定任务级别后，只读取对应级别的行所需的能力。

## 分级判据

| 级别 | 判据 | 典型示例 |
|---|---|---|
| L0 | 单点文字/样式改动，无逻辑变更 | 改文案、调颜色/间距、字体替换 |
| L1 | 单组件或单 Bug，影响面局部 | 新增按钮组件、修复渲染 Bug |
| L2 | 一个功能模块或完整页面，多文件协作 | 登录模块、数据表格页、仪表盘页 |
| L3 | 完整应用/小程序/中小型业务系统，从零或大扩展 | 企业官网+后台、微信小程序、CRUD 业务系统 |
| L4 | 复杂 AI 平台或企业系统，多子系统/高合规 | AI Agent 平台、多租户 SaaS、数据密集型系统 |

分级拿不准时取较低级别起步，执行中发现复杂度超预期则升级并在 STATE.md 记录原因。

推理等级建议（只是建议，详见 aidev-workflow 第 1 步）：L0–L2 → Medium ｜ L3/L4 规划、复杂架构、疑难排错、复杂视觉/交互 → High ｜ L3 内独立的简单子任务 → Medium ｜ Extra high 按需；偏离时在 STATE.md 记一行原因。

## 能力路由表

| 级别 | 必读 | 按需 | 流程 | 产出留痕 |
|---|---|---|---|---|
| L0 | — | — | 直接执行 + 自测 | STATE.md 一行速记 |
| L1 | — | tech-selection.md（涉及选型时） | 定位 → 修改 → 自测 | STATE.md 速记 + DECISIONS.md（如有假设） |
| L2 | tech-selection.md | 设计风格入口（aidev-design） | 方案一句话 → 设计方向确认 → 实现 → 自测 | specs/<slug>.md 单文件（需求+方案+验收要点） |
| L3 | tech-selection.md + 设计风格规范 | 数据库/部署章节 | 需求澄清 → spec（proposal/design/tasks）→ 计划 → 分步实现+测试 → 验收记录 | specs/<slug>/ 四件套 + ACCEPTANCE.md |
| L4 | L3 全部 + 分阶段计划 | 安全评审（内置 /security-review） | L3 流程 + 阶段划分 + 每阶段用户确认 | specs/<slug>/ 四件套 + 阶段计划 + ACCEPTANCE.md |

## 自主决策与确认边界

- **自主执行并记录假设**：库版本选择、文件组织、命名、实现细节、可逆的配置调整、局部重构。
- **必须用户确认**：新项目技术栈选型结论（L3/L4）、任何对外发布、删除/重置类操作、成本相关决策（付费 API、大规模安装）、宪法第 10 节清单。

## 状态控制

- STATE.md 字段：`current_task / level / mode / priority / status(READY|ACTIVE|BLOCKED|DONE) / steps / next / open_questions / failures / started / updated`。
- L0/L1 只更新 `current_task/level/status/next/updated` 一行式记录，不展开。
- L2+ 任务在 specs/ 建档，STATE.md 保持指向活跃 spec。

## 恢复协议（会话开始/压缩后）

1. 读 `specs/STATE.md` + `git status` + `git log --oneline -5`。
2. 输出一屏简报：当前任务、级别、已完成、下一步、未决问题。
3. 恢复确认：低风险、可逆的未完操作可以自主继续；重大业务决策（技术选型、范围增减、删除/重置、对外发布、成本）须先经用户确认；BLOCKED 先解决阻塞（列出需要用户的决策点）。
4. 恢复失败（STATE.md 缺失/损坏）：从 git log 与 specs/ 目录重建，向用户确认后继续。
