# 更新日志｜CHANGELOG

框架版本遵循语义化版本（SemVer）。P1-P5 为奠基阶段，P6 起为正式发布。版本号≠阶段号：0.2.1 对应 P2.2（可移植性与原生插件），0.2.2-beta.1 为 Beta 候选（P2.2 外部审核意见的落实），0.2.3-beta.1 为效率规则增补（2026-12-16 正式升级安装），0.3.0-beta.1 为知识沉淀与引导式研发的第一阶段候选（未安装），P3 未开始。

## [Unreleased] - 2026-12-17｜独立发行工作区（首次 GitHub 内部预发行的最后阶段，未提交、未上传）

- 本仓库是按显式清单从研发仓库导出的独立发行仓库，不带研发过程的提交历史；Markdown 文档里的本机路径已替换成占位符。导出工具是 `release/build-publish.mjs`，文件清单与哈希在 `release/PUBLISH-MANIFEST.json`。
- **新增文档**：`docs/RELEASE-NOTES-0.3.0-beta.2.md`（两个版本怎么选、下载哪些文件与 sha256、已验证与未验证）、`docs/INDEX.md`（文档索引，以及哪些材料不随仓库分发）。
- **README**：补充“适合谁用”、Codex 与 Cursor 尚未适配的说明、参与经验沉淀的做法；发行一节区分 0.3.0-beta.2（候选）与 0.2.3-beta.1（实际安装验证过）。
- **检查脚本**：`tests/release-history-scan.mjs` 增加 `--dir <目录>` 模式（只扫目录，不扫 Git 历史）；`tests/release-readme-check.mjs` 在没有允许清单、目录尚未纳入 Git 时把“链接在发行范围内”一项标为跳过；`tests/director-pack-check.mjs` 对不在本工作区的上一版总指挥包标为不适用（存在时仍然校验）。
- 没有重新构建任何发行包；本轮改动都不在发行包里。

## [Unreleased] - 2026-12-17｜首次 GitHub 私有 Beta 发行准备（TASK-RELEASE-001，未提交、未上传）

- **README.md 重写**：面向非技术人员。首屏说明价值；三个角色的关系图；研发总指挥与 Claude Code 执行者两条快速开始（含可直接复制的自然语言指令）；虚构案例；能力与平台状态矩阵（已实现 / 已验证 / 未验证 / 计划中）；设计资产、经验库与七项效率规则；安装与排查链接；发行包说明；贡献与安全；路线。
- **发布准备报告** `docs/RELEASE-READINESS.md`：版本与产物表、Git 提交范围、敏感信息与许可证检查结果、VS Code 里的提交与发布步骤、Release 草稿、拟上传文件清单。发布允许清单 `specs/RELEASE-001-ALLOWLIST.txt`（git pathspec，不随发行提交）。
- **检查脚本**：`tests/release-history-scan.mjs`（Git 全部历史、工作区、发行包内部的本地敏感信息检查，只输出类别与脱敏上下文）、`tests/release-artifacts-check.mjs`（发行包归档校验）、`tests/release-readme-check.mjs`（首页链接、安装器命令、必备内容、诚实性）。证据在 `tests/evidence/release-001/`。
- **修正** `.gitignore`：`*credentials*` 误伤了文档 `docs/MODEL-CREDENTIALS.md`（不含任何凭据），加了一条例外；这份文档被多份已跟踪文档和迁移包说明链接。`docs/RELEASE-GITHUB.md` 标为历史文档。
- 没有重新构建任何发行包：本轮只改了仓库文档和检查脚本，它们不在发行包里。

## [0.3.0-beta.2] - 2026-12-17｜研发总指挥能力包：外部文件审核后的规则一致性修正（独立候选包，未安装）

> 依据：Development Director 0.3.0-beta.1 独立能力包的外部实际文件审核（压缩包与内部 17 个文件校验通过，架构与方法论方向认可）。本轮只处理六项规则一致性问题，从统一知识源修改。说明见 `docs/DIRECTOR-PACK-BETA2-DELIVERY.md`。

