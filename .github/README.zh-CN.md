<div align="center">

<p><img src="../assets/icon.png" width="128" alt="Agency 专家团队"></p>

# Agency 专家团队（agency-agents）

<p><b>把 18 大部门、284 位领域专家角色与 4 套 NEXUS 团队剧本带进 Kettu，实现毫秒级本地意图路由与原生 Bot 协同派发。</b></p>

<p>
  <a href="../CHANGELOG.zh-CN.md"><img src="https://img.shields.io/badge/version-0.1.4-ff7b29?style=flat-square&labelColor=27272a" alt="version 0.1.4"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525b?style=flat-square&labelColor=27272a" alt="MIT License"></a>
  <a href="../plugin.json"><img src="https://img.shields.io/badge/Kettu-%3E%3D0.1.105%20%C2%B7%20Tier%202%20plugin-52525b?style=flat-square&labelColor=27272a" alt="Kettu >=0.1.105 · Tier 2 plugin"></a>
  <a href="#路由与派发机制"><img src="https://img.shields.io/badge/specialists-284%20roles%20%C2%B7%2018%20divisions-52525b?style=flat-square&labelColor=27272a" alt="284 roles · 18 divisions"></a>
</p>

<p>
  <a href="#界面预览与交互说明"><b>界面预览</b></a> &nbsp;·&nbsp;
  <a href="#架构总览"><b>架构</b></a> &nbsp;·&nbsp;
  <a href="#功能一览"><b>功能</b></a> &nbsp;·&nbsp;
  <a href="#路由与派发机制"><b>路由</b></a> &nbsp;·&nbsp;
  <a href="#安装与快速开始"><b>安装</b></a> &nbsp;·&nbsp;
  <a href="#使用与工具接入"><b>接入</b></a> &nbsp;·&nbsp;
  <a href="#面板与设置"><b>设置</b></a> &nbsp;·&nbsp;
  <a href="#开发与测试"><b>开发</b></a> &nbsp;·&nbsp;
  <a href="#参考与致谢--开源协议引用"><b>致谢</b></a> &nbsp;|&nbsp;
  <a href="./README.md"><b>English</b></a>
</p>

</div>

---

**Agency 专家团队（`agency-agents`）** 是运行在 Kettu QuickJS WebAssembly 沙箱内的本地双语专家意图路由与 Bot 编排插件。插件将 18 个专业部门的 284 位领域专家角色与 4 套 NEXUS 跨职能协同剧本打包为可读的多行本地目录，在消息发送前以低于 `5 ms` 的耗时完成离线意图分诊，优先无损复用宿主机已有管家 Bot，按需创建缺失的 `@ag-*` 专家 Bot，并通过 Kettu 原生 `handoff_to_bot` 完成独立工单执行与主会话汇总交付。

- **六视图双胶囊**：提供左侧专家调度中心、右侧 18 部门目录面板、专家档案页、派发表单、快捷配置页与会话内工具卡片，并在输入框底部并排提供「专家目录」与「单会话路由 ON/OFF」双状态栏胶囊。
- **纯本地沙箱与防误触**：未声明任何 `network` 权限，全部词表二分索引、单泛词抑制（`GENERIC_META_TOKENS`）与 `55%` 默认置信度门禁均在本机内存离线运行，日常寒暄与插件元问题自动放行。
- **无损亲和与多渠道扩展**：优先无损复用你本机已有的管家 Bot（只读关联不改写原配置），同时提供可选的 `@ag-director` 外部渠道总调度官 Bot，统一承接飞书、Telegram、Webhook 与定时 Routine 的跨项目任务编排。

## 目录

