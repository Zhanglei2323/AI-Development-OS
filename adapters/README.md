# 适配层｜adapters

> 目标：同一套方法只维护一份，各个 Agent 通过一层很薄的适配来使用它。不复制维护三套规则。
> 统一知识源的位置：方法论在 `global/`（宪法与 `support/`）和 `global/skills/`；模板在 `project-template/specs/`；经验在 `experience/`；设计资产在 `design/`。

| 目标 | 适配入口 | 状态 | 说明 |
|---|---|---|---|
| Claude Code | 现有 aidev-os 插件、三个技能、用户级入口 | **已安装可用**（0.2.3-beta.1）；本阶段新增的协作方式、模板与经验库尚未进入已安装版本 | 构建脚本把统一知识源装进插件，无需第二份副本 |
| 对话型 AI（ChatGPT 等）担任研发总指挥 | `development-director/` 能力包 | **已单独打包**：`release/artifacts/Development-Director-<版本>.zip`；独立性与静态检查通过，验收场景已备；**未在真实对话型 AI 中实测** | 由 `release/build-director-pack.mjs` 从统一知识源生成，不手工维护第二份 |
| Codex | `AGENTS.md`、原生 Skills | 未实施 | 按计划在后续阶段做；本轮只登记 |
| Cursor | `AGENTS.md` 或 `.cursor/rules`、原生 Skills | 未实施 | 同上 |

## 适配的原则

1. **入口只加载轻量的默认原则**，方法、模板与资产按需读取。
2. **共用内容不依赖某个工具专有的能力**。工具能力通过映射解决：读取、检索、修改、运行、验证。不能切换模型、不能调用子 Agent、不能看图的情况都要有降级路径。
3. **模型、供应商、账号与凭据由使用者自己管理**，适配层不碰。
4. **优先项目级安装**：隔离、冲突可查、容易回滚。用户级跨项目使用是明确可选项，不覆盖使用者已有的规则。
5. 适配状态按实际测试标记：实测 / 静态检查 / 未测，不预设各工具能力等价。

## 研发总指挥能力包

- 源文件：`development-director/DIRECTOR-START.md`（AI 初始化入口，一页，其余文件按需读取）、`START-HERE.md`（给不写代码的使用者的说明）、`DIRECTOR.md`、`METHOD.md`。
- 生成：`node release/build-director-pack.mjs` → `dist/development-director/`，内含上述四个文件，加上从统一知识源复制的模板与经验库，以及 `MANIFEST.txt`（文件清单与 sha256）；同时产出 `release/artifacts/Development-Director-<版本>.zip`（含 `.sha256` 与 `.manifest.txt`，解压后是一个自包含的文件夹）。
- 独立性：包内不依赖代码仓库、本机路径、Claude Code 插件、CC Switch 或特定模型。统一知识源里指向框架内部文件的几处说法，生成时改写为指向包内位置（见生成脚本的 `PACK_REWRITES`）。检查脚本：`node tests/director-pack-check.mjs`。
- 使用方式见包内 `START-HERE.md`；实战验收场景见 `tests/director-acceptance/`，同一脚本另产出两个独立分包：`Director-Acceptance-Input-<版本>.zip`（运行说明 + 三份输入，不含答案）与 `Director-Acceptance-Grading-<版本>.zip`（评审标准）。
- 改动方法时只改统一知识源里的文件，然后重新生成；不要直接改 `dist/` 里的副本。
