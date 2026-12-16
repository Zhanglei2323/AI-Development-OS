# 模型配置及凭据管理说明｜MODEL-CREDENTIALS

> 原则：**框架、插件、安装器、发布产物一律不包含、不写入、不传输任何凭据**。模型路由属于用户环境，框架只读取现状并按能力记录降级。

## 当前机器配置现状（登记，不代改）

| 层 | 现状 | 框架行为 |
|---|---|---|
| 代理路由 | CC Switch v4.0.25 管理，`~/.claude/settings.json` 的 `env` 块（ANTHROPIC_BASE_URL/AUTH_TOKEN 指向 127.0.0.1:15721 → 智谱 GLM） | 只读依赖；**不修改 CC Switch、不改动该文件**（红线） |
| 模型映射 | sonnet→GLM-5.3、opus/fable→GLM-5.4、haiku→GLM-5.3 Flash | 能力差异以 docs/MODEL-COMPATIBILITY.md 实测记录为准（图片输入 FAIL、子代理模型 ID 告警 B6） |
| 子代理 | `CLAUDE_CODE_SUBAGENT_MODEL=glm-5.3-flash[1M]` → 启动告警 unrecognized（B6，用户侧处置） | 登记不代改 |

## 新机器配置指引（用户手动执行）

三选一，框架不参与：

1. **官方账号**：`claude` 首次运行登录（凭据由 Claude Code 自管）。
2. **环境变量代理**：`ANTHROPIC_BASE_URL` + `ANTHROPIC_AUTH_TOKEN` 写入**用户私有**环境（如 shell profile / 系统环境变量），不进任何仓库。
3. **CC Switch**：安装 CC Switch 自行管理（与 Claude Code 官方兼容层，密钥存其自有目录）。

## 凭据红线（框架侧执行情况）

- 插件构建（build-plugin.mjs）打包清单为纯文本资产，无任何 env/密钥文件（构建清单 `release/artifacts/*.manifest.txt` 可审计；构建时强制扫描本机路径特征，命中即构建失败）。
- 完整迁移包（aidev-os-portable-*.zip）只含插件、安装器脚本、文档与校验文件；安装器不携带、不生成、不传输任何凭据，`doctor` 对密钥类环境变量只报告“是否已设置”。
- 安装器（aidev.mjs）：doctor 对 ANTHROPIC_API_KEY 只报**存在性**，不读取值；对 `~/.cc-switch` 只报存在性。
- 隔离测试曾将真实 settings.json 复制进**一次性沙盒**（仅为本机代理路由跑通会话；沙盒在系统临时目录，不入仓库，测试后由系统清理/手动删除）。
- 发布产物敏感信息检查见 RELEASE-GITHUB.md §检查清单。

## 与插件的关系

aidev-os 插件**不绑定任何模型**：在官方模型、GLM 代理或其他兼容路由下均可加载；仅视觉验收等图片相关能力随路由能力差异降级（DESIGN 视觉验收条款以 MODEL-COMPATIBILITY.md 记录动态判定，不写死"本机路由"）。

## 模型策略（登记于 docs/DEVELOPMENT-EFFICIENCY.md §6）

框架按任务复杂度**建议**模型/推理等级（普通开发避免长期最高推理等级），不自动切换主模型、不修改 CC Switch——执行权在用户。
