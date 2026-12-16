# 项目状态｜STATE

> 会话开始/压缩后先读本文件（恢复协议见 aidev-workflow 第 8 步）。L0/L1 任务一行速记即可。

```yaml
current_task: （无）
level: "-"
mode: "-"           # Express | Product | Engineering | Research（普通业务应用默认 Product）
priority: "-"       # P0 必须完成 | P1 明显提升体验 | P2 后续版本优化
status: READY      # READY | ACTIVE | BLOCKED | DONE
steps: []
next: 等待第一个任务
open_questions: []
failures: {}       # 同一问题的连续失败计数；尝试满 3 次，或连续两轮有效修复仍失败，任一满足即停下重新评估，并记根因、已试方案与替代方案或阻塞
started: "-"       # 任务开始时间戳（用 date 命令取真值）
updated: __DATE__
```

## 状态报告（到达检查点、阶段完成或阻塞时更新，并同步向用户输出）

- 当前阶段：
- 已完成且已验证：
- 正在执行：
- 阻塞与重复失败：
- 可运行预览地址：暂无
- 剩余核心任务（P0 / P1 / P2）：
- 下一步行动：

## 任务速记（L0/L1）

| 时间 | 任务 | 级别 | 结果 |
|---|---|---|---|
