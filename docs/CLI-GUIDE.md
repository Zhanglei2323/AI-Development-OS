# CLI 使用手册｜CLI-GUIDE

> 适用：终端交互、headless（`-p`）与脚本化场景。Windows 本机若未单独安装 CLI，安装器会自动发现 VS Code 扩展内置的 `claude.exe`；生产使用建议 `npm i -g @anthropic-ai/claude-code`。
> 最低版本 2.1.157（skills-dir 插件自动加载）；`--plugin-dir` 加载 zip 需 2.1.128 以上（均为官方 changelog 依据，本机实测版本 2.1.340）。

## 安装器命令（便携包或框架仓库根目录）

```bash
./install.sh doctor                      # 只读自检：Claude Code 版本与兼容性、安装形态、用户级入口、包完整性
./install.sh verify                      # 包完整性 + 官方 claude plugin validate + 加载探测（只读）
./install.sh install --dry-run           # 只读预览将写入的全部内容（针对真实 ~/.claude 也无需批准）
./install.sh install --allow-real-global # skills-dir 方式正式安装（默认方式）；--no-entry 不合并用户级入口
./install.sh install --plugin aidev-os-plugin-<版本>.zip      # 从 zip 安装
./install.sh install --mode marketplace  # 官方 CLI 市场方式（写 settings.json 的官方键）
./install.sh update | rollback | uninstall [--purge]           # 均支持 --dry-run
```

Windows PowerShell 把 `./install.sh` 换成 `.\install.ps1`。退出码见 INSTALL-WINDOWS.md。

## 交互会话

```bash
claude                                   # skills-dir 插件自动加载
/aidev-os:bootstrap                      # 显式引导（通常由自然语言自动触发）
/aidev-os:workflow   /aidev-os:design    # 分级路由 / 设计入口
```

安装器合并进用户级 `CLAUDE.md` 的入口块，会让每个研发会话先经 `/aidev-os:workflow` 定级再动手。

## 单会话试用（零写入）

```bash
claude --plugin-dir /path/to/aidev-os            # 插件目录
claude --plugin-dir /path/to/aidev-os-plugin-<版本>.zip
```

仅当次会话有效。同名时它会覆盖已安装的那份（官方优先级最高）；会话内改了插件文件用 `/reload-plugins`。

## headless / 自动化

```bash
claude -p "帮我做一个客户管理系统，支持客户信息、项目进度、合同和收款管理。" --allowedTools "Read Write Edit Glob Grep Bash"
```

- 技能由自然语言自动触发；`--allowedTools` 控制工具面。
- **已知边界**：`.claude/` 下的敏感文件（项目的 `settings.json`、`hooks/`）在 headless 会话里无法获得批准。框架会跳过这部分（项目级安全防护）并在简报注明，其余流程不受影响；无人值守初始化如需启用防护，请预先放置这两个文件。
- 会话记录写入 `<配置目录>\projects\<项目路径编码>\`。隔离测试时设置 `CLAUDE_CONFIG_DIR`，记录不会混入真实目录。

## 官方插件命令

```bash
claude --version
claude plugin list                       # 已装插件与加载状态
claude plugin validate <目录>            # 清单与 frontmatter 校验
claude plugin details aidev-os           # 组件清单与预估上下文成本
claude plugin marketplace add <仓库或目录>
claude plugin install aidev-os@aidev-marketplace
claude plugin update aidev-os@aidev-marketplace
claude plugin uninstall aidev-os@aidev-marketplace
```

**注意**：官方 CLI 即使是只读命令（如 `plugin list`）也会在配置目录生成 `.claude.json` 等状态文件（实测）。因此安装器的 `doctor` / `verify` 在目标是真实配置目录且未获批准时，不对它执行任何 claude 命令（版本探测 `claude --version` 也只在临时配置目录运行）；`validate` 一律在临时配置目录执行。

## 隔离测试模式

```bash
export CLAUDE_CONFIG_DIR=/path/to/sandbox-config
./install.sh install          # 安装到沙盒
claude -p "…"                 # 会话只读沙盒配置
```

真实 `~/.claude` 的写入默认被安装器拒绝；`--allow-real-global` 解锁写入，同时也解锁 `doctor` / `verify` 的加载探测（`--dry-run` 是只读预览，不受限制也不需要该标志）。隔离会话若需要模型路由，需自行给沙盒配置目录提供可用的路由配置（不要把含密钥的文件放进任何会被提交或打包的目录）。

## 框架测试脚本（仅框架仓库）

```bash
bash tests/run-tests.sh       # P1 套件
bash tests/p2-tests.sh        # P2 套件（Design Lab）
bash tests/p22-tests.sh       # P2.2 套件
bash tests/beta-tests.sh      # Beta 套件（加 RUN_SESSIONS=1 现场重跑真实会话，消耗模型预算）
```
