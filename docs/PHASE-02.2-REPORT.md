# PHASE-02.2 报告｜可移植性、原生插件及跨环境发布体系

> 任务：TASK-P2.2-001（含补充架构要求：研发效率与执行控制登记）。版本：0.2.1。日期：2026-12-10。
> 结论：**全部交付项完成**；测试 12 PASS / 0 FAIL / 1 BLOCKED（Desktop·macOS·Linux 真机，手动清单已备）；发布准备完成但**未建仓库未上传**（待批准）。真实 ~/.claude、CC Switch、云服务器全程零改动（套件前后哈希一致）。
>
> **勘误（2026-12-10，TASK-BETA-001 外部审核与后续核查）**——以下原文表述不准确，以 Beta 文档为准：
> 1. §4“三端（终端/VS Code/Desktop 本地）同配置共享”：依据是官方文档，**本机只实测了 VS Code 扩展内置 CLI（headless）**，Desktop 未安装未测。详见 `docs/DESKTOP-GUIDE.md`。
> 2. §7 第 3 条把 `.claude/launch.json` 当作可评估的框架能力：它实为 Claude Desktop 的**预览服务器配置**（开发服务器启动命令与端口、autoVerify），不是模型或会话启动配置。详见 `docs/DESKTOP-GUIDE.md` 的勘误一节。
> 3. 标题结论“真实 ~/.claude 全程零改动”的口径是 `settings.json` 哈希与 aidev 文件不存在。后续核查发现 P2.2 套件有两条命令（T01 官方校验、T11 会话模式的 `--plugin-dir` 会话）未设隔离配置目录，会对真实配置目录执行 claude 命令；已于 Beta 阶段修复。详见 `docs/BETA-PREFLIGHT-REPORT.md` 第 7 节。
> 4. 本报告的单包产物 `aidev-os-0.2.1.zip` 已被两个产物取代（`aidev-os-plugin-<版本>.zip` 与完整迁移包 `aidev-os-portable-<版本>.zip`）。详见 `docs/BETA-INSTALL-PLAN.md`。

## 1. 交付文件清单

