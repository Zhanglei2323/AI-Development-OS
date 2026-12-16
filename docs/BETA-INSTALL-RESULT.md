# Beta 正式安装结果｜BETA-INSTALL-RESULT

> 任务：TASK-BETA-INSTALL-001｜日期：2026-12-10 19:15-19:20（本地）｜执行人：Claude（经用户专项批准）
> 结论：**安装成功，九项检查全部通过；真实配置目录仅发生已批准的四项新增，settings.json 与 CC Switch 配置逐字节未变。**

## 1. 安装版本及实际路径

| 项 | 值 |
|---|---|
| 版本 | aidev-os **0.2.2-beta.1**（skills-dir 方式，scope=user） |
| 安装包 | `<安装包目录>\aidev-os-portable-0.2.2-beta.1.zip`（完整迁移包，解压于 `<安装包目录>\aidev-os-portable`，固定目录，非临时） |
| 包校验 | SHA256 `57a391143e73245f98a1d2b31b6bf6a88e5314bff472c5c2ba2e77ec456e4ada` 与审核值一致；解压后 78 文件与 `checksums.sha256` 全部一致；官方 `claude plugin validate` 通过 |
| 插件安装位置 | `<用户目录>\.claude\skills\aidev-os\`（66 文件） |
| Claude Code | 2.1.341（VS Code 扩展内置 CLI，安装器自动发现，满足最低 2.1.157） |

安装前 dry-run（PowerShell 入口）确认写入清单与批准的四项完全一致后，才执行正式命令 `.\install.ps1 install --allow-real-global`（退出码 0）。

## 2. 安装执行结果与实际文件清单

真实配置目录 `<用户目录>\.claude\` 的全部变更（与批准范围逐项对应，无超范围项）：

| # | 批准项 | 实际结果 |
|---|---|---|
| 1 | `skills\aidev-os\` 插件目录 | ✔ 新增 66 文件：`.claude-plugin\`、`skills\{bootstrap,design,workflow}\`、`agents\ui-designer`、`global\`（宪法+support）、`design\`（六风格+动效+资产源码+registry）、`project-template\`、`docs\`×2、`VERSION`、`README.md`。逐文件 sha256 与发布清单一致 |
| 2 | `aidev-os.json` 安装记录 | ✔ 记录：插件 aidev-os / 版本 0.2.2-beta.1 / 方式 skills-dir / 内容哈希 / 最低版本 2.1.157 / 检查点 1 个 |
| 3 | 用户级 `CLAUDE.md` 的 AIDEV 标记块 | ✔ 新建 16 行 / 2,008 字节，恰一个 BEGIN/END 对，块外内容 0 行（安装前该文件不存在，检查点中留有 `CLAUDE.md.absent` 标记） |
| 4 | `aidev-os-backup\` 检查点 | ✔ `2026-12-10T11-15-29-279Z-install\`（checkpoint.json + CLAUDE.md.absent） |

安装器同时提示了 CC Switch 共存注意（见第 5 节）。

## 3. 官方加载状态

```text
claude plugin list（真实配置目录实测）:
  aidev-os@skills-dir
    Version: 0.2.2-beta.1
    Scope: user
    Path: ~\.claude\skills\aidev-os
    Status: ✔ loaded
