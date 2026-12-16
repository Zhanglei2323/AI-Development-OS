# aidev-os 完整离线迁移包 v{{VERSION}}

AI Development OS 的 **Claude Code 原生插件 + 跨平台安装器**。本包自包含：不需要原框架仓库、不绑定任何盘符或机器，换一台电脑仅凭本包即可完成校验、安装、自检、升级、回滚与卸载。

## 包内容

| 路径 | 内容 |
|---|---|
| `plugins/aidev-os/` | 原生插件：3 个技能（bootstrap / workflow / design）、ui-designer 子代理、研发宪法与规范、六套设计体系、可运行组件与图谱源码、项目模板 |
| `install.ps1` / `install.sh` | Windows PowerShell / Linux·macOS·Git Bash 入口 |
| `tools/aidev.mjs` | 安装器：doctor / verify / install / update / rollback / uninstall / validate |
| `checksums.sha256` | 包内全部文件的 SHA-256 |
| `docs/` | 安装、新电脑迁移、CLI、Desktop、Linux 服务器、模型凭据说明 |
| `.claude-plugin/marketplace.json` | 市场清单（本包根目录即市场目录） |
| `VERSION` | 版本号 |

## 前置条件

- **Node.js ≥ 18**（安装器唯一依赖）
- **Claude Code ≥ 2.1.157**（安装器会自动发现 PATH 中的 CLI 或 VS Code 扩展内置 CLI；CLI 与 VS Code 扩展已实测，Desktop 本地会话按官方文档读取同一配置目录但**未实测**）
- 模型路由可用（官方账号或你自己的代理配置）。**本包不含任何密钥或凭据，安装器也不写入。**

## 安装三步

```powershell
# Windows PowerShell（Linux / macOS / Git Bash 把 .\install.ps1 换成 ./install.sh）
.\install.ps1 doctor                     # 1) 环境与安装状态自检（只读）
.\install.ps1 verify                     # 2) 包完整性 + 官方 claude plugin validate（只读）
.\install.ps1 install --dry-run          # 3) 预览将写入的全部内容（只读，无需批准）
.\install.ps1 install --allow-real-global             #    正式安装到你的用户级配置目录
```

- `--dry-run` 是纯只读预览：不写任何文件，也不对目标配置目录执行 `claude` 命令，所以批准前就能针对真实的 `~\.claude` 运行并核对清单。
- 不加 `--allow-real-global` 时安装器拒绝写入真实的 `~\.claude`（退出码 2）。这是刻意的保护：先看 dry-run 清单，再决定是否正式安装。
- 想先隔离试一遍：`.\install.ps1 install --config-dir <任意空目录>`，再用 `CLAUDE_CONFIG_DIR=<该目录>` 启动 Claude Code 体验。
- 完全不写入的试用：`claude --plugin-dir "<本包>\plugins\aidev-os"`（仅当次会话有效）。

## 安装会改变什么（skills-dir 默认方式）

| 动作 | 路径（`<配置目录>` 默认为 `~\.claude`） |
|---|---|
| 新增 | `<配置目录>\skills\aidev-os\**`（插件本体）、`<配置目录>\aidev-os.json`（安装记录）、`<配置目录>\aidev-os-backup\<时间戳>-install\`（变更前快照） |
| 新增或合并 | `<配置目录>\CLAUDE.md`：不存在则新建；已有则**只在末尾追加一个 AIDEV 标记块**，你原有的规则一字不动 |
| 不修改 | `settings.json`、CC Switch、`plugins\`、其他 skills、任何项目文件 |

安装后运行 Claude Code 时，Claude Code 自身可能更新它自己的状态文件（如 `.claude.json`）——这是官方行为，与安装器无关。

## 验证

```powershell
.\install.ps1 doctor --allow-real-global   # 已安装：aidev-os v… ；用户级入口：AIDEV 块 v… ；官方加载探测：✔ loaded
claude plugin list                         # aidev-os@skills-dir  Status: ✔ loaded
```

打开一个新会话，直接发送一条研发需求（例如“帮我做一个客户管理系统，支持客户信息、项目进度、合同和收款管理”），框架会自动完成项目识别、任务分级、研发模式选择、技术选型建议、设计体系选择与最小交付计划。已开启的会话需要重启才加载。

## 升级 / 回滚 / 卸载

```powershell
.\install.ps1 update  --plugin <新版插件目录或 aidev-os-plugin-*.zip>   # 旧版与旧入口块自动快照
.\install.ps1 rollback --dry-run                                          # 预览将还原到哪个检查点
.\install.ps1 rollback                                                    # 回到最近一次变更之前（插件 + 入口块）；再执行一次即撤销本次回退
.\install.ps1 uninstall --dry-run
.\install.ps1 uninstall            # 移除插件与入口块；CLAUDE.md 因此变空才删除，否则保留你的规则（卸载后仍可 rollback 撤销）
.\install.ps1 uninstall --purge    # 连同 aidev-os-backup\ 检查点一并删除（不可恢复）
```

`rollback` 只回退一步。升级过多次、想回到更早的版本：`.\install.ps1 update --plugin aidev-os-plugin-<旧版本>.zip`。

## 同名插件只保留一份

Claude Code 对同名插件只加载一份（优先级：`--plugin-dir` > marketplace > skills-dir）。安装器会在安装前检查并拒绝造成并存的操作（退出码 5）；用 `doctor` 可查看当前的安装形态。

## 版本不兼容怎么办

`doctor` 显示 Claude Code 版本并对照最低版本 2.1.157。低于该版本时 skills-dir 插件不会自动加载：请升级 Claude Code；临时替代是 `claude --plugin-dir "<插件目录>"`。

## 文档索引

- 新电脑迁移：`docs/MIGRATION-NEWMACHINE.md`
- Windows 安装：`docs/INSTALL-WINDOWS.md`　·　CLI / headless：`docs/CLI-GUIDE.md`
- Linux 服务器 / macOS / Remote SSH：`docs/LINUX-SERVER-GUIDE.md`
- Desktop：`docs/DESKTOP-GUIDE.md`（**未实测，BLOCKED**）
- 模型与凭据边界：`docs/MODEL-CREDENTIALS.md`
