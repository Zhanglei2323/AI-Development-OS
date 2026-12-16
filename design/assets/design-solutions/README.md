# 成功方案归档｜design-solutions

> 复用机制：L2+ 设计任务开始前检索历史成功方案（需求→方向→tokens→成品）；命中作为起点演进，未命中新建并在验收通过后归档。**P1 仅建结构，首批方案 P2 起积累。**（吸收 ui-ux-pro-max 的 Master+Overrides 持久化理念：方案是活的资产，随复用迭代。）

## 归档格式

每个方案一个目录：

```
<solution-slug>/
├── meta.md        # 需求一句话/风格/行业域/关键词/来源项目/验收结论
├── brief.md       # 需求与设计方向说明（Master）
├── overrides.md   # 各项目复用时的差异覆盖记录（Overrides）
├── tokens.json    # 设计令牌（W3C DTCG 格式）
└── screenshots/   # 关键页面真实截图（必须）
```

## 收录标准

经真实视觉验收通过（VISUAL-ACCEPTANCE 协议）｜含可复用 tokens｜截图与实际交付一致。