```

- 同名插件**只有一份**（skills-dir；无 marketplace 安装；官方列表中 aidev-os 仅出现一次）。
- 官方 `claude plugin details aidev-os`：组件清单 = Skills 3（bootstrap, design, workflow）+ Agents 1（ui-designer）；常驻成本官方预估 ~148 token/会话。
- 安装器安装时官方探测同为 `aidev-os@skills-dir ✔ loaded`。

## 4. 安装前后配置校验

| 检查项 | 安装前 | 安装后 | 结果 |
|---|---|---|---|
| `settings.json` SHA-256 | `97e38294…ecade07c` | 同左 | ✔ 逐字节一致 |
| 用户级 `CLAUDE.md` | 不存在 | 16 行，仅 AIDEV 块 | ✔（批准项 3） |
| skills 目录 | 空 | 仅 `aidev-os` | ✔（批准项 1） |
| plugins 目录 | `plugin-directory-cache-v2.json`、`store` | 同左（内容未核对到字节级，见说明） | ✔ 无新增 |
| 会话记录数（projects/） | 28 | 28（安装过程未新建） | ✔ |
| CC Switch `live-state.json` | `f91d6dd6…` | 同左 | ✔ 逐字节一致 |
| CC Switch `settings.json`（模型映射） | `ef29f06e…` | 同左 | ✔ 逐字节一致 |
| CC Switch skills 目录 | 空 | 空 | ✔ |
| 安装包/插件对 D 盘框架仓库的依赖 | — | 已安装目录 0 处本机路径命中；安装记录 source 指向 `<安装包目录>\…`（迁移包自身） | ✔ 不依赖原仓库 |
| 回滚可用性 | — | `rollback --dry-run` 正确预览“插件目录→移除；入口块还原；记录删除”，退出码 0 | ✔ |

**两点如实说明**：

1. **CC Switch `cc-switch.db` 的哈希在安装前后不同，与安装无关**：CC Switch 程序正在运行（进程 cc-switch / PID 1004），该数据库持续记录用量——观察期内它在我两次读取之间又自行变化了一次，修改时间始终跟随当前时间。安装器从不打开该文件；决定供应商与模型映射的 `live-state.json`、`settings.json`、skills 目录均逐字节未变。
2. **plugins 目录下的官方缓存/状态文件**（`plugin-directory-cache-v2.json` 3.5MB、`store\…92 字节`）为 Claude Code 自身运行时文件，安装器未写入；本次未逐字节比对（它们由 Claude Code 自行维护，不属于本次批准范围，也无变化迹象）。

## 5. 回滚及备份路径

| 项 | 值 |
|---|---|
| 检查点（变更前快照） | `<用户目录>\.claude\aidev-os-backup\2026-12-10T11-15-29-279Z-install\` |
| 一键回滚 | `cd <安装包目录>\aidev-os-portable` → `.\install.ps1 rollback --allow-real-global`（回到安装前：移除插件目录与入口块、删除记录；再执行一次可撤销回滚） |
| 彻底卸载 | `.\install.ps1 uninstall --allow-real-global`（加 `--purge` 连检查点一起删，之后不可回滚） |
| 升级 | `.\install.ps1 update --plugin <新版 zip> --allow-real-global`（旧版与旧入口块自动留检查点） |
| 迁移包保留 | `<安装包目录>\` 保留不删（marketplace 模式与后续 update 的本地源；日常 skills-dir 使用不依赖它） |

## 6. 尚未验证的能力（如实）

- **真实自然语言开发验证**：按任务要求由用户在新会话中发起，本轮未代发。空白测试目录已备好（见第 7 节）。
- Claude Desktop 本地 Code 模式：本机未安装 Desktop，**未实测**（步骤见第 8 节，标注了推断性质）。
- macOS / Linux 路径、`/compact` 恢复、AI 视觉审查（路由不支持图片输入）：既有 BLOCKED 项，未变化。
- 效率规则的熔断/检查点/达标即停：软规则，仍只有静态证据。
- CC Switch 技能同步对 `skills\aidev-os` 的影响：未实测。下次在 CC Switch 切换供应商或同步技能后，请运行 `.\install.ps1 doctor` 核对 `skills-dir: aidev-os v…` 仍在；若被移除，重跑 `install`（幂等）即可。
- 用户已有自定义 `CLAUDE.md` 规则时的合并行为：本机安装时该文件不存在（走“新建”路径）；“已有规则合并”路径仅在隔离沙盒验证过。

## 7. 新项目使用步骤（VS Code）

空白测试目录已创建：`<工作区>\beta-trial-project`（当前为空）。

1. VS Code → 文件 → 打开文件夹 → 选择 `<工作区>\beta-trial-project`。
2. 在 Claude Code 扩展里点 **New Chat（新建会话）**（重要：安装前已开启的会话不会加载新插件，必须新会话；或旧会话里执行 `/reload-plugins`）。
3. 直接用一句话描述业务需求（例如你自己想试的场景）。预期行为：自动识别空白项目 → 初始化 → 定级与研发模式 → 技术选型建议 → 设计体系 → 最小交付计划 → 带默认答案的确认问题，确认前不写业务代码。
4. 也可以显式输入 `/aidev-os:bootstrap`（项目引导）、`/aidev-os:workflow`（分级与状态）、`/aidev-os:design`（设计入口）。
5. 已有项目：打开项目目录，新会话里说“恢复上次任务”——状态在项目自己的 `specs\STATE.md`。

提示：项目首次初始化时，Claude Code 会请求批准写入 `.claude\` 下的项目级安全防护文件（settings.json 权限清单 + guard 脚本）——这是 Claude Code 的敏感文件审批，逐项允许即可；不批准也能用（框架会跳过并注明）。

## 8. Claude Desktop 本地 Code 模式使用步骤（未实测）

依据官方文档（本机未安装 Desktop，以下为文档依据 + 推断，首次使用时逐条核对）：

1. 安装并登录 Claude Desktop。
2. 官方文档：终端、Desktop 本地会话、VS Code 扩展在同一台电脑读取同一套用户级配置——因此**本机这次安装对 Desktop 本地 Code 会话应当同样生效，无需再装一次**（此句为文档依据，未实测）。
3. Desktop 里打开 Code 标签页 → 选择本机文件夹（如 `<工作区>\beta-trial-project`）→ 新会话。
4. 验证方式同第 7 节：发一句业务需求，看是否出现立项简报。
5. 若 Desktop 使用独立配置目录（未验证），运行 `<安装包目录>\aidev-os-portable\install.ps1 doctor` 确认其配置目录位置，再决定是否对该目录安装。
6. Desktop 的 SSH 远端会话读取**远端机器**的配置目录——在远端按同样步骤安装（推断，未实测）。

## 9. 日常命令速查

安装器入口：`<安装包目录>\aidev-os-portable\install.ps1`（PowerShell）或 `install.sh`（Git Bash / Linux / macOS）。作用于真实配置的写入类命令需要 `--allow-real-global`；一切命令都支持 `--dry-run` 只读预览。

| 场景 | 命令（PowerShell，在 `<安装包目录>\aidev-os-portable` 下） |
|---|---|
| 自检（版本/加载/入口/冲突） | `.\install.ps1 doctor --allow-real-global` |
| 包完整性 + 官方校验 | `.\install.ps1 verify` |
| 预览任何变更 | 任意命令加 `--dry-run` |
| 升级到新版 | `.\install.ps1 update --plugin C:\path\to\aidev-os-plugin-<新版>.zip --allow-real-global` |
| 回滚上一次变更（可再执行一次撤销） | `.\install.ps1 rollback --allow-real-global` |
| 卸载 | `.\install.ps1 uninstall --allow-real-global`（`--purge` 连检查点删） |
| 临时单会话试用某插件包 | `claude --plugin-dir <插件目录或 zip>`（零写入） |

会话内：`/aidev-os:bootstrap`、`/aidev-os:workflow`、`/aidev-os:design`；已开启会话加载新装插件用 `/reload-plugins`。

## 10. 红线执行确认

- 未修改 `settings.json`、CC Switch（含模型映射）、已有插件、其他 skills、会话记录（8 份测试会话记录按你的决定**保留未动**）。
- 未删除 Claude Code 内置插件的 92 字节状态文件；未改写 Git 历史；未创建/上传 GitHub；未进入 P3、未新增研发功能。
- 安装外唯一触碰真实配置的操作：`claude plugin list` / `plugin details`（安装后验证，Claude Code 自身维护的只读命令）。
- 本轮未重新运行历史测试套件，未扩展框架。
