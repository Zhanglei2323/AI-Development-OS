# Windows 安装手册｜INSTALL-WINDOWS

> 适用：Windows 10/11 + Claude Code（CLI、VS Code 扩展或 Desktop 本地会话）。
> 最低 Claude Code 版本 **2.1.157**（官方 changelog：自该版本起 `.claude/skills` 目录内的插件自动加载）。低于此版本的处理见“版本不兼容”。
> 实测环境：Windows 11 + Claude Code 2.1.340（VS Code 扩展内置 CLI）+ Node 24 + Windows PowerShell 5.1 + Git Bash。
> 状态：Beta 候选（0.2.2-beta.1）。**全部测试在隔离配置目录完成；正式写入真实 `~\.claude` 待专项批准。**

## 两种发布产物

| 包 | 给谁 | 内容 |
|---|---|---|
| `aidev-os-plugin-<版本>.zip` | 已有安装器、只要插件 | 原生插件本体 |
| `aidev-os-portable-<版本>.zip` | 新电脑、离线迁移（推荐） | 插件 + `install.ps1` / `install.sh` / `tools/aidev.mjs` + `checksums.sha256` + 安装说明 + docs |

框架仓库本身也能当安装器运行目录（先 `node release\build-plugin.mjs` 构建，再 `.\install.ps1 …`）。

## 三种加载方式（职责固定，不混用）

