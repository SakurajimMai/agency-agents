# Agency Agents for Kettu · Agency 专家团队插件 (`v0.1.2`)

> **18 大专业部门 · 284 位领域专家 AI 角色 · 4 套 NEXUS 实战团队剧本 · `< 5 ms` 本地双语意图路由 · 原生 Kettu Bot 派发**
>
> Native [Kettu](https://www.kettu.sh) (`>= 0.1.105`) plugin aggregating **284 specialist AI roles across 18 divisions** and **4 NEXUS operational playbooks** from [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) — featuring `< 5 ms` offline Chinese/English intent routing, **Existing Host Bot Affinity**, **on-demand `@ag-*` Bot provisioning**, and native `handoff_to_bot` ticket orchestration.

[**快速安装**](#安装指南--installation) · [**路由架构**](#双层路由与派发架构--architecture) · [**双按钮开关控制**](#双层路由控制全局配置--底部双状态栏按钮) · [**5 种使用方式**](#5-种核心使用方式) · [**18 大部门与工具表**](#18-大专业部门总览284-位专家) · [**English Guide**](#english-quick-start--reference) · [**进阶使用手册**](docs/USAGE.md) · [**架构与维护指南**](docs/ARCHITECTURE.md)

---

## 核心亮点 · Highlights

- **284 位领域专家 · 18 大部门 · 4 套 NEXUS 团队剧本**
  完整收录工程研发（67）、专项专家（59）、市场增长（37）、游戏开发（21）、地理信息 GIS（13）、安全合规（12）、设计创意（10）、销售商务（9）、测试质量（9）、付费投放（7）、项目管理（7）、学术研究（6）、产品管理（6）、空间计算（6）、运营支持（6）、财务金融（5）、医疗健康（3）与情报研究（1）共 **284 位专家角色**，以及 `startup-mvp`、`enterprise-feature`、`marketing-campaign`、`incident-response` **4 套跨职能 NEXUS 协同剧本**，全部配备地道中英双语元数据与结构化 `ROLE.md` 提示词。
- **`< 5 ms` 纯本地中英双语意图路由（100% 离线，零外部网络请求）**
  在 QuickJS WebAssembly 沙箱内通过预编译词表与二分查找倒排索引实时匹配中英文技术栈、领域关键词与口语表达（热态平均 `< 2 ms`，远低于 Kettu `session.beforeSend` 的 `500 ms` 硬时限）；**未申请任何 `network` 权限，零数据外传、零第三方遥测**。自动过滤“好的”“继续”“谢谢”“LGTM”等日常短回复，绝不误触发。
- **宿主机已有管家 Bot 智能亲和复用（Existing Host Bot Affinity）**
  安装插件不会一次性往侧边栏灌入 284 个 Bot。开启 `reuseExistingHostBots`（默认开启）时，路由会自动优先复用本机已配置的领域专家 Bot（如 `@frontend`、`@backend`、`@leader`、`@qaengineer`、`@codereviewe`、`@aiops`、`@product-manager`、`@security-engineer`、`@dba`），且**绝不篡改用户原有 Bot 的配置与提示词**。
- **按需自动创建 `@ag-*` 专家 Bot + 原生 `handoff_to_bot` 闭环交付**
  当匹配到冷门细分专家（如 `@ag-visionos-spatial-engineer`、`@ag-xiaohongshu-specialist`、`@ag-gaussdb-expert-engineer`）且本机尚未创建对应 Bot 时，自动按需创建专属 `@ag-<slug>` Bot（自动配置折纸头像、中英简介、`ROLE.md` 与当前项目目录权限），并通过 Kettu 原生 `handoff_to_bot` 发起独立工单卡片，执行完毕后**自动唤醒当前会话汇总交付物**。
- **全局默认 + 单会话底部一键 `ON / OFF` 独立开关**
  输入框下方并排提供两个状态栏胶囊按钮：**`专家目录 · 284` (`agency-status`)** 一键呼出侧边专家目录面板；**`专家路由 · ON / OFF` (`agency-route-toggle`)** 一键单独开启或关闭当前会话的自动派发，多标签页之间普通闲聊与专家协同互不干扰。

---

## 安装指南 · Installation

> **系统要求**：Kettu `>= 0.1.105`；建议在 Kettu **设置 → Agents → Bots** 中保持 **Allow agent handoff（允许智能体转交 Bot）** 为开启状态。

### 方式一：通过 GitHub 仓库地址直接安装（推荐）

1. 在 Kettu 中打开 **Extensions / Marketplace（扩展 / 插件市场）**，或让当前会话智能体调用 `install_extension`：
   ```json
   {
     "kind": "plugin",
     "source": "https://github.com/SakurajimMai/agency-agents"
   }
   ```
2. 审阅并确认插件声明的 **7 项本地权限**（无任何 `network` 联网权限）。
3. 安装完成后，左侧导航栏会出现 **专家团队 (`Agency`)** 入口，聊天输入框下方状态栏会出现 **`专家目录`** 与 **`专家路由 ON`** 两个胶囊按钮。

### 方式二：本地克隆与开发调试安装

```bash
git clone https://github.com/SakurajimMai/agency-agents.git
cd agency-agents

# 如修改了 src/*.mjs，使用零外部依赖构建脚本重新打包可读的多行 sh.kettu/main.js：
npm run build
```

> [!IMPORTANT]
> **切勿在插件目录直接运行裸 `npm install`**：`@kettuai/plugin-api` 由 Kettu 的 `create_plugin` 直接注入本地 `node_modules/@kettuai/plugin-api/`，并未发布到公共 npm 仓库。`scripts/build.mjs` 仅使用 Node.js 标准库（零第三方 npm 依赖），可直接运行。

随后在 Kettu 中加载本地目录：
- 首次加载：`install_extension`（`kind: "plugin"`, `source: "/path/to/agency-agents"`）
- 修改 `src/*.mjs` 并执行 `npm run build` 后热重载：`reload_plugin`（若修改了权限、`skills/`、`sh.kettu/commands/` 或 `sh.kettu/roles/`，请重新调用 `install_extension`）。

---

## 双层路由与派发架构 · Architecture

```mermaid
flowchart TD
    UserMsg["用户发送消息 / /agency* 命令 / @ag-* 提及 / 面板派发"] --> OriginGuard{"会话来源与防循环检查"}
    OriginGuard -->|"bot_work 或普通专家 bot_main"| DirectRun["直连执行 (状态栏显示: 专家会话 · 直连 / DIRECT)"]
    OriginGuard -->|"@ag-director 总调度官会话"| DirectorIntel["注入 [Agency Director Routing Intelligence]"]
    OriginGuard -->|"普通用户会话 (origin = user)"| SessionGate{"三级路由开关判定"}

    SessionGate -->|"当前会话 OFF 且无显式 /agency 或 @ag-*"| NormalChat["保持原会话普通 1v1 对话"]
    SessionGate -->|"当前会话 ON 或含显式命令/@ag-*"| NoiseCheck{"短回复噪音过滤 & <5ms 本地双语打分"}

    NoiseCheck -->|"日常寒暄/短确认 或 得分 < minConfidence (35%)"| NormalChat
    NoiseCheck -->|"匹配 1 位专家 或 2~5 位跨部门团队"| ModeSwitch{"有效路由模式 (autoRouteMode)"}

    ModeSwitch -->|"auto_persona"| InlinePersona["当前会话直接注入专家 ROLE.md 角色指令"]
    ModeSwitch -->|"suggest_only"| QuietHint["仅附加轻量专家推荐提示，不强制转交"]
    ModeSwitch -->|"auto_handoff (默认)"| BotResolve{"三级目标 Bot 解析"}

    BotResolve -->|"1. 自定义绑定 / 2. 已有 @ag-* / 3. 宿主机亲和 (@frontend/@dba/...)"| NativeHandoff["调用 Kettu 原生 handoff_to_bot 派发工单"]
    BotResolve -->|"尚未创建对应 Bot (autoProvisionBots = true)"| Provision["调用 agency_agents__provision_bot 按需创建并授权项目目录"]
    Provision --> NativeHandoff
    NativeHandoff --> Wakeup["专家 Bot 独立会话执行 → 完成后自动唤醒主会话汇总报告"]
```

---

## 双层路由控制：全局配置 + 底部双状态栏按钮

为了让同一个工作区同时兼顾**“沉浸式普通对话”**与**“多专家自动派发”**，插件采用 **全局默认设置 + 单会话底部独立开关** 的双层控制机制。

### 1. 输入框下方双状态栏胶囊按钮 (`statusbar.item`)

| 状态栏按钮 | Slot ID | 显示文案（中文 / English） | 点击交互说明 |
| --- | --- | --- | --- |
| **胶囊 1：专家目录入口** | `agency-status` | `专家目录 · 284 · N Bot` / `Specialists · 284 · N Bots` | 随时点击即可在当前会话右侧呼出 **Agency 专家目录 (`catalog-pane`)** 侧边面板，按 18 大部门浏览、搜索、创建或一键派发。 |
| **胶囊 2：单会话路由开关** | `agency-route-toggle` | `专家路由 · ON`（绿）<br>`专家路由 · OFF`（灰）<br>`专家会话 · 直连`（蓝） | **一键切换当前会话自动路由状态**：<br>• **`ON`**：当前会话启用自动意图识别与专家派发。<br>• **`OFF`**：当前会话切换为普通对话模式（显式输入 `/agency*` 与 `@ag-*` 依然可用），**绝不影响其他已打开的会话标签页**。<br>• **`直连 / DIRECT`**：处于专家 Bot 独立执行会话内，自动防循环保护已生效。 |

**高级单会话开关特性**：
- **双向覆盖全局默认**：即使全局 `autoRouteMode` 设为 `off`，在任意会话点击底部 `专家路由` 切换为 **`ON`**，也会单独为该会话开启 `auto_handoff` 自动派发；反之全局开启时也可单独把某个闲聊会话切为 **`OFF`**。
- **新建会话草稿预置（New Session Pre-Arming）**：在尚未发送第一条消息的 **新建会话（New Session）** 输入框底部点击 `ON / OFF`，可预置该新会话首条消息的路由状态，同时保护所有已打开旧标签页不受影响，并在新会话创建后自动恢复后续新会话的全局默认值。
- **持久化记忆**：单会话开关状态按 `sessionId` 持久化保存在本地插件 `storage`（`sessionRouteOverrides`，自动维护最近 300 个会话）。

### 2. 全部 7 项插件配置 (`Settings → Agency Agents`)

| 配置项 (`key`) | 类型 | 默认值 | 可选值与作用说明 |
| --- | --- | --- | --- |
| `autoRouteMode` | `select` | `"auto_handoff"` | 全局默认消息路由模式：<br>• `auto_handoff`：自动转交匹配的专家 Bot 执行（推荐）<br>• `auto_persona`：不新建 Bot 会话，直接在当前会话注入匹配专家的 `ROLE.md` 角色指令<br>• `suggest_only`：仅静默附带匹配专家推荐提示，由当前智能体正常回复<br>• `off`：默认关闭自动路由（仅手动 `@ag-*`、`/agency*`、UI 按钮或单会话手动切为 `ON` 时触发） |
| `minConfidence` | `number` | `35` (`%`) | 自动路由最低置信度阈值（`10%` – `100%`，步进 `5%`）。普通消息得分低于该阈值时保持原会话直接回复。 |
| `autoProvisionBots` | `boolean` | `true` | 当匹配的专家角色在本机尚无对应 Bot 时，是否按需自动创建 `@ag-<slug>` 专家 Bot。 |
| `reuseExistingHostBots` | `boolean` | `true` | 优先将任务路由给本机已有的同领域专家 Bot（`@frontend`、`@backend`、`@leader`、`@qaengineer`、`@codereviewe`、`@aiops`、`@product-manager`、`@security-engineer`、`@dba`）。 |
| `defaultBotAgent` | `agent` | *(留空)* | 新建 `@ag-*` 专家 Bot 时默认绑定的底层智能体；留空则自动继承当前会话或工作区默认就绪智能体。 |
| `defaultProjectGrantLevel` | `select` | `"commands"` | 在项目内按需创建专家 Bot 时自动授予的项目目录访问权限：`none`（不预授权）、`read`（只读）、`write`（读写文件）、`commands`（读写与运行命令）、`full`（完全访问）。 |
| `showBotWorkInProjects` | `boolean` | `true` | 创建专家 Bot 时开启 `showWorkInProjects`，便于直接在项目侧边栏查看并介入专家 Bot 的工作会话。 |

---

## 5 种核心使用方式

### 1. 普通会话无感自动路由 (`session.beforeSend`)
在任意开启了 `专家路由 · ON` 的普通会话中直接用中文、英文或中英混排描述需求：
- *"帮我写一个 React 虚拟列表组件并优化 Core Web Vitals 页面性能"* → 自动匹配 **前端开发工程师 (`ag-frontend-developer`)**（若本机已有 `@frontend` 则直接派发给 `@frontend`）。
- *"优化这条 PostgreSQL 慢查询 SQL，看看 EXPLAIN ANALYZE 为什么没走索引"* → 自动匹配 **数据库优化专家 (`ag-database-optimizer` / `@dba`)**。
- *"给我写一篇小红书护肤品种草爆款图文笔记文案"* → 按需创建并派发给 **`@ag-xiaohongshu-specialist`（小红书专家）**。
- *"我们要从 0 到 1 做个 Startup MVP：React 前端 + PostgreSQL REST API + Docker K8s 部署 + 小红书增长方案"* → 自动识别跨部门多角色需求，并行派发多个专家 Bot 协同执行！

### 2. 三个斜杠命令 (`Slash Commands`)
无论当前会话自动路由开关处于 `ON` 还是 `OFF`，均可随时显式调用：
- **`/agency <task>`**：将单条中英文任务精准路由并派发给最匹配的专家 Bot。
- **`/agency-team <goal>`**：将跨领域复杂目标拆解为 **2–5 位互补专家**，并行发起 `handoff_to_bot` 工单并在主会话汇总结果。
- **`/agency-hire <specialist>`**：按角色名、句柄、部门名或 NEXUS 剧本名（如 `frontend-developer`、`security`、`startup-mvp`、`前端`、`安全`）搜索并在本机创建/就绪对应专家 Bot。

### 3. 输入框 `@` 专家提及 & `Cmd/Ctrl+K` 全局搜索
- **输入框 `@` 菜单 (`mentions: ["role"]`)**：在聊天输入框输入 `@ag-` 或 `@前端`、`@安全`、`@小红书`、`@unity` 等中英文关键词，从下拉菜单点选任意专家，即可将该专家的 `ROLE.md` 规范与派发指引附加到本条消息。
- **`Cmd/Ctrl+K` 全局搜索源 (`agency-search`)**：在全局搜索框直接检索全部 **284 位专家角色（`Agency 专家角色` / `Agency Roles`）**，回车查看完整专家档案与一键派发按钮。
- **`Cmd/Ctrl+K` 5 项全局快捷动作 (`actions`)**：
  1. `open-hub` — **打开 Agency 专家调度中心** (`Open Agency Command Center`)
  2. `open-pane` — **打开专家角色侧边面板** (`Open Agency Specialists Panel`)
  3. `toggle-session-routing` — **切换当前会话专家自动路由 (ON/OFF)** (`Toggle Auto-Routing for Current Session (ON/OFF)`)
  4. `create-director-bot` — **创建 `@ag-director` 总调度官 Bot** (`Create @ag-director Router Bot`)
  5. `sync-host-bots` — **同步并关联本机已有专家 Bot** (`Sync Existing Host Bots`)

### 4. 可视化调度中心、侧边面板与快捷派发按钮（6 大视图 + 7 个插槽）
- **左侧导航栏主页 `专家团队` (`hub` / `Agency Command Center`)**：包含全局与当前会话路由状态横幅、统计仪表盘、一键路由测试与派发表单、**4 套 NEXUS 团队包一键安装器**、18 大部门筛选目录以及实时 **Bot 工作台账 (`read_bot_work`)**。
- **会话右侧目录面板 (`catalog-pane` / `Agency Specialists`)**：点击底部 `专家目录` 胶囊或侧边栏 Plugins 标签即可在对话旁按 18 个部门浏览全部 284 位专家。
- **专家角色详情页 (`role-detail`) & 派发表单 (`dispatch-form`) & 市场快捷页 (`plugin-status`) & 会话内工具卡片 (`tool-card`)**：全套原生声明式视图（严格遵循 WCAG 2.1 AA 无障碍规范）。
- **输入框快捷按钮 `匹配专家 Bot` (`match-specialist`, `composer.action`)**：写好草稿后点击输入框工具栏按钮，自动预填草稿（支持超长文本）并推荐最佳专家供确认派发。
- **消息/划词动作 `派发给专家 Bot` (`dispatch-message`, `message.action`)**：在任意用户/智能体消息或选中文本上点击“派发给专家 Bot”，一键转交专家 Bot 处理。

### 5. 专属总调度官 `@ag-director` Bot 与 `Agency Director` 会话角色
- **创建 `@ag-director` Bot**：在调度中心或 `Cmd/Ctrl+K` 执行 `创建 @ag-director 总调度官 Bot`，即可获得常驻首席调度官 Bot；向 `@ag-director` 发送任何复杂需求时，插件会自动为其注入 `[Agency Director Routing Intelligence]` 候选专家与就绪状态列表，由它统筹多专家协作。
- **以 `Agency Director` 角色开启新会话**：新建会话时在 **Agent Picker → Roles** 中选择 **`Agency Director`** (`sh.kettu/roles/agency-director.md`)，让任意会话直接化身统筹 18 大部门的首席调度总监。

---

## 4 套 NEXUS 实战团队剧本 · NEXUS Playbooks

可在 **Agency 专家调度中心 (`hub`)** 一键安装，或通过 `/agency-hire <pack-slug>`、`/agency-team` 自动激活：

| Playbook Slug | 中文名称 / English Title | 协同模式 | 核心常驻专家数 | 适用场景 |
| --- | --- | --- | :---: | --- |
| `startup-mvp` | **初创产品 MVP 敏捷构建**<br>Startup MVP Build | `NEXUS-Sprint` | 9 位核心 + 9 位按需扩展 | 从 0 到 1 快速交付可用线上 MVP，涵盖产品排期、UX、前后端、DevOps 与上线质量门禁。 |
| `enterprise-feature` | **企业级特性研发交付**<br>Enterprise Feature Development | `NEXUS-Sprint` | 15 位核心 + 7 位合规/QA | 在既有大型系统中交付关键业务特性，内置安全、法务合规、压测基准与多方对齐门禁。 |
| `marketing-campaign` | **多渠道整合营销战役**<br>Multi-Channel Marketing Campaign | `NEXUS-Sprint` | 5 位核心 + 9 位渠道专家 | 跨社交平台发起品牌调性一致的整合推广、内容种草、增长实验与转化归因分析。 |
| `incident-response` | **线上故障应急响应与复盘**<br>Incident Response | `NEXUS-Micro` | 6 位 P0 应急 + 4 位验证复盘 | 生产环境 Sev1/P0 故障快速感知、止血恢复、客服同步、证据取证与无指责深度复盘。 |

---

## 18 大专业部门总览（284 位专家）

| 部门 Slug | 中文部门 | English Division | 专家数 | 代表性专家角色与本机亲和 Bot 示例 |
| --- | --- | --- | :---: | --- |
| `engineering` | 💻 工程研发 | Engineering | **67** | 前端开发 (`@frontend`)、后端架构 (`@backend`)、代码审查 (`@codereviewe`)、DevOps (`@aiops`)、SRE、数据库调优/GaussDB (`@dba`)、系统架构 (`@leader`)、微信小程序、飞书集成 |
| `specialized` | 🎯 专项专家 | Specialized | **59** | Agents 编排 (`@leader`)、MCP 构建器、RAG 管道工程师、LSP/索引工程师、法务合同审查、简历精修、会议纪要、文档生成 |
| `marketing` | 📢 市场增长 | Marketing | **37** | 小红书种草专家、抖音策略师、微信公众号运营、知乎/B站/快手/微博策略师、企微私域运营、国内/跨境电商、直播带货教练、SEO/增长黑客 |
| `game-development` | 🎮 游戏开发 | Game Development | **21** | Unity 架构师、Unreal 世界构建师、Godot 脚本工程师、Roblox 开发、技术美术 (TA)、游戏数值经济设计师、关卡/叙事设计 |
| `gis` | 🌍 地理信息 | GIS | **13** | Cesium 3D 场景开发、无人机实景建模、遥感影像分析、PostGIS 空间数据库、WebGIS 全栈与空间制图 |
| `security` | 🔒 安全合规 | Security | **12** | 应用安全/云安全架构/渗透测试/AI 代码安全审计 (`@security-engineer`)、智能合约安全审计、零信任与密钥卫生工程师 |
| `design` | 🎨 设计创意 | Design | **10** | UI 设计师/UX 架构师 (`@frontend`)、UX 用研专家、品牌守护官、设计系统与视觉叙事专家 |
| `sales` | 💼 销售商务 | Sales | **9** | 企业大客户销售策略、售前解决方案顾问、政务数字化售前、销售线索培育与成交复盘专家 |
| `testing` | 🧪 测试质量 | Testing | **9** | 自动化测试/API 测试/压测基准/上线验收 Reality Checker/视觉取证 (`@qaengineer`)、WCAG 无障碍审计师 |
| `paid-media` | 💰 付费投放 | Paid Media | **7** | 搜索竞价广告 (SEM)、信息流投放优化、归因建模、ROAS 预算分配与程序化广告专家 |
| `project-management` | 🎬 项目管理 | Project Management | **7** | 高级项目经理 (`@leader`)、项目牧羊人 (Project Shepherd)、Jira 流程管家、跨团队交付协调与风险控制 |
| `academic` | 📚 学术研究 | Academic | **6** | 文献综述研究员、历史考据学家、统计方法顾问、学术论文润色与同行评审专家 |
| `product` | 📊 产品管理 | Product | **6** | 产品经理/迭代优先级排期/用户反馈综合 (`@product-manager`)、趋势调研与商业化策略 |
| `spatial-computing` | 🥽 空间计算 | Spatial Computing | **6** | Apple visionOS 空间计算工程师、RealityKit/ARKit/WebXR 交互与 XR 座舱体验专家 |
| `support` | 🛟 运营支持 | Support | **6** | 客户支持响应、高管摘要生成器、工单升级分诊、知识库文档维护与服务质量运营 |
| `finance` | 💵 财务金融 | Finance | **5** | 财务三表建模与 DCF 估值分析师、预算追踪官、SaaS 单位经济模型与税务风控顾问 |
| `healthcare` | 🏥 医疗健康 | Healthcare | **3** | 医疗信息化合规、医疗编码账单专家、医疗健康营销合规顾问 |
| `research` | 🔍 情报研究 | Research | **1** | 深度竞品与行业情报综合研究员 |
| **合计 / Total** | **18 大部门** | **18 Divisions** | **284** | **覆盖研发、产品、设计、测试、安全、运维、增长、游戏、GIS、金融等全链路岗位** |

---

## 5 个 Agent MCP 工具参考 (`agency_agents__*`)

安装后工作区内所有智能体均可自动调用以下 5 个扁平标量参数工具（配合内置 `skills/agency-router/SKILL.md` 协议自动协同）：

| 工具全名 | 输入参数 (`inputSchema`) | 功能说明 |
| --- | --- | --- |
| `agency_agents__route_task` | `{ task: string, division?: string, topK?: integer (1..10) }` | 对中英文任务在 284 位专家中进行离线毫秒级打分，检测本机已关联 Bot 状态，并返回 Top-K 候选专家及跨部门多角色团队拆解方案。 |
| `agency_agents__provision_bot` | `{ role: string, agent?: string, grantProject?: boolean, forceUpdate?: boolean }` | 确保指定专家的 Kettu Bot 就绪（优先无损复用已关联的宿主机 Bot，或零弹窗即时创建 `@ag-<slug>` Bot 并授予当前项目目录权限），返回 `@handle` 与 `botId` 供紧接着调用 `handoff_to_bot`。 |
| `agency_agents__dispatch_bot` | `{ task: string, role?: string, title?: string, contextSummary?: string, grantProject?: boolean, mode?: string }` | 一步完成“自动匹配专家（如未指定 `role`）→ 按需创建 Bot → 调用 `handoff_to_bot` 派发工单”，并记录至本地派发台账。 |
| `agency_agents__list_roles` | `{ division?: string, query?: string, onlyProvisioned?: boolean, limit?: integer (1..284) }` | 按部门 `division`、中英文关键词 `query` 或是否已就绪 Bot (`onlyProvisioned`) 检索专家目录。 |
| `agency_agents__get_role` | `{ role: string, includePrompt?: boolean }` | 读取指定专家的完整元数据、已关联 Bot 详情、近期工单状态（`read_bot_work`）及完整 `ROLE.md` 提示词。 |

---

## 权限与隐私安全透明表 · Permissions & Privacy

> [!NOTE]
> **零外部网络请求承诺**：本插件**未声明任何 `network` 权限**，QuickJS 沙箱内亦不存在 `fetch` / Socket 接口。所有意图识别、关键词检索、角色匹配与 Bot 调度 **100% 在本机内存中离线完成**，绝不向任何外部服务器发送消息文本或遥测数据。

| 权限名称 (`permissions`) | 风险级别 | 具体用途与最小权限边界 |
| --- | :---: | --- |
| `tools` | `normal` | 向工作区智能体注册暴露上述 5 个 `agency_agents__*` 路由、目录与派发工具。 |
| `workspace.read` | `normal` | 读取本机活跃 Bot 列表 (`workspace.bots`)、可用智能体 (`workspace.agents`) 与项目列表 (`workspace.projects`)，实现 `< 5 ms` 宿主机已有 Bot 亲和匹配。 |
| `sessions.summary` | `normal` | 识别当前会话类型（`user` vs `bot_main` / `bot_work` / `subagent`）以阻止 Bot 递归死循环，并将会话关联到所属项目。 |
| `prompt.attach` | `caution` | 在 `session.beforeSend` 中以非破坏性附件卡片形式附加 `[Agency Auto-Router]` 调度指令（**不篡改用户原始消息气泡**），并驱动输入框 `@` 专家提及菜单。 |
| `projects.paths` | `caution` | 获取当前会话所属项目的本地目录路径 (`projectPath`)，以便在项目内新建 `@ag-*` 专家 Bot 时按用户配置的 `defaultProjectGrantLevel` 自动授予目录访问权限。 |
| `bots.manage` | `high` | 调用 Kettu 官方 Bot 工具按需创建/同步 `@ag-*` 专家 Bot (`create_bot`、`update_bot`)、派发任务 (`handoff_to_bot`) 及读取工单进度 (`read_bot_work`)。**绝不修改或删除用户原有的非 `@ag-*` Bot**。 |
| `sessions.content` | `high` | 允许 `session.beforeSend` 在消息发出前读取当前用户输入的文本以执行本地专家意图打分（配合 `prompt.attach`，无需 `prompt.rewrite` 改写用户原文）。 |

---

## English Quick Start & Reference

### Overview
**Agency Agents (`agency-agents`)** brings **284 specialist AI roles across 18 divisions** and **4 NEXUS multi-agent playbooks** (`startup-mvp`, `enterprise-feature`, `marketing-campaign`, `incident-response`) from [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) natively into [Kettu](https://www.kettu.sh).

- **`< 5 ms` Offline Bilingual Routing**: Scores English, Chinese, and mixed technical prompts locally inside Kettu's QuickJS Wasm sandbox (`< 2 ms` warm, zero `network` permissions, zero external API calls). Short conversational replies (`ok`, `thanks`, `continue`, `LGTM`, `好的`) are skipped automatically.
- **Existing Host Bot Affinity**: Automatically links and reuses pre-existing specialist Bots on your Kettu host (`@frontend`, `@backend`, `@leader`, `@qaengineer`, `@codereviewe`, `@aiops`, `@product-manager`, `@security-engineer`, `@dba`) without ever mutating their configuration.
- **Lazy On-Demand `@ag-*` Provisioning & Native `handoff_to_bot`**: Materializes niche `@ag-<slug>` Bots only when needed (complete with origami avatar, bilingual profile, `ROLE.md`, and active project folder grant) and delegates tasks via Kettu's native `handoff_to_bot` so your session wakes automatically with the Bot's final delivery report.

### Quick Install
1. **From GitHub URL in Kettu**: Install `https://github.com/SakurajimMai/agency-agents` in Kettu Extensions or via `install_extension` (`{ "kind": "plugin", "source": "https://github.com/SakurajimMai/agency-agents" }`).
2. **From Local Clone**: `git clone https://github.com/SakurajimMai/agency-agents.git`, run `npm run build` if editing `src/*.mjs` (**do NOT run bare `npm install`** — `@kettuai/plugin-api` is injected locally by Kettu's `create_plugin`), and load with `install_extension` / `reload_plugin`.

### Dual Bottom Statusbar Controls
Underneath the message composer, two statusbar pills give you instant visibility and per-session control:
1. **`Specialists · 284 · N Bots` (`agency-status`)**: Opens the 18-division **Agency Specialists (`catalog-pane`)** side panel beside your active conversation.
2. **`Agency Router · ON / OFF` (`agency-route-toggle`)**: Single-click per-session auto-routing switch (`ON` green / `OFF` neutral / `Specialist Bot · DIRECT` loop-guard inside specialist Bot sessions). Overrides global `autoRouteMode` bidirectionally for that conversation alone, persists across restarts (`sessionRouteOverrides`), and supports pre-arming **New Session** drafts before message #1.

### 5 Ways to Dispatch Specialists
1. **Type Naturally (`session.beforeSend`)**: Ask technical, product, design, QA, security, or growth tasks in regular chats when `Agency Router` is `ON`.
2. **Slash Commands**: `/agency <task>` (single specialist dispatch), `/agency-team <goal>` (2–5 specialist parallel team fan-out), `/agency-hire <specialist>` (provision role, division, or NEXUS pack).
3. **`@` Mentions & `Cmd/Ctrl+K` Search**: Type `@ag-` in the composer to attach a specialist persona, search **Agency Roles** in `Cmd/Ctrl+K`, or trigger the 5 command-palette actions (`open-hub`, `open-pane`, `toggle-session-routing`, `create-director-bot`, `sync-host-bots`).
4. **Native Views & Action Buttons**: **Agency Command Center (`hub`)** in the left sidebar, **Match Specialist (`match-specialist`)** button in the composer, and **Dispatch to Agency Bot (`dispatch-message`)** on any message or text selection.
5. **`@ag-director` Chief Router Bot & `Agency Director` Role**: Provision `@ag-director` or start a session with the **Agency Director** (`agency-director`) role to orchestrate complex multi-Bot workflows.

---

## 进阶文档与开发测试 · Further Documentation & Development

- **[`docs/USAGE.md`](docs/USAGE.md)**：详细分步实战手册（普通聊天与专家模式混用、复用已有管家 Bot、一键组建 NEXUS 团队、单会话临时开关、FAQ 与故障排查）。
- **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)**：架构设计与维护者指南（仓库结构、QuickJS 三层懒加载目录与二分查找路由索引、上游同步脚本 `scripts/sync-upstream.mjs`、WCAG 2.1 AA 视图规范与测试流程）。
- **[`docs/plugin-api-spec.md`](docs/plugin-api-spec.md)**：`@kettuai/plugin-api` v1.1.0 接口约束与插件设计规范。

```bash
npm run build   # 从多行内嵌目录 (scripts/catalog-loader.mjs) + src/*.mjs 构建可读非混淆 sh.kettu/main.js (< 8 MB)
npm run check   # 基于 jsconfig.json 与 @kettuai/plugin-api/index.d.ts 执行严格类型检查
node --test     # 运行全部 21 项零外部依赖沙箱、可读性审计与双语路由基准测试
```

---

## 致谢与开源协议 · Credits & License

- **开源协议 (License)**：[MIT License](LICENSE)
- **插件仓库 (Plugin Repository)**：[https://github.com/SakurajimMai/agency-agents](https://github.com/SakurajimMai/agency-agents)
- **上游专家角色库致谢 (Upstream Attribution)**：284 位领域专家角色定义与 4 套 NEXUS 协同剧本改编自 [Michael Sitarzewski — The Agency (`msitarzewski/agency-agents`)](https://github.com/msitarzewski/agency-agents)（MIT License）。感谢原项目社区贡献的高质量专家提示词体系！
