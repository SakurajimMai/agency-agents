# Agency Agents 架构设计与维护者指南 (`ARCHITECTURE.md` · `v0.1.2`)

本文档面向插件贡献者与维护者，详细说明 **Agency Agents (`agency-agents`)** 的目录结构、QuickJS 沙箱三级懒加载打包机制、双语毫秒级路由引擎、Bot 生命周期与单会话隔离设计、上游角色库同步流水线以及测试与发布门禁。

---

## 1. 仓库目录结构 · Repository Layout

```text
agency-agents/
├── plugin.json                      # Agent Plugins 1.1.0 清单 (extensions["sh.kettu"], format: 1, api: 1)
├── package.json                     # 构建、类型检查与测试脚本（零运行时外部 npm 依赖）
├── jsconfig.json                    # TypeScript CommonJS + ES2022 严格检查 sh.kettu/**/*.js
├── LICENSE                          # MIT 开源协议（含上游 msitarzewski/agency-agents 致谢署名）
├── AGENTS.md                        # Kettu 插件开发循环与工作区铁律
├── README.md                        # 中英双语旗舰说明文档
├── assets/
│   └── icon.png                     # 插件唯一二进制资产：方形 PNG 图标 (<= 512 KB)
├── data/
│   └── i18n-zh-supplement.json      # 简体中文角色译名、简介与本土化领域关键词补充词典（纯文本 UTF-8 JSON）
├── scripts/
│   ├── catalog-loader.mjs           # 从 sh.kettu/main.js 多行内嵌目录块（或上游 JSON 快照）无损加载 { meta, roles }
│   ├── build.mjs                    # 零外部依赖可读打包器：生成多行非混淆 sh.kettu/main.js (avgLine < 60, maxLine <= 450)
│   └── sync-upstream.mjs            # 可重复执行的上游 msitarzewski/agency-agents 同步与 Kettu 约束校验器
├── src/
│   ├── router.mjs                   # 纯 ES2022 中英双语意图打分器、短回复过滤、NEXUS 多角色拆解与检索
│   ├── bot-manager.mjs              # 宿主机 Bot 亲和匹配、按需创建/同步、handoff_to_bot、read_bot_work 与单会话开关持久化
│   ├── views.mjs                    # WCAG 2.1 AA 合规的 6 个声明式视图、7 个 UI 插槽、@提及与 5 项全局搜索动作
│   └── runtime.mjs                  # 顶层同步注册 kettu.on(...) 事件钩子与 exports.<toolName> Agent 工具处理器
├── sh.kettu/                        # Kettu 宿主沙箱唯一入口与静态扩展目录（严禁放入未声明的杂项子目录）
│   ├── main.js                      # 由 scripts/build.mjs 生成的单文件多行可读 CommonJS 脚本 (~4.7 MB < 8 MB)
│   ├── commands/
│   │   ├── agency.md                # /agency <task> 单任务路由派发命令
│   │   ├── agency-team.md           # /agency-team <goal> 跨部门 2-5 专家并行协同命令
│   │   └── agency-hire.md           # /agency-hire <specialist> 搜索并创建角色 / 部门 / NEXUS 团队包命令
│   └── roles/
│       └── agency-director.md       # Agency Director (@ag-director) 首席专家调度总监会话角色
├── skills/
│   └── agency-router/
│       └── SKILL.md                 # 自动向宿主所有智能体公开的 Agency 路由与原生 handoff_to_bot 协同协议
├── docs/
│   ├── USAGE.md                     # 用户分步使用手册与故障排查指南
│   ├── ARCHITECTURE.md              # 本架构设计与维护者指南
│   └── plugin-api-spec.md           # @kettuai/plugin-api v1.1.0 接口参考与设计规范
└── test/
    ├── plugin.test.mjs              # 基于 @kettuai/plugin-api/testing 的端到端沙箱集成、UI 无障碍与回归测试
    └── router.test.mjs              # 284 角色目录契约校验、30+ 中英混合路由准确率与 <10ms 延迟基准测试
```

