/** 演示数据（全部为虚构测试数据，非真实企业与数值） */

export const DEMO_NOTE = "演示数据：以下企业、数值与关系均为虚构测试数据，仅用于设计验证。";

/* ---------- 案例A：AI 产品工作台 ---------- */
export const aiWorkbench = {
  stats: [
    { label: "今日推理量", value: 1284600, unit: "次", delta: 12.4 },
    { label: "活跃用户", value: 8634, unit: "", delta: 3.1 },
    { label: "平均延迟", value: 312, unit: "ms", delta: -8.2 },
    { label: "Token 消耗", value: 94.2, unit: "M", delta: 21.7 },
  ],
  spark: [12, 18, 15, 24, 22, 30, 28, 36, 33, 42, 39, 48],
  chat: [
    { role: "user", text: "帮我把这周的用户增长做成周报图表" },
    { role: "ai", text: "已生成周增长曲线与分渠道柱状图，标注了周三的峰值原因（活动投放）。需要我继续写摘要吗？" },
  ],
  tasks: [
    { name: "数据管道重跑", status: "done", meta: "02:14 · 6 表" },
    { name: "A/B 实验分析", status: "run", meta: "进行中 62%" },
    { name: "周报生成", status: "queue", meta: "排队" },
    { name: "异常延迟告警", status: "warn", meta: "P95 超阈值" },
  ],
};

/* ---------- 案例B：企业管理后台 ---------- */
export interface AdminRow { id: string; company: string; owner: string; amount: number; status: "paid" | "pending" | "overdue"; date: string; trend: number[] }
export const adminRows: AdminRow[] = [
  { id: "SO-2026-0841", company: "星尘智造（演示）", owner: "陈珉", amount: 128000.0, status: "paid", date: "2026-12-08", trend: [4, 6, 5, 8, 7, 9, 12] },
  { id: "SO-2026-0840", company: "青航动力（演示）", owner: "刘一苇", amount: 76400.5, status: "pending", date: "2026-12-08", trend: [3, 4, 6, 5, 7, 6, 8] },
  { id: "SO-2026-0839", company: "澜舟材料（演示）", owner: "周航", amount: 253000.0, status: "paid", date: "2026-12-07", trend: [8, 9, 7, 11, 10, 13, 14] },
  { id: "SO-2026-0838", company: "鸣涧声学（演示）", owner: "周航", amount: 19800.0, status: "overdue", date: "2026-12-05", trend: [2, 3, 2, 4, 3, 5, 4] },
  { id: "SO-2026-0837", company: "岫云传感（演示）", owner: "陈珉", amount: 64200.0, status: "paid", date: "2026-12-05", trend: [5, 5, 6, 8, 7, 9, 10] },
  { id: "SO-2026-0836", company: "拾光视觉（演示）", owner: "刘一苇", amount: 91500.0, status: "pending", date: "2026-12-04", trend: [6, 7, 9, 8, 10, 9, 11] },
  { id: "SO-2026-0835", company: "磐岩重工（演示）", owner: "高铭", amount: 480000.0, status: "paid", date: "2026-12-03", trend: [10, 12, 11, 14, 13, 16, 18] },
];
export const adminFilters = ["全部", "已付款", "待付款", "已逾期"];

/* ---------- 案例C：AI 产业生态图谱（移动端） ---------- */
export const ecoNodes = [
  // 上游 layer 0
  { id: "n1", name: "算力芯片（演示）", layer: 0, category: "算力", region: "华东", weight: 5 },
  { id: "n2", name: "智算中心（演示）", layer: 0, category: "算力", region: "华北", weight: 5 },
  { id: "n3", name: "基础大模型（演示）", layer: 0, category: "模型", region: "北京", weight: 5 },
  { id: "n4", name: "开源模型社区（演示）", layer: 0, category: "模型", region: "华南", weight: 3 },
  // 中游 layer 1
  { id: "n5", name: "模型精调平台（演示）", layer: 1, category: "平台", region: "华东", weight: 4 },
  { id: "n6", name: "Agent 编排（演示）", layer: 1, category: "平台", region: "北京", weight: 4 },
  { id: "n7", name: "数据标注服务（演示）", layer: 1, category: "数据", region: "西南", weight: 3 },
  { id: "n8", name: "向量数据库（演示）", layer: 1, category: "数据", region: "华东", weight: 3 },
  // 下游 layer 2
  { id: "n9", name: "智能客服（演示）", layer: 2, category: "应用", region: "华南", weight: 4 },
  { id: "n10", name: "工业质检（演示）", layer: 2, category: "应用", region: "华东", weight: 4 },
  { id: "n11", name: "医疗影像 AI（演示）", layer: 2, category: "应用", region: "华北", weight: 3 },
  { id: "n12", name: "教育智能体（演示）", layer: 2, category: "应用", region: "西南", weight: 3 },
  { id: "n13", name: "自动驾驶栈（演示）", layer: 2, category: "应用", region: "华东", weight: 4 },
  // 生态 layer 3
  { id: "n14", name: "产业投资基金（演示）", layer: 3, category: "资本", region: "北京", weight: 3 },
  { id: "n15", name: "行业协会联盟（演示）", layer: 3, category: "生态", region: "华南", weight: 2 },
];
export const ecoEdges: { from: string; to: string; kind: "supply" | "invest" | "coop"; weight: number }[] = [
  { from: "n1", to: "n2", kind: "supply", weight: 4 },
  { from: "n2", to: "n3", kind: "supply", weight: 3 },
  { from: "n3", to: "n5", kind: "supply", weight: 4 },
  { from: "n3", to: "n6", kind: "supply", weight: 4 },
  { from: "n4", to: "n6", kind: "supply", weight: 2 },
  { from: "n5", to: "n9", kind: "supply", weight: 3 },
  { from: "n5", to: "n10", kind: "supply", weight: 3 },
  { from: "n6", to: "n12", kind: "supply", weight: 3 },
  { from: "n6", to: "n13", kind: "supply", weight: 3 },
  { from: "n7", to: "n5", kind: "supply", weight: 2 },
  { from: "n8", to: "n6", kind: "supply", weight: 2 },
  { from: "n9", to: "n11", kind: "coop", weight: 1 },
  { from: "n10", to: "n13", kind: "coop", weight: 1 },
  { from: "n14", to: "n3", kind: "invest", weight: 3 },
  { from: "n14", to: "n5", kind: "invest", weight: 2 },
  { from: "n14", to: "n13", kind: "invest", weight: 2 },
  { from: "n15", to: "n9", kind: "coop", weight: 1 },
  { from: "n15", to: "n12", kind: "coop", weight: 1 },
];
export const ecoRegions = ["全部地区", "华东", "华北", "华南", "西南", "北京"];
export const ecoLayerNames = ["上游·基础", "中游·平台", "下游·应用", "生态·资本"];