### 修正（六项）
- **熔断口径**：同一个问题连续失败 3 次（数尝试次数），或连续两轮有效修复仍失败（数修复轮次），任一满足即停下重新评估。workflow 第 5 步、`DEVELOPMENT-EFFICIENCY` §4、PHASE-TASK 与 STATE 模板、METHOD、DIRECTOR、DIRECTOR-START 一致。
- **ACCEPTANCE.md 模板**：补齐四层验收（工程通过 / 真实环境通过 / 人工体验确认 / 生产上线条件），写明每层谁能确认、记什么；DIRECTOR 与入口的第四层统一叫“生产上线条件”。
- **结论与下一条任务**：通过 → 下一阶段；有条件通过 → 必办门禁；退回 → 本阶段整改任务；阻塞 → 先写明解除条件。REVIEW 与 PHASE-TASK 模板、协作方式规则、METHOD、DIRECTOR、入口、使用说明同步；验收场景评分口径对齐（新增 N10 必办门禁，退回按整改任务书评；原有要求、分值、通过线不变）。
- **界面与体验的轻量审查**：DIRECTOR 新增九个查看点（产品定位、信息架构、视觉层级、布局空间、组件品质、交互动效、多端适配、性能、真实视觉证据），METHOD 与入口指向它。没有新的视觉引擎或工具。
- **跨会话恢复材料**：统一为五样（项目状态文件、最近一份阶段任务书、最近一份审查意见、最近一份阶段交付包、恢复简报），RECOVERY 模板写明缺少材料时的处理；协作方式规则、DIRECTOR、入口、使用说明一致。
- **经验的三件事分开**：已发生的事实、方法的有效性、推广结论。经验库说明新增对照表，卡片模板、DIRECTOR、入口要求分开写。21 张卡片与证据等级未动。

### 产物
- `release/artifacts/Development-Director-0.3.0-beta.2.zip`（独立候选包）及 `.sha256`、`.manifest.txt`；beta.1 的产物原样保留。
- `release/artifacts/Director-Acceptance-Input-0.3.0-beta.2.zip`、`Director-Acceptance-Grading-0.3.0-beta.2.zip`：实战验收场景的输入与评审标准分别独立成包。
- 插件包与迁移包 0.3.0-beta.2 随版本号一并生成（未安装）。

### 边界声明
- 未安装、未提交 Git、未上传；没有修改真实全局配置、CC Switch 与协会业务项目；没有做 Codex / Cursor 适配；没有执行模型评测。
- 总指挥能力包与验收场景仍未在真实对话型 AI 实测。

### 检查
- `node tests/director-pack-check.mjs` 35 PASS；`node tests/knowledge-check.mjs --with-plugin` 32 PASS；Beta 套件 B09 的 22 条静态断言单独执行仍全部命中。

## [0.3.0-beta.1] - 2026-12-16｜知识沉淀与引导式研发：第一阶段候选（未安装）

> 任务：TASK-KNOWLEDGE-RELEASE-001（只做第一阶段）。依据：协会项目的五个阶段、首次实战效率审计、五组效率对照实验。**候选版本：未安装，已安装的仍是 0.2.3-beta.1。** 成果、证据与未解决问题见 `docs/KNOWLEDGE-RELEASE-PHASE1-REPORT.md`。

