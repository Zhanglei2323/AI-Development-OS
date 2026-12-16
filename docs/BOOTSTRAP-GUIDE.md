# 项目引导闭环指南｜BOOTSTRAP GUIDE

> 回答 TASK-P2-001 §2.3 六个引导问题。所有结论均有实测证据（见 tests/evidence/P2-A-session-results.txt）。

## Q1｜P6 之前如何在隔离环境验证引导能力？

用扩展自带 CLI 的 headless 会话（`claude.exe -p`，复用 VS Code 扩展二进制，非二次安装）在隔离工作区逐项验证。P2-A 已完成 5 项实测：

| 测试 | 结果 | 证据 |
|---|---|---|
| T07-session Skills 发现 | SESSION-PASS（输出 FOUND + 会话转录 jsonl 中 grep 到 aidev-bootstrap 交叉证实） | P2-T04/05/06-session-output.txt |
| T04-session L0 分级 | SESSION-PASS（改 title 成功、未建 spec 文件、STATE.md 一行速记 L0/DONE） | P2-T04-session-output.txt |
| T05-session L3 路由 | SESSION-PASS（specs/petshop-jxc 四件套 + 选型矩阵引用 + 状态 ACTIVE/L3） | P2-T05-session-output.txt |
| T06-session 新会话恢复 | SESSION-PASS（一屏简报：任务/级别/状态/下一步/未决，含确认门） | P2-T06-session-output.txt |
| 空白目录负向测试 | 如预期：NOT_FOUND（无泄露，边界清晰） | P2-A-session-results.txt |

局限：上下文压缩后的恢复（/compact 场景）headless 无法模拟，仍列 BLOCKED-人工（P2 验收 P2-T01 注明）。

## Q2｜P6 正式全局安装后如何自动发现框架？

`deploy/sync.sh --target ~/.claude`（届时设置 `AIDEV_ALLOW_REAL_GLOBAL=1`，经专项批准）安装全局宪法 CLAUDE.md + 3 个 aidev-* skills 到用户级目录 → Claude Code 每个会话启动即自动加载宪法与 Skills，任意目录无需手动入口。机制与 P1 相同（项目级安装已在 T09 验证同步/回滚可靠性）。

## Q3｜新项目与已有项目如何区分？

`init-project.sh` 检测两项：`CLAUDE.md` 是否存在、业务痕迹（package.json/pom.xml/Cargo.toml/go.mod/src）。新项目 → 模板全套创建；已有项目 → 只追加 `AIDEV:BEGIN/END` 标记块（幂等刷新）。实测见 P1-T03。

## Q4｜Skills 新增后是否需要新会话？

**是**。Claude Code 在会话启动时发现项目 Skills；现有会话中新增需新会话或 `/resume`。实测：初始化后新开 headless 会话即 FOUND。init-project.sh 完成时会立即写 STATE.md（status=READY），因此即使会话中断也可无损恢复。

## Q5｜框架路径失效时如何重新定位？

aidev-bootstrap 第 1 步：读 `.claude/aidev.json` 的 framework_path → 校验 `VERSION` 存在 → 失效则按候选列表搜索（<仓库> 等）→ 仍未找到则询问用户 → 将有效路径重写回 aidev.json。aidev.json 损坏同样走重定位。

## Q6｜如何防止初始化覆盖用户项目？

四重非侵入规则（P1-T03 实测）：① 已有文件一律 keep，绝不覆盖；② CLAUDE.md 只在 AIDEV 标记块内追加/刷新，块外内容不动；③ settings.json/hooks 存在即跳过（提示手动并入）；④ 项目内同名 skill 与框架不同时保留项目版本并警告。重复初始化幂等。

## 空白项目入口（P6 前的现实边界）

空白目录无任何框架文件时**无法自动发现框架**（实测 NOT_FOUND）。P6 前的合法入口二选一：

1. 手动：`bash <仓库>\deploy\init-project.sh <项目目录>`
2. 对话：告诉 Claude 框架路径，由其执行初始化（如"用 <仓库> 框架初始化这个项目"）

本指南随 P6 落地（全局安装后自动发现）而部分退役，届时更新。
