# Beta 验收记录｜BETA-ACCEPTANCE

> 任务：TASK-BETA-001（P2.2 外部审核补充意见）｜版本：0.2.2-beta.1｜日期：2026-12-10
> 套件：`RUN_SESSIONS=1 bash tests/beta-tests.sh` → **14 PASS / 0 FAIL / 1 BLOCKED**（`tests/evidence/beta/BETA-SUMMARY.txt`，套件自动落盘）
> 状态：**达到 Beta 试用条件，停止开发；正式安装未执行，等待专项安装批准。**

## 1. 逐项验收（TASK-BETA-001 八条）

| # | 要求 | 结果 | 实际交付与证据 |
|---|---|---|---|
| 1 | 全局研发入口 | **通过** | AIDEV 标记块合并进用户级 `CLAUDE.md`：16 行 / 2,008 字节，8 条规则，不含设计知识库内容，无路径依赖。新建 / 已有规则逐字节保留 / 幂等 / 损坏拒绝且零写入（B04）；升级、回滚、卸载只动该块（B05）。**真实会话确认已加载**：无工具条件下逐字复述规则第 2、6 条（S1）；实测成本 565 token / 会话（S4） |
| 2 | 统一安装机制 | **通过** | skills-dir 为默认，marketplace 为版本分发，`--plugin-dir` 为临时测试。同名重复安装与版本冲突被安装前拦截（B06）；官方实测两份并存时 skills-dir 那份 `Not loaded`。最低版本 2.1.157（官方 changelog 依据）与不兼容处理已写入手册；`doctor` 显示兼容性 |
| 3 | 修复完整迁移包 | **通过（同机独立目录）** | 两个产物：`aidev-os-plugin-0.2.2-beta.1.zip`、`aidev-os-portable-0.2.2-beta.1.zip`（插件 + 安装器 + 校验 + 说明，自包含）。在与仓库无关的 C 盘目录（含中文与空格）仅凭包内文件完成校验→安装→自检，零原仓库路径（B03）；S1–S4 会话跑在该安装上。`MIGRATION-NEWMACHINE.md` 面向只拿到迁移包的新电脑用户重写。边界：不是物理上的另一台电脑；macOS / Linux BLOCKED |
| 4 | 真实自然语言触发测试 | **通过** | S2：只发业务原话 → L3 / Product / 选型 / 设计体系 / 最低交付计划，确认前不写业务代码。S3：“把首页标题改成客户管理中心。”→ 只加载 workflow、未新建文件、按 L0 登记、不续跑未确认的重型任务。工具调用轨迹与项目文件均有留证（B10） |
| 5 | 研发效率控制落地 | **通过（软执行）** | 规则写入 workflow 技能、`STATE.md` 模板与入口：默认 Product、Research 需确认、复杂度闸门、立项简报、P0 最小闭环与真实预览、3 次失败熔断、达标即停、不自动续跑（B09 的 12 项断言）；S2 / S3 为会话证据。未开发监控系统与 Hook 引擎。熔断、检查点、达标即停三项**只有静态证据** |
| 6 | P2.1 遗留核查 | **通过** | 四项如实定性：布局模式库未交付；registry.json 此前不存在（已补最小版，B08）；设计资产跨项目复用为部分（已补 5 个源文件随插件分发）；图谱点击级交互测试未完成。均不阻塞 Beta，登记为后续项。详见预检报告第 8 节 |
| 7 | 修正 Desktop 文档 | **通过** | `DESKTOP-GUIDE.md` 状态 BLOCKED、逐行标注依据性质、launch.json 定位勘误；`PHASE-02.2-REPORT.md` 加勘误。不宣称三端实测 |
| 8 | 发布及停止条件 | **通过** | 独立版本 0.2.2-beta.1；交付物见第 2 节；真实配置实际 dry-run 见第 3 节；本地 Git 检查点；未上传、未进 P3、未正式安装 |

## 2. 交付物清单

| 交付物 | 位置 |
|---|---|
| Beta 安装计划 | `docs/BETA-INSTALL-PLAN.md` |
| 预检报告 | `docs/BETA-PREFLIGHT-REPORT.md` |
| 验收记录（本文） | `docs/BETA-ACCEPTANCE.md` |
| 完整迁移包 | `release/artifacts/aidev-os-portable-0.2.2-beta.1.zip`（+ `.sha256`、`.manifest.txt`） |
| 插件包 | `release/artifacts/aidev-os-plugin-0.2.2-beta.1.zip`（同上） |
| 实际 dry-run 结果 | `tests/evidence/beta/B13-real-preflight.txt`；摘录见安装计划第 4 节 |
| 安装文件及配置变更清单 | 安装计划第 4 节；`docs/INSTALL-WINDOWS.md` |
| 新电脑迁移操作说明 | 包内 `docs/MIGRATION-NEWMACHINE.md`；安装计划第 9 节 |
| 回滚及卸载说明 | 安装计划第 8 节；`docs/INSTALL-WINDOWS.md` |
| 测试证据 | `tests/evidence/beta/`（B01–B15、S1–S4、plugin-details） |
| 本地 Git 检查点 | 见 `git log`（提交说明以“Beta:”开头） |

## 3. 实际 dry-run 结果（针对本机真实 `~\.claude`，最终产物）