### 新增
- **协作方式**（`global/support/collaboration-modes.md`，workflow 第 1 步接入）：Guided 引导式 / Autonomous 自主式按情形自动选择；Guided 七个环节、四个默认确认点；研发总指挥与执行者的五种标准交接消息；换会话恢复方式。L0/L1 不使用交接模板。
- **阶段交接模板**（`project-template/specs/phase/`）：简版立项简报、阶段任务书、阶段交付与外部审核包、独立审查意见、任务恢复简报、经验卡片。结构取自协会项目真实的任务书与验收报告。
- **经验库**（`experience/`）：证据台账（已验证事实 21 条、方向性观察 5 条、待验证假设 6 条，分开记录并写明适用范围与缺失材料）、经验卡片 21 张、只在特定环境成立的事实附录、脱敏的贯穿式教学案例。
- **适配层**（`adapters/`）：适配矩阵；`development-director/` 研发总指挥能力包（给 ChatGPT 等对话型 AI）：`DIRECTOR-START.md`（AI 初始化入口：一页，其余文件按需读取）、`START-HERE.md`（给不写代码的使用者的使用说明）、`DIRECTOR.md`（立场、工作循环、九项能力、禁止事项）、`METHOD.md`（审查口径摘要）。
- **生成脚本**：`release/build-director-pack.mjs` 从统一知识源生成 `dist/development-director/`（带文件清单与 sha256），不手工维护第二份。
- **检查脚本**：`tests/knowledge-check.mjs`（静态检查，不调用模型）。
- **外部审核后的独立交付（2026-12-16，仍未安装）**：总指挥能力包单独打包为 `release/artifacts/Development-Director-<版本>.zip`，不依赖代码仓库、本机路径、插件或特定模型；`DIRECTOR.md` 从八项能力补到九项（主动需求补全、复杂度控制、跨会话恢复）；实战验收场景 `tests/director-acceptance/`（虚构业务，评审标准不进总指挥的输入）；检查脚本 `tests/director-pack-check.mjs`；确定性 zip 写入抽成 `release/zip.mjs` 供两个构建脚本共用。说明见 `docs/DIRECTOR-PACK-DELIVERY.md`。

### 修正
- `release/build-plugin.mjs`：把协作方式规则与经验库一并装进插件（阶段交接模板随 `project-template/` 复制）。

### 边界声明
- 未安装、未提交 Git、未上传；没有修改真实全局配置、CC Switch 与协会业务项目。
- Codex 与 Cursor 的适配、团队发行包、GitHub 发行准备没有做。研发总指挥能力包没有在真实的对话型 AI 里实测。
- 执行者一侧的 workflow 技能与总指挥一侧的 `METHOD.md` 是两份文件，靠检查脚本核对数值一致；方法源还没有收拢到单点。

## [0.2.3-beta.1] - 2026-12-16｜效率规则最小增补（同日外部审核后正式升级安装）

> 任务：TASK-EFFICIENCY-002。依据五组效率对照实验（`docs/efficiency-benchmark/`）。**2026-12-16：候选版本经外部审核有条件通过，四项局部复核后按用户批准升级安装到真实用户级配置（`docs/EFFICIENCY-INSTALL-RESULT.md`）。源码改动未提交 Git；新规则在真实会话里的遵循度未实测。** 候选阶段的改动清单、测试结果与未验证项见 `docs/EFFICIENCY-UPDATE-REPORT.md`。

### 变更（均为软规则，依赖模型遵守）
- **推理等级建议**：L0–L2 默认 Medium；复杂架构、疑难排错、复杂视觉/交互及 L3/L4 规划 High；L3 内独立的简单子任务可 Medium；Extra high 按需。仅建议：框架不切换会话模型或 Effort，不改 CC Switch。
- **子 Agent 按需委派**：简单任务不派；低风险检索、提取、日志聚合优先用环境已验证的快速模型档，复杂设计、安全、架构、关键业务判断与最终审查用能力足够的模型（`ui-designer` 不降档）；不写死模型 ID；默认并发 1–3，遇 429 减并发。
- **精确使用工具**、**分级测试**、**截图按需**（快速审查约 780px 宽，精细验收用原始分辨率）、**设计资产复用留痕**。
- **完成与停止**：功能验收通过不等于视觉验收通过；通过后只做交付记录、补遗漏证据、最后一次适用的验证；视觉打磨须有问题清单与有限轮次。
- **熔断**触发后在 `STATE.md` 记根因、已试方案与替代方案或阻塞。
- 落点：`aidev-workflow`（第 1、4、5、6 步）、`aidev-design`（第 4 步与视觉验收）、`task-routing.md`（推理等级建议；STATE 字段与 workflow 对齐）、`STATE.md` 模板、用户级入口（仍 8 条）、`DEVELOPMENT-EFFICIENCY.md` 第 6、8 节。

### 测试
- B09 静态断言由 12 项扩到 22 项；新增 `tests/efficiency-002-check.sh`（规则进入产物、原能力保留、确定性构建、官方校验、迁移包独立使用、隔离环境下的 dry-run、升级与回滚）。结果见报告。

