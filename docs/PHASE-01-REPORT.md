# PHASE-01 报告｜核心研发框架基座

> 阶段：P0.5 + P1（依据 TASK-P1-001 与 docs/ARCHITECTURE-REVIEW.md 修正要求）
> 日期：2026-12-09｜框架版本：0.1.0｜状态：**已完成，本地 Git 检查点已建立，等待外部验收**

## 1. 实际创建和修改的文件

**P0.5（检查点 92c39b5）**：PHASE-00-AUDIT.md（阶段 0 报告原样归档）、docs/ARCHITECTURE-REVIEW.md（审核要求归档）、.gitignore、README.md、VERSION、CHANGELOG.md、docs/STATUS.md。

**P1（本次检查点）**：
- 宪法层：global/CLAUDE.md + global/support/{task-routing, context-budget, security-boundary}.md
- 核心 Skills：global/skills/{aidev-bootstrap, aidev-workflow, aidev-design}/SKILL.md
- 项目模板：project-template/（CLAUDE.md、aidev-block.md、.claude/settings.json、.claude/hooks/guard-dangerous.sh、specs/{STATE,DECISIONS,ACCEPTANCE}.md、CHANGELOG.md）
- 选型矩阵：tech-selection.md
- 设计引擎接口：design/DESIGN-ENGINE.md、VISUAL-ACCEPTANCE.md、styles/×6（占位）、assets/×3（结构）
- 安装机制：deploy/{lib.sh, check-conflicts.sh, sync.sh, rollback.sh, init-project.sh, compat-check.md}
- 测试与证据：tests/run-tests.sh + tests/evidence/（T01-T12 证据与 SUMMARY）
- 辅助：.gitattributes（保证 .sh 跨平台 LF）

无删除或覆盖任何既有文件；未触碰真实全局配置。

## 2. 完整目录结构

```
AI-Development-OS/
├── PHASE-00-AUDIT.md  VERSION  CHANGELOG.md  README.md  .gitignore  .gitattributes
├── global/                  # 全局层源（P6 前不安装到 ~/.claude）
│   ├── CLAUDE.md            # 精简宪法（10 节，详细规则外置）
│   ├── support/             # task-routing / context-budget / security-boundary（按需读取）
│   └── skills/              # aidev-bootstrap / aidev-workflow / aidev-design
├── project-template/        # 非侵入式初始化模板（含安全 hook + 状态文件）
├── design/
│   ├── DESIGN-ENGINE.md     # 六风格统一接口与选择流程
│   ├── VISUAL-ACCEPTANCE.md # 三类验收协议（功能/视觉/动效）
│   ├── styles/              # 六套风格接口占位（P2 交付详细规范）
│   └── assets/              # components / motion-cases / design-solutions 三库结构
├── deploy/                  # lib + check-conflicts + sync + rollback + init-project + compat-check.md
├── tests/                   # run-tests.sh（T01-T12）+ evidence/（可复现证据）
├── docs/                    # ARCHITECTURE-REVIEW / PHASE-01-REPORT / PHASE-01-ACCEPTANCE / STATUS
└── archive/                 # （空，退役配置归档预留）
```

## 3. 关键设计决策

1. **项目级 Skills 部署取代全局安装**：init-project.sh 将 3 个 aidev skills 复制进目标项目 `.claude/skills/`，由 Claude Code 原生按需发现——空白项目零手动操作即可被识别与加载，同时完全不动全局配置（全局安装推迟 P6）。aidev-bootstrap 通过 `.claude/aidev.json` + 候选路径搜索实现确定性框架定位。
2. **非侵入接入**：已有项目只追加 `AIDEV:BEGIN/END` 标记块（幂等可刷新），CLAUDE.md/settings.json/业务码/用户 skills 一律原样保留（T03 实证）。
3. **回滚语义修复（测试驱动发现）**：sync 备份时区分「用户原文件」（回滚还原）与「框架自身旧版」（仅留证据不还原），否则升级后回滚会把框架文件"删了又还回"，无法还原安装前状态。
4. **manifest 用纯文本 properties 格式**：无 jq/node 依赖，Git Bash 与 Linux 通用；每文件记录 sha256，回滚只删"未改动且属于我们"的文件。
5. **安全硬边界代码化**：脚本级 `guard_real_global()` 拒绝写真实 ~/.claude（T10 实证退出码 2）；项目 settings.json 双防护（权限 deny + PreToolUse hook，fail-open 语义防卡死）。
6. **测试三分法**：SCRIPT-PASS / STATIC-PASS / BLOCKED，凡环境限制（claude CLI 不在 PATH、多会话）如实标注 BLOCKED 并给出人工替代路径，不伪造通过。

