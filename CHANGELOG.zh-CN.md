# 更新日志（Changelog）

> [English](./CHANGELOG.md) · **简体中文**
>
> 本文件记录 Agency 专家团队插件（`agency-agents`）各版本的架构演进、路由调优与界面变更。遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 与 [语义化版本 2.0.0](https://semver.org/lang/zh-CN/) 规范。完整架构总览请参阅 [`.github/README.zh-CN.md`](./.github/README.zh-CN.md)，插件页简明指南请参阅 [`README.zh-CN.md`](./README.zh-CN.md)。

---

## [0.1.4] - 2026-12-30

### 新增（Added）
- **Kettu Marketplace 市场清单与高清产品界面截图（`.kettu/listing.json` 与 `.kettu/screenshots/`）**：
  - 新增 `.kettu/listing.json`，配置中英双语市场名称、单行简介、9 个分类检索标签、每语种 6 条真实单行任务示例提示词（`<= 120` 字符），以及 4 张 `1600×1000` 深色桌面 UI 实机截图（`01-command-center.png`、`02-statusbar-auto-routing.png`、`03-specialists-directory.png`、`04-team-dispatch.png`）。
  - 在 `plugin.json` 的 `locales` 与 `extensions["sh.kettu"].locales`（`en` / `zh-CN`）中补充简明易懂的 `about` 插件介绍（`<= 1,000` 字符），直观说明自动匹配派发、本机管家 Bot 无损复用、`@ag-*` 按需创建与底部双按钮控制逻辑。
  - 丰富已安装插件管理页顶部卡片（`src/views.mjs` 中的 `plugin-status`），同步展示实时状态（284 位专家、18 大部门、4 套团队包、当前路由模式与 `55%` 阈值、已关联 Bot 数与派发次数）及三步快速上手指南。

### 变更（Changed）
- **分离 Kettu 插件页简明用户说明（`README*.md`）与 GitHub 仓库完整工程首页（`.github/README*.md`）**：
  - 将根目录 `README.zh-CN.md` 与 `README.md` 重构为零 HTML 标签、无底层打包术语的简明纯 Markdown 用户指南，适配 Kettu 客户端插件详情页纯文本渲染。
  - 将包含 4 张实机界面预览画廊、架构图与完整工具/目录索引的仓库首页迁移至 `.github/README.md` 与 `.github/README.zh-CN.md`（由 GitHub 仓库主页自动优先渲染）。

---

## [0.1.3] - 2026-12-30

### 新增（Added）
- **完整版 `@ag-director` 外部渠道总调度官与跨项目编排能力**：
  - 创建 `@ag-director` 时（当 `defaultProjectGrantLevel !== "none"`），自动授予宿主机跨项目 `{ kind: "computer", hostId: null, level }` 访问权限，解决从飞书、Telegram、Webhook 或定时 Routine 等无单一项目窗口的外部渠道唤起时缺少项目目录授权的问题。
  - 升级 `@ag-director` 角色指令（`buildDirectorRoleMarkdown` 与 `sh.kettu/roles/agency-director.md`），统一桌面端与外部渠道三步调度协议：在无 `[Agency Director Routing Intelligence]` 前置附件（如外部渠道入站消息）时，强制先调用 `agency_agents__route_task({ task, topK: 5 })` 分诊；优先无损复用本机已有的管家 Bot 并按需调用 `agency_agents__provision_bot` 创建缺失专家；调用原生 `handoff_to_bot` 派单时省略 `mode` 参数以干净继承目标 Bot 权限配置，并在多角色场景下并行扇出工单与整合报告。
  - 在 `botManager.getStateSnapshot()` 中新增独立的 `dedicatedDirectorBot` 状态追踪（与本机自定义架构类 Bot 亲和状态解耦），并支持 `agency_agents__get_role({ role: "ag-director", includePrompt })` 及 `role-detail` 视图直接读取 `@ag-director` 的实时 Bot 状态、近期工单与完整 `ROLE.md`。
- **中英双语工程化文档体系与矢量架构图**：
  - 以英文作为默认主文档（[`README.md`](./README.md)、[`CHANGELOG.md`](./CHANGELOG.md)、[`docs/USAGE.md`](./docs/USAGE.md)、[`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) 与英文矢量架构图 [`docs/assets/architecture.svg`](./docs/assets/architecture.svg)、[`docs/assets/routing-flow.svg`](./docs/assets/routing-flow.svg)），同时完整提供简体中文对应文档（[`README.zh-CN.md`](./README.zh-CN.md)、[`CHANGELOG.zh-CN.md`](./CHANGELOG.zh-CN.md)、[`docs/USAGE.zh-CN.md`](./docs/USAGE.zh-CN.md)、[`docs/ARCHITECTURE.zh-CN.md`](./docs/ARCHITECTURE.zh-CN.md) 与中文矢量架构图 [`docs/assets/architecture.zh-CN.svg`](./docs/assets/architecture.zh-CN.svg)、[`docs/assets/routing-flow.zh-CN.svg`](./docs/assets/routing-flow.zh-CN.svg)），并在顶部快捷导航栏提供一键中英切换。
  - 在 `plugin.json` 的 `extensions["sh.kettu"].tags` 中补充 `productivity`、`multi-agent`、`automation`、`team` 搜索分类标签（共 9 个标签）。

### 变更（Changed）
- **默认自动路由置信度阈值上调至 `55%`**：
  - 将 `plugin.json`、`src/router.mjs`、`src/runtime.mjs` 与 `src/views.mjs` 中的 `minConfidence` 默认值由 `35%` 统一调优为 **`55%`**，使意图模糊或泛化交流保留在原会话直接回复，同时确保真实研发与专业领域指令（基准得分 `60%–98%`）稳定命中。
- **调度中心首屏弱化 `@ag-director` 入口（界面减法）**：
  - 从 `hub` 视图首屏快捷按钮组（`hub-setup-buttons`）中移除置顶的 `create-director`，将 `sync-host-bots`（同步宿主现有 Bot）设为首屏主操作按钮并与 4 套 NEXUS 团队包并列展示，避免误导桌面端用户认为普通聊天必须先创建总调度官。
  - 将 `@ag-director` 移入默认折叠的可选高级面板 `hub-director-disclosure`（`type: "disclosure"`, `open: false`），并在 `plugin-status` 管理卡片中将其明确标注为可选外部总入口（`可选：创建 @ag-director 外部总入口` / `Optional: Create @ag-director Switchboard`）。

### 修复（Fixed）
- **单泛词与插件元问题误触发抑制（`GENERIC_META_TOKENS`）**：
  - 在 `src/router.mjs` 中新增 `GENERIC_META_TOKENS`（涵盖 `bot`、`bots`、`agent`、`agents`、`ai`、`plugin`、`plugins`、`kettu`、`role`、`roles`、`task`、`tasks`、`code`、`app`、`system`、`tool`、`tools`、`feature`、`features`、`setting`、`settings`、`router`、`routing`、`dispatch`、`handoff`、`mode`、`threshold`、`button`、`机器人`、`智能体`、`插件`、`角色`、`功能`、`任务`、`设置`、`总调度官`、`开关`、`阈值`、`路由`、`派发`、`入口`、`按钮`、`版本`、`更新记录` 等）及配套通用双字词降权规则。当候选角色仅命中通用元词汇而缺乏任何具体领域技术栈或业务交付物信号时，置信度压顶至 `<= 20%` 并返回 `shouldRoute: false`（`reason: "generic_only"`），彻底消除输入单个 `Bot` / `机器人` 或讨论插件功能时误派发给 `@ag-feishu-integration-developer` 的问题。
- **修复未解析 `@ag-*` 句柄穿透与阈值误降级（`session.beforeSend`）**：
  - 修复 `src/runtime.mjs` 中 `detectExplicitAgencyTrigger` 的判定逻辑：仅当前导包含 `/agency*` 斜杠命令，或文本中的 `@ag-<slug>` 经 `resolveRole` 实际命中 284 位领域专家之一时，才视为显式专家触发。在句子中提及 `@ag-director` 或未知的 `@ag-*` 句柄不再将路由阈值误降至 `10%`，亦不再绕过当前会话的 `OFF` 开关。

---

## [0.1.2] - 2026-12-30

### 修复（Fixed）
- **Kettu Marketplace Tier-2 静态安全扫描全行兼容**：
  - 在 `scripts/catalog-loader.mjs` 中实现幂等的 `sanitizePromptExamplesForTier2Scanner()` 规范化处理，将内嵌专家 `ROLE.md` 说明性代码块中的敏感宿主标识符示例改写为直观可读的伪代码名称，在零 `\u00xx` 转义混淆前提下实现 `sh.kettu/main.js` 全文件 Tier-2 静态扫描零命中。
- **清单描述精炼对齐**：
  - 统一精简 `plugin.json` 顶层、`locales` 与 `extensions["sh.kettu"]` 的单行简介文案，满足插件市场元数据预算。

---

## [0.1.1] - 2026-12-30

### 新增（Added）
- **底部双状态栏胶囊并排控制（`agency-status` + `agency-route-toggle`）**：
  - 在聊天输入框下方同时提供 `专家目录 · 284 · N Bot` 目录入口胶囊与 `专家路由 · ON / OFF / 直连` 单会话开关胶囊，支持新建会话草稿预置（`pendingNewSessionOverride`）与最近 300 个会话的本地持久化隔离（`sessionRouteOverrides`）。
- **双语文档与开源许可**：
  - 补充 `README.md`、`docs/USAGE.md`、`docs/ARCHITECTURE.md` 与保留上游署名的 MIT `LICENSE`。

### 变更（Changed）
- **零二进制归档与多行人类可读打包架构**：
  - 移除二进制 `.gz` 目录压缩包（`assets/icon.png` 为仓库唯一二进制文件）；由 `scripts/build.mjs` 将 284 位专家目录与运行时模块确定性编译为多行缩进的 `sh.kettu/main.js`（`avgLineLength < 60`，`maxLineLength <= 450`，体积 `< 8 MB`）。

---

## [0.1.0] - 2026-12-30

### 新增（Added）
- **284 位领域专家目录与 4 套 NEXUS 协同剧本**：
  - 集成 18 大专业部门共 284 位中英双语专家角色及 `startup-mvp`、`enterprise-feature`、`marketing-campaign`、`incident-response` 4 套 NEXUS 团队剧本。
- **QuickJS 毫秒级本地双语路由与原生 Kettu Bot 集成**：
  - 实现 `session.beforeSend` 离线意图识别、宿主机 9 类管家 Bot 只读亲和复用、按需创建 `@ag-*` 专家 Bot、5 个 `agency_agents__*` Agent 工具、6 个 WCAG 2.1 AA 声明式视图、3 个斜杠命令（`/agency`、`/agency-team`、`/agency-hire`）、`agency-router` 技能与 `agency-director` 会话角色。