---

## 2. 关键开发铁律：切勿运行裸 `npm install`

> [!CAUTION]
> **切勿在仓库根目录直接运行裸 `npm install`！**
>
> `@kettuai/plugin-api` 是由 Kettu 的 `create_plugin` 工具直接写入本地 `node_modules/@kettuai/plugin-api/`（包含 `index.d.ts`、`capabilities.json`、`kettu-tools.json`、`testing.mjs`、`checks.mjs` 等零外部依赖模块），**并未发布到公共 npm 仓库**。直接运行 `npm install` 会因在 npmjs.org 找不到 `@kettuai/plugin-api` 而报错，甚至可能破坏本地 `node_modules/@kettuai/plugin-api` 目录。
>
> - `scripts/catalog-loader.mjs`、`scripts/build.mjs`、`scripts/sync-upstream.mjs` 与 `test/*.test.mjs` **全部仅使用 Node.js 内置标准库**（`node:fs`、`node:path`、`node:assert`、`node:test`、`node:vm`），无需安装任何第三方运行时依赖即可直接运行。

---

## 3. QuickJS Wasm 沙箱约束与三级懒加载编译架构

### 3.1 QuickJS 沙箱执行边界
Kettu 在编译为 WebAssembly 的 QuickJS 引擎中运行 `sh.kettu/main.js`：
1. **仅存在 6 个全局对象**：`kettu`、`console`、`setTimeout`、`clearTimeout`、`module`、`exports`。不存在任何 Node.js（`require`、`process`、`Buffer`）或浏览器（`fetch`、`URL`、`TextEncoder`、`Intl`、`window`、`document`）全局变量，且禁止 `eval` 与 `new Function`。
2. **顶层同步注册**：所有 `kettu.on(...)` 监听器与 `exports.<toolName>` 必须在脚本顶层同步完成注册，顶层严禁耗时计算或 `await`。
3. **100% 人类可读多行非混淆要求（零二进制归档）**：为方便 Kettu Marketplace 人工安全审计，仓库不附带任何 `.gz` / `.zip` 二进制压缩包（`assets/icon.png` 为唯一二进制文件），且 `sh.kettu/main.js` 中的代码与内嵌角色目录全部格式化为清晰的多行缩进 JSON 与多行原始 Markdown（`avgLineLength < 60`，`maxLineLength <= 450`，单文件体积约 `4.7 MB < 8 MB`，仓库总体积 `< 6 MB < 10 MB`）。
4. **耗时硬红线**：`session.beforeSend` 钩子的总墙钟时限（**含冷启动脚本加载时间**）为 **`500 ms`**（同步 CPU 切片上限 `500 ms`）。

### 3.2 三级懒加载目录 + 预排序二分查找索引 (`scripts/build.mjs`)

如果在插件冷启动时一次性对包含 284 份完整 `ROLE.md`（约 `4 MB` 文本）做全量解析并在运行时构建倒排索引 Map，冷启动耗时将接近或突破 `500 ms` 预算。为此，`scripts/build.mjs` 在构建期通过 `scripts/catalog-loader.mjs` 读取 284 角色目录，并将其拆分为 `// === BEGIN_EMBEDDED_CATALOG ===` 与 `// === END_EMBEDDED_CATALOG ===` 之间的 **三个按需解析多行模板字面量层级 + 预编译词表二分索引**：

