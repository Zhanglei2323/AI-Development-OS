# __PROJECT_NAME__｜项目档案

> AI Development OS 接入项目。本文件头部为机器可读项目档案（供 aidev-bootstrap 识别），下方为项目定制区。

## 项目档案（初始化时生成，变更需同步）

```yaml
project:
  name: __PROJECT_NAME__
  type: __PROJECT_TYPE__        # web-app / mini-program / backend / library / prototype / other
  level_hint: __PROJECT_LEVEL__ # 预估任务级别 L0-L4（初始，可变）
  stack: __PROJECT_STACK__      # 技术栈声明（现有项目如实记录；新项目待 L3 流程选定）
  framework: ai-development-os
  framework_version: __FRAMEWORK_VERSION__
  initialized_at: __DATE__
```

<!-- AIDEV:BEGIN v1 -->
## AI Development OS 接入

- 框架路径：`__FRAMEWORK_PATH__`（失效时 aidev-bootstrap 自动重定位）
- 能力入口：`aidev-bootstrap`（识别/定位/恢复）· `aidev-workflow`（L0-L4 分级/路由/状态）· `aidev-design`（设计引擎入口）
- 状态文件：`specs/STATE.md` — **每次会话开始先读此文件**
- 宪法与技术选型：按需读取 `<框架路径>/global/CLAUDE.md` 与 `<框架路径>/tech-selection.md`，勿全量加载
<!-- AIDEV:END -->

## 项目定制区（自由编辑，框架不触碰此区域以下由用户维护的内容）

- 业务背景：
- 约定与偏好：
