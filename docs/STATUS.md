# 状态看板｜STATUS

> 更新时间：2026-12-16｜已安装版本：0.2.3-beta.1（上一版 0.2.2-beta.1，可回滚）｜候选：0.3.0-beta.2（知识沉淀与引导式研发第一阶段 + 总指挥能力包规则一致性修正，未安装；beta.1 产物保留）｜Git：92c39b5(P0.5) → fc74584(P1) → 98240d7(P2-A) → 96f59ca(P2) → ab5abc3(P2.2) → 28f9926(Beta 构建) → bf0567f(0.2.2-beta.1 正式安装)；0.2.3-beta.1 的源码改动尚未提交

## 当前状态

**0.2.3-beta.1 已于 2026-12-16 正式升级安装到真实 `~\.claude`**（skills-dir 方式；外部审核有条件通过，四项局部复核后经用户批准执行 `update`）。它增补了七条效率软规则，这些规则在真实会话里的遵循度还没有实测。上一版 0.2.2-beta.1 于 2026-12-10 正式安装（`docs/BETA-INSTALL-RESULT.md`），其 Beta 套件结果为 14 PASS / 0 FAIL / 1 BLOCKED（Desktop·macOS·Linux 真机）。**0.2.3-beta.1 的源码改动尚未提交 Git**，未上传 GitHub，未进入 P3。

入口文档：`docs/BETA-INSTALL-PLAN.md`（安装、实际 dry-run、回滚与卸载）· `docs/BETA-PREFLIGHT-REPORT.md`（测试结果、遗留事项）· `docs/BETA-ACCEPTANCE.md`（逐项验收、待决定事项、安装后验证清单）。

| 阶段 | 状态 | 入口 |
|---|---|---|
| P0.5 / P1 | ✅ 已验收通过 | PHASE-01-* |
| P2 设计引擎 | ✅ 完成（人工视觉清单仍待用户执行) | PHASE-02-* |
| P2.2 可移植与原生插件 | ✅ 工程能力有条件通过（外部审核意见由 Beta 落实） | PHASE-02.2-*（含勘误） |
| Beta 0.2.2-beta.1 | ✅ 2026-12-10 正式安装；2026-12-16 被 0.2.3-beta.1 替换（检查点可回滚） | BETA-*、docs/BETA-INSTALL-RESULT.md |
| 效率增补 0.2.3-beta.1 | ✅ 2026-12-16 正式升级安装；七条新规则的真实会话遵循度未实测 | docs/EFFICIENCY-UPDATE-REPORT.md、docs/EFFICIENCY-INSTALL-RESULT.md |
| 知识沉淀 0.3.0-beta.2 | 🔶 候选：总指挥能力包 beta.1 通过外部文件审核后，完成六项规则一致性修正并重新打包（`release/artifacts/Development-Director-0.3.0-beta.2.zip`，AI 入口 `DIRECTOR-START.md`），验收场景分输入包与评审包；未安装，总指挥包已单独打包（`release/artifacts/Development-Director-0.3.0-beta.1.zip`，AI 入口 `DIRECTOR-START.md`），验收场景已备（`tests/director-acceptance/`），仍未在真实对话型 AI 实测 | docs/KNOWLEDGE-RELEASE-PHASE1-REPORT.md |
| 效率规范 | ✅ 软执行已落地（依赖模型遵守）；硬执行未实现 | docs/DEVELOPMENT-EFFICIENCY.md §8 |
| 首次 GitHub 私有 Beta 发行准备 | 🔶 准备完成，有条件通过：远程 `origin` 已由用户配置（是否私有未核实）；等用户确认路径留在私有仓库、选择执行者发行版本；未提交、未推送 | docs/RELEASE-READINESS.md |
| 独立发行工作区（GitHub 内部预发行） | 🔶 发行目录整理并检查完毕，等用户在 VS Code 里首次提交、推送并创建 Pre-release | RELEASE-NOTES-0.3.0-beta.2.md、INDEX.md |
| P3 工作流与专业 Agent | ⏸ 未开始 | — |
| P4 确定性执行控制 | ⏸ 未开始 | — |
| P5-P6 | ⏸ 未开始 | — |

