# Beta 安装计划｜BETA-INSTALL-PLAN

> 版本：0.2.2-beta.1｜日期：2026-12-10｜状态：**计划就绪，正式安装未执行——等待专项安装批准**
> 依据：TASK-BETA-001（P2.2 外部审核补充意见）。实测记录见 `tests/evidence/beta/`（由 `tests/beta-tests.sh` 自动生成）。

## 1. 结论

- Beta 试用条件已达到：套件 **14 PASS / 0 FAIL / 1 BLOCKED**（BLOCKED 为 Desktop / macOS / Linux 真机，本机无环境）。
- 推荐用**完整迁移包 + 默认 skills-dir 方式**安装：不改 `settings.json`，不碰 CC Switch，一条命令可回滚，回滚与卸载均在隔离目录实测通过。
- 正式安装是唯一需要你批准的动作；在此之前真实 `~\.claude` 没有被安装器写入过（只有只读预检与 dry-run）。

## 2. 安装包

| 包 | 大小 | SHA-256 | 用途 |
|---|---|---|---|
| `aidev-os-portable-0.2.2-beta.1.zip` | 165,630 字节 | `57a391143e73245f98a1d2b31b6bf6a88e5314bff472c5c2ba2e77ec456e4ada` | **推荐**。插件 + 安装器 + 校验文件 + 说明，自包含，可带去新电脑 |
| `aidev-os-plugin-0.2.2-beta.1.zip` | 117,199 字节 | `e60093e821f01989602ec9f51ef25e89d8e9e7adc7925673ba010a6e1d704f43` | 仅插件本体。已有安装器时用；也用于 `update --plugin` 与降级到旧版本 |

位置：`release\artifacts\`（同目录有 `.sha256` 与 `.manifest.txt`）。两个包均未上传到任何地方。

完整迁移包内容：`plugins\aidev-os\`（66 文件）、`install.ps1`、`install.sh`、`tools\aidev.mjs`、`checksums.sha256`（78 个文件）、`VERSION`、`README.md`、`docs\`×6、`.claude-plugin\marketplace.json`。

## 3. 本机环境（只读预检实测）

| 项 | 结果 |
|---|---|
| 系统 / Node | Windows 11（10.0.26300）x64 / Node v24.19.0（要求 ≥18） |
| Claude Code | 2.1.340（VS Code 扩展内置 CLI）—— 满足最低版本 **2.1.157** |
| 当前安装状态 | skills-dir 未安装；无 marketplace 安装；无 P1 直装技能；用户级 `CLAUDE.md` 不存在 |
| settings.json | 存在，无 aidev 相关官方键（安装器不改写） |
| 安装包校验 | 78 文件与 `checksums.sha256` 一致；官方 `claude plugin validate` 通过 |
| CC Switch | 存在（安装器不读取、不修改，见第 7 节） |

## 4. 安装会改变什么（实际 dry-run 输出，目标为本机真实 `~\.claude`）

以下为最终产物针对真实配置目录执行 `install --dry-run` 的原文（PowerShell 与 Git Bash 两个入口输出一致，退出码 0）：

```text
源            : v0.2.2-beta.1，66 文件
目标          : <用户目录>\.claude\skills\aidev-os
方式          : skills-dir 插件（复制即每会话自动加载，不改 settings.json）
将新增       : 66 文件 → <用户目录>\.claude\skills\aidev-os
将新增       : 安装记录 <用户目录>\.claude\aidev-os.json
将新建：用户级入口 <用户目录>\.claude\CLAUDE.md（仅含 AIDEV 标记块）
将新增       : 检查点 <用户目录>\.claude\aidev-os-backup/<时间戳>-install/（变更前状态快照，rollback 依据）
不修改       : settings.json、CC Switch、plugins/、其他 skills
（dry-run：只读预览，未写入任何文件；…）
```

| 动作 | 路径 | 说明 |
|---|---|---|
| 新增 | `~\.claude\skills\aidev-os\`（66 文件） | 插件本体 |
| 新增 | `~\.claude\aidev-os.json` | 安装记录（版本、内容哈希、检查点列表） |
| 新增 | `~\.claude\CLAUDE.md` | 用户级入口：16 行 / 2,008 字节，仅一个 AIDEV 标记块。本机当前没有此文件，故为新建 |
| 新增 | `~\.claude\aidev-os-backup\<时间戳>-install\` | 变更前状态快照（本机为“入口文件不存在”的标记） |
| **不修改** | `settings.json`、CC Switch、`plugins\`、其他 skills、项目文件、会话历史 | 安装器不写凭据、不开 bypassPermissions |

同一轮对其余命令的 dry-run 结果：`install --mode marketplace --dry-run` 退出码 0（仅列出将执行的官方命令）；`update --dry-run` 退出码 6（未安装，无可更新）；`rollback --dry-run` 退出码 6（无检查点）；`uninstall --dry-run` 退出码 0（未发现安装）。预检前后真实配置快照一致。

dry-run 不需要批准标志，也不对真实配置目录执行任何 `claude` 命令——批准前你可以随时自己重跑核对。

## 5. 三种加载方式（职责固定，不混用）

| 方式 | 定位 | 是否写 settings.json |
|---|---|---|
| **skills-dir**（默认，推荐） | 正式安装与日常使用。复制进配置目录，每个新会话自动加载 | 否 |
| marketplace | 版本分发。`claude plugin marketplace add` + `plugin install`，由官方 CLI 管理 | 是（官方键） |
| `--plugin-dir` | 临时测试，仅当次会话 | 否 |

同名插件 Claude Code 只加载一份（实测：两份并存时 skills-dir 那份显示 `Not loaded`）。安装器在安装前拦截会造成并存的操作（退出码 5），并在版本不一致时拒绝静默覆盖（退出码 6）。

## 6. 正式安装步骤（待批准后执行）

```powershell
# ① 校验安装包
cd <仓库>\release\artifacts
(Get-FileHash .\aidev-os-portable-0.2.2-beta.1.zip -Algorithm SHA256).Hash.ToLower()
#    应为 57a391143e73245f98a1d2b31b6bf6a88e5314bff472c5c2ba2e77ec456e4ada

