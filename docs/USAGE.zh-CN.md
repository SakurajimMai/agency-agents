# Agency 专家团队使用手册与场景指南（USAGE.zh-CN.md）

> [English](./USAGE.md) · **简体中文**
>
> 本文档提供 **Agency 专家团队（`agency-agents` v0.1.4）** 的分步操作指南、多会话混用策略、外部渠道总调度官配置与常见问题排查。架构总览与快速安装请参阅 [`.github/README.zh-CN.md`](../.github/README.zh-CN.md)（或客户端简明说明 [`README.zh-CN.md`](../README.zh-CN.md)），内部实现与打包规范请参阅 [`docs/ARCHITECTURE.zh-CN.md`](./ARCHITECTURE.zh-CN.md)，版本变更记录请参阅 [`CHANGELOG.zh-CN.md`](../CHANGELOG.zh-CN.md)。

---

## 目录

1. [首次启用检查清单](#1-首次启用检查清单)
2. [场景一：日常普通聊天与专家模式混用](#2-场景一日常普通聊天与专家模式混用)
3. [场景二：复用本机已有管家 Bot（宿主机亲和）](#3-场景二复用本机已有管家-bot宿主机亲和)
4. [场景三：组建 NEXUS 跨部门实战团队](#4-场景三组建-nexus-跨部门实战团队)
5. [场景四：单会话自动路由开关隔离与草稿预置](#5-场景四单会话自动路由开关隔离与草稿预置)
6. [场景五：草稿匹配、消息划词、`@` 提及与可选 `@ag-director` 外部总机](#6-场景五草稿匹配消息划词-提及与可选-ag-director-外部总机)
7. [设置项调优参考](#7-设置项调优参考)
8. [常见问题与故障排查](#8-常见问题与故障排查)

---

## 1. 首次启用检查清单

1. **开启 Kettu Bot 转交开关**：
   打开 Kettu **设置（Settings）→ Agents → Bots**，确认 **Allow agent handoff（允许智能体转交 Bot）** 处于开启状态。开启后，普通会话中的智能体即可直接调用 Kettu 原生 `handoff_to_bot` 工具生成工单卡片，并在专家 Bot 完成后自动唤醒当前对话。
2. **确认输入框底部双状态栏胶囊**：
   打开任意会话窗口，输入框下方状态栏应并排显示两个胶囊按钮：
   - **`专家目录 · 284 · N Bot`（`agency-status`）**：点击即可在右侧展开 18 大部门、284 位专家目录侧边面板（`catalog-pane`）。
   - **`专家路由 · ON`（`agency-route-toggle`）**：绿色 `ON` 表示当前会话已启用自动专家分诊（默认最低置信度阈值为 `55%`）。
3. **同步本机已有领域专家 Bot（推荐）**：
   若宿主机上已配置过自定义管家 Bot，可打开左侧导航栏 **专家团队（Agency）** 主页并点击首屏主按钮 **同步宿主现有 Bot**（或按 `Cmd/Ctrl+K` 执行 `同步并关联本机已有专家 Bot`），立即刷新亲和映射计数。

---

## 2. 场景一：日常普通聊天与专家模式混用

实际使用中通常会同时打开多个会话标签页：部分会话用于日常问答、文案润色或关于工具本身的讨论，部分会话用于代码研发、数据库调优或安全审计。

### 方式 A：保持全局 `auto_handoff`（默认），按会话按需切 `OFF`
- **默认防误触机制（`v0.1.3`）**：默认保留 `autoRouteMode = "auto_handoff"` 与 `minConfidence = 55%`。
  - **短回复跳过**：输入 `好的`、`继续`、`谢谢`、`收到`、`ok`、`LGTM` 等日常确认语时，由 `isConversationalNoise` 直接放行。
  - **纯泛词与元讨论抑制**：若消息仅命中 `GENERIC_META_TOKENS` 中的通用元词汇（例如询问 *"创建一个独立的 @ag-director 总调度官 Bot 还需要这个功能吗"* 或单独输入 `Bot`、`机器人`、`插件`、`开关`、`阈值`、`更新记录`），路由器会将其置信度上限锁定在 `<= 20%` 并标记 `generic_only` 跳过，不会误派发给具体业务 Bot。
  - **明确领域需求自动派发**：输入具备明确技术栈或领域交付物信号的任务（如 *"帮我优化这个 React + Tailwind 组件的渲染性能"* 或 *"排查 PostgreSQL 慢查询和索引"*，得分通常在 `60%–98%`）时，自动附加目标专家派发指引。
- **单标签页切换为纯普通对话**：
  - 点击当前会话底部的 **`专家路由 · ON`**，状态立即切换为灰色 **`专家路由 · OFF`**。
  - 该会话进入纯 1v1 普通对话模式，其他已打开的研发会话依然保持 `ON`。
  - 即使在该 `OFF` 会话中，显式输入 `/agency <任务>`、`/agency-team <目标>` 或 `@ag-<284专家句柄>` 仍可随时按需调用专家。

### 方式 B：全局设为 `off`，仅对特定重度项目会话开启 `ON`
1. 在插件设置中将 `autoRouteMode` 设为 **`off`**，所有新建会话默认处于普通对话状态（底部显示 `专家路由 · OFF`）。
2. 在需要开启自动多专家协同的项目会话底部点击 **`专家路由 · OFF`** 切换为 **`ON`**，该会话将单独启用 `auto_handoff` 自动派发模式。

### 方式 C：使用 `auto_persona` 在当前会话原地注入专家能力
- 在插件设置中将 `autoRouteMode` 设为 **`auto_persona`**。
- 当消息得分达到 `55%` 以上时，插件不启动独立 Bot 会话，而是直接将匹配专家的完整 `ROLE.md` 规范作为附件注入当前对话，由当前智能体原地按照专家流程与质量门禁作答。

---

## 3. 场景二：复用本机已有管家 Bot（宿主机亲和）

当 `reuseExistingHostBots` 为 `true`（默认开启）时，插件按以下三级顺序解析目标 Bot：

1. **自定义绑定（`roleBindings`）**：优先使用通过绑定接口在本地存储中指定的目标 Bot。
2. **专属 `@ag-<slug>` 专家 Bot**：若本机已创建该角色同名的 `@ag-*` Bot，直接复用。
3. **宿主机已有管家 Bot 亲和映射（`hostBotAffinity`）**：按 9 大通用领域类别将 37 个高频核心专家角色自动无损关联至你本机已有的同领域管家 Bot：

| 通用亲和领域类别 | 自动关联的 Agency 专家角色（`hostBotAffinity`） |
| --- | --- |
| `frontend`（前端与交互） | `Frontend Developer`（前端开发工程师）、`UI Designer`（UI 设计师）、`UX Architect`（UX 架构师） |
| `backend`（后端与服务） | `Backend Architect`（后端架构师）、`API Platform Engineer`（API 平台工程师）、`Senior Developer`（高级开发工程师） |
| `architecture`（架构与编排） | `Software Architect`（软件架构师）、`Agents Orchestrator`（多智能体编排专家）、`Multi-Agent Systems Architect`、`Master Plan Architect`、`Senior Project Manager`（高级项目经理） |
| `testing`（测试与质量） | `Test Automation Engineer`（自动化测试工程师）、`API Tester`（API 测试专家）、`Reality Checker`（上线质量把关官）、`Evidence Collector`（视觉 QA 取证专家）、`Performance Benchmarker`（性能压测专家）、`Test Results Analyzer` |
| `code-review`（代码审查） | `Code Reviewer`（代码审查师）、`UI Finish-Gate Reviewer`、`Minimal Change Engineer` |
| `devops`（运维与部署） | `DevOps Automator`（DevOps 自动化专家）、`Infrastructure Maintainer`、`Incident Response Commander`（线上事故应急指挥官）、`Platform Engineer` |
| `product`（产品管理） | `Product Manager`（产品经理）、`Sprint Prioritizer`（迭代优先级规划师）、`Feedback Synthesizer`（用户反馈综合分析师） |
| `security`（安全合规） | `Application Security Engineer`、`Security Architect`、`Senior SecOps Engineer`、`AI-Generated Code Security Auditor`、`Penetration Tester`（渗透测试专家）、`Cloud Security Architect` |
| `database`（数据库与数据） | `Database Optimizer`（数据库调优专家）、`Database Reliability Engineer`、`GaussDB Expert Engineer`（华为 GaussDB 专家）、`Data Engineer`（数据工程师） |

> **只读无损原则**：通过亲和映射复用非 `@ag-*` 前缀的用户既有 Bot 时，插件仅向其发送 `handoff_to_bot` 工单，从不调用 `update_bot` 改动其名称、模型、头像、权限或 `ROLE.md`。若希望所有角色均创建独立的 `@ag-*` Bot，可在插件设置中关闭 `reuseExistingHostBots`。

---

## 4. 场景三：组建 NEXUS 跨部门实战团队

插件内置 4 套 NEXUS 跨部门剧本（`startup-mvp`、`enterprise-feature`、`marketing-campaign`、`incident-response`），支持预先就绪整组专家并在单轮会话中并行扇出工单。

### 步骤 1：就绪 NEXUS 团队包
- **调度中心一键部署**：打开左侧 **专家团队（Agency）** 主页，在「快捷部署与 NEXUS 实战团队包」按钮行点击对应团队包（自动复用本机已有管家 Bot，仅对缺失的核心专家新建 `@ag-*` Bot）。
- **斜杠命令部署**：
  ```text
  /agency-hire startup-mvp
  /agency-hire enterprise-feature
  /agency-hire marketing-campaign
  /agency-hire incident-response
  ```

### 步骤 2：发起跨部门并行任务

```text
/agency-team 我们要从0到1构建一个 SaaS 订阅管理 MVP：
1. 设计落地页与仪表盘交互信息架构；
2. 使用 React + Tailwind 实现前端工作台；
3. 设计 PostgreSQL 表结构与 REST API 鉴权接口；
4. 配置 GitHub Actions + Docker 自动化构建与 Playwright 冒烟测试。
```

主会话智能体调用 `agency_agents__route_task` 识别 `startup-mvp` 剧本后，将按模块边界拆解为多张无重叠职责的工单，在同一轮并行调用原生 `handoff_to_bot`，待各专家 Bot 独立执行完毕并唤醒主会话后统一核对接口契约与汇总交付。

---

## 5. 场景四：单会话自动路由开关隔离与草稿预置

可通过以下 3 个入口切换当前会话的自动路由状态：
1. **输入框底部状态栏胶囊**：直接点击 **`专家路由 · ON / OFF`**（`agency-route-toggle`）。
2. **`Cmd/Ctrl+K` 搜索动作**：执行 **`切换当前会话专家自动路由 (ON/OFF)`**。
3. **专家调度中心（`hub`）通知横幅**：从会话上下文进入调度中心时，顶部路由通知卡片提供当前会话专属切换按钮。

| 会话类型 | 状态栏显示文案 | 运行逻辑 |
| --- | --- | --- |
| **普通用户会话（`origin = "user"`）** | `专家路由 · ON` 或 `OFF` | 按 `sessionId` 独立持久化于本地存储 `sessionRouteOverrides`（LRU 保留最近 300 个会话），重启 Kettu 后自动恢复。 |
| **新建会话草稿（未发首条消息）** | `专家路由 · ON` 或 `OFF` | 发送首条消息前点击可预置该新会话的初始开关状态，同时显式锁定所有已打开旧标签页的既有图标不被覆盖；首条消息发出后自动绑定至新会话 ID，并将草稿默认值恢复为全局设置。 |
| **专家 Bot 会话（`bot_work` 或普通专家 `bot_main`）** | `专家会话 · 直连` / `DIRECT` | 自动防递归循环保护生效，用户在专家 Bot 会话内的追问直接由该专家处理，不触发二次路由。 |
| **`@ag-director` 总调度官主对话** | `专家路由 · ON` 或 `OFF` | 在 `@ag-director` 主会话中开启时，自动为其注入 `[Agency Director Routing Intelligence]` 匹配候选与就绪状态摘要。 |

---

## 6. 场景五：草稿匹配、消息划词、`@` 提及与可选 `@ag-director` 外部总机

1. **输入框工具栏 `匹配专家 Bot`（`match-specialist`）**：
   在输入框写好需求草稿（支持通过内存缓存传递最高 `12,000` 字符长文本）后点击该按钮，将打开预填好的 **派发任务给专家 Bot（`dispatch-form`）** 表单；当草稿匹配置信度达到 `minConfidence`（默认 `55%`）时自动预选最佳专家，否则默认保持「自动匹配最佳专家角色」供确认后一键直派。输入框为空时点击则直接打开右侧专家目录面板。
2. **消息或选中文本 `派发给专家 Bot`（`dispatch-message`）**：
   选中智能体回复中的某段方案或点击任意消息操作栏上的「派发给专家 Bot」，可直接将该段内容转化为独立专家 Bot 工单。
3. **输入框 `@` 专家角色菜单（`mentions: ["role"]`）**：
   输入 `@ag-` 或 `@` 加中英文领域词（如 `@前端`、`@安全`、`@小红书`、`@godot`），点选角色后可将该专家的 `ROLE.md` 规范与目标 Bot 状态附加到本条消息。
4. **可选高级功能：外部渠道总调度官 Bot（`@ag-director`）**：
   - **何时不需要**：在 Kettu 桌面端日常聊天中，底部 `专家路由 ON/OFF` 已直接完成分诊与转交，无需创建 `@ag-director`。
   - **何时推荐使用**：当你希望在**飞书、Telegram、Webhook 或定时 Routine** 中绑定单一统一入口 Bot 时，由于外部渠道入站消息与定时任务不经过桌面端 `session.beforeSend` 钩子，可在左侧 **专家团队（`hub`）** 页面展开折叠区 **「可选高级功能：外部渠道总调度官 Bot (`@ag-director`)」**（或执行 `/agency-hire ag-director`）创建 `@ag-director`。
   - **跨项目与无附件自驱能力**：创建 `@ag-director` 时会自动按 `defaultProjectGrantLevel` 授予宿主机跨项目 `{ kind: "computer", hostId: null, level }` 访问权限，且其内置 `ROLE.md` 规定在无前置路由附件时自动先调用 `agency_agents__route_task({ task, topK: 5 })` 分诊、按需 `provision_bot` 并调用 `handoff_to_bot`（省略 `mode` 以继承权限）跨项目调度各领域专家。

---

## 7. 设置项调优参考

| 使用诉求 | 推荐配置调整 |
| --- | --- |
| 仅希望非常明确的深度专业任务才触发自动转交 | 将 **`minConfidence`** 由默认 `55%` 上调至 **`65%–75%`**。 |
| 希望宽泛的技术简短提问也积极触发专家转交 | 将 **`minConfidence`** 下调至 **`40%–45%`**（`GENERIC_META_TOKENS` 纯泛词保护依然生效）。 |
| 不希望自动在侧边栏新建任何 `@ag-*` Bot，仅使用本机现有管家 Bot | 将 **`autoProvisionBots`** 设为 **`false`**（未创建 Bot 的角色将自动回退为读取 `ROLE.md` 在当前会话执行）。 |
| 希望新建专家 Bot 固定使用指定模型/智能体（如 `claude-code` 或 `codex`） | 在 **`defaultBotAgent`** 中选择目标智能体。 |
| 希望代码审查或合规审计类新建 Bot 默认仅具备只读权限 | 将 **`defaultProjectGrantLevel`** 设为 **`"read"`**（或 `"none"` 按需审批）。 |
| 不希望在项目侧边栏展示子 Bot 工作会话列表 | 将 **`showBotWorkInProjects`** 设为 **`false`**（仍可在调度中心工单台账查看进度）。 |

---

## 8. 常见问题与故障排查

### Q1：发送了一条消息，没有触发自动专家派发？
请按以下顺序核查：
1. 查看输入框底部右侧胶囊是否为 `专家路由 · OFF`（当前会话已关闭）或 `专家会话 · 直连`（当前处于某个专家 Bot 自身会话中）。
2. 检查消息是否属于日常短确认、仅包含通用元词汇（如仅讨论 `Bot`、`插件`、`功能`、`开关`、`阈值`），或领域特征较少导致得分低于 `minConfidence`（默认 `55%`）。如需强制路由，可在消息前加上 `/agency ` 或使用 `@ag-<专家句柄>`。
3. 检查插件设置中的 `autoRouteMode` 是否被设为 `off`。

### Q2：匹配到了专家角色，但当前智能体直接在原会话回答了，没有弹出 Bot 工单卡片？
属于内置 `skills/agency-router/SKILL.md` 的安全降级路径（Case D），通常由以下原因之一引起：
1. Kettu 宿主设置 **Settings → Agents → Bots → Allow agent handoff** 处于关闭状态，当前会话未开放 `handoff_to_bot` 工具。
2. 插件 `autoRouteMode` 当前设为 `auto_persona`（角色原地注入）或 `suggest_only`（仅静默推荐）。
3. 插件关闭了 `autoProvisionBots = false`，且命中的细分专家在本机尚无已创建的 Bot。
4. 当前处于子智能体（Subagent）或工作流步骤会话中。

### Q3：为什么在问题中提到 `@ag-director` 没有触发专家自动转交？
`@ag-director` 是可选的总调度官入口 Bot，而非 284 位垂直领域执行专家之一。`v0.1.3` 专门修复了未解析 `@ag-*` 句柄的降级穿透问题：在普通对话中讨论 `@ag-director` 不会将置信度阈值误降至 `10%`，也不会误触发其他 Bot。若要创建总调度官，请在调度中心展开折叠高级面板或运行 `/agency-hire ag-director`。

### Q4：插件是否会将聊天文本发送到外部服务器进行意图分类？
不会。插件在 `plugin.json` 中未申请任何 `network` 权限，QuickJS 沙箱也不具备外部网络访问能力；284 位专家的中英文词表索引、打分逻辑与可读 `ROLE.md` 均完整内置于本地 `sh.kettu/main.js` 内存中离线执行。