| 命令 | 退出码 | 输出要点 |
|---|---|---|
| `doctor` | 0 | Claude Code 2.1.340 满足 ≥2.1.157；skills-dir 未安装；用户级 `CLAUDE.md` 不存在；安装包校验 78 文件一致 |
| `verify` | 0 | 包完整性、插件清单（v0.2.2-beta.1，66 文件）、官方校验均通过 |
| `install --dry-run` | 0 | 将新增 4 项：`skills\aidev-os\`（66 文件）、`aidev-os.json`、`CLAUDE.md`（仅 AIDEV 标记块）、`aidev-os-backup\<时间戳>-install\`；不修改 settings.json、CC Switch、plugins、其他 skills |
| `install --mode marketplace --dry-run` | 0 | 仅列出将执行的官方命令 |
| `update --dry-run` | 6 | 未安装，无可更新 |
| `rollback --dry-run` | 6 | 无检查点 |
| `uninstall --dry-run` | 0 | 未发现安装 |

PowerShell 与 Git Bash 入口的 `install --dry-run` 输出一致。预检前后真实配置快照一致（`5cfaaa633b543447 → 5cfaaa633b543447`）。dry-run 全程不带批准标志，也未对真实配置目录执行任何 `claude` 命令。

## 4. 需要你决定的事项

1. **是否批准正式安装**（`docs/BETA-INSTALL-PLAN.md` 第 6 节，唯一写入真实配置的命令是 `.\install.ps1 install --allow-real-global`）。
2. **是否清理测试期间误入真实配置目录的文件**（我的疏漏，经过见预检报告第 7 节）。未经批准我不会动真实配置目录。清单：

   目录 `<用户目录>\.claude\projects\d--vscode-work-AI-Development-OS\` 下 8 份会话记录：

   ```text
   175964c3-c593-47f2-a065-9bd1040fab1d.jsonl   2026-12-10 04:12:43
   f843a1df-d05f-41b5-8d67-8595fcdf30d9.jsonl   2026-12-10 05:40:41
   9095d791-d804-4af7-b8c0-6f22fd93cb66.jsonl   2026-12-10 05:50:10
   1df80091-8946-443c-af5b-e7cc3b7a228b.jsonl   2026-12-10 05:59:21
   6e2b0b29-4e7d-44bf-b49b-9cdbe45c21de.jsonl   2026-12-10 06:06:01
   d3391164-fde4-48b2-a137-736bf9082ba5.jsonl   2026-12-10 06:12:00
   f32f57b6-1c24-4f10-b733-222bb5d95caa.jsonl   2026-12-10 06:18:46
   85f1915b-e4c0-4acd-aa34-43eae84207d9.jsonl   2026-12-10 06:29:07
   ```

   以及 Claude Code 自身状态文件 `<用户目录>\.claude\plugins\store\cc-plugin-agents-md_builtin-b049b47b3618.json`（92 字节，2026-12-10 06:29:07 创建）。删除它们不影响你的任何配置；保留也无功能影响，只是会话历史里会多出 8 条短会话。
3. `PHASE-00-AUDIT.md` 的两个环境值字面量（均非真实密钥）仍存在于提交 `92c39b5` 的历史中。是否改写本地历史由你决定；我的判断是不需要。
4. 既有待办（非本次引入）：P2 人工视觉验收清单；B6 子代理模型 ID 告警；私有 GitHub 仓库的创建与上传。

## 5. 安装后验证清单（正式安装后执行）

- [ ] `.\install.ps1 doctor --allow-real-global` → `skills-dir: aidev-os v0.2.2-beta.1`；`AIDEV 块 v0.2.2-beta.1`；`官方加载探测：aidev-os@skills-dir ✔ loaded`
- [ ] `claude plugin list` → `aidev-os@skills-dir  Status: ✔ loaded`，且列表中只有一份 aidev-os
- [ ] `~\.claude\CLAUDE.md` 存在且恰有一个 `<!-- AIDEV:BEGIN -->` 块；若你原有自己的规则，确认它们原样保留
- [ ] `~\.claude\settings.json` 内容与安装前一致（可对比安装前的哈希）
- [ ] **新开会话**，只发一句业务需求（例如 S2 那句）→ 预期：自动初始化 / 定级 / 模式 / 选型建议 / 设计体系 / 最低交付计划，并停下来等你确认
- [ ] 同一会话发一句简单修改 → 预期：按简单任务处理，不触发完整规划流程
- [ ] 按平时方式切换一次 CC Switch 供应商或执行一次技能同步，再运行 `doctor` → 确认 `skills\aidev-os` 仍在（风险项，未实测）
- [ ] 任一步与预期不符：`.\install.ps1 rollback`（可再次执行撤销），并记录现象

## 6. BLOCKED 项

| 项 | 原因 | 解除方式 |
|---|---|---|
| Desktop / macOS / Linux 真机实测 | 本机无对应环境 | 按 `docs/DESKTOP-GUIDE.md`、`docs/LINUX-SERVER-GUIDE.md` 的手动清单执行后回填 |
| AI 视觉审查（P2 既有） | 当前模型路由不支持图片输入 | 人工验收清单，或专项批准接入视觉模型 |