### 外部审核后的局部复核（有条件通过）
- `p22-tests.sh`：claude CLI 改为自动探测（PATH → `~/.local/bin` → 版本最高的 VS Code 扩展内置二进制），不再写死扩展 2.1.340 的路径；找不到 CLI 时 T01 记 BLOCKED。
- 恢复确认规则对齐：`aidev-workflow` 第 8 步与 `task-routing.md` 统一为“低风险、可逆的未完操作可自主继续；重大业务决策须先经用户确认”。
- P2-T05 在补齐构建产物的隔离副本中复核；`README.md`、`docs/STATUS.md` 更正已安装版本的陈述。

### 边界声明
- 未改宪法、六套设计体系、`ui-designer` 定义、安装器与构建脚本逻辑；未新增 Hook、调度器或监控系统；Accept edits 未设为默认；未重跑模型对照实验；未提交 Git、未上传。

## [0.2.2-beta.1] - 2026-12-10｜Beta 候选：全局研发入口、完整迁移包、效率规则落地

> 任务：TASK-BETA-001。套件 **14 PASS / 0 FAIL / 1 BLOCKED**（`tests/evidence/beta/BETA-SUMMARY.txt`）。正式安装未执行，未上传，未进入 P3。

### 新增
- **用户级研发入口**：安装器把 AIDEV 标记块（`global/USER-ENTRY.md`，8 条规则，16 行）合并进用户级 `CLAUDE.md`；已有规则逐字节保留，升级 / 回滚 / 卸载只动该块。真实会话确认已加载（S1 逐字复述），实测 565 token / 会话（S4）。
- **完整离线迁移包** `aidev-os-portable-<版本>.zip`（插件 + 安装器 + `checksums.sha256` + 说明），与 `aidev-os-plugin-<版本>.zip` 并列；确定性构建（Node 内置 zip 写入，重复构建字节一致）；构建期强制检查产物不含本机路径。在与仓库无关的目录仅凭包内文件完成安装、自检与真实会话验证。
- **设计资产索引** `design/assets/registry.json`（风格 / 动效 / 源文件 / 组件分区，`status` 如实标注）与随插件分发的 5 个组件、图谱源文件（`design/assets/lab/`）。
- **效率规范软执行落地**（`docs/DEVELOPMENT-EFFICIENCY.md` §8）：workflow 技能新增研发模式（L2-L3 默认 Product，Research 仅经确认）、复杂度闸门、立项简报、交付顺序 P0→P1→P2、检查点与 3 次失败熔断、达标即停、恢复协议不自动续跑；`STATE.md` 模板新增 mode / priority / failures / started 与七字段状态报告。
- **Beta 套件** `tests/beta-tests.sh`（B01–B15，含真实会话 S1–S4 与嵌套回归）、`tests/beta-trace.mjs`（会话记录取证）、`tests/release-scan.mjs`（敏感信息扫描）、`tests/evidence/beta/`。
- **Beta 文档**：`docs/BETA-INSTALL-PLAN.md`、`docs/BETA-PREFLIGHT-REPORT.md`、`docs/BETA-ACCEPTANCE.md`、`release/PORTABLE-README.md`。

### 修正
- 安装器：入口块损坏时原先会留下半完成状态 → 现为任何写入前拒绝且零写入；`--dry-run` 对真实配置目录可用（纯只读）；版本探测改在临时配置目录执行（未获批准不对真实配置目录运行任何 claude 命令）；dry-run 清单补列检查点目录；目录替换失败时自动还原并清理残留 staging；仅清理残留入口块的卸载也可撤销；marketplace 远程源的 `update` 子命令修正；`doctor` 增加“有记录无插件 / 有入口无插件”提示与 CC Switch 共存说明；缺值参数报用法错误。
- 文档：`DESKTOP-GUIDE.md` 改为 BLOCKED 并勘误 `.claude/launch.json`（Desktop 预览服务器配置）；`MIGRATION-NEWMACHINE.md`、`INSTALL-WINDOWS.md`、`CLI-GUIDE.md`、`LINUX-SERVER-GUIDE.md` 与安装器最终行为对齐（回滚语义、退出码、与 CC Switch 共存）；`PHASE-02.2-REPORT.md` 加勘误。
- 测试：P2.2 套件的官方校验与会话命令改到隔离配置目录，现场输出不再覆盖归档证据；嵌套套件不再继承 `RUN_SESSIONS`；Beta 套件新增守卫“套件期间真实配置目录内新建会话记录数必须为 0”。
- `PHASE-00-AUDIT.md`：两个环境值字面量（回环代理地址与 CC Switch 占位令牌，均非真实密钥）替换为说明性占位。