- [界面预览与交互说明](#界面预览与交互说明)
- [架构总览](#架构总览)
- [功能一览](#功能一览)
- [路由与派发机制](#路由与派发机制)
- [安装与快速开始](#安装与快速开始)
- [使用与工具接入](#使用与工具接入)
- [面板与设置](#面板与设置)
- [目录结构](#目录结构)
- [开发与测试](#开发与测试)
- [安全与隐私](#安全与隐私)
- [参考与致谢 / 开源协议引用](#参考与致谢--开源协议引用)

---

## 界面预览与交互说明

| 1. Agency 专家调度中心总控台（`hub`） | 2. 会话自动路由与底部双按钮开关（`session.beforeSend`） |
| :---: | :---: |
| ![Agency 专家调度中心](../.kettu/screenshots/01-command-center.png) | ![会话自动路由与底部双按钮开关](../.kettu/screenshots/02-statusbar-auto-routing.png) |
| 总览 284 位专家、18 大部门、4 套 NEXUS 团队包、在线路由测试派发表单与 `read_bot_work` 实时工单台账。 | 发送研发需求自动路由至 `@ag-database-optimizer`（`95%` 匹配），底部并排提供 `专家目录 · 284` 与单会话 `专家路由 · ON / OFF` 一键切换胶囊。 |
| **3. 18 大部门专家目录侧栏与角色档案（`catalog-pane` & `role-detail`）** | **4. 跨部门多 Bot 并行协同与快速派发（`/agency-team` & `dispatch-form`）** |
| ![18 大部门专家目录与角色档案](../.kettu/screenshots/03-specialists-directory.png) | ![跨部门多 Bot 并行协同与派发弹窗](../.kettu/screenshots/04-team-dispatch.png) |
| 输入框 `@ag-` 即时补全菜单、完整 `ROLE.md` 规范预览，以及侧边栏 `已关联` / `已就绪` / `按需创建` 无障碍状态徽标。 | `/agency-team` 自动拆解 `@ag-frontend-developer`、`@ag-backend-architect`、`@ag-database-optimizer`、`@ag-api-tester` 并行工作树执行，配合覆盖全部 18 部门的快速派发表单。 |

---

## 架构总览

<p align="center"><img src="../docs/assets/architecture.zh-CN.svg" alt="Agency 专家团队分层架构总览" width="100%"></p>

```mermaid
flowchart LR
    subgraph Entry["1. 入口与会话触发"]
        Chat["普通会话输入 (session.beforeSend)"]
        Cmd["斜杠命令 (/agency · /agency-team · /agency-hire)"]
        Mention["输入框 @ag-* 提及与 Cmd/Ctrl+K 搜索"]
        Views["6 大声明式视图 + 底部双状态栏胶囊"]
        Ext["外部渠道可选总机 (@ag-director)"]
    end

    subgraph Core["2. QuickJS Tier 2 沙箱路由与编排核心"]
        Gate["防循环守卫 + 三级单会话开关"]
        Guard["短回复过滤 + GENERIC_META_TOKENS 泛词抑制"]
        Scorer["六维双语离线打分 (默认阈值 55%)"]
        Catalog["三级懒加载可读目录 (284 专家 · 4 NEXUS 包)"]
        Resolver["三级目标 Bot 解析器 + 5 个 MCP 工具"]
    end

    subgraph Exec["3. 目标 Bot 执行与汇总交付"]
        HostBots["本机已有管家 Bot (只读无损复用)"]
        AgBots["按需创建专属 @ag-* 专家 Bot (含项目目录授权)"]
        Handoff["Kettu 原生 handoff_to_bot 并行工单"]
        Wakeup["独立会话交付 → 自动唤醒主会话整合报告"]
    end

    Chat --> Gate --> Guard --> Scorer
    Cmd --> Scorer
    Mention --> Catalog
    Views --> Resolver
    Ext --> Resolver
    Scorer --> Catalog --> Resolver
    Resolver --> HostBots --> Handoff
    Resolver --> AgBots --> Handoff
    Handoff --> Wakeup
```

> **分层与执行边界**：`sh.kettu/main.js` 运行于无 Node.js、无 DOM、无网络权限的 QuickJS Wasm 沙箱。为满足 `session.beforeSend` 含冷启动在内的 `500 ms` 硬时限，构建脚本将 284 位专家拆分为三级按需解析结构：Tier 1 仅加载轻量路由头与预排序整数二分索引（冷启动耗时约 `65–95 ms`，热态单次路由低于 `2 ms`）；Tier 2 在打开视图或检索时按需合并双语简介与标签；Tier 3 仅在创建 Bot 或查看角色详情时解析完整 `ROLE.md` 正文。详细设计见 [`docs/ARCHITECTURE.zh-CN.md`](../docs/ARCHITECTURE.zh-CN.md)，场景操作指南见 [`docs/USAGE.zh-CN.md`](../docs/USAGE.zh-CN.md)。

---

## 功能一览

| 模块 | 能力 |
| --- | --- |
| **专家角色与团队库** | 内置 18 大专业部门共 **284 位专家角色**，以及 `startup-mvp`、`enterprise-feature`、`marketing-campaign`、`incident-response` **4 套 NEXUS 跨职能剧本**，均配备中英双语名称、简介、触发词与 `ROLE.md` 执行规范。 |
| **离线双语路由与防误触** | 支持中英文及技术栈混排意图识别；内置短寒暄过滤、`GENERIC_META_TOKENS` 纯通用泛词压顶（`<= 20%`）、未解析 `@ag-*` 防降级保护及 **`55%` 默认置信度阈值**。 |
| **宿主机管家 Bot 亲和** | 开启 `reuseExistingHostBots`（默认）时，按 9 大通用领域类别（前端、后端、数据库、测试、代码审查、运维、产品、安全、架构）自动识别并优先无损复用本机已有的管家 Bot，只读关联不改写原配置。 |
| **按需创建与闭环派发** | 当匹配到尚未创建 Bot 的细分专家时，零确认弹窗按需创建 `@ag-<slug>` Bot（含折纸动物头像、双语描述、`ROLE.md` 与当前项目目录授权），并指引调用原生 `handoff_to_bot` 派发工单、完成后自动唤醒主会话。 |
| **底部双状态栏胶囊** | `agency-status` 一键呼出右侧 18 部门专家目录面板；`agency-route-toggle` 一键独立切换当前会话自动路由 `ON / OFF`（支持新建会话草稿预置与 300 会话 LRU 持久化，专家子会话自动显示 `直连 / DIRECT`）。 |
| **原生视图与快捷动作** | 提供 6 个 WCAG 2.1 AA 合规声明式视图、7 个 UI 插槽（含输入框草稿匹配按钮与消息划词派发动作）、1 个 `@` 专家提及源与 5 项 `Cmd/Ctrl+K` 全局搜索动作。 |
| **可选外部渠道总调度官** | 在调度中心折叠高级区提供可选的 `@ag-director` 总调度官 Bot，自动配置宿主机跨项目 `computer` 访问权限，可在飞书、Telegram、Webhook 与定时 Routine 无前置钩子场景下主动调用 `route_task` 分诊并编排多 Bot 协作。 |

---

## 路由与派发机制

<p align="center"><img src="../docs/assets/routing-flow.zh-CN.svg" alt="消息分诊、防误触过滤与三级目标 Bot 派发流水线" width="100%"></p>

### 路由模式速查

| 模式值 (`autoRouteMode`) | 触发方式 | 会话表现与适用场景 |
| --- | --- | --- |
| `auto_handoff`（默认） | 自动满足 `>= 55%` 阈值 | 附加目标专家与 Bot 就绪状态卡片，指引当前会话智能体调用原生 `handoff_to_bot`（缺失时先调用 `provision_bot`），由独立 Bot 会话执行并在完成后唤醒当前会话。 |
| `auto_persona` | 自动满足 `>= 55%` 阈值 | 不创建或切换外部 Bot 会话，直接将匹配专家的完整 `ROLE.md` 规范作为附件注入当前对话，由当前智能体原地扮演该角色完成任务。 |
| `suggest_only` | 自动满足 `>= 55%` 阈值 | 仅附加一行静默专家推荐提示与可用 Bot 句柄，不强制发起转交，保持当前智能体直接回复。 |
| `off` | 仅显式命令 / `@` / 面板 | 全局默认关闭自动路由；仍可通过底部胶囊单独将某个项目会话切为 `ON`（自动提升为 `auto_handoff`），或随时使用 `/agency*` 与已解析的 `@ag-<284专家>` 按需触发。 |

### 防误触与单会话隔离规则

- **防递归死循环守卫**：在 `bot_work`、`subagent`、`routine`、`task` 以及普通专家 `bot_main` 会话中，`session.beforeSend` 固定返回 `undefined`，状态栏显示 `专家会话 · 直连`（`DIRECT`）；仅在专属 `@ag-director` 主对话中附带 `[Agency Director Routing Intelligence]` 辅助情报。
- **日常寒暄与单泛词抑制**：短确认词（如 `好的`、`继续`、`谢谢`、`ok`、`LGTM`）由 `isConversationalNoise` 直接放行；若消息命中的全部词项均属于 `GENERIC_META_TOKENS`（如单独讨论 `Bot`、`机器人`、`插件`、`角色`、`功能`、`总调度官`、`开关`、`阈值`、`更新记录` 等且无具体技术栈或业务交付物信号），置信度上限锁定为 `<= 20%` 并标记 `reason: "generic_only"` 不予路由。
- **严格显式触发校验**：仅前导 `/agency`、`/agency-team`、`/agency-hire` 斜杠命令，或在 284 位专家目录中成功解析的 `@ag-<specialist>` 句柄视为显式触发；在提问中提及 `@ag-director` 或未知的 `@ag-*` 标识不会降低 `55%` 置信度门禁，也不会穿透当前会话的 `OFF` 状态。

### 三级目标 Bot 解析优先级

| 优先级 | 来源标识 (`source`) | 解析逻辑与权限策略 |
| :---: | --- | --- |
| **1** | `binding`（用户自定义绑定） | 优先读取插件本地存储 `roleBindings` 中用户显式指定的目标 Bot 句柄或 ID。 |
| **2** | `agency`（专属 `@ag-*` Bot） | 若本机已存在对应专家句柄的 `@ag-<slug>` Bot，直接复用该专属专家 Bot。 |
| **3** | `affinity`（宿主机已有管家 Bot） | 当 `reuseExistingHostBots = true` 时，按 9 大通用领域类别自动关联本机已有的同领域管家 Bot；若不存在且 `autoProvisionBots = true`，则按 `defaultProjectGrantLevel` 授予当前项目目录权限并按需新建 `@ag-<slug>`。 |

### 4 套 NEXUS 实战团队剧本

| 剧本标识 (`slug`) | 名称 | 协同层级 | 核心编制 | 典型适用场景 |
| --- | --- | --- | --- | --- |
| `startup-mvp` | 初创产品 MVP 敏捷构建（Startup MVP Build） | `NEXUS-Sprint` | 9 核心 + 9 扩展 | 从 0 到 1 交付可用线上产品，串联需求排期、UX、前后端、数据库、CI/CD 与验收门禁。 |
| `enterprise-feature` | 企业级特性研发交付（Enterprise Feature） | `NEXUS-Sprint` | 15 核心 + 7 门禁 | 既有大型系统新增业务模块，涵盖架构评审、安全审计、法务合规与性能基准压测。 |
| `marketing-campaign` | 多渠道整合营销战役（Marketing Campaign） | `NEXUS-Sprint` | 5 核心 + 9 渠道 | 跨小红书、抖音、公众号、知乎与私域社群的品牌内容种草、投放优化与转化归因。 |
| `incident-response` | 线上故障应急响应与复盘（Incident Response） | `NEXUS-Micro` | 6 应急 + 4 复盘 | 生产环境 Sev1/P0 故障快速定位止血、数据库与容器恢复、客户通告及事后无指责复盘。 |

### 18 大专业部门总览（284 位专家）

| 部门标识 (`division`) | 部门名称 | 专家数 | 代表性专家角色 |
| --- | --- | :---: | --- |
| `engineering` | 工程研发（Engineering） | 67 | 前端开发、后端架构、代码审查、DevOps 自动化、数据库调优/GaussDB、系统架构、微信小程序、飞书集成 |
| `specialized` | 专项专家（Specialized） | 59 | 多智能体编排、MCP 构建器、RAG 管道工程师、LSP/索引工程师、法务合同审查、求职简历精修、会议纪要、文档生成 |
| `marketing` | 市场增长（Marketing） | 37 | 小红书种草专家、抖音策略师、微信公众号运营、知乎/B站/快手/微博策略师、企微私域运营、国内/跨境电商、SEO 与增长黑客 |
| `game-development` | 游戏开发（Game Development） | 21 | Unity 架构师、Unreal 世界构建师、Godot 脚本工程师、Roblox 开发、技术美术、游戏数值经济设计、关卡与叙事设计 |
| `gis` | 地理信息（GIS） | 13 | Cesium 3D 场景开发、无人机实景三维建模、遥感影像分析、PostGIS 空间数据库、WebGIS 全栈与地图制图 |
| `security` | 安全合规（Security） | 12 | 应用安全、云安全架构、渗透测试、AI 生成代码安全审计、智能合约安全审计、零信任与密钥治理 |
| `design` | 设计创意（Design） | 10 | UI 设计师、UX 架构师、用户研究专家、品牌视觉守护、设计系统 Token 与视觉叙事 |
| `sales` | 销售商务（Sales） | 9 | 企业大客户销售策略、售前解决方案顾问、政务数字化售前、线索培育与成交复盘分析 |
| `testing` | 测试质量（Testing） | 9 | 自动化测试、API 测试、性能压测基准、上线质量验收、视觉 QA 取证、WCAG 无障碍审计 |
| `paid-media` | 付费投放（Paid Media） | 7 | 搜索竞价广告 (SEM)、信息流投放优化、多触点归因建模、ROAS 预算分配与程序化买量 |
| `project-management` | 项目管理（Project Management） | 7 | 高级项目经理、跨团队项目协调 (Project Shepherd)、Jira 流程治理与交付风险管控 |
| `academic` | 学术研究（Academic） | 6 | 文献综述研究、历史细节考据、统计方法咨询、学术写作润色与同行评审分析 |
| `product` | 产品管理（Product） | 6 | 产品经理、迭代优先级排期、用户反馈综合分析、行业趋势调研与商业化定价 |
| `spatial-computing` | 空间计算（Spatial Computing） | 6 | Apple visionOS 空间计算工程师、RealityKit/ARKit 交互开发、WebXR 与空间座舱体验 |
| `support` | 运营支持（Support） | 6 | 客户支持响应、高管摘要生成、工单分诊升级、知识库维护与服务质量分析 |
| `finance` | 财务金融（Finance） | 5 | 三表财务建模与 DCF 估值分析、预算追踪、SaaS 单位经济测算与税务筹划风控 |
| `healthcare` | 医疗健康（Healthcare） | 3 | 医疗信息化合规、临床编码账单审核与医疗健康内容合规 |
| `research` | 情报研究（Research） | 1 | 深度竞品调研与行业情报综合研究 |

---

## 安装与快速开始

> 系统要求：Kettu `>= 0.1.105`。建议在 Kettu **设置 → Agents → Bots** 中保持 **Allow agent handoff（允许智能体转交 Bot）** 为开启状态，以启用原生工单卡片与完成唤醒能力。

### 1. 通过 GitHub 地址或扩展市场安装

在 Kettu **扩展（Extensions / Marketplace）** 中从仓库地址安装，或在会话中调用 `install_extension`：

```json
{
  "kind": "plugin",
  "source": "https://github.com/SakurajimMai/agency-agents"
}
```

确认插件声明的 7 项本地权限（无任何外部联网权限）即可完成加载。

### 2. 本地克隆与源码构建调试

```bash
git clone https://github.com/SakurajimMai/agency-agents.git
cd agency-agents

# 修改 src/*.mjs 后重新生成可读多行沙箱入口 sh.kettu/main.js
npm run build
```

> **注意**：请勿在仓库目录直接运行裸 `npm install`。`@kettuai/plugin-api` 由 Kettu 的 `create_plugin` 直接写入本地 `node_modules/@kettuai/plugin-api/`，未发布至公共 npm 仓库；本项目所有构建与测试脚本均仅依赖 Node.js 标准库，无需额外安装第三方依赖。

在 Kettu 中加载本地目录后，修改脚本可通过 `reload_plugin` 热重载；若修改了 `plugin.json` 权限、`skills/`、`sh.kettu/commands/` 或 `sh.kettu/roles/`，请重新执行 `install_extension`。

### 3. 确认状态栏双胶囊与宿主机 Bot 关联

安装完成后，聊天输入框状态栏会出现两个胶囊按钮：
- **`专家目录 · 284 · N Bot`**：点击可在右侧展开 18 大部门专家目录面板。
- **`专家路由 · ON`**：表示当前会话已启用自动专家分诊（点击可随时对该会话独立切换 `ON / OFF`）。

若本机已配置过自定义管家 Bot，可在左侧导航栏打开 **专家团队（Agency）** 调度中心，点击首屏主按钮 **同步宿主现有 Bot** 完成扫描与关联统计。

### 4. 发送首条专业任务验证

在任意开启了 `专家路由 · ON` 的普通会话中直接发送具体领域需求：

```text
帮我优化这个 React + Tailwind 组件的渲染性能，并检查键盘无障碍焦点管理
```

插件将在 `5 ms` 内匹配 `ag-frontend-developer`（优先无损复用本机已有的管家 Bot，缺失时按需创建 `@ag-frontend-developer`），通过非破坏性附件卡片指引当前智能体发起 `handoff_to_bot` 工单，并在专家 Bot 完成后自动唤醒当前会话呈现修改摘要。

---

## 使用与工具接入

### 斜杠命令（Slash Commands）

无论当前会话底部路由开关处于 `ON` 还是 `OFF`，均可通过以下 3 个斜杠命令显式调用：

| 命令 | 参数语法 | 行为说明 |
| --- | --- | --- |
| `/agency` | `/agency <task>` | 将单条中英文任务路由并派发给最匹配的 1 位领域专家 Bot。 |
| `/agency-team` | `/agency-team <goal>` | 按职责边界将跨领域复杂目标拆解为 2–5 位互补专家，在同一轮并行发起 `handoff_to_bot` 工单并汇总结果。 |
| `/agency-hire` | `/agency-hire <specialist>` | 按角色 ID、句柄、部门名或 NEXUS 剧本名（如 `frontend-developer`、`security`、`startup-mvp`、`ag-director`）检索并在本机就绪对应 Bot。 |

### `@` 提及与 `Cmd/Ctrl+K` 全局快捷动作

- **输入框 `@` 专家提及（`mentions: ["role"]`）**：在聊天输入框输入 `@ag-` 或 `@前端`、`@安全`、`@小红书`、`@gaussdb` 等关键词，点选专家即可将其 `ROLE.md` 规范与目标 Bot 指引附加至本轮消息（严格控制在 `16,000` 字符上限内）。
- **全局搜索源（`agency-search`）**：在 `Cmd/Ctrl+K` 搜索框直接检索 284 位专家角色，回车打开专家详情档案。
- **5 项全局命令面板动作（`actions`）**：
  - `open-hub`：打开 Agency 专家调度中心主页。
  - `open-pane`：在当前会话右侧打开专家角色目录侧边面板。
  - `sync-host-bots`：扫描并关联本机已有领域专家 Bot。
  - `toggle-session-routing`：单独切换当前活跃会话的自动路由开关（`ON / OFF`）。
  - `create-director-bot`：按需创建或同步可选的 `@ag-director` 外部渠道总调度官 Bot。

### 5 个 Agent MCP 工具契约（`agency_agents__*`）

所有工具均严格采用 Kettu 插件规范要求的扁平标量参数 Schema（无嵌套对象或数组参数），配合内置 `skills/agency-router/SKILL.md` 供工作区智能体自动调用：

| 工具全名 | 扁平标量参数 (`inputSchema`) | 返回数据与用途 |
| --- | --- | --- |
| `agency_agents__route_task` | `task` (必填), `division?`, `topK?` (1..10) | 在 284 位专家中进行离线双语打分，返回 Top-K 候选角色、置信度、命中信号、本机目标 Bot 就绪状态及多角色团队拆解方案。 |
| `agency_agents__provision_bot` | `role` (必填), `agent?`, `grantProject?`, `forceUpdate?` | 确保目标专家（含 `ag-director`）的 Kettu Bot 就绪：优先只读复用已关联宿主机 Bot，缺失时即时创建 `@ag-*` Bot 并按配置授予目录或跨项目 `computer` 权限。 |
| `agency_agents__dispatch_bot` | `task` (必填), `role?`, `title?`, `contextSummary?`, `grantProject?`, `mode?` | 一步完成专家自动匹配（未传 `role` 时）、按需创建 Bot 与 `handoff_to_bot` 工单派发，并写入本地派发历史台账。 |
| `agency_agents__list_roles` | `division?`, `query?`, `onlyProvisioned?`, `limit?` (1..284) | 按部门、双语关键词或是否已关联活跃 Bot 过滤检索专家角色列表。 |
| `agency_agents__get_role` | `role` (必填), `includePrompt?` (默认 `true`) | 读取指定专家或 `ag-director` 的完整双语元数据、实时关联 Bot 状态、近期 `read_bot_work` 工单摘要及 `ROLE.md` 全文。 |

---

## 面板与设置

### 声明式视图与 UI 插槽

| 视图 / 插槽 ID | 类型 | 主要能力 |
| --- | --- | --- |
| `hub`（挂载于 `sidebar.page: agency-hub`） | `page` | 专家调度中心主页：展示全局与当前会话路由状态、统计概览、宿主机 Bot 同步与 4 套 NEXUS 团队包快捷部署、折叠式 `@ag-director` 高级入口、在线路由测试与派发表单、实时 Bot 工单台账（无活跃工单时自动免轮询）及 18 部门筛选表。 |
| `catalog-pane`（挂载于 `statusbar.item: agency-status`） | `list` (`pane: true`) | 会话侧边栏专家目录：按 18 个专业部门分组浏览全部 284 位专家，直观展示 `已关联`、`已就绪` 或 `按需创建` 无障碍状态徽标。 |
| `role-detail` | `detail` | 专家角色档案页：查看专家双语专长、适用场景、宿主机亲和关系、近期工单记录及完整 `ROLE.md` 指令（同样支持查看 `ag-director`），支持一键派发或填入新会话 `@handle`。 |
| `dispatch-form` | `form` | 独立派发表单：支持自动匹配或从覆盖全部 18 部门的无前导符号选项中键盘首字母检索目标专家，支持手动 `@handle` 覆盖与项目目录授权开关。 |
| `plugin-status` | `actions` (`page: true`) | 插件市场管理页快捷卡片：汇总当前路由模式、阈值、已关联 Bot 数、派发次数与三步快速上手指引，提供调度中心、侧边目录、同步宿主 Bot、初创 MVP 团队包及可选 `@ag-director` 入口。 |
| `tool-card`（挂载于 `thread.tool-card: agency-tool-card`） | `detail` | 会话线程内嵌卡片：当智能体调用 `route_task`、`provision_bot`、`dispatch_bot` 时，在对话流内实时渲染匹配专家、置信度与工单链接。 |
| `agency-route-toggle` / `match-specialist` / `dispatch-message` | `statusbar` / `composer` / `message` | 底部单会话 `ON / OFF / 直连` 路由开关、输入框草稿一键匹配派发按钮（支持通过有界内存缓存无损传递最高 `12,000` 字符长草稿）以及历史消息/划词一键派发动作。 |

**防误触调优与界面减法**：
- **默认置信度阈值调优至 `55%`**：将 `minConfidence` 默认值设为 `55%`，配合 `GENERIC_META_TOKENS` 纯泛词压顶（`<= 20%`）与未解析 `@ag-*` 句柄防降级修复，避免关于插件、开关、阈值或单泛词 `Bot` / `机器人` 的日常讨论误触发领域专家，同时保持真实研发与业务指令（`60%–98%`）正常路由。
- **弱化首屏 `@ag-director` 入口，补齐外部渠道总机能力**：桌面端普通会话已通过底部 `专家路由 ON/OFF` 实现无感分诊，无需额外创建总调度官；因此 `hub` 首屏以 `同步宿主现有 Bot` 作为首屏主动作，将 `@ag-director` 收纳进默认折叠的 `hub-director-disclosure`（`open: false`）可选高级面板，并在创建 `@ag-director` 时自动授予宿主机跨项目 `computer` 权限与无前置附件 `route_task` 分诊协议，专供飞书、Telegram、Webhook 与定时 Routine 统一接入。

### 插件设置（Kettu「插件设置 → Agency 专家团队」）

| 设置键 | 类型 | 说明 |
| --- | --- | --- |
| `autoRouteMode` | `select` | 全局默认消息自动路由模式：`auto_handoff`（默认，自动转交专家 Bot）、`auto_persona`（当前会话注入专家指令）、`suggest_only`（仅附带推荐提示）、`off`（关闭自动路由，仅显式命令/面板或单会话手动开 `ON`）。 |
| `minConfidence` | `number` | 自动路由最低置信度阈值，范围 `10%–100%`（步进 `5%`），**默认 `55%`**。低于该阈值的消息保持当前会话直接回复。 |
| `autoProvisionBots` | `boolean` | 默认 `true`。当匹配的专家在本机尚无对应 Bot 时，按需自动创建 `@ag-<slug>` 专家 Bot。 |
| `reuseExistingHostBots` | `boolean` | 默认 `true`。优先无损复用本机已有的管家 Bot，不覆盖或修改用户原有配置。 |
| `defaultBotAgent` | `agent` | 新建 `@ag-*` 专家 Bot 时默认绑定的底层智能体；留空则继承当前会话或工作区默认就绪智能体。 |
| `defaultProjectGrantLevel` | `select` | 默认 `"commands"`。新建专家 Bot 时自动授予的项目访问级别：`none`、`read`、`write`、`commands`、`full`（创建 `@ag-director` 时按该级别自动授予跨项目 `computer` 访问权限）。 |
| `showBotWorkInProjects` | `boolean` | 默认 `true`。在项目侧边栏显示专家 Bot 的工作会话，便于实时查看执行过程与插话协作。 |

### 插件权限

| 权限 | 用途 |
| --- | --- |
| `tools` | 向工作区智能体暴露 `route_task`、`provision_bot`、`dispatch_bot`、`list_roles`、`get_role` 5 个路由与编排工具。 |
| `workspace.read` | 读取本机 Bot 列表（`workspace.bots`）、智能体与项目列表，监听 `workspace.changed` 实现宿主机 Bot 亲和匹配。 |
| `sessions.summary` | 读取会话来源（`user`、`bot_main`、`bot_work` 等）与所属项目标识，执行防递归循环保护与单会话开关状态同步。 |
| `prompt.attach` | 在 `session.beforeSend` 中以非破坏性附件卡片形式注入专家派发指令，并支持输入框 `@` 专家角色提及。 |
| `projects.paths` | 获取当前会话所属项目的本地目录路径（`projectPath`），以便在新建专家 Bot 时按用户设置自动预授权项目目录。 |
| `bots.manage` | 调用 Kettu 官方 `create_bot`、`update_bot`、`get_bot`、`handoff_to_bot` 与 `read_bot_work` 工具管理 `@ag-*` Bot 与工单台账。 |
| `sessions.content` | 在 `session.beforeSend` 中读取待发送消息文本以执行本地毫秒级意图打分（配合 `prompt.attach`，不改写用户原始消息气泡）。 |

---

## 目录结构

```text
agency-agents/
├── plugin.json                      # Agent Plugins 1.1.0 清单 (extensions["sh.kettu"], v0.1.4)
├── package.json                     # 构建、类型检查与测试脚本（零运行时外部 npm 依赖）
├── jsconfig.json                    # TypeScript CommonJS + ES2022 严格类型检查配置
├── README.md                        # Kettu 插件页简明纯 Markdown 用户指南（英文）
├── README.zh-CN.md                  # Kettu 插件页简明纯 Markdown 用户指南（简体中文）
├── .github/
│   ├── README.md                    # GitHub 仓库首页完整架构与工程文档（英文）
│   └── README.zh-CN.md              # GitHub 仓库首页完整架构与工程文档（简体中文）
├── .kettu/
│   ├── listing.json                 # Kettu Marketplace 市场页元数据、示例提示词与截图清单
│   └── screenshots/                 # 4 张 1600x1000 高清深色产品实机界面截图
├── CHANGELOG.md                     # 默认英文版本更新日志 (v0.1.0 - v0.1.4)
├── CHANGELOG.zh-CN.md               # 简体中文版本演进与更新日志 (v0.1.0 - v0.1.4)
├── AGENTS.md                        # Kettu 插件开发循环与仓库约束说明
├── LICENSE                          # MIT 开源协议及上游署名声明
├── assets/
│   └── icon.png                     # 方形 PNG 插件图标
├── data/
│   └── i18n-zh-supplement.json      # 简体中文角色译名、简介与本土化领域关键词补充词典
├── docs/
│   ├── USAGE.md                     # 默认英文分场景操作手册与故障排查
│   ├── USAGE.zh-CN.md               # 简体中文分场景操作手册与单会话开关指南
│   ├── ARCHITECTURE.md              # 默认英文架构设计与维护者指南
│   ├── ARCHITECTURE.zh-CN.md        # 简体中文三级懒加载打包、双语打分模型与维护者指南
│   ├── plugin-api-spec.md           # @kettuai/plugin-api v1.1.0 接口契约与权限规范参考
│   └── assets/
│       ├── architecture.svg         # 默认英文分层架构矢量图（纯 UTF-8 XML）
│       ├── architecture.zh-CN.svg   # 简体中文分层架构矢量图（纯 UTF-8 XML）
│       ├── routing-flow.svg         # 默认英文路由门禁与三级 Bot 解析流水线矢量图
│       └── routing-flow.zh-CN.svg   # 简体中文路由防误触门禁与三级 Bot 解析流水线矢量图
├── scripts/
│   ├── catalog-loader.mjs           # 从 sh.kettu/main.js 内嵌多行目录无损加载 284 角色数据
│   ├── build.mjs                    # 零外部依赖可读打包器（生成非混淆多行 sh.kettu/main.js）
│   └── sync-upstream.mjs            # 上游 msitarzewski/agency-agents 同步与 Kettu 约束校验脚本
├── src/
│   ├── router.mjs                   # 纯 ES2022 双语意图路由器、泛词抑制与多角色拆解引擎
│   ├── bot-manager.mjs              # 宿主机 Bot 亲和、按需创建、跨项目授权与单会话开关持久化
│   ├── views.mjs                    # 6 个 WCAG 2.1 AA 声明式视图、7 个插槽、@提及与搜索动作
│   └── runtime.mjs                  # 顶层同步注册事件钩子与 5 个 Agent 工具处理器
├── sh.kettu/
│   ├── main.js                      # 单文件多行人类可读沙箱运行脚本 (< 8 MB, avgLine < 60)
│   ├── commands/
│   │   ├── agency.md                # /agency 单任务路由派发命令
│   │   ├── agency-team.md           # /agency-team 跨部门多专家并行协同命令
│   │   └── agency-hire.md           # /agency-hire 检索并创建角色 / 部门 / NEXUS 团队包命令
│   └── roles/
│       └── agency-director.md       # Agency Director 首席专家调度总监会话角色
├── skills/
│   └── agency-router/
│       └── SKILL.md                 # 向工作区智能体公开的路由附件与原生 handoff_to_bot 协同协议
└── test/
    ├── plugin.test.mjs              # 基于 @kettuai/plugin-api/testing 的端到端沙箱、无障碍与市场清单测试
    └── router.test.mjs              # 284 角色契约、双语路由准确率、防误触回归与延迟基准测试
```

---

## 开发与测试

```bash
# 1. 从内嵌多行目录与 src/*.mjs 重新编译人类可读的 sh.kettu/main.js
npm run build

# 2. 基于 @kettuai/plugin-api/index.d.ts 执行严格 TypeScript 类型检查
npm run check

# 3. 运行全量沙箱集成、防误触回归、WCAG 无障碍、市场清单与 Tier-2 静态扫描测试
node --test
```

当上游 `msitarzewski/agency-agents` 更新角色或 NEXUS 剧本时，可在临时目录拉取上游仓库后执行同步：

```bash
git clone --depth 1 https://github.com/msitarzewski/agency-agents.git /tmp/agency-agents-upstream
node scripts/sync-upstream.mjs --upstream /tmp/agency-agents-upstream
rm -rf /tmp/agency-agents-upstream
npm run build && npm run check && node --test
```

**Kettu Marketplace 构建与可读性约束**：
- 仓库内不存放 `.gz` / `.zip` 等二进制压缩包，仅包含 `assets/icon.png` 与 `.kettu/screenshots/*.png`（单张 `<= 512 KB`）PNG 图片资产；非忽略打包文件总数严格 `< 400`，总体积 `< 10 MB`。
- `sh.kettu/main.js` 保持 `< 8 MB`、非混淆多行缩进格式（`avgLineLength < 60`，`maxLineLength <= 450`），并通过 Kettu Marketplace Tier-2 全行静态扫描校验。
- 根目录 [`README.md`](../README.md) 与 [`README.zh-CN.md`](../README.zh-CN.md) 保持零 HTML 纯文本简明格式供 Kettu 客户端插件页渲染，完整 GitHub 仓库首页文档位于 `.github/README.md` 与 `.github/README.zh-CN.md`。
- 更多细节请参阅 [`docs/USAGE.zh-CN.md`](../docs/USAGE.zh-CN.md)、[`docs/ARCHITECTURE.zh-CN.md`](../docs/ARCHITECTURE.zh-CN.md) 与 [`CHANGELOG.zh-CN.md`](../CHANGELOG.zh-CN.md)。

---

## 安全与隐私

- **零外部网络请求**：`plugin.json` 未声明任何 `network` 权限，QuickJS 沙箱内亦无 `fetch` 或 Socket 接口；所有消息分词、意图打分与 Bot 解析均在本机内存离线执行，无任何云端调用或遥测上报。
- **宿主机原有 Bot 只读无损**：对非 `@ag-*` 前缀的用户既有管家 Bot，插件仅建立亲和映射并派发 `handoff_to_bot` 工单，从不调用 `update_bot` 或 `delete_bot` 修改其名称、模型、权限或 `ROLE.md`。
- **非破坏性消息附加**：使用 `prompt.attach` 而非 `prompt.rewrite`，完整保留用户原始输入气泡，不拦截或篡改用户原文。
- **最小权限与显式授权**：新建 `@ag-*` 专家 Bot 的项目目录访问级别完全受 `defaultProjectGrantLevel` 设置控制；设为 `none` 时不预授任何目录或主机权限。
- **有界本地存储**：插件本地 `storage` 仅保存自定义角色绑定（`roleBindings`）、最近 50 条工单摘要（`dispatchHistory`）、累计计数（`routerStats`）以及最近 300 个会话的开关状态（`sessionRouteOverrides`），不含任何密钥或完整会话正文。

---

## 参考与致谢 / 开源协议引用

| 项目 / 资源 | 协议 | 借鉴与参考内容 |
| --- | --- | --- |
| [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) | MIT | 上游 18 大专业部门、284 位领域专家角色设定与 4 套 NEXUS 跨职能协同工作流定义。 |
| [Kettu](https://www.kettu.sh) & `@kettuai/plugin-api` | Kettu Plugin API v1 | QuickJS WebAssembly 沙箱运行时、声明式视图系统、原生 Bot 生命周期管理与 `handoff_to_bot` 协同接口。 |
| [FJCPC-EDU/kettu-gateway](https://github.com/FJCPC-EDU/kettu-gateway) | MIT | Kettu 插件工程化文档编排结构与深色矢量架构图示规范参考。 |

### 开源协议引用

- **本项目开源协议**：**Agency Agents for Kettu（`agency-agents`）** 基于 [MIT License](../LICENSE) 发布。
- **上游专家角色库署名**：内嵌编译于 `sh.kettu/main.js` 中的专家角色提示词与 NEXUS 团队剧本改编自 Michael Sitarzewski 发起的开源项目 [The Agency (`msitarzewski/agency-agents`)](https://github.com/msitarzewski/agency-agents)（`Copyright (c) 2025 Michael Sitarzewski`，MIT License），完整版权与许可声明已一并保留于根目录 [`LICENSE`](../LICENSE) 文件中。
- **Kettu 插件生态接口**：`node_modules/@kettuai/plugin-api` 类型定义与本地沙箱测试桩由 Kettu `create_plugin` 工具生成并提供。

<p align="center"><sub>如果这个项目对你有帮助，欢迎到 <a href="https://github.com/SakurajimMai/agency-agents/issues">GitHub Issues</a> 反馈问题或提交想法。</sub></p>
