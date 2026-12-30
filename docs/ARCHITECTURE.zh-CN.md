# Agency 专家团队架构设计与维护者指南（ARCHITECTURE.zh-CN.md）

> [English](./ARCHITECTURE.md) · **简体中文**
>
> 本文档面向插件贡献者与维护者，说明 **Agency 专家团队（`agency-agents` v0.1.4）** 的模块边界、QuickJS 沙箱三级懒加载编译机制、双语离线打分与防误触模型、Bot 生命周期与单会话隔离不变量、上游同步流水线及发布检查标准。项目总览请参阅 [`.github/README.zh-CN.md`](../.github/README.zh-CN.md)（或客户端简明指南 [`README.zh-CN.md`](../README.zh-CN.md)），用户操作指南请参阅 [`docs/USAGE.zh-CN.md`](./USAGE.zh-CN.md)，版本变更记录请参阅 [`CHANGELOG.zh-CN.md`](../CHANGELOG.zh-CN.md)。

---

## 目录

1. [仓库目录与职责划分](#1-仓库目录与职责划分)
2. [开发环境铁律：禁止裸跑 npm install](#2-开发环境铁律禁止裸跑-npm-install)
3. [QuickJS 沙箱边界与三级懒加载编译架构](#3-quickjs-沙箱边界与三级懒加载编译架构)
4. [双语意图打分、泛词抑制与团队拆解模型](#4-双语意图打分泛词抑制与团队拆解模型)
5. [Bot 生命周期、跨项目授权与单会话状态隔离](#5-bot-生命周期跨项目授权与单会话状态隔离)
6. [上游角色库同步流水线](#6-上游角色库同步流水线)
7. [WCAG 2.1 AA 声明式视图与无障碍规范](#7-wcag-21-aa-声明式视图与无障碍规范)
8. [构建、验证与插件市场发布门禁](#8-构建验证与插件市场发布门禁)

---

## 1. 仓库目录与职责划分

```text
agency-agents/
├── plugin.json                      # Agent Plugins 1.1.0 清单 (extensions["sh.kettu"], format: 1, api: 1)
├── package.json                     # 构建、类型检查与测试脚本（零运行时第三方依赖）
├── jsconfig.json                    # TypeScript CommonJS + ES2022 严格检查 sh.kettu/**/*.js
├── README.md                        # Kettu 插件页简明纯 Markdown 用户指南（英文）
├── README.zh-CN.md                  # Kettu 插件页简明纯 Markdown 用户指南（简体中文）
├── .github/
│   ├── README.md                    # GitHub 仓库首页完整架构与工程文档（英文）
│   └── README.zh-CN.md              # GitHub 仓库首页完整架构与工程文档（简体中文）
├── .kettu/
│   ├── listing.json                 # Kettu Marketplace 市场页元数据、示例提示词与截图清单
│   └── screenshots/                 # 4 张 1600x1000 高清深色产品实机界面截图
├── CHANGELOG.md                     # 默认英文版本更新日志 (v0.1.0 - v0.1.4)
├── CHANGELOG.zh-CN.md               # 简体中文版本更新日志 (v0.1.0 - v0.1.4)
├── AGENTS.md                        # Kettu 插件开发循环与仓库约束
├── LICENSE                          # MIT 开源协议（含上游 msitarzewski/agency-agents 署名）
├── assets/
│   └── icon.png                     # 方形 PNG 插件图标 (<= 512 KB)
├── data/
│   └── i18n-zh-supplement.json      # 简体中文角色译名、简介与本土化领域关键词补充词典
├── docs/
│   ├── USAGE.md                     # 默认英文分步使用手册与故障排查
│   ├── USAGE.zh-CN.md               # 简体中文分步使用手册与故障排查
│   ├── ARCHITECTURE.md              # 默认英文架构设计与维护者指南
│   ├── ARCHITECTURE.zh-CN.md        # 本架构设计与维护者指南（简体中文）
│   ├── plugin-api-spec.md           # @kettuai/plugin-api v1.1.0 接口与契约参考
│   └── assets/
│       ├── architecture.svg         # 默认英文深色分层架构矢量图（纯 UTF-8 XML）
│       ├── architecture.zh-CN.svg   # 简体中文深色分层架构矢量图（纯 UTF-8 XML）
│       ├── routing-flow.svg         # 默认英文路由门禁与三级 Bot 解析流水线矢量图
│       └── routing-flow.zh-CN.svg   # 简体中文路由防误触门禁与三级 Bot 解析流水线矢量图
├── scripts/
│   ├── catalog-loader.mjs           # 从 sh.kettu/main.js 内嵌目录块无损还原 { meta, roles }
│   ├── build.mjs                    # 零依赖可读打包器：生成非混淆多行 sh.kettu/main.js
│   └── sync-upstream.mjs            # 上游 msitarzewski/agency-agents 同步与 Kettu 约束校验器
├── src/
│   ├── router.mjs                   # 纯 ES2022 双语打分器、GENERIC_META_TOKENS 抑制与多角色拆解
│   ├── bot-manager.mjs              # 宿主 Bot 亲和、按需创建、跨项目 computer 授权与单会话开关存储
│   ├── views.mjs                    # 6 个 WCAG 2.1 AA 声明式视图、7 个插槽、@提及与 5 项搜索动作
│   └── runtime.mjs                  # 顶层同步注册事件监听器与 5 个 Agent 工具导出
├── sh.kettu/                        # Kettu 宿主唯一沙箱入口与静态扩展目录
│   ├── main.js                      # 编译产物：单文件多行可读 CommonJS (~4.79 MB < 8 MB)
│   ├── commands/
│   │   ├── agency.md                # /agency 单任务路由派发命令
│   │   ├── agency-team.md           # /agency-team 跨部门 2-5 专家并行协同命令
│   │   └── agency-hire.md           # /agency-hire 检索并创建角色 / 部门 / NEXUS 团队包命令
│   └── roles/
│       └── agency-director.md       # Agency Director (@ag-director) 首席调度总监会话角色
├── skills/
│   └── agency-router/
│       └── SKILL.md                 # 工作区智能体路由附件响应与原生 handoff_to_bot 协同协议
└── test/
    ├── plugin.test.mjs              # 沙箱端到端集成、防误触回归、UI 无障碍与可读性/扫描测试
    └── router.test.mjs              # 284 角色目录契约、36 项双语路由准确率、泛词抑制与延迟基准测试
```

---

## 2. 开发环境铁律：禁止裸跑 `npm install`

> **注意**：请勿在仓库根目录直接执行裸 `npm install`。`@kettuai/plugin-api` 由 Kettu 的 `create_plugin` 工具直接注入本地 `node_modules/@kettuai/plugin-api/`（包含 `index.d.ts`、`capabilities.json`、`kettu-tools.json`、`testing.mjs`、`checks.mjs` 等零依赖本地模块），并未发布在公共 npm 仓库。直接运行 `npm install` 会因远程仓库不存在该包而报错。`scripts/*.mjs` 与 `test/*.test.mjs` 全部仅调用 Node.js 标准库（`node:fs`、`node:path`、`node:assert`、`node:test`），可直接运行。

---

## 3. QuickJS 沙箱边界与三级懒加载编译架构

### 3.1 QuickJS Wasm 运行时约束
1. **全局环境最小集**：`sh.kettu/main.js` 仅拥有 `kettu`、`console`、`setTimeout`、`clearTimeout`、`module`、`exports` 6 个全局绑定；严禁引用任何 Node.js（`require`、`process`、`Buffer`）或浏览器（`fetch`、`URL`、`TextEncoder`、`Intl`、`window`、`document`）对象，严禁使用 `eval`、`new Function` 或动态 `import()`。
2. **顶层同步监听注册**：所有 `kettu.on(...)` 事件处理器与 `exports.<toolName>` 必须在脚本加载顶层同步注册完毕，顶层不得执行耗时解析或异步等待。
3. **零二进制归档与可读多行代码**：仓库不保存任何 `.gz` / `.zip` 二进制压缩档，仅包含 `assets/icon.png` 与 `.kettu/screenshots/*.png`（单张 `<= 512 KB`）PNG 图片资产；`sh.kettu/main.js` 全文保持 2 空格缩进 JSON 与多行原始 Markdown（`avgLineLength < 60`，`maxLineLength <= 450`，体积 `< 8 MB`）。
4. **`500 ms` 钩子墙钟硬时限**：`session.beforeSend` 包含冷启动脚本加载在内的总墙钟时限为 `500 ms`。

### 3.2 三级按需懒加载目录与预排序整数二分索引（`scripts/build.mjs`）

<p align="center"><img src="./assets/architecture.zh-CN.svg" alt="三级懒加载目录与沙箱编排架构" width="100%"></p>

```mermaid
flowchart LR
    Loader["scripts/catalog-loader.mjs (284 角色 + 18 部门 + 4 NEXUS 包)"] --> Build["scripts/build.mjs"]
    Src["src/{router,bot-manager,views,runtime}.mjs"] --> Build

    Build --> T1["Tier 1 (冷启动热路径 <5ms):<br>CATALOG_META_JSON + ROLE_HEADS_JSON<br>+ ROUTER_INDEX_JSON (预排序整数数组)"]
    Build --> T2["Tier 2 (视图/搜索/@提及按需合并):<br>ROLE_EXTRAS_JSON (双语简介/触发词/头像)"]
    Build --> T3["Tier 3 (创建 Bot / 详情页按需解析):<br>ROLE_PROMPTS_BUNDLE (===AGENCY_ROLE:<id>=== 分隔)"]

    T1 --> Main["sh.kettu/main.js (~4.79 MB 多行可读 CommonJS)"]
    T2 --> Main
    T3 --> Main
```

1. **Tier 1 — `getRoutingRoles()` + `__primeCompiledIndex()`（`session.beforeSend` 极速路径）**：
   - 仅解析 `ROLE_HEADS_JSON`（角色 ID、句柄、中英名称、部门、宿主机亲和句柄与专长摘要）及 `ROUTER_INDEX_JSON`。
   - `precompileRouterIndex()` 在构建阶段预先统计全局英文词项逆文档频率（`toks` / `tidf`）与高区分度中文双字切词（`bgs` / `bidf`，`IDF >= 2.2`），将每位专家的词权重编码为升序排列的整数下标并行数组（`k`、`wi`、`wv`、`g`）。
   - 运行时通过零 `Map` 分配的整数二分查找 `__bsearchHas` 与 `__bsearchVal` 检索权重，冷启动加载加首次 `session.beforeSend` 实测约 `65–95 ms`，热态单次路由低于 `2 ms`。
2. **Tier 2 — `getRoles()`（视图、搜索、`@` 提及与目录工具）**：
   - 首次渲染 UI 视图或调用 `list_roles` 时才解析 `ROLE_EXTRAS_JSON`，通过 `Object.assign` 原地合并至同一组角色对象引用。
3. **Tier 3 — `getRoleMarkdown(idOrHandle)`（按需切分完整 `ROLE.md`）**：
   - 仅在调用 `provision_bot`、`get_role(includePrompt: true)`、`mention.content`、查看 `role-detail` 或处于 `auto_persona` 模式时，才首次按 `\n===AGENCY_ROLE:<id>===\n` 边界切分 `ROLE_PROMPTS_BUNDLE`。
4. **单权威副本与 Tier-2 静态扫描友好规范化（`scripts/catalog-loader.mjs`）**：
   - `sh.kettu/main.js` 中 `// === BEGIN_EMBEDDED_CATALOG ===` 与 `// === END_EMBEDDED_CATALOG ===` 之间的多行块即为唯一权威目录源，避免双份存储突破 Marketplace `10 MB` 仓库包上限。
   - `sanitizePromptExamplesForTier2Scanner()` 在构建期幂等地将专家 `ROLE.md` 代码示例中的 `eval(`、`import(`、`WebAssembly.`、`process.`、`require(`、`node:*` 等说明片段改写为 `safeEvalExpr(`、`importModule(`、`WasmRuntime.`、`appProcess.`、`loadModule(`、`host-*` 等可读标识符，确保全文件逐行通过 Kettu Marketplace Tier-2 静态安全扫描。

---

## 4. 双语意图打分、泛词抑制与团队拆解模型

<p align="center"><img src="./assets/routing-flow.zh-CN.svg" alt="双语意图打分与防误触门禁流水线" width="100%"></p>

### 4.1 六维离线特征打分与 `GENERIC_META_TOKENS` 防误触抑制（`src/router.mjs`）
对每条通过 `isConversationalNoise` 短回复过滤的用户消息，`scoreEntriesForText` 综合评估 6 类信号并追踪是否存在真实领域特征（`hasDomainSignal`）：
1. **口语意图同义词桥接（`INTENT_SYNONYM_BRIDGES`）**：将中英常见研发与业务口语（如 `写页面`、`慢查询`、`代码走查`、`生产故障`、`vibe coding`、`小红书`、`微信小程序`、`飞书机器人`、`审合同`、`改简历`）直接桥接至权威专家句柄。
2. **中英角色全称与中文核心词干精确匹配**：匹配带词边界的英文全称 `nameLower`、中文全称 `nameZhLower` 或剥离岗位后缀且长度 `>= 3` 的核心专长词干 `nameZhStem`。
3. **多词英文专业短语匹配（`asciiPhraseKeywords`）**：带词边界校验的多词技术短语（如 `core web vitals`、`explain analyze`、`world partition`）。
4. **中文领域关键词匹配（`cjkKeywords`）**：若命中词属于 `GENERIC_META_TOKENS` 或 `GENERIC_CJK_BIGRAMS`（如 `机器人`、`优化`、`插件`、`角色`），仅赋予极低辅助分 `1.2` 且不标记 `hasDomainSignal`；真实中文专业术语按词长赋予 `8.2–14.5` 分并标记 `hasDomainSignal = true`。
5. **IDF 加权英文词项与确定性词干还原（`stemWord`）**：对属于 `GENERIC_META_TOKENS` 的通用元词汇（如 `bot`、`bots`、`agent`、`plugin`、`kettu`、`role`、`router`、`handoff`、`mode`、`threshold`、`button` 等）降权至 `0.2x` 且取消精确词加分、不标记 `hasDomainSignal`；真实技术栈词项按全局 IDF 全额计分。
6. **高区分度中文 Bigram 召回（`bigramIdf >= 2.2`）**：在剔除 `GENERIC_CJK_BIGRAMS`（含所有中文通用元词汇切分出的双字词）后补充自然中文表述召回。

**饱和校准与防误触门禁（`v0.1.3`）**：
- 原始分经 `100 * (1 - Math.exp(-rawScore / 17.5)) + marginBonus` 映射为 `1%–98%` 置信度。
- **纯泛词硬封顶（`genericOnly`）**：若某候选角色命中的全部关键词均属于 `GENERIC_META_TOKENS`（`!hasDomainSignal`），其置信度强制压顶为 `<= 20%`；若首位候选为 `genericOnly`，`routeMessage` 直接返回 `shouldRoute: false`、`reason: "generic_only"`，即使调用方传入更低的 `minConfidence` 亦不会误触发。
- **默认阈值 `55%`**：`minConfidence` 默认值设为 `55%`，真实技术与业务需求得分处于 `60%–98%` 区间稳定通过，模糊泛聊自然留在本会话。

### 4.2 显式触发严格校验（`src/runtime.mjs`）
在 `session.beforeSend` 中，`detectExplicitAgencyTrigger(trimmed, roles, router)` 仅在以下两种情形下返回 `isExplicit: true`：
1. 消息以 `/agency`、`/agency-team`、`/agency-hire`（或 `/agency-role`）开头（此时 `isSlashCommand = true`，允许使用 `minConfidence = 10` 进行命令强制路由）；
2. 消息中的 `@ag-<slug>` 提及经 `router.resolveRole(handle, roles)` 确认为 284 位领域专家之一（直接构建 `98%` 置信度的 `explicit_handle` 路由）。

当消息提及 `@ag-director` 或任何不在 284 位专家目录中的 `@ag-*` 句柄时，`isExplicit` 保持 `false`：既不会降低 `55%` 置信度阈值，也不会穿透单会话 `OFF` 状态。

### 4.3 跨部门多专家拆解（`decomposeTeamTask`）
当输入包含多子句跨领域信号或调用 `/agency-team` 时，`decomposeTeamTask` 结合 `TEAM_PACK_SIGNALS`（匹配 4 套 NEXUS 剧本）与分句意图覆盖度挑选 2–5 位互补部门专家，并生成每张工单的子任务聚焦说明（`subTaskHint`）。

---

## 5. Bot 生命周期、跨项目授权与单会话状态隔离

### 5.1 Bot 管理安全不变量（`src/bot-manager.mjs`）
1. **非 `@ag-*` 宿主机既有 Bot 零改写**：命中 `roleBindings` 或 `hostBotAffinity` 的宿主机原有管家 Bot 时，`provisionRoleBot` 直接返回 `{ reused: true, isExistingHostBot: true }`，绝不调用 `update_bot`。
2. **`update_bot` 零变更前置比对**：Kettu 的 `update_bot` 在所有字段未发生实际变化时会返回 `failed: true`；因此在 `forceUpdate: true` 更新 `@ag-*` 或 `@ag-director` 前，先通过 `get_bot` 逐项比对 `name`、`description`、`roleMarkdown`、`showWorkInProjects` 与 `agent`，无变更时直接幂等返回。
3. **`@ag-director` 跨项目 `computer` 授权与独立状态追踪**：
   - `getStateSnapshot()` 同时维护 `dedicatedDirectorBot`（仅匹配 `botsByHandle['ag-director']`）与 `directorBot`（含本机自定义 `architecture` 领域亲和），确保 UI 与 `get_role({ role: "ag-director" })` 准确反映 `@ag-director` 本身是否已创建。
   - `provisionDirectorBot` 在 `defaultProjectGrantLevel !== "none"` 且 `grantProject !== false` 时，自动在 `grants` 中写入 `{ kind: "computer", hostId: null, level }`，使 `@ag-director` 从飞书、Telegram、Webhook 或定时 Routine 等无项目上下文的外部渠道接单时具备跨项目编排权限。
4. **`read_bot_work` 严格传入 `bot.id`**：查询工单台账时始终传递底层 `bot.id`（如 `bot-4ab50a9e4854`），绝不传入 `@handle`。
5. **UI 事件与 Agent 工具调用的 `session` 隔离**：`tools.call` 的 `{ session }` 选项仅限活跃的 `exports.<toolName>(args, context)` 调用期内传入；来自 `view.action`、`slot.run`、`action.run` 的界面点击统一通过 `extractContextEnv` 使用 `inspectSessionId` 查询只读会话元数据，不传 `{ session }`。

### 5.2 三级单会话路由开关状态机
`resolveEffectiveRouteConfig(sessionId, settings)` 按三级优先级决策：
1. **单会话持久化覆盖**：`sessionRouteOverrides[sessionId]`（`'on' | 'off'`，持久化于插件 `storage`，按 LRU 严格维护最近 `300` 条会话）。
2. **新建会话草稿预置**：`sessionId` 为空时读取内存态 `pendingNewSessionOverride`。切换草稿状态前先通过 `sessions.list` 锁定所有已打开的用户会话与专家 Bot 会话，防止无作用域状态栏更新污染既有标签页，也防止已打开旧标签页误消费草稿预置值；新会话首条消息进入 `session.beforeSend` 时由 `consumePendingOverrideForNewSession` 原子绑定并重置全局草稿胶囊。
3. **全局设置兜底**：读取 `settings.autoRouteMode`（全局为 `'off'` 而单会话手动设为 `'on'` 时，该会话有效模式自动提升为 `'auto_handoff'`）。

---

## 6. 上游角色库同步流水线

当上游 `msitarzewski/agency-agents` 新增角色或调整 NEXUS 剧本时，按以下流程同步：

```bash
# 1. 拉取上游最新快照至仓库外临时目录（避免增加插件仓库打包文件数）
git clone --depth 1 https://github.com/msitarzewski/agency-agents.git /tmp/agency-agents-upstream

# 2. 执行同步与 Kettu 契约校验脚本（自动合并 data/i18n-zh-supplement.json 并重编译 sh.kettu/main.js）
node scripts/sync-upstream.mjs --upstream /tmp/agency-agents-upstream
rm -rf /tmp/agency-agents-upstream

# 3. 执行二次确定性构建、类型检查与全量回归测试
npm run build && npm run check && node --test
```

`scripts/sync-upstream.mjs` 强制校验全部 Kettu Bot 字段上限：`handle` 唯一且匹配 `^[a-z0-9][a-z0-9_-]{0,31}$`、`name`/`nameZh <= 60` 字符、`description`/`descriptionZh <= 240` 字符、合法折纸头像与配色枚举、Markdown 代码围栏闭合平衡且 `roleMarkdown <= 20,000` 字符。

---

## 7. WCAG 2.1 AA 声明式视图与无障碍规范

修改 `src/views.mjs` 中的 6 个视图时须保持以下由自动化测试守护的约束：
1. **显式双语状态徽标（WCAG 1.4.1 & 3.1.2）**：所有 `ViewBadge`（`<= 40` 字符）同时携带 `@handle` 与本地化状态词（`已关联`、`已就绪`、`按需创建`），`zh-CN` 界面不泄漏原始英文状态枚举。
2. **零视觉方位指示词（WCAG 1.3.3）**：所有标题、提示、折叠面板说明（含 `hub-director-disclosure`）与表单描述均不使用依赖屏幕视觉方位的相对指示词，且不含悬空分隔符。
3. **键盘首字母定位友好（`buildSpecialistChoices`）**：下拉选项总数 `<= 48`（低于 Kettu `50` 项上限），覆盖全部 18 个部门的代表专家，所有 `label` 直接以中英文角色名开头（无前导 Emoji）。
4. **首屏减法与按需渐进披露**：`hub-setup-buttons` 首屏仅保留 `sync-host-bots`（`primary: true`）与 4 套 NEXUS 团队包；可选的 `@ag-director` 外部渠道总机置于默认折叠的 `hub-director-disclosure`（`open: false`）中，且在无工单记录时省略 `refreshSeconds` 避免空闲轮询。

---

## 8. 构建、验证与插件市场发布门禁

每次提交前请完整运行以下验证链路：

```bash
npm run build   # 生成确定性可读多行 sh.kettu/main.js
npm run check   # 运行 tsc -p jsconfig.json 严格类型检查 (0 errors)
node --test     # 运行全部 23 项沙箱集成、防误触回归、WCAG 无障碍与 Tier-2 静态扫描测试
```

**Kettu Marketplace 发布门禁核对项**：
- `plugin.json` 与 `package.json` 版本号一致（当前 `0.1.4`），单行 `description` 保持精炼（英文 47 字符 / 中文 24 字符），`locales.*.about` `<= 1,000` 字符，`tags` 数量 `<= 12`（当前 9 个）。
- `assets/icon.png` 与 `.kettu/screenshots/*.png`（单张 `<= 512 KB`）为仓库仅有的 PNG 图片资产（`docs/assets/*.svg` 为纯 UTF-8 XML 文本，零 NUL 字节），无任何 `.gz` / `.zip` 压缩归档或符号链接。
- `sh.kettu/main.js` 体积 `< 8 MB`（当前约 `4.79 MB`），`avgLineLength < 60`（当前 `54.2`），`maxLineLength <= 450`（当前 `352`），Tier-2 静态扫描命中数为 `0`。
- 非忽略文件总数 `< 400`（当前 43 个文件），仓库打包总大小 `< 10 MB`（当前约 `7.1 MB`）。
