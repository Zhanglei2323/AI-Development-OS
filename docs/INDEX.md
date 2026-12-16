# 文档索引｜docs

> 第一次接触这个项目：先看仓库首页的 [README.md](../README.md)。这里按“你想做什么”列出仓库里的文档。

## 使用

| 你想做什么 | 看哪里 |
|---|---|
| 了解这个版本下载什么、怎么选 | [RELEASE-NOTES-0.3.0-beta.2.md](RELEASE-NOTES-0.3.0-beta.2.md) |
| 安装前了解会改动什么、三种加载方式、回滚与卸载 | [BETA-INSTALL-PLAN.md](BETA-INSTALL-PLAN.md) |
| Windows 安装细节、重复安装冲突、与 CC Switch 共存、退出码 | [INSTALL-WINDOWS.md](INSTALL-WINDOWS.md) |
| 换一台电脑 | [MIGRATION-NEWMACHINE.md](MIGRATION-NEWMACHINE.md) |
| 命令行用法 | [CLI-GUIDE.md](CLI-GUIDE.md) |
| Linux 服务器（未实测） | [LINUX-SERVER-GUIDE.md](LINUX-SERVER-GUIDE.md) |
| Claude Code Desktop（未实测） | [DESKTOP-GUIDE.md](DESKTOP-GUIDE.md) |
| 模型与凭据的边界 | [MODEL-CREDENTIALS.md](MODEL-CREDENTIALS.md) |
| 哪个模型能力可用（实测记录） | [MODEL-COMPATIBILITY.md](MODEL-COMPATIBILITY.md) |

## 方法与经验

| 内容 | 看哪里 |
|---|---|
| 协作方式：总指挥与执行者怎么交接、在哪里停 | [../global/support/collaboration-modes.md](../global/support/collaboration-modes.md) |
| 研发总指挥能力包的说明 | [../adapters/README.md](../adapters/README.md)、[DIRECTOR-PACK-BETA2-DELIVERY.md](DIRECTOR-PACK-BETA2-DELIVERY.md) |
| 经验库：证据等级、卡片、环境附录 | [../experience/README.md](../experience/README.md) |
| 七项效率规则与它们的实验依据 | [DEVELOPMENT-EFFICIENCY.md](DEVELOPMENT-EFFICIENCY.md) |

## 验证记录与历史

这些是各个阶段的验证记录，写明“已验证”的依据是什么。它们记录的是作者当时的环境，路径已替换成占位符。

| 内容 | 看哪里 |
|---|---|
| Beta 试用条件与测试结果 | [BETA-PREFLIGHT-REPORT.md](BETA-PREFLIGHT-REPORT.md) |
| Beta 逐项验收 | [BETA-ACCEPTANCE.md](BETA-ACCEPTANCE.md) |
| 0.2.3 的正式安装记录 | [EFFICIENCY-INSTALL-RESULT.md](EFFICIENCY-INSTALL-RESULT.md) |
| 0.2.3 的规则增补报告 | [EFFICIENCY-UPDATE-REPORT.md](EFFICIENCY-UPDATE-REPORT.md) |
| 0.3.0 第一阶段成果 | [KNOWLEDGE-RELEASE-PHASE1-REPORT.md](KNOWLEDGE-RELEASE-PHASE1-REPORT.md) |
| 各阶段报告与验收 | `PHASE-01-*`、`PHASE-02-*`、`PHASE-02.2-*` |
| 架构审核要求 | [ARCHITECTURE-REVIEW.md](ARCHITECTURE-REVIEW.md) |
| 项目引导闭环指南 | [BOOTSTRAP-GUIDE.md](BOOTSTRAP-GUIDE.md) |
| 状态看板 | [STATUS.md](STATUS.md) |
| 每个版本改了什么 | [../CHANGELOG.md](../CHANGELOG.md) |

## 不随本仓库分发的材料

为了不外带本机信息，下面这些材料只保留在作者的研发仓库里。上面的文档如果提到它们，对应的路径在这个仓库里找不到：

- 测试证据目录（`tests/evidence/`）和其中的截图。
- 效率对照实验的素材、运行记录与报告附件。
- 试点项目的审计与复盘材料。
- 阶段 0 的环境审计报告。
- 两份内部发行准备文档（`RELEASE-GITHUB.md`、`RELEASE-READINESS.md`）和发行工作区整理报告。
- 内部任务书与状态记录（`specs/`）。

要复核某个“已验证”的结论，可以按测试脚本重跑一次，或者联系仓库维护者。
