# Linux 服务器 / macOS 安装手册｜LINUX-SERVER-GUIDE

> **状态：BLOCKED——本机为 Windows，Linux 与 macOS 路径未实测。** 安装器内核（`tools/aidev.mjs`）与入口脚本为跨平台同源代码；下面是按代码路径整理的操作步骤与待执行的手动验证清单。

## 前置条件

| 项 | 要求 |
|---|---|
| Node.js | ≥ 18（`node --version`） |
| Claude Code | ≥ 2.1.157；`npm i -g @anthropic-ai/claude-code`，`claude --version` 确认 |
| 模型路由 | 官方账号登录，或你自己的环境变量 / 代理配置（用户手动，见 MODEL-CREDENTIALS.md） |
| 解压工具 | `unzip`（安装器解压 zip 时也用它） |

## 安装（完整迁移包）

```bash
sha256sum -c aidev-os-portable-<版本>.zip.sha256
unzip aidev-os-portable-<版本>.zip && cd aidev-os-portable
./install.sh doctor                                  # 只读自检
./install.sh verify                                  # 包完整性 + 官方校验
./install.sh install --dry-run                       # 只读预览（无需批准；不写文件、不对 ~/.claude 执行 claude 命令）
./install.sh install --allow-real-global             # 写入 ~/.claude
claude plugin list                                   # 预期 aidev-os@skills-dir  Status: ✔ loaded
```

升级、回滚、卸载与 Windows 相同：`./install.sh update | rollback | uninstall [--purge]`。

## Remote SSH（VS Code / Desktop 连接服务器）

- 官方文档：Desktop 的 Code 标签页可在本地或 SSH 会话里安装插件。会话运行在哪台机器，就读取那台机器的配置目录——因此 **SSH 远端会话需要把插件装在服务器上**（此句为推断，未实测）。
- 本机安装的插件对远端会话不生效。服务器侧按上面步骤安装一次即可。
- 项目文件经 Remote 打开后，框架行为（技能、分级路由、状态恢复）与本地一致——预期，未实测。

## 无图形界面服务器的降级路径

| 能力 | 降级 |
|---|---|
| 视觉验收 | 无截图条件 → 人工验收清单（见插件内 design/VISUAL-ACCEPTANCE.md） |
| 页面预览 | 在服务器启动 dev server，端口转发到本地浏览器查看；预览地址写进 STATE.md |
| Design Lab | 插件本就不含；按 SPEC + tokens 在项目内实现 |

## 手动验证清单（待执行）

1. `./install.sh doctor` 全项输出；`兼容性 ✔`。
2. `claude plugin list` 显示 `aidev-os@skills-dir  ✔ loaded`。
3. 空目录发送：“帮我做一个客户管理系统，支持客户信息、项目进度、合同和收款管理。” → 预期：分级、Product 模式、选型建议、设计体系、最小交付计划。
4. 发送：“把首页标题改成客户管理中心。” → 预期：按简单任务处理。
5. “恢复上次任务” → 预期：读 `specs/STATE.md` 给出简报。
6. `update` → `rollback` 链；`uninstall --purge` 后 `~/.claude/settings.json` 与其他用户文件原样保留。
7. macOS 额外确认：`install.sh` 能找到 Node（含 Homebrew 路径）；zip 用系统 `unzip`。

## 安全红线（服务器侧同样适用）

安装器不写密钥、不开 bypassPermissions、不修改代理路由。服务器上的模型凭据由你经安全渠道自行配置，不进任何仓库或安装包。
