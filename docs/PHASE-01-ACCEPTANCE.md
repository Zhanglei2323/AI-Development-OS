# PHASE-01 验收记录｜ACCEPTANCE

> 执行命令：`bash tests/run-tests.sh`｜执行日期：2026-12-09｜沙箱：tests/sandbox/（已重置）｜证据：tests/evidence/
> 分类定义：**SCRIPT-PASS**＝脚本真实执行通过；**STATIC-PASS**＝对交付物文本的静态检查通过；**BLOCKED**＝环境限制无法执行（如实标注，附人工替代路径）。无任何伪造通过。

| 用例 | 结果 | 验证内容 | 证据 |
|---|---|---|---|
| T01 | SCRIPT-PASS | 框架路径发现：aidev.json 定位有效（VERSION 校验）+ 候选路径机制 + 失效重定位规则 | evidence/T01.txt |
| T02 | SCRIPT-PASS | 空白项目初始化：11 文件齐备、占位符全渲染、STATE=READY | evidence/T02.txt |
| T03 | SCRIPT-PASS | 已有项目保护：自定义 CLAUDE.md（仅追加 AIDEV 块且幂等）/settings.json/业务码/用户 skill 全保留 | evidence/T03.txt |
| T04 | STATIC-PASS | L0 分级不触发重流程：路由表"直接执行+自测"+ workflow"不建任何文件"+ 宪法禁令 | evidence/SUMMARY.txt |
| T04-session | BLOCKED | 真实会话 L0 分级行为——需 claude CLI（不在 PATH）；替代：VSCode 新会话人工验证 | — |
| T05 | STATIC-PASS | L3 路由完整能力：spec 四件套 + proposal/design/tasks 建档 + 选型矩阵引用 | evidence/SUMMARY.txt |
| T05-session | BLOCKED | 真实会话 L3 路由——同上；替代：VSCode 会话人工验证 | — |
| T06 | STATIC-PASS(脚本级) | 状态保存与恢复：STATE.md 字段可更新、恢复协议在 bootstrap/workflow 双侧成文、初始化即落盘 | evidence/SUMMARY.txt |
| T06-session | BLOCKED | 压缩/新会话真实恢复——需多会话环境；替代：P2 人工触发 /compact 验证 | — |
| T07 | STATIC-PASS | Skills 格式：3 个 SKILL.md 五项检查（frontmatter/name/description/目录一致/行数）+ 全局数量上限 ≤3 | evidence/SUMMARY.txt |
| T07-session | BLOCKED | Skills 被实际会话发现——需新会话/CLI；替代：VSCode 新会话人工触发 | — |
| T08 | SCRIPT-PASS | 冲突检测：脏目录（占位 CLAUDE.md + 同名 skill）报 F1/F2 退出码 1；净目录退出码 0 | evidence/T08.txt |
| T09 | SCRIPT-PASS | 隔离安装全链路 12 项：dry-run×2 零写入 / 安装产物 / 重复安装幂等 / 回滚不删用户文件 / 用户修改保留 / manifest 清理 / 升级生效 / 升级备份 / 回滚移除框架文件 / 备份留证 | evidence/T09.txt |
| T10 | SCRIPT-PASS | 7 类失败场景优雅报错（退出码 2）：不存在目录、文件作目录×2、家目录保护、**真实 ~/.claude 硬拒绝**、同名文件冲突、可写性探针；chmod 只读场景 Windows 限制已注明 | evidence/T10.txt |
| T11 | SCRIPT-PASS | 敏感信息：全仓库密钥模式扫描零命中、无 .pem/.key/.env/id_rsa 文件、暂存区干净、.gitignore 覆盖到位 | evidence/SUMMARY.txt |
| T12 | SCRIPT-PASS | 真实配置零改动：~/.claude/settings.json 与 ~/.cc-switch/live-state.json SHA-256 前后一致；skills/plugins/agents 清单与 aidev 文件数（0）一致 | evidence/T12*.txt |

## 汇总

> **P2-A 勘误（2026-12-09）**：下述统计原文误计 SCRIPT-PASS 为 10；按 tests/evidence/SUMMARY.txt 逐行实测记录正确值为 **8**。测试证据文件未被改动；此后验收汇总由 run-tests.sh 自动生成，不再手工填写。

- SCRIPT-PASS：8｜STATIC-PASS：4｜BLOCKED：4（均为 session 级子项，根因＝claude CLI 不在 PATH / 多会话环境缺失）｜FAIL：0
- 测试退出码 0；过程发现并修复 2 个真实缺陷（T01 沙箱目录缺失、T09 回滚对"框架旧版"误还原——已通过 manifest `overwritten:` 归属标记修复并回归通过）。
- 结论：**脚本级与静态级验收全部通过；会话级 4 项 BLOCKED 待人工/P2 补测。P1 达成交付标准，等待外部验收。**