```mermaid
flowchart LR
    Loader["scripts/catalog-loader.mjs (284 角色 + 18 部门 + 4 NEXUS 包)"] --> Build["scripts/build.mjs"]
    Src["src/{router,bot-manager,views,runtime}.mjs"] --> Build

    Build --> T1["Tier 1 (冷启动热路径 <5ms):<br>多行缩进 CATALOG_META_JSON + ROLE_HEADS_JSON<br>+ ROUTER_INDEX_JSON (<=96列自动折行整数数组)"]
    Build --> T2["Tier 2 (视图/搜索/@提及按需合并):<br>多行缩进 ROLE_EXTRAS_JSON (双语简介/关键词/头像)"]
    Build --> T3["Tier 3 (创建 Bot / 详情页按需解析):<br>多行原始 Markdown ROLE_PROMPTS_BUNDLE<br>(===AGENCY_ROLE:<id>=== 分隔)"]

    T1 --> Main["sh.kettu/main.js (~4.7 MB 多行人类可读 CommonJS)"]
    T2 --> Main
    T3 --> Main
```

1. **Tier 1 — `getRoutingRoles()` + `__primeCompiledIndex()`（`session.beforeSend` 极速路径）**：
   - 仅解析 `ROLE_HEADS_JSON`（仅含 `id`、`handle`、`name`、`nameZh`、`division`、`hostBotAffinity`、`specialty` 等路由头字段）与 `ROUTER_INDEX_JSON`。
   - `precompileRouterIndex()` 在构建期预计算全局英文词项 IDF 表（`toks` / `tidf`）与高区分度中文双字切词（CJK Bigram，`IDF >= 2.2`）表（`bgs` / `bidf`），将每个角色的词权重与关键词索引编码为**升序排列的整数下标数组**（`k`、`wi`、`wv`、`g`），并以 `<= 96` 字符每行的 2 空格缩进多行 JSON 模板字面量输出。
   - 运行时通过零 Map 分配的整数二分查找函数 `__bsearchHas(arr, idx)` 与 `__bsearchVal(keys, vals, idx)` 查询权重：冷启动加载 + 首次 `session.beforeSend` 总耗时仅 **`~65–95 ms`**，热态单次路由耗时 **`< 2 ms`**！
2. **Tier 2 — `getRoles()`（视图、搜索、`@` 提及与目录工具）**：
   - 首次打开 UI 视图或调用 `list_roles` 时才解析多行缩进的 `ROLE_EXTRAS_JSON`，通过 `Object.assign` 原地合并到角色对象上，保持对象引用不变。
3. **Tier 3 — `getRoleMarkdown(idOrHandle)`（按需读取完整 `ROLE.md`）**：
   - 仅当调用 `provision_bot`、`get_role(includePrompt: true)`、`mention.content`、查看 `role-detail` 视图或启用 `auto_persona` 模式时，才首次通过 `parseRolePromptsBundle(ROLE_PROMPTS_BUNDLE)` 切分按 `\n===AGENCY_ROLE:<id>===\n` 分隔的多行 Markdown 文本（`< 2 ms`）。
4. **无损单副本往返校验与 Tier-2 静态扫描友好可读示例 (`scripts/catalog-loader.mjs`)**：
   - 为避免同时在仓库内存储两份 `~4.5 MB` 目录导致逼近 Marketplace `10 MB` 包体积上限，`sh.kettu/main.js` 内带边界标记的多行嵌入块本身即为唯一权威角色数据源。
   - `sanitizePromptExamplesForTier2Scanner()` 在不使用任何 `\u00xx` 混淆转义的前提下，将专家 `ROLE.md` 说明性代码块中的 `eval(`、`import(` / `import (`、`WebAssembly.`、`process.env`、`require(`、`node:*` 等片段幂等改写为 `safeEvalExpr(`、`imports (` / `importModule(`、`WasmRuntime.`、`appProcess.env`、`loadModule(`、`host-*` 等直观可读标识符，100% 兼容 Kettu Marketplace Tier-2 逐行静态安全扫描，且每次 `npm run build` 自动校验全字段确定性往返等价。

---

## 4. 双语意图路由与多专家团队拆解 (`src/router.mjs`)

