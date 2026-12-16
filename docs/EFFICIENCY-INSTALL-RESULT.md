# 效率规则增补：正式升级结果｜EFFICIENCY-INSTALL-RESULT

> 任务：TASK-EFFICIENCY-002（外部审核后的局部复核与正式升级）｜日期：2026-12-16 05:59-06:10（本地）｜执行：Claude（经用户批准）
> 结论：**四项局部复核通过；真实用户级配置已从 0.2.2-beta.1 升级到 0.2.3-beta.1，安装后八项检查全部通过；真实配置里只有批准的四处发生变化。**
> 过程中有一次我的操作失误（覆盖了旧的安装包目录），已当场还原并核对，见第 6 节。

## 1. 局部复核

| # | 审核意见 | 做了什么 | 结果 |
|---|---|---|---|
| 1 | P2.2-T01 写死了旧版 Claude CLI 路径 | `tests/p22-tests.sh` 改为自动探测，顺序与 Beta 套件和安装器一致：PATH → `~/.local/bin` → 版本最高的 VS Code 扩展内置二进制；找不到 CLI 时 T01 记 BLOCKED | 只截取套件表头和 T01 原块执行：探测到 2.1.347，`claude plugin validate` 通过，**PASS** |
| 2 | P2-T05 隔离测试缺构建产物 | 在隔离副本里按 `package.json` 的 build 脚本（`tsc -b --noCheck && vite build`）构建，再只执行 T05 原块；验收标准没有改 | 8 个视图 HTTP 200，构建产物存在，**PASS** |
| 3 | 恢复确认规则不一致 | `aidev-workflow` 第 8 步与 `task-routing.md` 统一为：“低风险、可逆的未完操作可以自主继续；重大业务决策（技术选型、范围增减、删除/重置、对外发布、成本）须先经用户确认；BLOCKED 先解决阻塞” | 两处逐字一致，已进入安装产物 |
| 4 | README 与 STATUS 关于已安装版本的陈述有误 | 更正为：0.2.2-beta.1 于 2026-12-10 正式安装；0.2.3-beta.1 于 2026-12-16 正式升级安装 | 已更正 |
| 5 | 影响发布产物时重新构建 | 第 3 项改了两个随插件分发的文件，已重新构建两个包并更新 `.sha256` 与 `.manifest.txt`；0.2.2-beta.1 的 6 个产物文件未动 | 两次构建字节一致；候选专项检查重跑 **9 PASS / 0 FAIL**（含 B09 静态断言 22/22） |

证据：`tests/evidence/efficiency-002/recheck/`、`tests/evidence/efficiency-002/`。没有重跑 P1 / P2 / P2.2 全套件，没有重跑五组实验。

复核时顺带发现、没有处理的两件事：

- 真实仓库的 `design-lab/dist` 构建于 2026-12-09，早于 `src/App.tsx` 的最后修改时间。本轮没有重建它。
- 在副本里 `pnpm build` / `pnpm dev` 会先触发依赖重装并以 `ERR_PNPM_IGNORED_BUILDS` 退出（HOME 变化后 pnpm 找不到工作区状态）。这是隔离副本的环境问题，构建命令本身逐条执行成功。

## 2. 升级前的确认

| 项 | 结果 |
|---|---|
| 迁移包 SHA256 | `6a00297f794c96b39d2f9bf10881a78d1f8a38f8f8d88c516013c993d5e51f8b`，与仓库内 `.sha256` 一致；解压后 78 个文件与包内 `checksums.sha256` 全部一致 |
| 当前已安装版本 | 0.2.2-beta.1（skills-dir），安装内容与安装记录一致 |
| 备份状态 | 1 个检查点（2026-12-10 的 install） |
| 安装器参数 | 从迁移包目录运行 `.\install.ps1 update`；已装旧版时 `install` 会被拒绝，升级只能走 `update`；写入真实配置需要 `--allow-real-global` |
| `update --dry-run` | 清单与批准范围完全一致，见下表；dry-run 前后 12 项快照一致，未产生写入 |

dry-run 列出的变更：