| 方式 | 定位 | 写入 |
|---|---|---|
| **skills-dir**（默认） | 正式安装。复制到 `<配置目录>\skills\aidev-os\`，每个新会话自动加载 | 插件目录、安装记录、变更前快照、用户级 `CLAUDE.md` 入口块；**不改 settings.json** |
| **marketplace** | 版本分发。`claude plugin marketplace add <仓库或目录>` + `claude plugin install aidev-os@aidev-marketplace` | 由官方 CLI 写 settings.json 的 `enabledPlugins` / `extraKnownMarketplaces` |
| **--plugin-dir** | 临时测试。`claude --plugin-dir "<插件目录或 aidev-os-plugin-*.zip>"`，仅当次会话 | 无 |

## 安装（便携包）

```powershell
Get-FileHash .\aidev-os-portable-<版本>.zip -Algorithm SHA256      # 与 .sha256 文件比对
tar -xf .\aidev-os-portable-<版本>.zip; cd .\aidev-os-portable
.\install.ps1 doctor                                             # 只读自检
.\install.ps1 verify                                             # 包完整性 + 官方 claude plugin validate + 加载探测
.\install.ps1 install --dry-run                                  # 只读预览将写入的全部内容（无需批准）
.\install.ps1 install --allow-real-global                        # 正式安装（需专项批准）
```

Git Bash 用户把 `.\install.ps1` 换成 `bash install.sh` 即可，参数相同。

- `--dry-run` 是纯只读预览：不写任何文件，也不对目标配置目录执行任何 `claude` 命令（版本探测在临时目录进行），所以**批准前就可以针对真实 `~\.claude` 运行**，用来核对变更清单。
- 不带 `--allow-real-global` 的 `install` / `update` / `rollback` / `uninstall` 遇到真实 `~\.claude` 一律拒绝（退出码 2），这是刻意的保护；隔离试装用 `--config-dir <任意目录>`。

## 安装文件及配置变更清单（skills-dir）

`<配置目录>` 默认 `~\.claude`，可用 `--config-dir` 或环境变量 `CLAUDE_CONFIG_DIR` 改写。

| 动作 | 路径 | 说明 |
|---|---|---|
| 新增 | `<配置目录>\skills\aidev-os\**` | 插件本体（技能、子代理、宪法、设计体系、资产源码、模板） |
| 新增 | `<配置目录>\aidev-os.json` | 安装记录（版本、方式、内容哈希、检查点列表） |
| 新增 | `<配置目录>\aidev-os-backup\<时间戳>-install\` | 变更前快照（含 `CLAUDE.md` 或“其不存在”的标记） |
| 新增或合并 | `<配置目录>\CLAUDE.md` | 不存在 → 新建；已存在 → **仅在末尾追加 AIDEV 标记块**，原规则逐字节保留 |
| 不修改 | `settings.json`、CC Switch、`plugins\`、其他 skills、项目文件 | 安装器不写凭据、不开 bypassPermissions |

入口块让每个研发会话继承核心原则（默认 Product 模式、成熟方案优先、尽早可运行、3 次失败熔断、达标即停、过程透明）并按任务主动调用 `/aidev-os:bootstrap`、`/aidev-os:workflow`、`/aidev-os:design`。不需要入口时加 `--no-entry`。

以上清单即 `install --dry-run` 输出的内容；实际安装以 dry-run 输出为准。

## 验证

1. `.\install.ps1 doctor --allow-real-global`：`skills-dir: aidev-os v…`、`用户级入口 … AIDEV 块 v…`、`官方加载探测：aidev-os@skills-dir ✔ loaded`。（不带批准标志时 `doctor` 其余各照常显示，只跳过这一行探测——因为 `claude plugin list` 也会在配置目录生成状态文件。）
2. `claude plugin list`：`aidev-os@skills-dir  Status: ✔ loaded`。
3. 开一个新会话，直接发一条研发需求，或执行 `/aidev-os:bootstrap`。

## 升级 / 回滚 / 卸载

```powershell
.\install.ps1 update   --plugin <新版插件目录或 aidev-os-plugin-*.zip>   # 旧版与旧入口块自动留快照
.\install.ps1 rollback --dry-run                                           # 预览将还原到哪个检查点
.\install.ps1 rollback                                                     # 回到最近一次变更之前（插件 + 入口块 + 记录）
.\install.ps1 uninstall --dry-run
.\install.ps1 uninstall                                                    # 移除插件、记录、入口块（CLAUDE.md 变空才删除）
.\install.ps1 uninstall --purge                                            # 连同 aidev-os-backup\ 一起删除（不可恢复）
```

回滚语义（实测）：

- 每次变更（安装、更新、卸载、回滚）之前，安装器都把“变更前的完整状态”存成一个检查点；`rollback` 还原**最新的那个**检查点，并在还原前再存一个检查点。
- 所以 `rollback` 本身可撤销：连续执行两次 = 回到回滚之前的状态（在最近两个状态间切换）。
- `rollback` 只回退一步。升级了多次想回到更早的版本，用 `update --plugin aidev-os-plugin-<旧版本>.zip`（降级同样留快照、同样可回滚）。
- 卸载后检查点默认保留，`rollback` 可撤销卸载；`--purge` 会连检查点一起删，之后无法撤销。

## 重复安装与版本冲突

Claude Code 对**同名插件只加载一份**（官方优先级：`--plugin-dir` > marketplace > skills-dir；实测两份并存时 skills-dir 那份显示 `Not loaded`）。安装器在安装前拦截会造成并存的操作：

| 情况 | 安装器行为 |
|---|---|
| 已有 skills-dir 安装，再次 `install` | 同版本同内容 → 幂等；不同版本或内容 → 拒绝（退出码 6），提示用 `update` |
| 已有 marketplace 安装，再 `install` | 拒绝（退出码 5），提示先 `uninstall` |
| 已有 skills-dir 安装，再 `--mode marketplace install` | 拒绝（退出码 5） |
| 存在 P1 直装技能（`skills\aidev-bootstrap` 等） | 拒绝（退出码 5）：两套能力会重复触发，先用框架仓库 `deploy\rollback.sh` 移除 |
| 已装文件与安装记录不一致 | `doctor` 报“内容不一致”，`update` 修复 |
| 接口中已有另一版本（marketplace） | 官方 `claude plugin update aidev-os@aidev-marketplace` 更新版本记录 |
| 用户级 `CLAUDE.md` 里 AIDEV 标记块损坏（BEGIN/END 缺失或重复） | 拒绝所有写入类命令（退出码 4）且**零写入**；手工修好标记块后重试。安装器不猜测如何改 |
| 有安装记录，但 `skills\aidev-os\` 不见了 | `doctor` 给出“注意”提示。重新 `install` 恢复；不再使用则 `uninstall` 清理记录与入口块 |
| 插件未安装，`CLAUDE.md` 里仍有 AIDEV 入口块 | `doctor` 给出“注意”提示（块中引用的 `/aidev-os:*` 技能此时不可用）。重新 `install`，或 `uninstall` 清理 |

## 与 CC Switch 共存

安装器**不读取、不修改** CC Switch（检测到时 `doctor` 与安装完成的输出里各有一行提示）。两点需要知道：

- **路由互不影响**：skills-dir 方式不写 `settings.json`，CC Switch 管理的供应商与模型路由保持原样。
- **技能目录可能被第三方工具改写**（风险，未实测）：CC Switch 的技能同步功能若以“镜像”方式管理 `~\.claude\skills\`，可能在切换供应商或同步时移除它不认识的目录，`aidev-os` 也在其中。安装后请做一次核对：按平时的方式切换一次供应商或执行一次技能同步，再运行 `.\install.ps1 doctor`，确认 `skills-dir: aidev-os v…` 仍在。若被移除，重新 `.\install.ps1 install --allow-real-global` 即可（幂等，已有检查点不受影响）；入口块若一并丢失，同一条命令会补齐。

入口块丢失不影响插件本身的加载，只是降低自然语言自动触发的可靠性——随时可以用 `/aidev-os:bootstrap` 显式进入。

## 版本不兼容处理

| 情况 | 处理 |
|---|---|
| Claude Code < 2.1.157 | skills-dir 插件不会自动加载。升级 Claude Code；临时替代 `claude --plugin-dir "<插件目录>"` |
| 找不到 `claude` CLI | 插件文件仍可复制；安装器会自动发现 VS Code 扩展内置 CLI；均无则提示先安装 Claude Code |
| 装了但 `doctor` 探测“未加载” | 单位管理策略可能屏蔽 skills-dir 插件；或版本过低。用 `claude plugin list` 查看 `Not loaded` 原因 |
| Node.js 缺失或 < 18 | 入口脚本直接报错退出（退出码 3），不会静默降级 |

## 退出码

`0` 成功｜`1` 参数错误｜`2` 拒绝写真实配置目录（写入类命令未带 `--allow-real-global`；`--dry-run` 不受影响）｜`3` 缺依赖/源无效｜`4` CLAUDE.md 标记块损坏（零写入）｜`5` 同名插件冲突｜`6` 版本或状态冲突（含“未安装”“无检查点”）｜`7` 安装包校验失败｜`8` 目录替换失败｜`9` 官方 CLI 命令失败｜`10` verify 未通过

## 已知限制（实测记录）

- **项目初始化时的敏感文件审批**：框架给项目写入 `.claude\settings.json` 与 `.claude\hooks\guard-dangerous.sh`（可选的项目级安全防护）会触发 Claude Code 的敏感文件审批，交互会话里逐项允许即可；无人值守（headless）会话无法批准，框架会跳过并在简报注明“项目级安全防护未启用”，不影响其余流程。
- **不要移动 marketplace 方式的本地市场目录**：以本地目录为市场源时，Claude Code 原位读取插件。正式使用请用 skills-dir（已复制进配置目录）或 GitHub 上的私有市场。
- **marketplace 方式的回滚只还原入口**：该方式的插件版本由官方 CLI 管理，`rollback` 只还原用户级入口块；需要一键回滚请用默认的 skills-dir 方式。
- **回滚只回退一步**（见“升级 / 回滚 / 卸载”），多次升级后回到更早版本请用 `update --plugin <旧版 zip>`。
- Design Lab（六风格交互预览）是框架仓库的可选组件，不在插件内。
