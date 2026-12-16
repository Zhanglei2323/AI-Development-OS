# PHASE-02.2 验收｜TASK-P2.2-001

> 日期：2026-12-10｜版本 0.2.1｜套件：tests/p22-tests.sh（可重跑）｜证据：tests/evidence/p22/

## A. 测试结果表（自动生成于实际执行记录）

| # | 项目 | 结果 | 证据 |
|---|---|---|---|
| T01 | 构建 + `claude plugin validate` 官方校验 | SCRIPT-PASS | T01-build.txt / T01-validate.txt（Validation passed） |
| T02 | 插件零硬编码（`<框架>`/旧技能名残留 = 0） | SCRIPT-PASS | 套件内 grep |
| T03 | 框架源零机器路径 | SCRIPT-PASS | 同上 |
| T04 | 真实 ~/.claude 写入守卫（exit=2） | SCRIPT-PASS | 套件运行记录 |
| T05 | 安装：中文+空格路径、幂等、零 settings 写入 | SCRIPT-PASS | T05-install/dryrun.txt |
| T06 | 升级→回滚→卸载 + 用户文件保全 | SCRIPT-PASS | T06-update.txt |
| T07 | install.sh 与 install.ps1 双入口 | SCRIPT-PASS | T07-entries.txt |
| T08 | marketplace 官方命令链（隔离 CLAUDE_CONFIG_DIR） | SCRIPT-PASS | T08-marketplace.txt（Successfully installed） |
| T09 | doctor 环境自检全维度 | SCRIPT-PASS | T09-doctor.txt |
| T10 | zip 产物安装 + sha256 校验 | SCRIPT-PASS | T10-zip.txt |
| T11 | 真实会话 ×4（插件加载/NL 触发初始化/恢复/L0） | SESSION-PASS | T02-plugin-session / T07-newmachine-nl-init / T08-session-recovery / T09-l0-lightpath |
| T12 | Desktop/macOS/Linux 真机 | BLOCKED | 本机无环境；手动清单见 §D |
| T13 | 真实 ~/.claude 全程零改动 | SCRIPT-PASS | 套件前后 settings.json 哈希一致、无 aidev-os 目录 |

**汇总：12 PASS / 0 FAIL / 1 BLOCKED**（tests/evidence/p22/P22-SUMMARY.txt 自动输出）。

## B. 新电脑 12 项迁移验证（§九）

见 docs/MIGRATION-NEWMACHINE.md 验证表：**9 SCRIPT/SESSION-PASS + 1 SESSION-PASS（初始化，含敏感文件门如实登记）+ 1 BLOCKED（真机）+ 1 资产内置验证**。沙盒：`%TEMP%\aidev-p22-新机 沙盒`（刻意含中文+空格），全链在隔离 CLAUDE_CONFIG_DIR 下完成，不依赖原框架目录。

## C. Beta 安装清单（正式安装到真实环境前逐项执行）

> **已被 `docs/BETA-INSTALL-PLAN.md` 取代（2026-12-10）**：实际 dry-run 的写入清单为四项（插件文件、安装记录、用户级 `CLAUDE.md` 入口块、变更前检查点目录），不是下面第 4 条写的两项；dry-run 也不再需要 `--allow-real-global`。下面保留原文作为历史记录。

前置：P2.2 外部验收通过；目标机器 Node ≥18 + Claude Code；模型路由已配置。

- [ ] 1. 备份当前 `~/.claude`（至少 settings.json、skills/、plugins/）
- [ ] 2. `node release/build-plugin.mjs`（或获取官方 zip 并校验 sha256）
- [ ] 3. `.\install.ps1 doctor` / `./install.sh doctor`——记录输出
- [ ] 4. `.\install.ps1 install --allow-real-global --dry-run`——确认写入清单仅 skills/aidev-os + aidev-os.json
- [ ] 5. 正式 install（同上去掉 --dry-run）
- [ ] 6. `claude plugin list` → aidev-os ✔ loaded；新会话 `/aidev-os:bootstrap` 正常
- [ ] 7. 试点项目：自然语言"初始化为研发项目"→ `.claude/` 4 文件逐项批准 → STATE.md 生成
- [ ] 8. 观察 1-2 个真实任务（L0 直答 / L1 修复）行为符合分级路由
- [ ] 9. 回退演练：`update`（同版本重装验证幂等）→ `rollback` → 确认恢复
- [ ] 10. 验收通过后：P2 人工视觉清单 + 私有仓库批准（RELEASE-GITHUB.md）→ 进入 P3 计划

## D. BLOCKED 项手动验证清单（Desktop / macOS / Linux）

- Desktop：docs/DESKTOP-GUIDE.md"手动验证清单"7 步（本地 Code 会话技能加载/NL 初始化/敏感文件批准/恢复）。
- Linux/macOS：docs/LINUX-SERVER-GUIDE.md"手动验证清单"7 步（install.sh 链路 + 无浏览器降级）。
- 执行后回填本表并解除 BLOCKED。

## E. dry-run 结果（安装器）

- install --dry-run：仅列出"复制 62 文件 → skills/aidev-os"与"写安装记录"，无任何写入（T05-dryrun.txt）。
- uninstall --dry-run：列出将删除的插件目录/记录/备份，明示不触碰 settings.json/其他 skills/用户文件。
- 真实全局守卫：无 --allow-real-global 时拒绝并提示批准方式（exit=2，T04）。

## F. 需用户决策事项

1. Beta 安装清单执行授权（正式安装到本机真实 ~/.claude）。
2. 私有 GitHub 仓库创建与上传批准（RELEASE-GITHUB.md 全流程已备）。
3. P2 遗留：人工视觉验收清单执行；B6 子代理模型 ID 处置；视觉审查长期路径。
4. P3 范围确认（含效率规范软执行，验收标准草案见 DEVELOPMENT-EFFICIENCY.md §8）。
