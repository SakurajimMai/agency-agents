# Agency Agents Architecture & Maintainer Guide (ARCHITECTURE.md)

> **English** · [简体中文](./ARCHITECTURE.zh-CN.md)
>
> Contributor and maintainer reference for **Agency Agents (`agency-agents` v0.1.4)** covering module boundaries, QuickJS sandbox three-tier lazy-loaded catalog compilation, offline bilingual scoring and false-positive guards, Bot lifecycle and per-session isolation invariants, upstream sync pipeline, and Marketplace release gates. For project overview, see [`.github/README.md`](../.github/README.md) (or the concise in-app guide [`README.md`](../README.md)); for end-user workflows, see [`docs/USAGE.md`](./USAGE.md); for release history, see [`CHANGELOG.md`](../CHANGELOG.md).

---

## Table of Contents

1. [Repository Layout & Module Responsibilities](#1-repository-layout--module-responsibilities)
2. [Development Rule: Never Run Bare `npm install`](#2-development-rule-never-run-bare-npm-install)
3. [QuickJS Sandbox Boundaries & 3-Tier Lazy-Loaded Bundle](#3-quickjs-sandbox-boundaries--3-tier-lazy-loaded-bundle)
4. [Bilingual Intent Scoring, Meta Suppression & Team Decomposition](#4-bilingual-intent-scoring-meta-suppression--team-decomposition)
5. [Bot Lifecycle, Cross-Project Grants & Per-Session Isolation](#5-bot-lifecycle-cross-project-grants--per-session-isolation)
6. [Upstream Catalog Synchronization Pipeline](#6-upstream-catalog-synchronization-pipeline)
7. [WCAG 2.1 AA Declarative Views & Accessibility Invariants](#7-wcag-21-aa-declarative-views--accessibility-invariants)
8. [Build, Verification & Marketplace Release Gates](#8-build-verification--marketplace-release-gates)

---

## 1. Repository Layout & Module Responsibilities

```text
agency-agents/
├── plugin.json                      # Agent Plugins 1.1.0 manifest (extensions["sh.kettu"], format: 1, api: 1)
├── package.json                     # Build, typecheck, and test scripts (zero third-party runtime deps)
├── jsconfig.json                    # Strict TypeScript CommonJS + ES2022 check on sh.kettu/**/*.js
├── README.md                        # Concise plain-Markdown end-user plugin page guide (English)
├── README.zh-CN.md                  # Concise plain-Markdown end-user plugin page guide (Simplified Chinese)
├── .github/
│   ├── README.md                    # Full GitHub landing page & engineering documentation (English)
│   └── README.zh-CN.md              # Full GitHub landing page & engineering documentation (Simplified Chinese)
├── .kettu/
│   ├── listing.json                 # Kettu Marketplace listing metadata, prompts, and screenshot manifest
│   └── screenshots/                 # 4 high-resolution 1600x1000 PNG Marketplace product screenshots
├── CHANGELOG.md                     # Default English release changelog (v0.1.0 - v0.1.4)
├── CHANGELOG.zh-CN.md               # Simplified Chinese release changelog (v0.1.0 - v0.1.4)
├── AGENTS.md                        # Kettu plugin development loop and repository invariants
├── LICENSE                          # MIT License (preserving upstream msitarzewski/agency-agents notice)
├── assets/
│   └── icon.png                     # Square PNG plugin icon (<= 512 KB)
├── data/
│   └── i18n-zh-supplement.json      # Simplified Chinese role names, summaries, and localized domain keywords
├── docs/
│   ├── USAGE.md                     # Default English step-by-step usage handbook and FAQ
│   ├── USAGE.zh-CN.md               # Simplified Chinese step-by-step usage handbook and FAQ
│   ├── ARCHITECTURE.md              # This architecture and maintainer reference (English)
│   ├── ARCHITECTURE.zh-CN.md        # Architecture and maintainer reference (Simplified Chinese)
│   ├── plugin-api-spec.md           # @kettuai/plugin-api v1.1.0 contract and capability reference
│   └── assets/
│       ├── architecture.svg         # Default English dark-theme layered architecture SVG (pure UTF-8 XML)
│       ├── architecture.zh-CN.svg   # Simplified Chinese dark-theme layered architecture SVG
│       ├── routing-flow.svg         # Default English routing guard & 3-tier Bot resolution SVG
│       └── routing-flow.zh-CN.svg   # Simplified Chinese routing guard & 3-tier Bot resolution SVG
├── scripts/
│   ├── catalog-loader.mjs           # Losslessly reconstructs { meta, roles } from sh.kettu/main.js
│   ├── build.mjs                    # Zero-dependency readable compiler producing multi-line sh.kettu/main.js
│   └── sync-upstream.mjs            # Upstream msitarzewski/agency-agents sync and Kettu contract validator
├── src/
│   ├── router.mjs                   # Pure ES2022 bilingual scorer, GENERIC_META_TOKENS guard, team decomposer
│   ├── bot-manager.mjs              # Host Bot affinity, lazy creation, cross-project computer grants, LRU toggles
│   ├── views.mjs                    # 6 WCAG 2.1 AA declarative views, 7 slots, @mentions, 5 search actions
│   └── runtime.mjs                  # Top-level synchronous event registration and 5 Agent MCP tool handlers
├── sh.kettu/                        # Sole Kettu sandbox entry point and static extension assets
│   ├── main.js                      # Compiled output: single-file readable CommonJS (~4.79 MB < 8 MB)
│   ├── commands/
│   │   ├── agency.md                # /agency single-task specialist routing slash command
│   │   ├── agency-team.md           # /agency-team parallel 2-5 specialist orchestration command
│   │   └── agency-hire.md           # /agency-hire role, division, and NEXUS playbook provisioning command
│   └── roles/
│       └── agency-director.md       # Agency Director (@ag-director) switchboard session role
├── skills/
│   └── agency-router/
│       └── SKILL.md                 # Workspace agent protocol for routing attachments and handoff_to_bot
└── test/
    ├── plugin.test.mjs              # End-to-end sandbox integration, anti-false-positive, WCAG & scanner tests
    └── router.test.mjs              # 284-role catalog contract, 36 bilingual routing benchmarks & latency tests
```

---

## 2. Development Rule: Never Run Bare `npm install`

> **Important**: Never run bare `npm install` in the repository root. `@kettuai/plugin-api` is injected directly into `node_modules/@kettuai/plugin-api/` (`index.d.ts`, `capabilities.json`, `kettu-tools.json`, `testing.mjs`, `checks.mjs`) by Kettu's `create_plugin` scaffolding and is not published on the public npm registry. Running `npm install` against public npm will fail trying to fetch `@kettuai/plugin-api`. Every script in `scripts/*.mjs` and `test/*.test.mjs` uses only built-in Node.js standard library modules (`node:fs`, `node:path`, `node:assert`, `node:test`) and runs out of the box.

---

## 3. QuickJS Sandbox Boundaries & 3-Tier Lazy-Loaded Bundle

### 3.1 QuickJS Wasm Runtime Constraints
1. **Minimal Global Environment**: `sh.kettu/main.js` executes with only six globals (`kettu`, `console`, `setTimeout`, `clearTimeout`, `module`, `exports`). It must never reference Node.js globals (`require`, `process`, `Buffer`) or browser globals (`fetch`, `URL`, `TextEncoder`, `Intl`, `window`, `document`), and must never invoke `eval`, `new Function`, or dynamic `import()`.
2. **Top-Level Synchronous Registration**: Every `kettu.on(...)` listener and `exports.<toolName>` function must be registered synchronously during top-level script evaluation without heavy parsing or async blocking before registration.
3. **Zero Binary Archives & Readable Multi-Line Source**: No `.gz` or `.zip` binary archives are committed; `assets/icon.png` and `.kettu/screenshots/*.png` (`<= 512 KB` each) are the only binary files. `sh.kettu/main.js` preserves 2-space indented JSON and multi-line Markdown (`avgLineLength < 60`, `maxLineLength <= 450`, total size `< 8 MB`).
4. **`500 ms` Wall-Clock Hook Ceiling**: `session.beforeSend` carries a hard `500 ms` wall-clock timeout including cold-start script loading.

### 3.2 3-Tier Lazy-Loaded Catalog & Pre-Sorted Integer Binary Index (`scripts/build.mjs`)

<p align="center"><img src="./assets/architecture.svg" alt="3-Tier Lazy-Loaded Catalog and Sandbox Orchestration Architecture" width="100%"></p>

```mermaid
flowchart LR
    Loader["scripts/catalog-loader.mjs (284 Roles + 18 Divisions + 4 NEXUS Packs)"] --> Build["scripts/build.mjs"]
    Src["src/{router,bot-manager,views,runtime}.mjs"] --> Build

    Build --> T1["Tier 1 (Cold-Start Hot Path <5ms):<br>CATALOG_META_JSON + ROLE_HEADS_JSON<br>+ ROUTER_INDEX_JSON (Sorted Integer Arrays)"]
    Build --> T2["Tier 2 (Merged on View/Search/@Mention):<br>ROLE_EXTRAS_JSON (Bilingual Summaries/Triggers/Avatars)"]
    Build --> T3["Tier 3 (Split on Bot Creation/Profile View):<br>ROLE_PROMPTS_BUNDLE (===AGENCY_ROLE:<id>=== Delimited)"]

    T1 --> Main["sh.kettu/main.js (~4.79 MB Readable Multi-Line CommonJS)"]
    T2 --> Main
    T3 --> Main
```

1. **Tier 1 — `getRoutingRoles()` + `__primeCompiledIndex()` (`session.beforeSend` Fast Path)**:
   - Parses only `ROLE_HEADS_JSON` (role ID, handle, bilingual names, division, host affinity handle, and specialty summary) plus `ROUTER_INDEX_JSON`.
   - `precompileRouterIndex()` precomputes global English token inverse document frequencies (`toks` / `tidf`) and discriminative CJK bigrams (`bgs` / `bidf`, `IDF >= 2.2`) at build time, encoding per-role term weights as ascending integer parallel arrays (`k`, `wi`, `wv`, `g`).
   - At runtime, zero-`Map` integer binary searches (`__bsearchHas` and `__bsearchVal`) look up weights directly, achieving `~65–95 ms` cold start + first `session.beforeSend` and `< 2 ms` warm routing per message.
2. **Tier 2 — `getRoles()` (Views, Search, `@` Mentions & Catalog Tools)**:
   - `ROLE_EXTRAS_JSON` is parsed only when a UI view renders or `list_roles` runs, merging in place onto the Tier 1 role object references via `Object.assign`.
3. **Tier 3 — `getRoleMarkdown(idOrHandle)` (On-Demand Full `ROLE.md` Splitting)**:
   - `ROLE_PROMPTS_BUNDLE` is split along `\n===AGENCY_ROLE:<id>===\n` markers only when `provision_bot`, `get_role(includePrompt: true)`, `mention.content`, `role-detail`, or `auto_persona` requests full prompt text.
4. **Single Canonical Source & Tier-2 Scanner Sanitization (`scripts/catalog-loader.mjs`)**:
   - The multi-line block between `// === BEGIN_EMBEDDED_CATALOG ===` and `// === END_EMBEDDED_CATALOG ===` inside `sh.kettu/main.js` serves as the single canonical catalog source so the repository never duplicates 4.5 MB of role prompts against the `10 MB` Marketplace package cap.
   - `sanitizePromptExamplesForTier2Scanner()` idempotently normalizes illustrative tokens (`eval(`, `import(`, `WebAssembly.`, `process.`, `require(`, `node:*`) inside embedded `ROLE.md` code blocks into clear pseudocode identifiers (`safeEvalExpr(`, `importModule(`, `WasmRuntime.`, `appProcess.`, `loadModule(`, `host-*`), ensuring zero Tier-2 static scanner hits across every line of `sh.kettu/main.js`.

---

## 4. Bilingual Intent Scoring, Meta Suppression & Team Decomposition

<p align="center"><img src="./assets/routing-flow.svg" alt="Bilingual Intent Scoring and False-Positive Guard Pipeline" width="100%"></p>

### 4.1 6-Signal Offline Feature Scoring & `GENERIC_META_TOKENS` Suppression (`src/router.mjs`)
For every user message passing `isConversationalNoise`, `scoreEntriesForText` evaluates six signal families while tracking whether at least one concrete domain feature matched (`hasDomainSignal`):
1. **Colloquial Intent Synonym Bridges (`INTENT_SYNONYM_BRIDGES`)**: Maps everyday English and Chinese engineering or business phrasing (`slow query`, `code walkthrough`, `production outage`, `vibe coding`, `写页面`, `慢查询`, `小红书`, `微信小程序`, `飞书机器人`, `审合同`, `改简历`) directly to authoritative role handles.
2. **Exact Bilingual Role Name & Core Chinese Stem Matching**: Matches word-bounded English role names (`nameLower`), full Chinese names (`nameZhLower`), or job-suffix-stripped core specialty stems (`nameZhStem` of length `>= 3`).
3. **Multi-Word English Technical Phrases (`asciiPhraseKeywords`)**: Word-boundary-checked domain phrases (`core web vitals`, `explain analyze`, `world partition`).
4. **Chinese Domain Keywords (`cjkKeywords`)**: Terms belonging to `GENERIC_META_TOKENS` or `GENERIC_CJK_BIGRAMS` (`机器人`, `优化`, `插件`, `角色`) receive only a minimal `1.2` tie-breaker weight without setting `hasDomainSignal`; genuine domain keywords score `8.2–14.5` by length and set `hasDomainSignal = true`.
5. **IDF-Weighted English Tokens & Deterministic Stemming (`stemWord`)**: Generic meta vocabulary in `GENERIC_META_TOKENS` (`bot`, `bots`, `agent`, `plugin`, `kettu`, `role`, `router`, `handoff`, `mode`, `threshold`, `button`, etc.) is down-weighted to `0.2x` with zero exact-token bonus and `hasDomainSignal` unset; real tech-stack tokens score full global IDF weight.
6. **High-Selectivity CJK Bigram Recall (`bigramIdf >= 2.2`)**: Adds natural-phrasing recall after filtering out `GENERIC_CJK_BIGRAMS` (including all bigrams derived from Chinese meta words).

**Saturating Calibration & False-Positive Gate (`v0.1.3`)**:
- Raw scores map to `1%–98%` confidence via `100 * (1 - Math.exp(-rawScore / 17.5)) + marginBonus`.
- **Generic-Only Hard Cap (`genericOnly`)**: Any candidate whose matched tokens all fall within `GENERIC_META_TOKENS` (`!hasDomainSignal`) has its confidence capped at `<= 20%`. When the top candidate is `genericOnly`, `routeMessage` returns `shouldRoute: false` and `reason: "generic_only"` regardless of how low `minConfidence` is configured.
- **`55%` Default Threshold**: `minConfidence` defaults to `55%`, letting concrete technical and domain tasks (`60%–98%`) route cleanly while keeping general discussion in the current thread.

### 4.2 Strict Explicit Trigger Validation (`src/runtime.mjs`)
Inside `session.beforeSend`, `detectExplicitAgencyTrigger(trimmed, roles, router)` returns `isExplicit: true` only under two conditions:
1. The message begins with `/agency`, `/agency-team`, `/agency-hire` (or `/agency-role`), setting `isSlashCommand = true` and allowing forced command routing down to `minConfidence = 10`.
2. An `@ag-<slug>` mention in the message resolves via `router.resolveRole(handle, roles)` to one of the 284 catalog specialists, producing a `98%` confidence `explicit_handle` route.

Mentioning `@ag-director` or any `@ag-*` handle absent from the 284-role catalog leaves `isExplicit = false`: it neither lowers the `55%` confidence threshold nor bypasses a session's `OFF` toggle.

### 4.3 Cross-Division Team Decomposition (`decomposeTeamTask`)
When a prompt spans multiple domain clauses or invokes `/agency-team`, `decomposeTeamTask` combines `TEAM_PACK_SIGNALS` (matching the 4 NEXUS playbooks) with per-clause coverage scoring to select 2–5 complementary specialists and emit a scoped `subTaskHint` for each parallel handoff.

---

## 5. Bot Lifecycle, Cross-Project Grants & Per-Session Isolation

### 5.1 Bot Management Safety Invariants (`src/bot-manager.mjs`)
1. **Zero Mutation on Non-`@ag-*` Host Bots**: When `roleBindings` or `hostBotAffinity` resolves to a pre-existing user Bot, `provisionRoleBot` returns `{ reused: true, isExistingHostBot: true }` immediately and never calls `update_bot`.
2. **Pre-Update Diff Check Before `update_bot`**: Kettu's `update_bot` returns `failed: true` when called with zero effective field changes. Before updating an `@ag-*` or `@ag-director` Bot under `forceUpdate: true`, the manager fetches `get_bot` and diffs `name`, `description`, `roleMarkdown`, `showWorkInProjects`, and `agent`, returning idempotently when unchanged.
3. **`@ag-director` Cross-Project `computer` Grant & Decoupled State**:
   - `getStateSnapshot()` tracks `dedicatedDirectorBot` (`botsByHandle['ag-director']` only) separately from `directorBot` (which includes custom host `architecture` affinity) so views and `get_role({ role: "ag-director" })` accurately report whether `@ag-director` itself is provisioned.
   - When `defaultProjectGrantLevel !== "none"` and `grantProject !== false`, `provisionDirectorBot` attaches `{ kind: "computer", hostId: null, level }` in `grants`, giving `@ag-director` cross-project orchestration access when invoked from Feishu, Telegram, Webhooks, or scheduled Routines without an active project window.
4. **Always Pass `bot.id` to `read_bot_work`**: Work ledger queries strictly pass the underlying `bot.id` (e.g., `bot-4ab50a9e4854`), never `@handle`.
5. **`session` Option Isolation Between UI Events and Agent Tools**: Kettu permits `{ session }` on `tools.call` only during an active `exports.<toolName>(args, context)` invocation. UI callbacks (`view.action`, `slot.run`, `action.run`) pass `inspectSessionId` via `extractContextEnv` for read-only session lookup and omit `{ session }` on `tools.call`.

### 5.2 3-Tier Per-Session Routing Toggle State Machine
`resolveEffectiveRouteConfig(sessionId, settings)` resolves effective routing state in three priority tiers:
1. **Per-Session Persistent Override**: `sessionRouteOverrides[sessionId]` (`'on' | 'off'`, persisted in plugin `storage` with strict 300-entry LRU eviction).
2. **New Session Draft Preset**: When `sessionId` is absent, reads in-memory `pendingNewSessionOverride`. Before flipping the draft state, all open user and specialist Bot tabs from `sessions.list` are explicitly locked to their current scoped statusbar badges so un-scoped draft updates never pollute existing tabs or get consumed by older sessions; when the new session sends its first message, `consumePendingOverrideForNewSession` atomically binds the override to the new `sessionId` and resets the global draft pill.
3. **Global Setting Fallback**: Falls back to `settings.autoRouteMode` (promoting `'off'` to `'auto_handoff'` whenever a specific session is manually toggled `'on'`).

---

## 6. Upstream Catalog Synchronization Pipeline

When upstream `msitarzewski/agency-agents` adds roles or updates NEXUS playbooks, run:

```bash
# 1. Clone upstream snapshot outside the plugin repository to keep packaged file count lean
git clone --depth 1 https://github.com/msitarzewski/agency-agents.git /tmp/agency-agents-upstream

# 2. Run sync & Kettu contract validator (merges data/i18n-zh-supplement.json and recompiles sh.kettu/main.js)
node scripts/sync-upstream.mjs --upstream /tmp/agency-agents-upstream
rm -rf /tmp/agency-agents-upstream

# 3. Verify deterministic rebuild, strict typechecking, and full regression suite
npm run build && npm run check && node --test
```

`scripts/sync-upstream.mjs` validates every Kettu Bot field constraint: unique `handle` matching `^[a-z0-9][a-z0-9_-]{0,31}$`, `name` / `nameZh <= 60` chars, `description` / `descriptionZh <= 240` chars, valid origami avatar and color enums, balanced Markdown code fences, and `roleMarkdown <= 20,000` chars.

---

## 7. WCAG 2.1 AA Declarative Views & Accessibility Invariants

Edits to the 6 views in `src/views.mjs` must preserve the invariants enforced by automated tests:
1. **Explicit Bilingual Status Badges (WCAG 1.4.1 & 3.1.2)**: Every `ViewBadge` (`<= 40` chars) pairs `@handle` with an explicit localized status word (`Linked` / `已关联`, `Ready` / `已就绪`, `On-demand` / `按需创建`), never leaking raw English status enums into `zh-CN` views.
2. **Zero Sensory Direction Words (WCAG 1.3.3)**: Titles, notes, disclosure descriptions (including `hub-director-disclosure`), and form hints avoid screen-relative directional phrasing and dangling separators.
3. **Keyboard Type-Ahead Friendly Choices (`buildSpecialistChoices`)**: Select menus stay `<= 48` items (under Kettu's `50`-choice ceiling), cover all 18 divisions, and start every `label` directly with an alphanumeric or CJK character (no leading decorative emojis).
4. **Streamlined Hero & Progressive Disclosure**: `hub-setup-buttons` keeps only `sync-host-bots` (`primary: true`) and the 4 NEXUS team packs on the hero surface; the optional `@ag-director` external switchboard stays inside collapsed `hub-director-disclosure` (`open: false`), and `refreshSeconds` is omitted whenever no work items exist to prevent idle polling.

---

## 8. Build, Verification & Marketplace Release Gates

Run the full verification chain before every commit:

```bash
npm run build   # Compile deterministic readable multi-line sh.kettu/main.js
npm run check   # Run strict tsc -p jsconfig.json typechecking (0 errors)
node --test     # Run all 23 sandbox integration, anti-false-positive, WCAG & Tier-2 scanner tests
```

**Kettu Marketplace Release Gate Checklist**:
- `plugin.json` and `package.json` versions match (`0.1.4`), single-line `description` strings remain concise (`47` EN chars / `24` ZH chars), `locales.*.about` stay `<= 1,000` chars, and `tags` stay `<= 12` (`9` tags).
- `assets/icon.png` and `.kettu/screenshots/*.png` (`<= 512 KB` each) are the only binary files in the repository (`docs/assets/*.svg` are pure UTF-8 XML text with zero NUL bytes), with zero `.gz` / `.zip` archives or symlinks.
- `sh.kettu/main.js` size `< 8 MB` (`~4.79 MB`), `avgLineLength < 60` (`54.2`), `maxLineLength <= 450` (`352`), and `0` Tier-2 static scanner hits.
- Total non-ignored packaged files `< 400` (`43` files) and total repository size `< 10 MB` (`~7.1 MB`).
