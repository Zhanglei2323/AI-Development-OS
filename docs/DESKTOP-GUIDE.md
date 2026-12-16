# Claude Code Desktop 使用手册｜DESKTOP-GUIDE

> **状态：BLOCKED——本机未安装 Claude Desktop，未做任何 Desktop 实测。** 本文只做两件事：把官方文档明确写了的、推断的、待验证的分开说清楚；给出拿到 Desktop 后要执行的手动验证清单。
> 不宣称“终端 / VS Code / Desktop 三端实测通过”。本机实测过的只有 CLI 路径（VS Code 扩展内置的 claude.exe，headless）。

## 会话类型与插件可用性

| 会话类型 | aidev-os 是否可用 | 依据性质 |
|---|---|---|
| Desktop 本地 Code 会话（打开本机文件夹） | 预期可用 | **官方文档**：终端、Desktop 本地会话、VS Code 扩展在同一台电脑上读取同一套 settings，用户级安装的插件三者互通。**未实测** |
| Desktop 的 SSH 会话（Code 标签页连远端） | 预期需在**远端机器**安装 | **官方文档**：Desktop 的 Code 标签页可在本地或 SSH 会话中安装插件。会话运行在远端，插件应装在远端配置目录——此句为推断。**未实测** |
| Desktop 普通聊天（非 Code 会话） | 不适用 | 不进入项目目录，不加载研发链路 |
| 云端会话（claude.ai/code 等） | 不可用 | **官方文档**：云会话不加载本机用户级安装的插件 |

## 安装（Desktop 本地 Code 会话，待验证）

按 INSTALL-WINDOWS.md 用安装器装到用户级配置目录（skills-dir 方式）：

```powershell
.\install.ps1 install --dry-run          # 只读预览（无需批准）
.\install.ps1 install --allow-real-global
```

或在 Desktop 的 Code 会话里：输入框旁 **+** → **Add plugins / Plugins** → 选择市场与 `aidev-os` → 选作用域（官方文档描述的路径，未实测）。

## `.claude/launch.json` 是什么（勘误）

`.claude/launch.json` 是 **Claude Desktop 的预览服务器配置**，不是“模型与启动参数的会话启动配置”。按官方文档，它的用途是：

- 记录 Claude 自动探测到的开发服务器启动方式（如 `npm run dev`、端口），可在其中自定义启动命令、端口，一个项目可配多个服务（前端 + API）；
- 供 Desktop 的预览功能启动应用；
- `autoVerify` 开关（默认开启）：Claude 改完代码后自动截图、检查错误、确认改动生效。

文件形态（官方示例）：

```json
{
  "version": "0.0.1",
  "configurations": [
    { "name": "my-app", "runtimeExecutable": "npm", "runtimeArgs": ["run", "dev"], "port": 3000 }
  ]
}
```

**对框架的意义**：它正好对应研发效率规范里的两件事——“尽早提供真实页面预览”和“真实视觉验证”。但它依赖 Desktop 的预览能力，本机没有 Desktop，无法验证，因此：

- 本次**不生成、不依赖** `.claude/launch.json`；框架技能在任何环境都按“启动命令 + 地址”的方式提供预览。
- 登记：Desktop 可用后，评估让框架在初始化项目时顺带生成 launch.json 以获得自动预览与 auto-verify（P4 视觉闭环候选，非承诺）。

## Desktop 手动验证清单（待执行）

前置：记录 Desktop 版本号；确认 Claude Code ≥ 2.1.157（Desktop 自带内核版本需另行确认）。

1. `.\install.ps1 doctor` → 已安装 aidev-os；若 Desktop 使用独立配置目录，需确认其位置（未验证）。
2. Desktop 新建本地 Code 会话，打开一个空目录。
3. 发送：**“帮我做一个客户管理系统，支持客户信息、项目进度、合同和收款管理。”** → 预期：识别新项目 → 分级（L3）与 Product 模式 → 技术选型建议 → 设计体系 → 最小交付计划；并出现 `.claude\` 敏感文件审批（正常安全行为）。
4. 发送：**“把首页标题改成客户管理中心。”** → 预期：按简单任务处理，不触发重型流程。
5. 关闭后重开该项目 → “恢复上次任务” → 预期：读 `specs/STATE.md` 给出简报。
6. 观察预览功能：若 Desktop 生成或使用 `.claude/launch.json`，记录其内容与 auto-verify 表现。
7. 任一步与预期不符 → 记录截图与文字，不自行绕过。

## 视觉验收

当前模型路由不支持图片输入（P2-T10 实测），Desktop 环境同样先走**人工验收清单**；若 Desktop 会话使用支持图片的模型或 auto-verify，可作为补充证据，但需先完成上面第 6 步的验证。