## 4. 已实现能力

空白/已有项目统一引导（识别+定位+初始化+恢复）；L0-L4 分级与能力路由（宪法+task-routing 双层）；STATE.md 状态外置与恢复协议；三个核心 Skills 入口（bootstrap/workflow/design）；非侵入项目模板（含安全 hook）；D2 自适应选型矩阵；六风格设计引擎接口与资产三库结构；三类视觉验收协议；安装/冲突检测/回滚/初始化四脚本（dry-run/幂等/manifest/备份/用户文件保护）；模型兼容性协议（含 R1 Flash 子代理强制映射待验证风险登记）；T01-T12 验收测试与证据。

## 5. 尚未实现能力（如实声明）

- 六套设计风格的详细规范/tokens/组件（P2）；frontend-design 插件未安装（需专项批准）。
- 专业 Agents（ui-designer 等，P3）；研发工作流 skills 的会话级实测（P3）。
- 浏览器视觉闭环与 Playwright（P4）；云端部署与 server-conventions（P5）。
- 兼容性测试仅协议成文未执行（P2 冒烟）；全局层真实安装（P6）。
- Skills 被真实 Claude Code 会话发现/触发：BLOCKED（见 §7）。

## 6. 测试结果及可复现证据

执行：`bash tests/run-tests.sh`（沙箱 tests/sandbox/ 每次重置，证据输出 tests/evidence/）。

**16 项判定：8 SCRIPT-PASS / 4 STATIC-PASS / 4 BLOCKED（4 个 session 级子项）/ 0 FAIL，退出码 0。**（P2-A 勘误 2026-12-09：原文误计 SCRIPT-PASS 为 10，正确为 8；以 tests/evidence/SUMMARY.txt 实测记录为准，此后汇总由测试脚本自动生成。）明细见 docs/PHASE-01-ACCEPTANCE.md 与 tests/evidence/SUMMARY.txt。

复现要点：T01-T03/T06-T07 基于沙箱项目真实执行 init-project；T08-T10 基于隔离配置目录真实执行 check-conflicts/sync/rollback（升级场景使用框架克隆避免污染仓库）；T11 扫描全仓库与暂存区；T12 对真实 ~/.claude 与 ~/.cc-switch 做前后快照哈希对比。

## 7. 已知问题和阻塞

| # | 问题 | 影响 | 处置 |
|---|---|---|---|
| B1 | claude CLI 不在 bash PATH（仅 VSCode 扩展） | T04/T05/T06/T07 的会话级验证 BLOCKED | 人工替代路径已写入各 skill；P2 起以 VSCode 新会话补测并记录 |
| B2 | Git 全局身份未配置 | 提交使用内联身份 `AI-Development-OS <aidev@local>` | 用户可自行 `git config --global user.name/email`；历史无需重写 |
| B3 | Windows 下 chmod 只读场景不可靠 | T10 权限不足子项以 F5 探针+退出码覆盖 | Linux 端 P5 补测（已注明于 evidence/T10.txt） |
| B4 | CC Switch 子代理 Flash 强制映射 | 未验证（compat-check R1） | P2 冒烟（预算 ≤50k tokens/轮，执行前需确认） |
| B5 | 执行中会话曾意外重入 Plan 模式 | 无（已按用户批准恢复执行，过程见对话记录） | 已记录；不影响产物 |

## 8. P2 的前置条件

1. P1 外部验收通过；BLOCKED 项（B1）的处置方式确认。
2. 兼容性冒烟执行决定（B4，预算内需用户点头）。
3. frontend-design 插件安装专项批准。
4. 六套风格交付优先级（建议 Apple Spatial 先行）与 P2 范围确认。

## 9. 真实全局配置未被修改的检查结果

T12 前后快照（tests/evidence/T12-real-before/after.txt）逐字节一致，覆盖：`~/.claude/settings.json` SHA-256、`~/.cc-switch/live-state.json` SHA-256、`~/.claude` 的 CLAUDE.md 存在性/skills 清单/plugins 清单/agents 清单/aidev 前缀文件数（0）。**零变化。** 全程未安装任何插件、MCP 或全局软件，未连接云服务器。