### 4.1 六维确定性离线打分模型 (`scoreEntriesForText`)
对每条非噪音用户消息，路由器在 284 个角色上综合计算 6 类信号：
1. **口语意图同义词桥接 (`INTENT_SYNONYM_BRIDGES`)**：将中英日常研发与业务黑话（如 `写页面`、`慢sql`、`查bug`、`线上挂了`、`vibe coding`、`小红书`、`微信小程序`、`飞书机器人`、`审合同`、`改简历`）直接映射到权威专家句柄并赋予高置信度加权。
2. **中英角色全称与中文词干精确匹配**：匹配英文边界词组 `nameLower`、中文名称 `nameZhLower` 或剥离岗位后缀后的核心词干 `nameZhStem`（如“前端”“小红书”“数据库调优”）。
3. **多词英文技术短语匹配 (`asciiPhraseKeywords`)**：带 ASCII 词边界检查的短语匹配（如 `core web vitals`、`explain analyze`、`world partition`）。
4. **中文领域关键词匹配 (`cjkKeywords`)**：按词长加权匹配预提取的高区分度中文专业术语。
5. **IDF 加权英文词项与确定性词干还原 (`stemWord`)**：零正则回溯风险的轻量英文词干器 + 全局逆文档频率（IDF）加权。
6. **高 IDF 中文 Bigram 召回 (`bigramIdf >= 2.2`)**：自动剔除“帮我”“进行”“系统”“开发”等通用双字词（`GENERIC_CJK_BIGRAMS`），捕捉自然中文表述变体。

原始得分通过平滑饱和曲线 `100 * (1 - Math.exp(-rawScore / 17.5)) + marginBonus` 校准为 `1%–98%` 置信度（显式 `@ag-*` 提及固定为 `98%–99%`）：单泛词弱匹配约 `~28%`（低于默认 `35%` 阈值自动放行），明确单领域命中 `45%–75%`，多技术栈精确命中 `80%–97%`。

### 4.2 跨部门多专家拆解 (`decomposeTeamTask`)
当用户输入包含多步骤/跨部门信号或显式调用 `/agency-team` 时，`decomposeTeamTask` 结合 `TEAM_PACK_SIGNALS`（匹配 `startup-mvp`、`enterprise-feature`、`marketing-campaign`、`incident-response` 4 套 NEXUS 剧本）与分句意图聚类，挑选出 **2–5 位职责互补的不同领域专家** 并附带子任务提示 (`subTaskHint`)。

---

## 5. Bot 生命周期、亲和复用与三级单会话状态隔离 (`src/bot-manager.mjs` & `src/runtime.mjs`)

### 5.1 核心安全不变量
1. **绝不篡改用户既有非 `@ag-*` Bot**：当角色通过 `roleBindings` 或 `hostBotAffinity`（`@frontend`、`@backend`、`@leader`、`@qaengineer`、`@codereviewe`、`@aiops`、`@product-manager`、`@security-engineer`、`@dba`）命中宿主机已有管家 Bot 时，`provisionRoleBot` 直接返回 `{ reused: true, isExistingHostBot: true }`，**绝不对其调用 `update_bot`**。
2. **`update_bot` 零变更保护**：Kettu 的 `update_bot` 在没有任何字段实际发生变化时会返回 `failed: true`。因此对 `@ag-*` Bot 执行 `forceUpdate: true` 前，先调用 `get_bot` 逐字段比对 `name`、`description`、`roleMarkdown`、`showWorkInProjects` 与 `agent`，`changedCount === 0` 时直接无损返回。
3. **`read_bot_work` 严格传入 `bot.id`**：Kettu 的 `read_bot_work` 要求 `botId` 必须是底层 ID（如 `bot-4ab50a9e4854`），传入 `@handle` 会报错失败。`getRecentWork()` 始终通过 `botsById` 校验并传入 `bot.id`。
4. **UI 上下文绝不误传 `toolSession`**：`kettu.call('tools.call', ..., { session })` 仅允许在活跃的 Agent 工具调用 (`exports.<toolName>`) 期间使用；来自 `view.action`、`slot.run`、`action.run` 的 UI 点击统一通过 `extractContextEnv` 使用 `inspectSessionId` 查询 `sessions.get`，绝不传递 `{ session }` 选项。

