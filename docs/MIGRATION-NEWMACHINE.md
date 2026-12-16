# 新电脑迁移手册｜MIGRATION-NEWMACHINE

> 目标：把 AI 研发能力带到一台新电脑，不依赖原电脑的框架仓库、盘符或编辑器。
> 适用对象：只拿到 `aidev-os-portable-<版本>.zip` 的新电脑用户。全程不需要访问原框架仓库。
> 实测状态：Windows 路径已在与原框架仓库无关的独立目录（含中文与空格路径）仅凭完整迁移包走通校验→安装→自检→升级→回滚→卸载，并用真实会话验证了自动触发（证据见 `BETA-PREFLIGHT-REPORT.md` 与 `tests/evidence/beta/`）；针对真实 `~\.claude` 只做过只读预检与 dry-run，**正式安装未执行**；macOS / Linux / Desktop **未实测**。

## 第 0 步：带走什么

| 必带 | 说明 |
|---|---|
| `aidev-os-portable-<版本>.zip` 与同名 `.sha256` | 完整迁移包（插件 + 安装器 + 校验 + 说明），一个文件即可 |
| 你的业务项目 | 各项目自带 git 仓库或目录拷贝；框架不迁移、不托管业务数据 |

**不要带、也不要放进任何包**：API Key、Token、SSH 私钥、`.env`、CC Switch 配置。新电脑的模型路由由你自行配置（见 MODEL-CREDENTIALS.md）。

## 第 1 步：新电脑准备

1. 安装 Node.js ≥ 18（`node --version` 确认）。
2. 安装 Claude Code，并确认版本 ≥ **2.1.157**：终端运行 `claude --version`。三种来源任选其一——
   - 官方 CLI：`npm i -g @anthropic-ai/claude-code`
   - VS Code 扩展（扩展自带 CLI，安装器能自动发现）
   - Claude Desktop（**未实测**，见 DESKTOP-GUIDE.md）
3. 让 Claude Code 能正常对话（官方账号登录，或你自己的代理/环境变量）。

## 第 2 步：校验并解压迁移包

Windows PowerShell：

```powershell
Get-FileHash .\aidev-os-portable-<版本>.zip -Algorithm SHA256     # 与 aidev-os-portable-<版本>.zip.sha256 的值一致
tar -xf .\aidev-os-portable-<版本>.zip
cd .\aidev-os-portable
```

Linux / macOS：

```bash
sha256sum -c aidev-os-portable-<版本>.zip.sha256
unzip aidev-os-portable-<版本>.zip && cd aidev-os-portable
```

放在哪个目录都可以——包括含中文或空格的路径（已实测）。建议放在你不会随手删除的固定位置。

## 第 3 步：自检（只读，不写入任何东西）

```powershell
.\install.ps1 doctor      # Windows
./install.sh doctor       # Linux / macOS / Git Bash
```

逐项确认：`Claude Code` 版本 ≥ 2.1.157、`兼容性 ✔`、`安装包：便携包，校验 ✔ N 文件一致`。任何一项不符先解决再继续。

## 第 4 步：预览并安装

```powershell
.\install.ps1 install --dry-run                           # 只读预览：列出将写入的全部内容（无需批准，不写任何文件）
.\install.ps1 install --allow-real-global                 # 正式安装
```

安装只做三件事：复制插件到 `~\.claude\skills\aidev-os\`、写安装记录与变更前快照、在用户级 `CLAUDE.md` 末尾合并一个 AIDEV 标记块（已有规则不动）。**不修改 settings.json、不碰 CC Switch、不安装其他软件。** dry-run 输出的清单就是这三项，逐行核对无误再正式安装。

想先试不想装：`.\install.ps1 install --config-dir <空目录>`，然后 `claude` 前设置环境变量 `CLAUDE_CONFIG_DIR=<该目录>`。

## 第 5 步：验证

1. `.\install.ps1 doctor --allow-real-global` → 已安装 v…、用户级入口 AIDEV 块 v…、官方加载探测 ✔ loaded。（不带批准标志时只跳过“官方加载探测”这一行。）
2. 打开一个**新会话**，发送一条真实研发需求。预期：自动识别项目 → 分级与研发模式 → 技术选型建议 → 设计体系 → 最小交付计划。
3. 已有项目：在新电脑打开项目目录，说“恢复上次任务”——项目里的 `specs/STATE.md` 就是状态，不需要任何本机路径。

## 回滚与卸载

| 想做什么 | 命令 |
|---|---|
| 升级到新版本 | 取得新版迁移包并解压，用**新包自带的安装器**执行 `.\install.ps1 update`（旧版本与旧入口块自动留快照） |
| 回到上一版本 | `.\install.ps1 rollback`（插件与入口块一并还原；再执行一次即撤销本次回退）。只回退一步；升级过多次要回到更早版本，用 `update --plugin aidev-os-plugin-<旧版本>.zip` |
| 卸载 | `.\install.ps1 uninstall`（插件、安装记录、入口块；`CLAUDE.md` 因此变空才删除）。卸载后 `rollback` 仍可撤销 |
| 彻底清除 | `.\install.ps1 uninstall --purge`（连同 `aidev-os-backup\` 检查点，之后不可恢复） |

卸载与回滚都不触碰 settings.json、CC Switch、其他 skills 和项目文件。

## 常见问题

- **`[aidev][ERROR] 目标为真实用户级配置目录`**：正常保护。先运行 `.\install.ps1 install --dry-run` 核对清单（无需批准标志），确认后加 `--allow-real-global`。
- **doctor 提示“已通过 marketplace 安装”**：这台电脑此前用市场方式装过同名插件。二选一：先卸载再装，或继续用市场方式更新（`claude plugin update`）。同一时间只应保留一份。
- **官方加载探测未通过**：Claude Code 版本过低或被单位管理策略限制。升级 Claude Code；临时可用 `claude --plugin-dir "~\.claude\skills\aidev-os"`。
- **没有浏览器截图能力**：视觉验收自动改走人工清单（见插件内 design/VISUAL-ACCEPTANCE.md）。