## 安装包与验证基线

- 产物：当前已安装版本 `release/artifacts/aidev-os-portable-0.2.3-beta.1.zip`（完整迁移包，推荐）与 `aidev-os-plugin-0.2.3-beta.1.zip`；上一版 `aidev-os-portable-0.2.2-beta.1.zip` 与 `aidev-os-plugin-0.2.2-beta.1.zip` 保留。各带 `.sha256` 与 `.manifest.txt`。确定性构建，重复构建字节一致。
- 安装：`install.ps1` / `install.sh` → `tools/aidev.mjs`（doctor / verify / install / update / rollback / uninstall）。默认 skills-dir 方式，不改 `settings.json`；`--dry-run` 为只读预览，无需批准；写入真实配置需 `--allow-real-global`。
- 验证：`RUN_SESSIONS=1 bash tests/beta-tests.sh`（B01–B15，含真实会话 S1–S4；嵌套回归 P1 / P2.2 / P2 三套件）。不带 `RUN_SESSIONS` 时只跑脚本级并引用已录会话证据。
- 敏感信息扫描：`node tests/release-scan.mjs <settings.json|-> <目录>...`（只输出计数）。

## 待用户决定

1. （已执行）0.2.2-beta.1（2026-12-10）与 0.2.3-beta.1（2026-12-16）的正式安装均已批准并完成；0.2.3-beta.1 的源码改动尚未提交 Git。
2. 是否清理测试期间误入真实配置目录的 8 份会话记录与 1 个状态文件（`docs/BETA-ACCEPTANCE.md` §4；未经批准不动真实配置目录）。
3. `PHASE-00-AUDIT.md` 历史版本中的两个非密钥环境值是否需要改写本地历史。（TASK-RELEASE-001 复核：一个是本机回环代理地址，一个是代理注入的占位值，都不是凭据；建议不改写。）
4. 既有：P2 人工视觉验收清单；B6 子代理模型 ID。
5. TASK-RELEASE-001（发行准备，有条件通过）：①本机路径与通用用户名留在私有仓库是否接受；②执行者发行 0.3.0-beta.2（未完整回归）还是 0.2.3-beta.1（实际安装过）；③两个可选附件是否上传。确认后由用户在 VS Code 中提交、建私有仓库、发 pre-release，步骤见 `docs/RELEASE-READINESS.md` 第 6 节。

## 已登记的后续项（本次不做）

- P3：布局模式库（独立资产）；P2.2 套件会话模式分支的复测。
- P4：图谱点击级交互自动化；效率规范的确定性控制（Hooks 计数、循环检测、熔断）；Desktop 预览与 auto-verify（launch.json）评估。
- 安装器小缺口：回滚到未安装状态后 `aidev-os-backup\` 需手工删除；`rollback` 只回退一步。
- 随插件分发的 `docs/DEVELOPMENT-EFFICIENCY.md` 第 3、8 节仍写着 0.2.3-beta.1“未安装”（构建时的状态）；只为改这句话不值得重新构建和重装，留到下一版本一并更正。
- 真实仓库的 `design-lab/dist` 构建于 2026-12-09，早于 `src/App.tsx` 的最后修改时间；没有重建。

## 已知阻塞/限制

- Desktop / macOS / Linux 真机验证 BLOCKED（手动清单已备）。
- 当前模型路由不支持图片输入 → 视觉验收走人工清单。
- `/compact` 恢复未实测；headless 会话无法批准写入项目 `.claude\` 安全防护文件（交互会话逐项允许即可）。
- CC Switch 技能同步是否影响 `skills\aidev-os` 未实测（安装后核对）。
- Git 全局身份未配置，提交使用内联身份。

## 红线（持续有效）

不装插件/MCP/全局软件（隔离沙盒除外）；不写真实 `~\.claude`（安装器默认拒绝，`--allow-real-global` 专项批准）；不改 settings.json 与 CC Switch；不连云服务器；不上传 GitHub（待批准）；不进入 P3。测试会话只允许在隔离配置目录运行（Beta 套件 B15 守卫）。
