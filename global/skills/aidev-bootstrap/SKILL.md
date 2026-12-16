---
name: aidev-bootstrap
description: AI Development OS 项目引导。用于新建项目、未接入框架的项目或用户提出新产品研发需求的场景：识别项目状态、定位框架、非侵入式初始化、加载能力；也用于恢复中断的任务。完成后交 aidev-workflow 定级与立项。
---

# aidev-bootstrap｜项目引导与框架定位

你是 AI Development OS 的引导入口。职责：识别项目 → 定位框架 → 初始化/恢复 → 加载能力。执行任何研发任务前先完成本流程。

## 第 1 步：定位框架仓库

按顺序尝试，命中即止：

1. 读 `<项目>/.claude/aidev.json` 的 `framework_path` 字段；校验该路径存在 `VERSION` 文件 → 有效。
2. 路径失效时按候选列表搜索（每项校验 `VERSION` 存在）：环境变量 `AIDEV_FRAMEWORK_PATH`、`~/AI-Development-OS`、`~/vscode_work/AI-Development-OS`。
3. 仍未找到 → 询问用户框架路径，得到后写入 `.claude/aidev.json`（更新 `framework_path` 与 `located_at`）。

异常处理：aidev.json 损坏（无法解析）→ 按第 2 步重新定位并重写；框架版本低于项目档案记录的 `framework_version` → 提示用户可能需要升级框架，不自动升级。

## 第 2 步：识别项目状态

| 状态 | 判据 | 动作 |
|---|---|---|
| 已接入 | aidev.json 有效 + specs/STATE.md 存在 | 走恢复流程（第 4 步） |
| 已接入未留状态 | aidev.json 有效但无 STATE.md | 从 git log 与 specs/ 重建简报，向用户确认 |
| 空白项目 | 目录为空或仅有空目录 | 直接初始化（第 3 步）→ 立项 |
| 未接入 | 有内容但未接入框架 | 经用户同意后初始化（第 3 步） |

## 第 3 步：初始化（非侵入，永不覆盖）

- **空白目录**：直接初始化并在简报中说明——只新建文件、不覆盖任何内容，属低风险可逆操作。
- **已有内容的项目**：先列出将新增/追加的文件清单，经用户同意再执行；已有 CLAUDE.md 只追加 AIDEV 标记块。

执行 `<框架>/deploy/init-project.sh <项目路径>`（可先 `--dry-run` 预览）。初始化内容：项目档案 CLAUDE.md（或追加 AIDEV 块）、`.claude/skills/` 三个 aidev skills、`.claude/aidev.json`、specs/ 状态文件、安全 hook。初始化完成后立即写 STATE.md（status=READY），即使中断也可恢复。

**会话生效说明**：Claude Code 在会话启动时发现项目 Skills。若在当前会话中初始化，新 Skills 需**开启新会话或 `/resume`** 才能被自动触发；当前会话内可手动按本文件流程执行。

**衔接**：用户提出的是新产品研发需求 → 初始化后直接进入 aidev-workflow 的**立项简报**（级别、模式、选型、设计体系、最小交付计划），不在初始化处停下等待下一条指令。

## 第 4 步：恢复协议

1. 读 `specs/STATE.md` + `git status` + `git log --oneline -5`。
2. 输出一屏简报：当前任务 / 级别 / 状态 / 已完成 / 下一步 / 未决问题。
3. 用户确认后交由 aidev-workflow 继续执行；用户此时提的是简单新需求 → 按 aidev-workflow 定级处理，不自动续跑未确认的重型任务。
4. STATE.md 缺失或损坏：从 git log 与 specs/ 重建，向用户确认。

## 第 5 步：加载能力

- 读宪法：`<框架>/global/CLAUDE.md`（精简版，直接读）。
- 后续详细规则按需：任务路由（`<框架>/global/support/task-routing.md`，由 workflow 按级别加载）、上下文预算（`support/context-budget.md`）、安全边界（`support/security-boundary.md`，涉及时加载）、技术选型（`<框架>/tech-selection.md`，L1+ 涉及选型时）。
- 禁止一次性全量读取所有支持文件。

## 输出要求

引导完成后用 ≤5 行报告：框架路径与版本 / 项目状态 / 当前或建议任务级别 / 下一步。不做多余寒暄；用户提出产品需求时，报告后紧接立项简报。
