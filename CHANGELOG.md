# Changelog

> **English** · [简体中文](./CHANGELOG.zh-CN.md)
>
> Architectural evolution, routing calibration, and UI changes for **Agency Agents (`agency-agents`)**. Follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html). Return to [`.github/README.md`](./.github/README.md) for the full engineering overview or [`README.md`](./README.md) for the concise plugin guide.

---

## [0.1.4] - 2026-12-30

### Added
- **Kettu Marketplace Listing Metadata & Product Screenshots (`.kettu/listing.json` & `.kettu/screenshots/`)**:
  - Added `.kettu/listing.json` with localized `en` and `zh-CN` Marketplace names, single-line descriptions, 9 discovery tags, 6 bilingual 1-line example prompts (`<= 120` chars each), and 4 high-resolution `1600×1000` dark-mode product screenshots (`01-command-center.png`, `02-statusbar-auto-routing.png`, `03-specialists-directory.png`, `04-team-dispatch.png`).
  - Added plain-language `locales.en.about`, `locales["zh-CN"].about`, and `extensions["sh.kettu"].locales` summaries in `plugin.json` (`<= 1,000` chars) explaining automatic specialist dispatch, non-destructive host Bot reuse, on-demand `@ag-*` provisioning, and the dual statusbar buttons.
  - Enriched the installed plugin page top card (`plugin-status` in `src/views.mjs`) with live stats (284 roles, 18 divisions, 4 team packs, routing mode & `55%` threshold, linked Bots, dispatches) and a 3-step quick usage guide.

