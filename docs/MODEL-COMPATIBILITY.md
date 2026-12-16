# 模型兼容性记录｜MODEL COMPATIBILITY

> 依据 deploy/compat-check.md 协议；P2-B 冒烟执行于 2026-12-09/10，经 CC Switch 代理（版本号以路由实况为准）。预算：用户批准 40-80k tokens，实际消耗约 35k（含 P2-A 会话测试重叠部分）。
> 结论分栏：PASS＝功能正常｜PARTIAL＝可用但有告警/未量化｜FAIL＝不支持｜BLOCKED＝未测。

## 八项冒烟结果

| # | 能力 | 模型路径 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 基础对话与流式响应 | GLM-5.3（sonnet 槽） | **PASS** | 4 个 headless 会话 + 本会话长期运行，流式输出结构完整无乱码 |
| 2 | 文件及终端工具调用 | GLM-5.3 | **PASS** | T04-session：Edit 改文件正确；T05-session：Write 建 4 文件；全部参数正确 |
| 3 | 子 Agent 启动及结果返回 | 环境变量强制 glm-5.3-flash[1M] | **PARTIAL** | 委派成功、读文件回传正确（SUBAGENT_OK）；**但代理返回 `unrecognized_model: glm-5.3-flash[1m]` 告警**——模型 ID 未被干净识别，疑似回退默认模型服务（实际服务质量与成本不可控）。见 P2-T10-subagent-test.txt |
| 4 | 图片输入 | GLM-5.3（会话+CLI 双路径） | **FAIL** | 有效 PNG（file 校验通过）在 VSCode 会话与 headless CLI 均「Unsupported Image / IMAGE_FAIL」，模型诚实未编造。**当前路由不支持图片输入** |
| 5 | 真实 UI 截图理解 | GLM-5.3 | **FAIL（随 #4）** | 同上；截图已存 tests/evidence/shots/（11 张）供人工/视觉模型审查 |
| 6 | Effort 参数 | CLI `--effort` | **PARTIAL** | flag 被接受、无报错；但推理质量差异未量化（对比测试不在本次预算内）。settings 内 effortLevel 由 CC Switch 托管，未触碰 |
| 7 | 多轮交互稳定性 | GLM-5.3 | **PASS** | 3 连轮跨会话记忆链（记暗号→完整复述→首尾字提取）全对；P2-A 各会话多轮工具协作稳定 |
| 8 | 会话压缩与恢复 | GLM-5.3 | **PASS（协议级）** | T06-session：新会话按 STATE.md 恢复协议输出正确简报。/compact 场景本身仍未实测（BLOCKED-人工，P2-T01 注明） |

## 风险登记更新

| # | 风险 | 状态 | 处置建议 |
|---|---|---|---|
| R1 | 子代理强制映射 glm-5.3-flash | **部分证实**：功能可用，但模型 ID 告警（unrecognized_model，[1M] 后缀疑似大小写/格式问题被拒） | 建议用户在 CC Switch 中把子代理模型改为代理确切识别的 ID（如去掉 [1M] 后缀）——属 CC Switch 配置，框架不代改；改动后重跑子代理冒烟 |
| R2 | prompt 型能力在 GLM 上遵循度 | 观察中，良好 | P2-A 会话测试中宪法/skills 流程遵循准确；持续观察 |
| R3 | 图片输入/截图理解 | **证实不支持** | 视觉验收固定路径改为：①人工验收清单（默认）②接入具备视觉能力的兼容模型（需专项批准）——已写入 aidev-design SKILL 与 VISUAL-ACCEPTANCE 执行路径 |
| R4 | 1504k token 压缩成因占比 | 待 transcript 复核（低优先） | 占比仍是估算；P2 起调研已按 fork/预算纪律执行 |

## 对框架的直接影响（已落地）

1. 视觉验收协议默认走人工清单（aidev-design SKILL 第 0-8 步已更新标注）。
2. 子代理使用保持可用，但**重要审查类子代理（ui-designer 等）在 R1 修复前，其结论仅作辅助**，主代理复核。
3. 多轮任务与状态外置恢复（STATE.md）被验证可靠——上下文预算纪律继续有效。