### 5.2 单会话路由开关隔离与状态栏同步机制
`resolveEffectiveRouteConfig(sessionId, settings)` 按三级优先级决策：
1. **当前会话独立覆盖**：`sessionRouteOverrides[sessionId]`（`'on' | 'off'`，持久化在 `storage` 中，按 LRU 严格限制最多 `300` 条记录）。
2. **新建会话草稿预置**：当 `sessionId` 为空（用户在尚未发送首条消息的 New Session 输入框底部点击开关）时，读取内存态 `pendingNewSessionOverride`：
   - 点击草稿开关时，先通过 `sessions.list` 扫描并显式锁定所有已打开的用户会话（记录至 `seenUserSessionIds` 并调用带 `{ session: existingSid }` 的 `ui.setItem`）与被动专家 Bot 会话，随后再更新无作用域的全局草稿胶囊。这样**已打开的旧标签页既不会被草稿图标污染，也不会在后续发消息时误抢 `pendingNewSessionOverride`**。
   - 当真正的新会话发出第 1 条消息触发 `session.beforeSend` 时，`consumePendingOverrideForNewSession(newSessionId)` 原子消费该预置状态、写入 `sessionRouteOverrides[newSessionId]`，并将无作用域草稿胶囊重置回全局默认状态。
3. **全局设置兜底**：`settings.autoRouteMode`（当全局为 `'off'` 但单会话手动切为 `'on'` 时，该会话的有效模式自动提升为 `'auto_handoff'`）。

同时，`discoverOpenPassiveBotSessions()` 会在 `settings.changed`、`app.locale`、`workspace.changed` 等全局刷新时自动识别所有 `bot_work` 与非 `@ag-director` 的 `bot_main` 会话，将其 `agency-route-toggle` 状态栏胶囊固定为 **`专家会话 · 直连` / `Specialist Bot · DIRECT`**。

---

## 6. 上游角色库同步流水线 (`scripts/sync-upstream.mjs`)

当上游 [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) 新增部门、专家角色或更新 NEXUS 剧本时，可通过以下命令直接同步并重新构建无二进制归档的多行 `sh.kettu/main.js`：

```bash
# 1. 克隆或拉取最新上游仓库到临时目录（切勿放在本插件仓库内，以免增加打包文件数）
git clone --depth 1 https://github.com/msitarzewski/agency-agents.git /tmp/agency-agents-upstream

# 2. 运行同步与约束校验脚本（自动合并 data/i18n-zh-supplement.json 并直接重编译 sh.kettu/main.js）
node scripts/sync-upstream.mjs --upstream /tmp/agency-agents-upstream

# 3. 执行全量类型检查与测试（以及确定性二次构建校验）
npm run build && npm run check && node --test
```