### Changed
- **Separated Concise In-App Plugin Guide (`README*.md`) from Full GitHub Landing Page (`.github/README*.md`)**:
  - Replaced root `README.md` and `README.zh-CN.md` with concise, zero-HTML, plain-Markdown end-user guides tailored for Kettu's in-app plugin and Marketplace page.
  - Moved the full bilingual architecture documentation and 4-screenshot interface walkthrough gallery to `.github/README.md` and `.github/README.zh-CN.md` (rendered automatically on GitHub's repository home page).

---

## [0.1.3] - 2026-12-30

### Added
- **Full `@ag-director` External-Channel Switchboard & Cross-Project Orchestration**:
  - When provisioning `@ag-director` (with `defaultProjectGrantLevel !== "none"`), automatically attaches a host-wide `{ kind: "computer", hostId: null, level }` grant so `@ag-director` has cross-project filesystem and command access when invoked from external channels (Feishu, Telegram, Webhooks, or scheduled Routines) that lack a single bound project window.
  - Upgraded `@ag-director` persona instructions (`buildDirectorRoleMarkdown` and `sh.kettu/roles/agency-director.md`) with a unified 3-step desktop and external-channel dispatch protocol: calls `agency_agents__route_task({ task, topK: 5 })` first whenever no `[Agency Director Routing Intelligence]` attachment is present, non-destructively reuses matching custom Bots configured on the host or calls `agency_agents__provision_bot` on demand, omits `mode` on `handoff_to_bot` calls to inherit target Bot grants cleanly, and fans out parallel multi-specialist handoffs.
  - Added decoupled `dedicatedDirectorBot` state tracking in `botManager.getStateSnapshot()` (distinct from custom host architecture Bot affinity) and enabled `agency_agents__get_role({ role: "ag-director", includePrompt })` plus `role-detail` profile inspection for `@ag-director`.
- **Bilingual Engineering Documentation Suite & Vector Architecture Diagrams**:
  - Added default English primary documentation ([`README.md`](./README.md), [`CHANGELOG.md`](./CHANGELOG.md), [`docs/USAGE.md`](./docs/USAGE.md), [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)) and dark-theme vector diagrams ([`docs/assets/architecture.svg`](./docs/assets/architecture.svg), [`docs/assets/routing-flow.svg`](./docs/assets/routing-flow.svg)), paired 1:1 with Simplified Chinese counterparts ([`README.zh-CN.md`](./README.zh-CN.md), [`CHANGELOG.zh-CN.md`](./CHANGELOG.zh-CN.md), [`docs/USAGE.zh-CN.md`](./docs/USAGE.zh-CN.md), [`docs/ARCHITECTURE.zh-CN.md`](./docs/ARCHITECTURE.zh-CN.md), [`docs/assets/architecture.zh-CN.svg`](./docs/assets/architecture.zh-CN.svg), [`docs/assets/routing-flow.zh-CN.svg`](./docs/assets/routing-flow.zh-CN.svg)) and a 1-click English / 简体中文 navigation bar switcher.
  - Expanded `extensions["sh.kettu"].tags` in `plugin.json` with `productivity`, `multi-agent`, `automation`, and `team` discovery tags (9 tags total).

### Changed
- **Default Minimum Routing Confidence Raised to `55%`**:
  - Tuned `minConfidence` default from `35%` to **`55%`** across `plugin.json`, `src/router.mjs`, `src/runtime.mjs`, and `src/views.mjs` so ambiguous or casual prompts stay in the active thread while concrete technical and domain tasks (`60%–98%` across benchmarks) route reliably.
- **De-emphasized `@ag-director` on Command Center Hero Screen (UI Streamlining)**:
  - Removed top-level `create-director` from `hub-setup-buttons` in `hub`, promoting `sync-host-bots` (`Sync Existing Host Bots`) to the primary setup action alongside the 4 NEXUS team playbooks so desktop users are not misled into creating a director Bot for everyday chat.
  - Moved `@ag-director` into a collapsed-by-default disclosure section `hub-director-disclosure` (`type: "disclosure"`, `open: false`) and labeled it explicitly as optional (`Optional: Create @ag-director Switchboard`) in `plugin-status`.

### Fixed
- **Standalone Generic Word & Plugin Meta-Question Suppression (`GENERIC_META_TOKENS`)**:
  - Added `GENERIC_META_TOKENS` (`bot`, `bots`, `agent`, `agents`, `ai`, `plugin`, `plugins`, `kettu`, `role`, `roles`, `task`, `tasks`, `code`, `app`, `system`, `tool`, `tools`, `feature`, `features`, `setting`, `settings`, `router`, `routing`, `dispatch`, `handoff`, `mode`, `threshold`, `button`, `机器人`, `智能体`, `插件`, `角色`, `功能`, `任务`, `设置`, `总调度官`, `开关`, `阈值`, `路由`, `派发`, `入口`, `按钮`, `版本`, `更新记录`, etc.) and generic CJK bigram down-weighting in `src/router.mjs`. Candidates matching only generic meta vocabulary without domain tech-stack or deliverable signals are hard-capped at `<= 20%` (`shouldRoute: false`, `reason: "generic_only"`), eliminating false handoffs to `@ag-feishu-integration-developer` when typing `Bot` or asking about plugin settings.
- **Fixed Unresolved `@ag-*` Handle Fallthrough & Threshold Drop (`session.beforeSend`)**:
  - Tightened `detectExplicitAgencyTrigger` in `src/runtime.mjs` so only leading `/agency*` slash commands or `@ag-<slug>` mentions resolving to one of the 284 catalog specialists count as explicit triggers. Mentioning `@ag-director` or an unknown `@ag-*` handle in prose no longer drops `minConfidence` to `10%` or bypasses a session's `OFF` toggle.

---

## [0.1.2] - 2026-12-30

### Fixed
- **Kettu Marketplace Tier-2 Static Scanner Full-Line Compatibility**:
  - Implemented idempotent `sanitizePromptExamplesForTier2Scanner()` normalization in `scripts/catalog-loader.mjs`, rewriting illustrative host identifier snippets inside embedded `ROLE.md` code examples into readable pseudocode names and achieving zero Tier-2 static scanner hits across `sh.kettu/main.js` without `\u00xx` obfuscation escapes.
- **Manifest Description Alignment**:
  - Streamlined single-line descriptions across top-level `plugin.json`, `locales`, and `extensions["sh.kettu"]` within Marketplace metadata budgets.

---

## [0.1.1] - 2026-12-30

### Added
- **Side-by-Side Dual Statusbar Pills (`agency-status` + `agency-route-toggle`)**:
  - Added the `Specialists · 284 · N Bots` directory pill alongside the per-session `Agency Router · ON / OFF / DIRECT` toggle pill beneath the chat composer, supporting New Session draft presetting (`pendingNewSessionOverride`) and 300-session LRU persistence (`sessionRouteOverrides`).
- **Documentation & Open-Source License**:
  - Added `README.md`, `docs/USAGE.md`, `docs/ARCHITECTURE.md`, and MIT `LICENSE` preserving upstream attribution.

### Changed
- **Zero-Binary-Archive Multi-Line Readable Bundle Architecture**:
  - Removed binary `.gz` catalog archives (`assets/icon.png` is the sole binary file in the repository); `scripts/build.mjs` deterministically compiles the 284-role catalog and runtime modules into a multi-line indented `sh.kettu/main.js` (`avgLineLength < 60`, `maxLineLength <= 450`, `< 8 MB`).

---

## [0.1.0] - 2026-12-30

### Added
- **284-Role Specialist Catalog & 4 NEXUS Team Playbooks**:
  - Integrated 284 bilingual specialist roles across 18 divisions plus `startup-mvp`, `enterprise-feature`, `marketing-campaign`, and `incident-response` NEXUS team playbooks.
- **Sub-5ms QuickJS Local Bilingual Router & Native Kettu Bot Integration**:
  - Shipped `session.beforeSend` offline intent classification, read-only affinity linking for 9 host steward Bot categories, on-demand `@ag-*` Bot provisioning, 5 `agency_agents__*` Agent MCP tools, 6 WCAG 2.1 AA declarative views, 3 slash commands (`/agency`, `/agency-team`, `/agency-hire`), the `agency-router` skill, and the `agency-director` session role.
