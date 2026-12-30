# Agency Agents 使用手册与场景实战指南 (`USAGE.md` · `v0.1.1`)

本文档面向 Kettu 用户提供 **Agency Agents (`agency-agents`)** 插件的分步实战指南、多场景最佳实践与常见问题排查。

> 快速概览与安装说明请参阅根目录 [`README.md`](../README.md)；架构与二次开发说明请参阅 [`docs/ARCHITECTURE.md`](ARCHITECTURE.md)。

---

## 目录

1. [3 分钟首次启用检查清单](#1-3-分钟首次启用检查清单)
2. [场景一：日常普通聊天与专家模式混用最佳实践](#2-场景一日常普通聊天与专家模式混用最佳实践)
3. [场景二：如何复用本机已有的管家 Bot（Existing Host Bot Affinity）](#3-场景二如何复用本机已有的管家-botexisting-host-bot-affinity)
4. [场景三：如何一键组建 Startup MVP / 企业特性 / 营销战役 / 线上事故响应团队](#4-场景三如何一键组建-startup-mvp--企业特性--营销战役--线上事故响应团队)
5. [场景四：如何在某个会话临时关闭（或单独开启）自动派发](#5-场景四如何在某个会话临时关闭或单独开启自动派发)
6. [场景五：善用输入框草稿匹配、消息划词派发、`@` 提及与 `@ag-director`](#6-场景五善用输入框草稿匹配消息划词派发-提及与-ag-director)
7. [全部 7 项设置调优建议](#7-全部-7-项设置调优建议)
8. [常见问题与故障排查 (FAQ & Troubleshooting)](#8-常见问题与故障排查-faq--troubleshooting)

---

## 1. 3 分钟首次启用检查清单

1. **确认 Kettu Bot 转交总开关开启**：
   打开 Kettu **Settings（设置）→ Agents → Bots**，确认 **Allow agent handoff（允许智能体转交 Bot）** 为开启状态。开启后，普通会话中的智能体才能调用 Kettu 原生 `handoff_to_bot` 工具创建工单卡片并在 Bot 完成后自动唤醒你的会话。
2. **确认底部双状态栏胶囊按钮**：
   打开任意对话窗口，在消息输入框正下方状态栏应看到两个并排按钮：
   - **`专家目录 · 284 · N Bot` (`agency-status`)**：点击即在右侧展开 18 大部门、284 位专家角色目录面板 (`catalog-pane`)。
   - **`专家路由 · ON` (`agency-route-toggle`)**：绿色 `ON` 表示当前会话已启用专家自动意图识别。
3. **同步本机已有专家 Bot（可选但强烈推荐）**：
   如果你在 Kettu 中已经配置过 `@frontend`、`@backend`、`@dba`、`@qaengineer` 等管家 Bot，按 `Cmd/Ctrl+K` 搜索并执行 **`同步并关联本机已有专家 Bot` (`Sync Existing Host Bots` / `sync-host-bots`)**（或在左侧导航栏 **专家团队 (`Agency`)** 主页点击同步按钮），即可立即查看已自动关联的本机 Bot 数量。

---

## 2. 场景一：日常普通聊天与专家模式混用最佳实践

在实际工作中，你往往同时打开多个会话标签页：有的会话只是想和当前大模型做头脑风暴、翻译润色或闲聊问答，不需要每次都转交给独立 Bot；有的会话则希望做重度研发、代码审查、SQL 调优或跨部门交付。

### 最佳实践组合 A：全局保持 `auto_handoff`（默认），按标签页一键切 `OFF`
- **默认行为**：保留 `autoRouteMode = "auto_handoff"`、`minConfidence = 35%`。
  - 插件内置了中英文口语与短回复过滤器 (`isConversationalNoise`)：发送 `"好"`、`"好的，谢谢"`、`"继续"`、`"明白，下一步"`、`"ok"`、`"thanks"`、`"LGTM"` 等短确认时，**自动跳过路由**，零额外延迟。
  - 发送专业任务（如 *"帮我排查这段 React 组件重渲染卡顿"* 或 *"优化 PostgreSQL EXPLAIN ANALYZE 慢查询"*）且置信度 `>= 35%` 时，自动派发给对应专家 Bot。
- **临时切换为普通聊天标签页**：
  - 在需要纯粹 1v1 闲聊或讨论的会话底部点击一次 **`专家路由 · ON`**，按钮立即变为灰色 **`专家路由 · OFF`**。
  - 该会话进入纯普通对话模式，**其他已打开的研发会话仍然保持 `ON`**，互不干扰。
  - 即使在该 `OFF` 会话中，只要你显式输入 `/agency <任务>`、`/agency-team <目标>` 或 `@ag-<角色>`，依然可以随时按需召唤专家！

### 最佳实践组合 B：全局设为 `off`（默认手动），按需给重度项目会话开 `ON`
- 如果你习惯大多数对话都由当前智能体直接回答，只在特定项目会话启用多 Bot 协同：
  1. 在插件设置中将 `autoRouteMode` 设为 **`off`**。
  2. 所有新会话默认处于普通对话模式（底部显示 `专家路由 · OFF`）。
  3. 当你在某个大型项目会话中希望开启全自动专家分诊时，点击该会话底部的 **`专家路由 · OFF`** 将其切换为 **`ON`** —— 插件会自动为该会话单独激活 `auto_handoff` 模式！

### 最佳实践组合 C：不想切出新 Bot 会话，只想让当前智能体“戴上专家面具”
- 在插件设置中将 `autoRouteMode` 设为 **`auto_persona`**。
- 当你的消息匹配到某位专家（例如 `@ag-legal-document-review` 法务合同审查或 `@ag-xiaohongshu-specialist` 小红书种草专家）时，插件**不会**创建或转交独立 Bot 会话，而是直接把该专家完整的 `ROLE.md` 领域规范、工作流与交付模板注入当前会话，由当前智能体直接原地作答。

---

## 3. 场景二：如何复用本机已有的管家 Bot（Existing Host Bot Affinity）

很多深度 Kettu 用户已经在宿主机上精心配置了自己的领域管家 Bot（配有专属模型账号、记忆与仓库权限）。当 `reuseExistingHostBots` 为 `true`（默认开启）时，插件按照以下 **三级优先级** 解析目标 Bot：

1. **优先级 1 — 用户自定义角色绑定 (`roleBindings`)**：优先使用你在插件存储中显式绑定的目标 Bot。
2. **优先级 2 — 专属 `@ag-<slug>` 专家 Bot**：若本机已创建了该角色同名的 `@ag-*` Bot，直接使用它。
3. **优先级 3 — 宿主机已有管家 Bot 亲和映射 (`hostBotAffinity`)**：自动映射至本机存在的以下 **9 类核心管家句柄**（覆盖 37 个高频核心专家角色）：

| 本机已有 Bot 句柄 | 自动承接的 Agency 专家角色 (`hostBotAffinity`) |
| --- | --- |
| `@frontend` | `Frontend Developer`（前端开发工程师）、`UI Designer`（UI 设计师）、`UX Architect`（UX 架构师） |
| `@backend` | `Backend Architect`（后端架构师）、`API Platform Engineer`（API 平台工程师）、`Senior Developer`（高级开发工程师） |
| `@leader` | `Software Architect`（软件架构师）、`Agents Orchestrator`（多智能体编排专家）、`Multi-Agent Systems Architect`、`Master Plan Architect`、`Senior Project Manager`（高级项目经理） |
| `@qaengineer` | `Test Automation Engineer`（自动化测试工程师）、`API Tester`（API 测试专家）、`Reality Checker`（上线质量把关官）、`Evidence Collector`（视觉 QA 取证专家）、`Performance Benchmarker`（性能压测专家）、`Test Results Analyzer` |
| `@codereviewe` | `Code Reviewer`（代码审查官）、`UI Finish-Gate Reviewer`、`Minimal Change Engineer` |
| `@aiops` | `DevOps Automator`（DevOps 自动化专家）、`Infrastructure Maintainer`、`Incident Response Commander`（线上事故应急指挥官）、`Platform Engineer` |
| `@product-manager` | `Product Manager`（产品经理）、`Sprint Prioritizer`（迭代优先级规划师）、`Feedback Synthesizer`（用户反馈综合分析师） |
| `@security-engineer` | `Application Security Engineer`、`Security Architect`、`Senior SecOps Engineer`、`AI-Generated Code Security Auditor`（AI 生成代码安全审计师）、`Penetration Tester`（渗透测试专家）、`Cloud Security Architect` |
| `@dba` | `Database Optimizer`（数据库调优专家）、`Database Reliability Engineer`（数据库可靠性工程师）、`GaussDB Expert Engineer`（华为 GaussDB 专家）、`Data Engineer`（数据工程师） |

> [!TIP]
> **100% 只读无损安全承诺**：当任务通过亲和映射复用你的 `@frontend`、`@dba` 等非 `@ag-*` 原有 Bot 时，插件**仅向其派发 `handoff_to_bot` 工单，绝不会调用 `update_bot` 覆盖或修改你原有 Bot 的名称、头像、模型或 `ROLE.md`**！如果你希望所有角色一律新建独立的 `@ag-*` 专家 Bot，只需在设置中关闭 `reuseExistingHostBots`。

---

## 4. 场景三：如何一键组建 Startup MVP / 企业特性 / 营销战役 / 线上事故响应团队

插件内置了 **4 套 NEXUS 跨部门实战团队剧本（Playbooks）**，支持一键预置整支团队并在同一轮对话中并行派发任务。

### 步骤 1：一键就绪 NEXUS 团队包（两种方式任选）
- **可视化面板一键安装**：点击左侧导航栏 **专家团队 (`Agency`)** 打开调度中心 (`hub`)，在 **NEXUS 团队包** 区域点击对应剧本的 **创建/就绪核心团队** 按钮（会自动复用本机已有管家 Bot，仅对缺失角色新建 `@ag-*` Bot，并授予当前项目权限）。
- **斜杠命令一键安装**：在任意聊天框输入：
  ```text
  /agency-hire startup-mvp
  /agency-hire enterprise-feature
  /agency-hire marketing-campaign
  /agency-hire incident-response
  ```

### 步骤 2：发起跨部门并行协同 (`/agency-team` 或自然语言多领域指令)

**示例 1 — 初创产品从 0 到 1 (`startup-mvp`)**：
```text
/agency-team 我们要从0到1构建一个 SaaS 订阅管理 MVP：
1. 设计高转化落地页与仪表盘交互架构；
2. 用 React + Tailwind 实现前端工作台；
3. 设计 PostgreSQL 数据库表结构与 REST API 鉴权接口；
4. 配置 GitHub Actions + Docker 自动化构建与 Playwright 冒烟测试。
```
**执行效果**：当前会话智能体调用 `agency_agents__route_task` 识别出 `startup-mvp` 剧本，自动按职责边界拆解为 UX/前端、后端/数据库、DevOps、测试验收等 3–5 张无重叠工单，在同一轮并行调用 Kettu 原生 `handoff_to_bot`。每个专家 Bot 在各自独立会话中推进，完成后逐一唤醒主会话，由主会话智能体做跨模块契约核对与最终汇总。

**示例 2 — 生产环境紧急故障止血与复盘 (`incident-response`)**：
```text
/agency-team 线上生产环境 P0 故障：Kubernetes 订单服务 Pod 持续 502 重启，PostgreSQL 主从延迟飙升，需要立即排查止血、准备对外客户状态通告并输出事故复盘框架。
```
**执行效果**：自动激活 `incident-response` 应急小组（基础设施/SRE、后端/DBA、客户支持响应、高管摘要与事后验证专家）并行响应。

---

## 5. 场景四：如何在某个会话临时关闭（或单独开启）自动派发

你可以通过以下 **3 种等价入口** 随时切换当前会话的自动路由开关：

1. **底部状态栏一键点击（最快）**：点击输入框下方的 **`专家路由 · ON`**（或 **`OFF`**）胶囊按钮 (`agency-route-toggle`)。
2. **`Cmd/Ctrl+K` 快捷键**：按下 `Cmd/Ctrl+K`，输入 `切换当前会话专家自动路由` 或 `Toggle Auto-Routing for Current Session (ON/OFF)` 回车。
3. **Agency 专家调度中心 (`hub`)**：当从某个会话上下文打开调度中心时，顶部状态通知栏自带当前会话专属的 `ON / OFF` 切换按钮。

### 特殊会话状态说明

| 会话场景 | 底部状态栏显示 | 行为逻辑 |
| --- | --- | --- |
| **普通用户会话 (`origin = "user"`)** | `专家路由 · ON` 或 `OFF` | 完全受单会话开关控制；持久化存储在本地 `sessionRouteOverrides` 中，重启 Kettu 后依然保持。 |
| **新建会话草稿（尚未发第 1 条消息）** | `专家路由 · ON` 或 `OFF` | 发送首条消息前点击可**预置**该新会话的初始状态；首条消息发出后自动绑定到新会话 ID，并将未命名的草稿状态恢复为全局默认值，**绝不污染其他已打开的标签页**。 |
| **专家 Bot 执行会话 (`bot_work` 或普通专家 `bot_main`)** | `专家会话 · 直连` / `Specialist Bot · DIRECT` | 自动防循环保护已生效：你在专家 Bot 自己的会话里追问或补充细节时，直达该专家本人执行，绝不会触发二次自动路由死循环。 |
| **`@ag-director` 总调度官主会话** | 注入 `[Agency Director Routing Intelligence]` | 唯一例外：在 `@ag-director` 专属主对话中发消息时，插件会静默为其提供匹配的专家候选与本机 Bot 就绪状态，辅助总调度官精准派单。 |

---

## 6. 场景五：善用输入框草稿匹配、消息划词派发、`@` 提及与 `@ag-director`

1. **输入框 `匹配专家 Bot` 按钮 (`match-specialist`)**：
   - 当你在输入框写了一大段需求（支持长达 `12,000` 字符的完整草稿缓存传递），想先确认会匹配哪位专家再派发时，点击输入框工具栏上的 **`匹配专家 Bot` (`Match Specialist`)** 按钮。
   - 系统会弹出 **派发任务给专家 Bot (`dispatch-form`)** 表单，自动预填你的草稿，并在下拉框高亮展示匹配度最高的候选专家（同时覆盖全部 18 个部门的代表专家，支持键盘首字母快速检索），确认后一键直派 Bot！
   - 若输入框为空时点击该按钮，则直接打开右侧 **专家角色目录 (`catalog-pane`)**。
2. **历史消息或选中文本一键 `派发给专家 Bot` (`dispatch-message`)**：
   - 当智能体在主会话里给出了一份架构方案或 Bug 排查清单，你可以**直接选中其中某一段文字**（或点击整条消息的操作菜单），选择 **`派发给专家 Bot` (`Dispatch to Agency Bot`)**，将该段落直接拆成独立工单交给对应专家 Bot 落地实现。
3. **输入框 `@` 菜单精准点将 (`mentions: ["role"]`)**：
   - 输入 `@ag-` 或 `@` 加中文/英文关键词（如 `@小程序`、`@飞书`、`@gaussdb`、`@godot`、`@法务`），选中目标专家后发送，即可以 `98%–99%` 最高置信度锁定该专家。
4. **常驻总调度官 `@ag-director` / `Agency Director` 会话角色**：
   - 在 **New Session → Agent Picker → Roles** 中选择 **`Agency Director`**，或创建 `@ag-director` Bot，适合长期负责大型项目的任务拆解、多 Bot 派单与代码审查验收把关。

---

## 7. 全部 7 项设置调优建议

| 如果你的诉求是…… | 推荐调整的设置项 |
| --- | --- |
| 觉得某些泛化技术讨论太容易触发自动转交 | 将 **`minConfidence`** 从默认 `35%` 调高至 **`50%` – `65%`**（仅高确定性专业指令才自动派发）。 |
| 不希望插件自动在侧边栏新建 `@ag-*` Bot，只复用我现有的 Bot | 将 **`autoProvisionBots`** 设为 **`false`**（未创建 Bot 的细分专家会自动降级为在当前会话读取 `ROLE.md` 原地执行）。 |
| 希望新建的专家 Bot 一律使用指定的强力模型/智能体（例如 `claude-code` 或 `codex`） | 在 **`defaultBotAgent`** 中选定目标智能体。 |
| 希望做安全审计/代码评审的专家 Bot 默认只有只读权限，不能改文件 | 将 **`defaultProjectGrantLevel`** 从 `"commands"` 改为 **`"read"`**（或 `"none"` 按需审批）。 |
| 不想在项目侧边栏看到大量子 Bot 工作会话列表 | 将 **`showBotWorkInProjects`** 设为 **`false`**（仍可在左侧 `专家团队` 调度中心的工单台账查看进度）。 |

---

## 8. 常见问题与故障排查 (FAQ & Troubleshooting)

### Q1：为什么我发了一条消息，没有触发专家自动路由？
请按以下顺序快速检查：
1. **看底部状态栏右侧胶囊**：是否显示 `专家路由 · OFF`（单会话已关闭）或 `专家会话 · 直连`（当前正处于某个专家 Bot 自己的会话中）？若是 `OFF`，点击一次切回 `ON` 即可。
2. **看消息是否为简短口语或低置信度泛聊**：诸如“好的”“继续”“帮我看看”等缺乏具体领域信号的消息会被噪音过滤器或 `minConfidence`（默认 `35%`）拦截。若想强制派发，可在消息前加上 `/agency ` 或使用 `@ag-<角色>`。
3. **检查全局设置**：打开插件设置确认 `autoRouteMode` 未设为 `off`。

### Q2：匹配到了专家，为什么当前智能体直接在会话里自己回答了，没有弹出 Bot 工单卡片？
这属于 `skills/agency-router/SKILL.md` 设计的安全降级机制（Case D），通常由以下原因之一触发：
1. Kettu 宿主设置 **Settings → Agents → Bots → Allow agent handoff** 被关闭了，导致当前会话没有 `handoff_to_bot` 工具权限。
2. 当前全局 `autoRouteMode` 被设置为了 `auto_persona`（角色注入模式）或 `suggest_only`（仅推荐模式）。
3. 插件设置关闭了 `autoProvisionBots = false`，且匹配的专家在本机尚未创建对应 Bot。
4. 当前运行在子智能体（Subagent）或工作流（Workflow）子步骤中（Kettu 限制仅主会话或插件面板可直接发起 Bot 转交）。

### Q3：如何查看专家 Bot 正在做什么，或者在它卡住等待确认时介入？
- **项目侧边栏实时查看**：默认 `showBotWorkInProjects = true`，专家 Bot 在当前项目下的工作会话会直接出现在项目侧边栏中，点击即可点开查看实时工具调用并随时插话协作。
- **调度中心工单台账**：打开左侧导航栏 **专家团队 (`Agency`)**，页面底部的 **近期专家 Bot 工单动态** 会通过 `read_bot_work` 实时聚合执行中（`执行中`）、等待确认（`等待用户确认`）与已完成（`已完成`）的工单。

### Q4：插件会不会把我的聊天内容发到外部云端做意图分类？
**绝对不会。** 插件在 `plugin.json` 中**没有申请任何 `network` 权限**，QuickJS 沙箱中完全没有网络访问能力，且仓库内不含任何不透明的二进制程序或压缩归档（284 位专家的中英文倒排索引、打分算法与多行可读 `ROLE.md` 规范 100% 透明内置在本地 `sh.kettu/main.js` 内存中离线运行）。