### 边界声明
- 安装器未写入真实 `~\.claude`；CC Switch 未读取未修改；未上传 GitHub；未进入 P3；未开发 Hook 引擎与监控系统。
- 例外（已披露）：P2.2 测试脚本既有缺陷导致 8 个测试会话误在真实配置目录运行，留下 8 份会话记录与 1 个 Claude Code 状态文件；成因已修复，清理待用户批准。详见 `docs/BETA-PREFLIGHT-REPORT.md` §7。
- 效率规则为软执行，依赖模型遵守；熔断、检查点、达标即停三项只有静态证据。
- Desktop / macOS / Linux 真机 BLOCKED；布局模式库与图谱点击级测试未交付，已登记后续项。

## [0.2.1] - 2026-12-10｜P2.2：可移植性、原生插件与跨环境发布体系

### 新增
- **aidev-os 原生插件**（`release/build-plugin.mjs` 单源构建 → `dist/aidev-os/`，官方 `claude plugin validate` 通过）：三技能（bootstrap/workflow/design，插件限定名隔离）+ ui-designer Agent + 宪法/support + 六套设计体系 + 技术选型 + 项目模板 + 效率规范，全部经 `${CLAUDE_PLUGIN_ROOT}` 解析（实测会话内变量注入替换为真实路径），零本机路径依赖。
- **跨平台安装器** `tools/aidev.mjs` + `install.ps1`/`install.sh` 双入口：doctor（环境能力自检）/ install（skills-dir 零 settings 写入，或 marketplace 官方命令链）/ update / rollback / uninstall；幂等、dry-run、冲突检测、备份、CLAUDE_CONFIG_DIR、中文+空格路径实测支持；真实 ~/.claude 默认拒绝（--allow-real-global 专项批准）；不写密钥、不开 bypassPermissions、不碰 CC Switch。
- **发布产物**：`release/artifacts/aidev-os-0.2.1.zip`(+.sha256+manifest)；私有市场目录 `dist/marketplace/`（marketplace.json source 字段，官方 add+install 链路实测通过）；docs/RELEASE-GITHUB.md（发布准备完成，未建仓库未上传，待批准）。
- **七份环境手册**：INSTALL-WINDOWS / MIGRATION-NEWMACHINE（12 项迁移验证：9 PASS+3 SESSION 证据+1 BLOCKED）/ DESKTOP-GUIDE（会话类型矩阵+launch.json 评估+手动清单）/ CLI-GUIDE / LINUX-SERVER-GUIDE / MODEL-CREDENTIALS / RELEASE-GITHUB。
- **研发效率规范登记**（补充架构要求）：docs/DEVELOPMENT-EFFICIENCY.md——四研发模式（默认 Product、Research 需确认）/复杂度控制/预算检查点+确定性机制能力边界/3 次失败熔断五问/交付优先 P0-P1-P2/模型策略/状态报告；宪法新增第 11 节指针；正式实现 P3（软执行）、确定性控制 P4。
- tests/p22-tests.sh（T01-T13）：**12 PASS / 0 FAIL / 1 BLOCKED**（Desktop/macOS/Linux 真机）。

### 修正
- aidev-bootstrap 候选路径去除 `<仓库>` 硬编码，改为 AIDEV_FRAMEWORK_PATH 环境变量 + ~ 相对候选。
- 插件模式初始化不再复制项目级 skills（避免与插件重复加载）；.claude/ 敏感文件写入需交互批准（内建安全特性，如实登记为 headless 限制）。

### 边界声明
- 未修改真实全局配置（套件前后 settings.json 哈希一致）；未改 CC Switch；未创建/上传 GitHub；未连云服务器；未进入 P3。