| 类别 | 文件 |
|---|---|
| 构建系统 | release/build-plugin.mjs（单源构建：插件+市场+zip+manifest） |
| 安装器 | tools/aidev.mjs（doctor/install/update/rollback/uninstall/validate）· install.ps1 · install.sh |
| 发布产物 | release/artifacts/aidev-os-0.2.1.zip + .sha256 + .manifest.txt（62 文件可审计清单） |
| 测试 | tests/p22-tests.sh（T01-T13）· tests/evidence/p22/*（14 份证据） |
| 手册 ×7 | docs/{INSTALL-WINDOWS, MIGRATION-NEWMACHINE, DESKTOP-GUIDE, CLI-GUIDE, LINUX-SERVER-GUIDE, MODEL-CREDENTIALS, RELEASE-GITHUB}.md |
| 规范登记 | docs/DEVELOPMENT-EFFICIENCY.md · global/CLAUDE.md 第 11 节指针 · STATUS 路线更新 |
| 修订 | global/skills/aidev-bootstrap/SKILL.md（候选路径去 D 盘硬编码）· README · CHANGELOG · VERSION(0.2.1) |

## 2. 插件结构（dist/aidev-os，62 文件）

```
.claude-plugin/plugin.json     # name=aidev-os（官方 validate 通过）
skills/{bootstrap,workflow,design}/SKILL.md   # 插件限定名 /aidev-os:*，与项目级 aidev-* 命名隔离防双载
agents/ui-designer.md
global/CLAUDE.md + support/×3  # 宪法（含第 11 节）与按需规范
design/**（37 文件）           # 六套 17 维体系 + M01-M14 + DESIGN-INTELLIGENCE + 资产库
tech-selection.md · project-template/ · deploy/{init-project,lib}.sh
docs/{DEVELOPMENT-EFFICIENCY, MODEL-COMPATIBILITY}.md · VERSION · README
```

## 3. 关键设计决策

1. **skills-dir 插件为主安装路径**：复制到 `<配置目录>/skills/aidev-os/` 即每会话自动加载（官方机制），**零 settings.json 修改**；marketplace 官方命令链（add+install，CLI 托管 settings 写入）为第二路径；`--plugin-dir` 为零写入试用。三路径互备。
2. **单一事实源构建**：插件由构建脚本从框架源生成并做确定性转换（`<框架>/`→`${CLAUDE_PLUGIN_ROOT}/`、技能名→插件限定名、bootstrap 定位/初始化块重写为插件模式），源缺失预期片段即构建失败（防静默漂移）。**实测**：会话转录证实 `${CLAUDE_PLUGIN_ROOT}` 在技能加载时被替换为真实路径。
3. **插件模式初始化去重**：不再向项目复制 `.claude/skills/`（插件全局提供，避免重复加载）；项目接入文件改为 Claude 原生复制（跨平台无 shell 依赖），POSIX 脚本保留为兼容路径。
4. **安装器 Node 内核 + 双原生入口**：复杂逻辑一份（tools/aidev.mjs），PowerShell/Shell 仅做 Node 定位与转发——避免双实现漂移；Windows PowerShell 5.1 兼容。
5. **效率要求只登记不实现**（用户 §8 明确）：P3 软执行、P4 确定性控制，能力边界（Token 统计在本路由不可得等）如实登记于 DEVELOPMENT-EFFICIENCY.md §3。

## 4. 环境分离结果（§三）

| 层 | 承载 | 可移植性 |
|---|---|---|
| 通用知识与设计资产 | design/、tech-selection、宪法、support、效率规范 | 随插件分发，零 OS/IDE 绑定 |
| Claude Code 适配 | 插件清单/技能/Agent/构建转换 | 官方插件机制，三端（终端/VS Code/Desktop 本地）同配置共享 |
| 平台安装与运行 | tools/aidev.mjs + install.ps1/sh | Windows/Linux/macOS；Node ≥18 唯一依赖 |
| 模型与凭据 | 用户环境（CC Switch/官方登录/env） | 框架不携带不写入（MODEL-CREDENTIALS.md） |
| 业务项目数据 | 各项目目录 + git | 不随框架迁移 |

## 5. 可移植性审查结论（§二）

- 硬编码扫描：源文件 **0 处** D 盘/用户名残留（唯一项 bootstrap 候选路径已修复为 env+~ 候选）。
- Git Bash 依赖：lib.sh `pwd -W` 自带回退 ✓；设计系统与技能纯文本 ✓；design-lab 相对引用 ✓（Lab 为仓库可选组件不入插件）。
- VS Code 扩展 CLI 依赖：安装器 doctor 自动发现扩展内置二进制（不要求二次安装）。
- CC Switch 假设：插件不依赖；沙盒会话测试仅复制 settings.json 供本机代理路由跑通（一次性、不入库）。
- 安装/升级/回滚缺陷：P1 的 overwritten=user|ours 语义保留于仓库路径；插件路径新增备份链+回退留痕，卸载实测保全用户文件。

## 6. 测试证据（§九 十二项 + 套件）

tests/evidence/p22/P22-SUMMARY.txt：**T01 构建+官方校验 / T02 零残留 / T03 源零硬编码 / T04 真实全局守卫(exit=2) / T05 安装·幂等·中文空格路径·零settings写 / T06 升级→回滚→卸载·用户文件保全 / T07 双入口 / T08 marketplace 官方链 / T09 doctor / T10 zip+sha256 全 PASS；T11 真实会话证据四份（--plugin-dir 加载、自然语言触发初始化、恢复简报、L0 直答）PASS；T12 Desktop/macOS/Linux BLOCKED（手动清单）；T13 真实 ~/.claude 前后零改动 PASS**。

关键实测记录：`claude plugin list` 显示 `aidev-os@skills-dir ✔ loaded`；自然语言会话自动调用 `Skill(aidev-os:bootstrap)`；`.claude/` 四文件被内建"敏感文件"权限门拦截（headless 无法批准）→ 如实登记为限制，交互会话逐项批准即正常。

## 7. 未实现/待外部决定

1. 私有 GitHub 仓库创建与上传（RELEASE-GITHUB.md 全流程已备，执行待批准；README 安装行待 owner 确定后补）。
2. Desktop / macOS / Linux 真机验证（手动清单：PHASE-02.2-ACCEPTANCE §D + DESKTOP-GUIDE/LINUX-SERVER-GUIDE）。
3. `.claude/launch.json` 评估结论：暂不生成（未实测，登记为 P3 候选）。
4. 正式安装到本机真实 ~/.claude（--allow-real-global 批准流程已就绪，等 Beta 清单执行）。
5. 效率规范实现（P3/P4）。

## 8. P3 前置

见 docs/STATUS.md（P2+P2.2 验收、人工视觉清单、B6、视觉路径决定、私有仓库批准）。

## 9. 红线执行确认

本阶段未修改真实 ~/.claude（T13 哈希一致）；未修改 CC Switch；未自动安装全局插件（全部隔离沙盒）；未创建/上传 GitHub；未连接/修改阿里云；未重复开发 P1/P2 能力；未进入 P3；未提前开发 Codex 等其他 Agent 适配（仅效率规范文档中保留扩展边界表述）。