# ② 解压到固定位置（路径可自定；不要放在会被清理的临时目录）
mkdir <安装包目录>
tar -xf .\aidev-os-portable-0.2.2-beta.1.zip -C <安装包目录>
cd <安装包目录>\aidev-os-portable

# ③ 只读预检（不写入任何东西）
.\install.ps1 doctor
.\install.ps1 verify
.\install.ps1 install --dry-run

# ④ 正式安装 —— 唯一一条写入真实配置目录的命令
.\install.ps1 install --allow-real-global

# ⑤ 安装后验证
.\install.ps1 doctor --allow-real-global      # 期望：skills-dir: aidev-os v0.2.2-beta.1；AIDEV 块 v0.2.2-beta.1；官方加载探测 ✔ loaded
claude plugin list                            # 期望：aidev-os@skills-dir  Status: ✔ loaded
```

然后**新开一个会话**（已开启的会话需要重启才加载），直接发送一条研发需求，或执行 `/aidev-os:bootstrap`。

Git Bash 用户把 `.\install.ps1` 换成 `bash install.sh`，参数相同。不带 `--allow-real-global` 时安装器会拒绝写入真实配置目录（退出码 2），这是刻意的保护。

安装后验证清单见 `docs/BETA-ACCEPTANCE.md` 第 5 节。

## 7. 版本要求、冲突与共存

| 情况 | 处理 |
|---|---|
| Claude Code < 2.1.157 | skills-dir 插件不会自动加载。升级 Claude Code；临时替代 `claude --plugin-dir "<插件目录>"` |
| 找不到 `claude` CLI | 安装器会自动发现 VS Code 扩展内置 CLI（本机即此情况） |
| 已有 skills-dir 安装，再次 `install` | 同版本同内容 → 幂等；不同版本 → 拒绝（退出码 6），提示用 `update` |
| 已装 marketplace 版，再 `install`（或反之） | 拒绝（退出码 5），提示先 `uninstall` |
| 存在 P1 直装技能（`skills\aidev-bootstrap` 等） | 拒绝（退出码 5） |
| `CLAUDE.md` 里 AIDEV 标记块损坏 | 拒绝所有写入类命令（退出码 4）且零写入，需手工修复 |
| **CC Switch** | 安装器不读取、不修改。风险（未实测）：CC Switch 的技能同步若以镜像方式管理 `~\.claude\skills\`，可能移除 `aidev-os` 目录。安装后请切换一次供应商再运行 `doctor` 确认；若被移除，重新 `install` 即可 |

## 8. 回滚与卸载方案（均在隔离目录实测）

```powershell
.\install.ps1 rollback --dry-run        # 预览将还原到哪个检查点
.\install.ps1 rollback                  # 回到最近一次变更之前（插件 + 入口块 + 安装记录）
.\install.ps1 uninstall --dry-run
.\install.ps1 uninstall                 # 移除插件、安装记录、入口块（CLAUDE.md 变空才删除）
.\install.ps1 uninstall --purge         # 连同 aidev-os-backup\ 检查点一起删除（不可恢复）
```

| 场景 | 操作 | 实测依据 |
|---|---|---|
| 装了不满意，恢复到安装前 | `rollback` | B05：回滚后插件目录、入口块、记录一并还原 |
| 回滚本身想撤销 | 再执行一次 `rollback` | B05：连续两次 = 回到回滚之前的状态 |
| 升级后想退回 | `rollback`（一步）；多次升级后回更早版本用 `update --plugin aidev-os-plugin-<旧版本>.zip` | B05 / B06 |
| 彻底移除 | `uninstall`；加 `--purge` 连检查点一起删 | B05：全新目录卸载后无残留；卸载后仍可 `rollback` 撤销 |
| 已有你自己的 `CLAUDE.md` 规则 | 入口块只追加在末尾；卸载与回滚只动这一个块，块外内容逐字节保留 | B04 / B05 |

**对“安装后回滚”的直接验证**（隔离沙盒实跑）：全新安装 → 一次 `rollback` → 插件目录、`CLAUDE.md`、安装记录全部移除；再执行一次 `rollback` → 三者恢复。本机当前正是“安装前”状态，所以首次安装后的第一次 `rollback` 就是还原。

三点如实说明：

- 回滚后会**保留 `~\.claude\aidev-os-backup\` 检查点目录**（用于撤销回滚，不到 1 MB）。此状态下插件已不在，`uninstall --purge` 会回答“未发现安装”而不会清它；想彻底清空需手工删除该目录。这是已知的小缺口，本次不为此改动安装器。
- `rollback` 只回退一步，不是任意步。
- marketplace 方式的版本由官方 CLI 管理，`rollback` 只还原入口块（所以推荐 skills-dir）。

## 9. 新电脑迁移

只带 `aidev-os-portable-0.2.2-beta.1.zip` 与 `.sha256`，不需要本仓库：

1. 安装 Node.js ≥18、Claude Code ≥2.1.157，配置好模型路由。
2. 校验并解压；`.\install.ps1 doctor` → `verify` → `install --dry-run` → `install --allow-real-global`。
3. 新会话发一条研发需求验证。已有项目：打开项目目录说“恢复上次任务”，状态在项目自己的 `specs\STATE.md` 里。

完整步骤、常见问题、回滚与卸载表都在包内 `docs\MIGRATION-NEWMACHINE.md`。Windows 路径已在与本仓库无关的目录（含中文和空格）仅凭包内文件走通；macOS / Linux / Desktop **未实测**。

## 10. 需要你决定的事项

1. **是否批准**在本机真实 `~\.claude` 执行第 6 节的安装（第 4 节列出的 4 项新增）。
2. 是否批准清理测试期间误入真实配置目录的 8 份会话记录与 1 个状态文件——这是我的疏漏，详见 `docs/BETA-PREFLIGHT-REPORT.md` 第 6 节；未经批准我不会动真实配置目录。
3. 提交 `92c39b5` 的历史版本仍含 `PHASE-00-AUDIT.md` 的两个环境值字面量（已确认均非真实密钥）。是否改写本地历史由你决定；我的判断是不需要。

不在本次请求范围内、也不会执行：上传 GitHub、修改 CC Switch、进入 P3。