## [0.2.0] - 2026-12-10｜P2：高级 UI/UX 与动效设计引擎

### 新增
- P2-A：P1 遗留 4 项会话补测全过（headless CLI 复用扩展二进制）；P1 统计勘误（8/4/4）+ 汇总自动化；docs/BOOTSTRAP-GUIDE.md 引导闭环六问。
- 设计智能引擎 DESIGN-INTELLIGENCE.md（九要素→风格决策→项目 DESIGN.md 固化继承→一致性→归档）。
- 六套完整设计体系（17 维 SPEC + MOTION + tokens.json/css）：Apple Spatial / Precision Workspace / Spatial Intelligence / Refined Mobile / Immersive Motion / Editorial Modernism。
- 动效系统总纲：M01-M14 全参数 + 缓动库 + 四级降级 + Web/小程序/APP 兼容矩阵。
- Design Lab（design-lab/）：8 视图设计资产预览应用（总览/组件×12类/动效14项/图谱·3D/Tokens/三案例），一套组件六套皮肤，图谱三布局切换+聚焦+流动，全部 ERR:0；生产构建 92.8KB gz。
- 三个参考案例（演示数据）：A AI 工作台（Apple Spatial）、B 管理后台（Precision Workspace）、C 产业生态图谱移动端（SI×Refined Mobile，含分层/筛选/聚焦/流动/浮层/视图切换/移动适配）。
- aidev-design Skill 全面升级（分诊/九要素/匹配/资产检索/DESIGN.md/一致性/归档）；ui-designer Agent 定义+init 分发+会话发现验证。
- docs/MODEL-COMPATIBILITY.md（八项实测：图片输入 FAIL、子代理 PARTIAL-模型ID告警、多轮 PASS 等）；docs/FRONTEND-DESIGN-EVAL.md（评估未安装）。
- 11 张真实截图（headless Edge）+ DOM 级验证 + tests/p2-tests.sh（P2-T01..T12）。

### 修正
- init-project.sh 增加项目级 agents 分发；P1 套件 T11 排除 node_modules/dist 误报。

### 边界声明
- 未安装插件/MCP/全局软件（lab 依赖为项目本地）；未修改真实全局配置（P1-T12 回归一致）；未连接云服务器；未上传 GitHub。
- 视觉质量未经 AI 审查（路由不支持图片输入）——已移交用户人工验收清单；全局安装仍延迟至 P6。

## [0.1.0] - 2026-12-09｜P0.5 + P1：框架基座

### 新增
- P0.5：PHASE-00-AUDIT.md（阶段 0 审计报告归档）、docs/ARCHITECTURE-REVIEW.md（外部架构审核要求归档）、Git 仓库初始化、.gitignore。
- P1：全局研发宪法 global/CLAUDE.md（精简版）+ 按需加载支持文件（task-routing / context-budget / security-boundary）。
- P1：核心 Skills ×3：aidev-bootstrap（项目识别/框架定位/初始化/能力加载）、aidev-workflow（L0-L4 分级/路由/状态/恢复）、aidev-design（设计能力入口，P2 交付详细引擎）。
- P1：非侵入式项目模板 project-template/（项目档案、状态记录、决策记录、验收记录、安全 hook）。
- P1：技术选型矩阵 tech-selection.md（D2 决策定稿，平台自适应、现有项目优先）。
- P1：P2 设计引擎接口预留：六套设计风格目录（接口占位，未实现）+ 资产三库结构 + 视觉验收协议接口。
- P1：安装/同步/回滚机制 deploy/（check-conflicts.sh / sync.sh / rollback.sh / init-project.sh，含 dry-run、manifest、备份、幂等；仅限隔离测试目录）。
- P1：模型兼容性测试协议 deploy/compat-check.md（含 CC Switch 子代理 Flash 强制映射待验证风险记录）。
- P1：验收测试 T01-T12（tests/run-tests.sh + tests/evidence/，区分脚本通过/静态通过/BLOCKED）。

### 边界声明
- 未安装任何插件、MCP 或全局软件；未向真实 ~/.claude 写入；未修改 settings.json、CC Switch；未连接云服务器。
- 全局正式安装延迟至 P6。