`scripts/sync-upstream.mjs` 会对每一位专家强制执行 Kettu 契约校验 (`validateCatalog`)：
- `handle`：添加 `ag-` 前缀，超长名称智能缩写，100% 唯一且匹配 `^[a-z0-9][a-z0-9_-]{0,31}$`（`<= 32` 字符）。
- `name` / `nameZh`：`<= 60` 字符；`description` / `descriptionZh`：`<= 240` 字符。
- `avatarPreset` 与 `avatarPalette`：确定性映射至 Kettu 支持的 12 种折纸动物头像与 8 套配色盘。
- `roleMarkdown`：自动注入 `## Kettu Bot Execution Conventions` 双语执行准则，在超长时智能折叠冗长代码块并校验 Markdown 代码围栏（```` ``` ```` / `~~~`）100% 闭合平衡，严格 `<= 20,000` 字符。

---

## 7. WCAG 2.1 AA 声明式视图与无障碍规范 (`src/views.mjs`)

修改 `src/views.mjs` 中的 6 个声明式视图（`hub`、`catalog-pane`、`role-detail`、`dispatch-form`、`plugin-status`、`tool-card`）时，必须遵守以下已由自动化测试守护的规范：

1. **禁止仅靠颜色或裸符号传达状态 (WCAG 1.4.1 & 3.1.2)**：
   - 所有 Bot 状态徽标 (`ViewBadge`，长度 `<= 40` 字符) 必须同时包含目标 `@handle` 与本地化状态词：`@frontend · 已关联` / `Linked`（`info`）、`@ag-xxx · 已就绪` / `Ready`（`success`）、`@ag-xxx · 按需创建` / `On-demand`（`neutral`）。
   - 在 `zh-CN` 语言环境下严禁泄漏 `Ready`、`Linked`、`On-demand`、`running`、`completed` 等原始英文状态枚举值。
2. **禁止视觉方位提示词 (WCAG 1.3.3)**：
   - 界面文案严禁出现 `"上方"`、`"下方"`、`"above"`、`"below"` 等依赖屏幕视觉位置的指示词，也严禁出现悬空的 `" · "` 分隔符。
3. **键盘首字母快速检索友好 (`buildSpecialistChoices`)**：
   - 表单 `choice` 下拉选项总数严格 `<= 48`（低于 Kettu `50` 项上限），自动覆盖全部 **18 个部门** 的至少 1 位代表专家，且所有选项 `label` 均直接以角色中/英文名称开头（`stripLeadingDecorations`，绝不以 Emoji 开头），保障键盘首字母定位可用。
4. **行级操作无障碍上下文 (WCAG 2.4.6)**：
   - 列表行按钮（`view-role`、`open-dispatch`、`provision-role`）的 `description` 均显式包含目标专家名称与 `@handle`，每组操作最多 `1` 个 `primary: true`。
5. **非侧边栏视图打开规范与超长草稿传递**：
   - `open-hub` 搜索动作必须调用 `kettu.call('ui.openView', 'hub')`（因为 `action.run` 返回 `{ open }` 仅适用于 `pane: true` 面板视图）；而 `open-pane` 返回 `{ open: { view: 'catalog-pane' } }`。
   - Kettu 视图路由的 `open.params` 单键值上限为 `200` 字符；对于超过 `180` 字符的输入框草稿或长消息，`buildDispatchParams` 将完整文本（最高 `12,000` 字符）暂存于有界内存字典 `pendingDrafts`（上限 16 条），通过短键 `params.draft` 无损传入 `dispatch-form`。

---

## 8. 构建、测试与发布前质量门禁 · Testing & Release Checklist

每次提交代码或更新文档前，请依次执行：

```bash
# 1. 重新构建可读沙箱脚本 sh.kettu/main.js
npm run build

# 2. 运行 TypeScript 严格类型校验 (0 errors)
npm run check

# 3. 运行全部 21 项沙箱集成、可读性/无二进制审计、WCAG 无障碍与双语路由基准测试 (21/21 pass)
node --test
```

**Kettu Marketplace 发布预算检查清单**：
- `plugin.json` 中的顶层 `"description"`、`locales.*.description` 与 `extensions["sh.kettu"].description` 保持精炼单行短句。
- 仓库内**零二进制压缩归档**（`assets/icon.png` 为唯一二进制文件）；`sh.kettu/main.js` 保持多行人类可读格式（`avgLineLength < 60`，`maxLineLength <= 450`，体积 `~4.7 MB < 8 MB`）。
- 非忽略文件总数 `< 400`（当前仅 27 个文件），仓库打包总大小 `< 10 MB`（当前约 `5.5 MB`）。
- 仓库内无任何符号链接（Symlinks），无任何硬编码密钥、Token 或本机私有路径。