| 批准项 | dry-run 清单 |
|---|---|
| aidev-os 插件目录 | 将替换 `skills\aidev-os`（66 文件） |
| 用户级 CLAUDE.md 的 AIDEV 标记块 | 将更新标记块（块外内容不动） |
| aidev-os 安装记录 | 将更新 `aidev-os.json` |
| 升级备份及回滚检查点 | 将新增 `aidev-os-backup\<时间戳>-update\`（保存旧版插件与旧入口块） |

同时声明：不修改 settings.json、CC Switch、plugins、其他 skills。

## 3. 实际升级

- 命令：`.\install.ps1 update --allow-real-global`（PowerShell 入口，2026-12-16 06:06:22-06:06:23，退出码 0）。
- 安装包：`<安装包目录>\aidev-os-portable-0.2.3-beta.1.zip`，解压于 `<安装包目录>\aidev-os-portable-0.2.3-beta.1\aidev-os-portable\`。安装记录的 `source` 指向这里，后续 `update` / `rollback` 从这个目录运行。
- 检查点：`<用户目录>\.claude\aidev-os-backup\2026-12-15T22-06-22-435Z-update\`（目录名是 UTC 时间），内含旧版插件 66 个文件、旧入口文件、`checkpoint.json`（from 0.2.2-beta.1 → to 0.2.3-beta.1）和升级前的安装记录。

## 4. 安装后验证（8 项全部通过）

| 检查项 | 结果 |
|---|---|
| 官方插件加载状态 | 安装器的官方探测与 `doctor --allow-real-global` 均为 `aidev-os@skills-dir ✔ loaded`；`claude plugin list` 显示 `Status: ✔ loaded`、`Scope: user` |
| 实际安装版本 | `skills\aidev-os\VERSION` 为 0.2.3-beta.1；与迁移包内插件逐文件比对 0 处不同 |
| 同名插件只有一份 | `claude plugin list` 里 aidev-os 只有一个条目（skills-dir）；marketplace 无、P1 直装技能无 |
| 用户级入口更新正确 | 首行 `aidev-os v0.2.3-beta.1`；恰好一对 BEGIN / END；8 条编号规则；内容与包内入口模板一致；2008 → 2534 字节 |
| 七条效率规则进入安装产物 | 规则片段 49/49 命中，规则文件不含供应商模型 ID；恢复确认规则在 workflow 与 task-routing 两处都在 |
| 用户已有规则保留 | 块外内容前后逐字节一致。这份 CLAUDE.md 原本只有 AIDEV 块，块外用户规则为 0 行 |
| 模型与供应商配置未变 | `settings.json`、`config.json` 逐字节一致；CC Switch 的 `settings.json`（模型映射）、`live-state.json`、`model-pricing.json` 逐字节一致，且与 2026-12-10 安装记录里的哈希相同；plugins 目录 2 个文件一致；其他 skills 0 个，前后一致 |
| 旧版本可通过回滚恢复 | `rollback --dry-run` 显示“插件目录 → v0.2.2-beta.1；入口按块还原”；检查点里的旧版插件与升级前已安装的 66 个文件逐文件哈希一致，旧入口文件与升级前的 CLAUDE.md 逐字节一致 |

其他核对：

- 真实配置里发生变化的只有批准的四项：插件目录、CLAUDE.md 的 AIDEV 块、安装记录、检查点目录。`~/.claude` 顶层条目没有增减。
- 会话记录：升级前 96 个文件，全部验证命令跑完后仍是 96 个，新增 0、移除 0。
- 安装记录：版本 0.2.3-beta.1，上一版 0.2.2-beta.1，检查点 2 个。
- 已安装插件相对旧版有改动的文件 10 个，没有文件消失；已安装目录里没有本机路径。

两点说明：

- **真实配置上的回滚没有实际执行。** 依据是 dry-run 清单、检查点内容与升级前状态的逐文件比对，以及候选阶段在隔离环境里对同一次 0.2.2 → 0.2.3 升级做过的实际回滚。如果你要求在真实配置上做一次“回滚再升级”的往返，需要另行批准。
- `cc-switch.db` 是 CC Switch 运行中的请求数据库，一直在被写入（本会话的请求也经过它的代理），没有做字节比对；它是日志，不是配置。

证据：`tests/evidence/efficiency-002/install/I01-snapshot-compare.txt`（只含哈希与计数）、`I02-installed-rules-check.txt`。

## 5. 哪些验证了，哪些还要靠真实使用

**已验证**

- 0.2.3-beta.1 已装在真实配置里，官方加载状态正常，内容与迁移包一致。
- 升级只动了批准的四项；模型、供应商、凭据、已有插件、其他 skills、历史会话都没有变化。
- 旧版的回滚来源完整。
- 两个指定的失败测试项在修正后通过。

**仍需真实业务使用验证**

- 七条效率规则（以及新对齐的恢复确认规则）在真实会话里是否被遵守。它们都是软规则，目前只有静态证据。
- 规则 1（推理等级）和规则 5（截图与复用）改了以后有没有效果。实验依据本身偏弱。
- 用户级入口的实际 token 成本（约 716 是估算）。
- VS Code 入口下，宿主的 bash-first 指引与规则 3 并存时模型怎么选。
- 在 VS Code 入口下，子 Agent 的模型由环境变量 `CLAUDE_CODE_SUBAGENT_MODEL` 决定，本机当前值是 `glm-5.3-flash`。也就是说这里低风险委派本来就走快速档；反过来，复杂设计、安全、最终审查类的子 Agent 如果不另外指定，也会落在快速档。规则 2 要求这类工作用能力足够的模型，这一点要在真实使用中特别留意。
- 真实视觉能力：人工看图评价仍然需要。

## 6. 过程中的失误与处理

**我覆盖了旧的安装包目录，已还原。** 迁移包压缩文件里的顶层目录名固定是 `aidev-os-portable`。我把 0.2.3 的包解压时直接在 `<安装包目录>\` 下执行，没有先建新目录，结果覆盖了现有 0.2.2 安装包目录 `<安装包目录>\aidev-os-portable` 里的文件（当时该目录的 VERSION 变成了 0.2.3-beta.1）。真实配置目录没有被这一步触及，已安装的插件是独立副本。

处理：发现后立即用完好的 0.2.2 压缩包（校验通过，未被改动）重新解压覆盖回去，然后核对——79 个文件、版本 0.2.2-beta.1、包内 78 项校验全部通过、没有多余文件，并且与当时已安装的 0.2.2 插件逐文件比对 0 处不同。之后把 0.2.3 的包解压到了独立的新目录，才继续升级。

## 7. 产物与现状

| 项 | 值 |
|---|---|
| 插件包 | `release/artifacts/aidev-os-plugin-0.2.3-beta.1.zip`，sha256 `b4a2537a1d8baee3ac849f38b1e80a5b11492cd2f1af0e047ee8fa6943361c86` |
| 迁移包 | `release/artifacts/aidev-os-portable-0.2.3-beta.1.zip`，sha256 `6a00297f794c96b39d2f9bf10881a78d1f8a38f8f8d88c516013c993d5e51f8b` |
| 已安装 | `<用户目录>\.claude\skills\aidev-os\`，0.2.3-beta.1，66 文件 |
| 旧版产物 | 0.2.2-beta.1 的 6 个产物文件、`<安装包目录>\` 下的旧包目录与压缩包都保留 |
| Git | 没有提交；分支仍是 `beta/0.2.2-beta.1`，HEAD 仍是 bf0567f |

候选阶段报告 `docs/EFFICIENCY-UPDATE-REPORT.md` 的 sha256 以本文为准。

## 8. 边界

- 没有提交 Git、没有上传 GitHub、没有删除任何历史证据或实验数据、没有修改产业知识图谱项目。
- 没有执行 TASK-KNOWLEDGE-RELEASE-001，没有开展新的模型实验，没有进入 P3 / P4。
- 没有修改 settings.json、CC Switch、模型供应商、API 凭据、已有插件、其他 skills、历史会话。
- 没有重新开发安装器。

遗留（已登记在 `docs/STATUS.md`）：

- 随插件分发的 `docs/DEVELOPMENT-EFFICIENCY.md` 第 3、8 节还写着 0.2.3-beta.1“未安装”，这是构建时的状态。只为这一句话重新构建并重装不值得，留到下一版本一并更正。
- 真实仓库的 `design-lab/dist` 早于 `src/App.tsx` 的最后修改，没有重建。
