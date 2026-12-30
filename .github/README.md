<div align="center">

<p><img src="../assets/icon.png" width="128" alt="Agency Agents"></p>

# Agency Agents (agency-agents)

<p><b>Bring 284 specialist roles across 18 divisions and 4 NEXUS team playbooks into Kettu with sub-5ms local bilingual intent routing and native Bot orchestration.</b></p>

<p>
  <a href="../CHANGELOG.md"><img src="https://img.shields.io/badge/version-0.1.4-ff7b29?style=flat-square&labelColor=27272a" alt="version 0.1.4"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525b?style=flat-square&labelColor=27272a" alt="MIT License"></a>
  <a href="../plugin.json"><img src="https://img.shields.io/badge/Kettu-%3E%3D0.1.105%20%C2%B7%20Tier%202%20plugin-52525b?style=flat-square&labelColor=27272a" alt="Kettu >=0.1.105 · Tier 2 plugin"></a>
  <a href="#specialist-catalog-18-divisions--284-roles"><img src="https://img.shields.io/badge/specialists-284%20roles%20%C2%B7%2018%20divisions-52525b?style=flat-square&labelColor=27272a" alt="284 roles · 18 divisions"></a>
</p>

<p>
  <a href="#screenshots--interface-walkthrough"><b>Screenshots</b></a> &nbsp;·&nbsp;
  <a href="#architecture-overview"><b>Architecture</b></a> &nbsp;·&nbsp;
  <a href="#feature-highlights"><b>Features</b></a> &nbsp;·&nbsp;
  <a href="#routing--dispatch-pipeline"><b>Routing</b></a> &nbsp;·&nbsp;
  <a href="#installation--quick-start"><b>Install</b></a> &nbsp;·&nbsp;
  <a href="#usage--agent-tools"><b>Usage</b></a> &nbsp;·&nbsp;
  <a href="#views--settings"><b>Settings</b></a> &nbsp;·&nbsp;
  <a href="#development--testing"><b>Development</b></a> &nbsp;·&nbsp;
  <a href="#acknowledgements--license"><b>Credits</b></a> &nbsp;|&nbsp;
  <a href="./README.zh-CN.md"><b>简体中文</b></a>
</p>

</div>

---

**Agency Agents (`agency-agents`)** is a local bilingual intent router and native Bot orchestration plugin running inside Kettu's QuickJS WebAssembly sandbox. It bundles 284 domain specialist roles across 18 divisions and 4 cross-functional NEXUS team playbooks into a readable multi-line local catalog, classifies user intent offline in under `5 ms` before a message is sent, reuses existing host steward Bots non-destructively, provisions missing `@ag-*` specialist Bots on demand, and dispatches isolated jobs via Kettu's native `handoff_to_bot` with automatic main-session wakeup.

- **Six Views & Dual Statusbar Pills**: Ships an Agency Command Center page, an 18-division side directory panel, role profile views, a dispatch form, a quick-setup status card, and inline thread tool cards, paired with side-by-side `Specialists` and per-session `Agency Router · ON/OFF` statusbar pills.
- **Offline Sandbox & Anti-False-Positive Guards**: Declares zero `network` permissions; all binary-searched vocabulary indexes, generic meta-word suppression (`GENERIC_META_TOKENS`), and the `55%` default confidence gate execute entirely in local memory so casual acknowledgements and meta questions stay in the current thread.
- **Read-Only Host Bot Affinity & Multi-Channel Switchboard**: Non-destructively links and reuses matching custom Bots already configured on your host without modifying their configurations, while offering an optional `@ag-director` switchboard Bot for cross-project orchestration across Feishu, Telegram, Webhooks, and scheduled Routines.

## Table of Contents

- [Screenshots & Interface Walkthrough](#screenshots--interface-walkthrough)
- [Architecture Overview](#architecture-overview)
- [Feature Highlights](#feature-highlights)
- [Routing & Dispatch Pipeline](#routing--dispatch-pipeline)
- [Specialist Catalog (18 Divisions · 284 Roles)](#specialist-catalog-18-divisions--284-roles)
- [Installation & Quick Start](#installation--quick-start)
- [Usage & Agent Tools](#usage--agent-tools)
- [Views & Settings](#views--settings)
- [Permissions & Privacy](#permissions--privacy)
- [Development & Testing](#development--testing)
- [Acknowledgements & License](#acknowledgements--license)

---

## Screenshots & Interface Walkthrough

| 1. Agency Command Center (`hub`) | 2. Auto-Routing & Dual Statusbar Pills (`session.beforeSend`) |
| :---: | :---: |
| ![Agency Command Center](../.kettu/screenshots/01-command-center.png) | ![Session Auto-Routing & Dual Statusbar Pills](../.kettu/screenshots/02-statusbar-auto-routing.png) |
| Browse 284 roles, 18 divisions, 4 NEXUS team packs, live `read_bot_work` ledger, and inline intent dispatch testing. | Non-destructive `prompt.attach` handoff to `@ag-database-optimizer` (`95%` match) with side-by-side `Specialists` and per-session `Agency Router · ON/OFF` pills. |
| **3. 18-Division Directory & Role Profile (`catalog-pane` & `role-detail`)** | **4. Parallel Multi-Bot Team Dispatch (`/agency-team` & `dispatch-form`)** |
| ![18-Division Directory & Role Profile](../.kettu/screenshots/03-specialists-directory.png) | ![Parallel Multi-Bot Team Dispatch](../.kettu/screenshots/04-team-dispatch.png) |
| Composer `@ag-` mention popup, full `ROLE.md` persona viewer, and 18-division side panel with `Linked`, `Ready`, and `On-demand` badges. | `/agency-team` fanning out parallel worktree jobs across `@ag-frontend-developer`, `@ag-backend-architect`, `@ag-database-optimizer`, and `@ag-api-tester`, plus the 18-division quick dispatch form. |

---

## Architecture Overview

<p align="center"><img src="../docs/assets/architecture.svg" alt="Agency Agents Layered Architecture Overview" width="100%"></p>

```mermaid
flowchart LR
    subgraph Entry["1. Entry & Session Triggers"]
        Chat["User Chat Input (session.beforeSend)"]
        Cmd["Slash Commands (/agency · /agency-team · /agency-hire)"]
        Mention["Composer @ag-* Mentions & Cmd/Ctrl+K Search"]
        Views["6 Declarative Views + Dual Statusbar Pills"]
        Ext["Optional External Switchboard (@ag-director)"]
    end

    subgraph Core["2. QuickJS Tier 2 Sandbox Core"]
        Gate["Loop Guard + 3-Tier Per-Session Toggle"]
        Guard["Short-Ack Filter + GENERIC_META_TOKENS Cap"]
        Scorer["6-Signal Bilingual Scorer (55% Default Gate)"]
        Catalog["3-Tier Lazy-Loaded Catalog (284 Roles · 4 NEXUS Packs)"]
        Resolver["3-Tier Target Bot Resolver + 5 MCP Tools"]
    end

    subgraph Exec["3. Target Bot Execution & Delivery"]
        HostBots["Custom Host Steward Bots (Read-Only Reuse)"]
        AgBots["On-Demand @ag-* Specialist Bots (with Dir Grants)"]
        Handoff["Native Kettu handoff_to_bot Parallel Jobs"]
        Wakeup["Isolated Delivery → Main-Session Wakeup & Summary"]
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

> **Layering & Execution Boundaries**: `sh.kettu/main.js` runs inside a QuickJS Wasm sandbox with no Node.js globals, no DOM, and no network access. To stay well within Kettu's `500 ms` wall-clock budget for `session.beforeSend` (including cold start), the build compiler splits the 284-role catalog into three lazy-loaded tiers: Tier 1 parses only lightweight routing headers and pre-sorted integer binary-search arrays (`~65–95 ms` cold start, `< 2 ms` warm routing); Tier 2 merges bilingual summaries and tags on demand when views or search open; Tier 3 splits full `ROLE.md` prompts only when provisioning a Bot or viewing a role profile. See [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) for internal design details and [`docs/USAGE.md`](../docs/USAGE.md) for scenario workflows.

---

## Feature Highlights

| Module | Capabilities |
| --- | --- |
| **Specialist Catalog & Team Playbooks** | Bundles **284 specialist roles** across 18 divisions plus **4 cross-functional NEXUS playbooks** (`startup-mvp`, `enterprise-feature`, `marketing-campaign`, `incident-response`), each with English and Chinese names, descriptions, trigger keywords, and `ROLE.md` workflows. |
| **Offline Bilingual Router & Meta Guards** | Classifies English, Chinese, and mixed tech-stack prompts locally; includes short-reply filtering, `GENERIC_META_TOKENS` capping (`<= 20%`), unresolved `@ag-*` fallthrough protection, and a **`55%` default confidence threshold**. |
| **Host Steward Bot Affinity** | When `reuseExistingHostBots` is enabled (default), non-destructively maps 37 high-frequency roles across 9 universal domain categories (`frontend`, `backend`, `database`, `testing`, `code-review`, `devops`, `product`, `security`, `architecture`) to matching custom Bots already configured on your host in read-only mode. |
| **On-Demand Provisioning & Closed-Loop Handoff** | Lazily creates missing `@ag-<slug>` Bots without confirmation dialogs (origami animal avatar, bilingual summary, `ROLE.md`, and current project folder grant), then guides native `handoff_to_bot` execution with automatic main-session wakeup. |
| **Dual Statusbar Pills** | `agency-status` opens the 18-division specialist directory side panel; `agency-route-toggle` switches auto-routing `ON / OFF` independently per session (with New Session draft presetting, 300-session LRU persistence, and `DIRECT` loop-guard display inside Bot threads). |
| **Declarative Views & Quick Actions** | Provides 6 WCAG 2.1 AA compliant declarative views, 7 UI slots (including composer draft matching and message-selection dispatch), 1 `@` role mention source, and 5 `Cmd/Ctrl+K` global search actions. |
| **Optional External Channel Switchboard** | Tucks an optional `@ag-director` switchboard Bot inside a collapsed disclosure in the Command Center, pre-configured with cross-project `computer` grants to triage via `route_task` across Feishu, Telegram, Webhooks, and scheduled Routines. |

---

## Routing & Dispatch Pipeline

<p align="center"><img src="../docs/assets/routing-flow.svg" alt="Message Triage, False-Positive Guards, and 3-Tier Bot Dispatch Pipeline" width="100%"></p>

### Routing Modes Quick Reference

| Mode (`autoRouteMode`) | Trigger Condition | Session Behavior & Use Case |
| --- | --- | --- |
| `auto_handoff` (default) | Scores `>= 55%` threshold | Attaches a target specialist and Bot readiness card guiding the active agent to call native `handoff_to_bot` (calling `provision_bot` first if missing), executing in an isolated Bot thread and waking the calling session on completion. |
| `auto_persona` | Scores `>= 55%` threshold | Does not spawn or switch to a separate Bot session; attaches the matched specialist's full `ROLE.md` instructions directly to the current turn so the active agent adopts that persona inline. |
| `suggest_only` | Scores `>= 55%` threshold | Attaches a quiet one-line specialist recommendation and ready `@handle` without initiating a Bot handoff, letting the current agent answer directly. |
| `off` | Explicit `/agency*`, `@`, or UI | Disables global automatic routing by default; individual project sessions can still be toggled `ON` (promoted to `auto_handoff`) via the statusbar pill, or invoked explicitly via `/agency*` and resolved `@ag-<specialist>` handles. |

### False-Positive Guards & Per-Session Isolation Rules

- **Anti-Recursion Loop Guard**: Inside `bot_work`, `subagent`, `routine`, `task`, and regular specialist `bot_main` sessions, `session.beforeSend` returns `undefined` immediately and the statusbar displays `Specialist Bot · DIRECT`; only the dedicated `@ag-director` main chat receives `[Agency Director Routing Intelligence]` context attachments.
- **Conversational Noise & Generic Meta-Word Suppression**: Short acknowledgements (`ok`, `thanks`, `continue`, `LGTM`, `好的`, `继续`) are bypassed by `isConversationalNoise`. When every matched token in a message belongs to `GENERIC_META_TOKENS` (such as standalone discussions about `Bot`, `plugin`, `role`, `feature`, `router`, `switch`, `threshold`, `changelog`, or `@ag-director` without concrete tech-stack or deliverable signals), confidence is hard-capped at `<= 20%` with `reason: "generic_only"` and skipped.
- **Strict Explicit Trigger Validation**: Only leading `/agency`, `/agency-team`, `/agency-hire` slash commands or `@ag-<specialist>` handles resolved against the 284-role catalog count as explicit triggers. Mentioning `@ag-director` or an unknown `@ag-*` handle inside a question neither lowers the `55%` threshold nor bypasses a session's `OFF` toggle.

### 3-Tier Target Bot Resolution Priority

| Priority | Source (`source`) | Resolution Logic & Grant Policy |
| :---: | --- | --- |
| **1** | `binding` (Custom User Binding) | Checks `roleBindings` in plugin local storage for a user-pinned target Bot handle or ID first. |
| **2** | `agency` (Dedicated `@ag-*` Bot) | Reuses an existing dedicated `@ag-<slug>` Bot on the host if one has already been provisioned for the role. |
| **3** | `affinity` (Host Steward Bot) | When `reuseExistingHostBots = true`, non-destructively matches custom domain Bots already configured on your host across 9 universal domain categories; if none exists and `autoProvisionBots = true`, creates `@ag-<slug>` on demand with the configured `defaultProjectGrantLevel` directory grant. |

---

## Specialist Catalog (18 Divisions · 284 Roles)

### 4 NEXUS Team Playbooks

| Playbook (`slug`) | Name | Coordination Tier | Roster Size | Typical Scenario |
| --- | --- | --- | --- | --- |
| `startup-mvp` | Startup MVP Build | `NEXUS-Sprint` | 9 Core + 9 Extended | Greenfield 0-to-1 product delivery spanning sprint scoping, UX, frontend, backend, database schema, CI/CD, and release QA gates. |
| `enterprise-feature` | Enterprise Feature Delivery | `NEXUS-Sprint` | 15 Core + 7 Gatekeepers | Complex module delivery in established systems covering architecture review, security audit, legal compliance, and load benchmarking. |
| `marketing-campaign` | Multi-Channel Marketing Campaign | `NEXUS-Sprint` | 5 Core + 9 Channels | Integrated brand launch, social content strategy, paid media optimization, community seeding, and conversion attribution. |
| `incident-response` | Production Incident Response | `NEXUS-Micro` | 6 Responders + 4 Review | Sev1/P0 outage triage, database and container recovery, stakeholder status comms, and blameless post-mortem analysis. |

### 18 Specialist Divisions Overview (284 Roles)

| Division (`division`) | Division Name | Roles | Representative Specialists |
| --- | --- | :---: | --- |
| `engineering` | Engineering | 67 | Frontend Developer, Backend Architect, Code Reviewer, DevOps Automator, Database Optimizer / GaussDB, Software Architect, WeChat Mini Program, Feishu Integration |
| `specialized` | Specialized | 59 | Agents Orchestrator, MCP Builder, RAG Pipeline Engineer, LSP/Index Engineer, Legal Contract Reviewer, Resume Optimizer, Meeting Notes, Document Generator |
| `marketing` | Marketing | 37 | Growth Hacker, Content Creator, SEO Strategist, Xiaohongshu / Douyin / WeChat Official Account / Zhihu / Bilibili Strategists, Private Domain Operator, Cross-Border E-Commerce |
| `game-development` | Game Development | 21 | Unity Architect, Unreal World Builder, Godot Gameplay Scripter, Roblox Developer, Technical Artist, Game Economy Designer, Level & Narrative Designers |
| `gis` | Geographic Information (GIS) | 13 | Cesium 3D Scene Developer, Drone Photogrammetry Engineer, Remote Sensing Analyst, PostGIS Spatial DBA, Full-Stack WebGIS & Cartography |
| `security` | Security | 12 | Application Security Engineer, Cloud Security Architect, Penetration Tester, AI-Generated Code Security Auditor, Smart Contract Auditor, Zero-Trust Governance |
| `design` | Design | 10 | UI Designer, UX Architect, UX Researcher, Brand Guardian, Design System Token Strategist, Visual Storyteller |
| `sales` | Sales | 9 | Enterprise Account Strategist, Solutions Consultant, Public-Sector Presales Architect, Pipeline Nurture & Deal Review Analyst |
| `testing` | Testing | 9 | Test Automation Engineer, API Tester, Performance Benchmarker, Reality Checker, Evidence Collector, WCAG Accessibility Auditor |
| `paid-media` | Paid Media | 7 | Paid Search (SEM) Strategist, Paid Social Optimizer, Multi-Touch Attribution Modeler, ROAS Budget Allocator, Programmatic Media Buyer |
| `project-management` | Project Management | 7 | Senior Project Manager, Project Shepherd, Jira Workflow Steward, Delivery Risk Coordinator |
| `academic` | Academic | 6 | Literature Review Researcher, Historical Fact Checker, Statistical Methods Consultant, Academic Writing Editor, Peer-Review Analyst |
| `product` | Product | 6 | Product Manager, Sprint Prioritizer, Feedback Synthesizer, Trend Researcher, Pricing Strategist |
| `spatial-computing` | Spatial Computing | 6 | Apple visionOS Spatial Engineer, RealityKit / ARKit Interaction Developer, WebXR & Cockpit Spatial Designer |
| `support` | Support | 6 | Support Responder, Executive Summary Generator, Ticket Triage Lead, Knowledge Base Maintainer, Service Quality Analyst |
| `finance` | Finance | 5 | 3-Statement & DCF Financial Modeler, Budget Tracker, SaaS Unit-Economics Analyst, Tax & Risk Planning Advisor |
| `healthcare` | Healthcare | 3 | Healthcare IT Compliance Specialist, Clinical Coding & Billing Auditor, Medical Content Compliance Reviewer |
| `research` | Research | 1 | Deep Competitive Intelligence & Industry Research Analyst |

---

## Installation & Quick Start

> Requirements: Kettu `>= 0.1.105`. Keep **Allow agent handoff** enabled under **Kettu Settings → Agents → Bots** so sessions can spawn native Bot job cards and auto-wake on completion.

### 1. Install from GitHub URL or Marketplace

Install directly from the repository URL in **Kettu Extensions / Marketplace**, or invoke `install_extension` in a session:

```json
{
  "kind": "plugin",
  "source": "https://github.com/SakurajimMai/agency-agents"
}
```

Approve the 7 local plugin permissions (zero external network permissions) to activate the plugin.

### 2. Local Clone & Source Build

```bash
git clone https://github.com/SakurajimMai/agency-agents.git
cd agency-agents

# Recompile the human-readable multi-line sandbox bundle sh.kettu/main.js after editing src/*.mjs
npm run build
```

> **Note**: Do not run bare `npm install` inside this repository. `@kettuai/plugin-api` is injected locally into `node_modules/@kettuai/plugin-api/` by Kettu's `create_plugin` tool and is not published to the public npm registry. All build and test scripts rely exclusively on the Node.js standard library.

After loading the local folder in Kettu once via `install_extension`, run `reload_plugin` to hot-reload script edits; re-run `install_extension` whenever `plugin.json` permissions, `skills/`, `sh.kettu/commands/`, or `sh.kettu/roles/` change.

### 3. Verify Dual Statusbar Pills & Host Bot Affinity

Once loaded, two statusbar pills appear on the chat composer bar:
- **`Specialists · 284 · N Bots`**: Click to open the 18-division specialist directory side panel.
- **`Agency Router · ON`**: Indicates automatic specialist triage is active for the current session (click anytime to toggle `ON / OFF` for that session only).

If your host already has custom domain Bots configured, open **Agency** in the sidebar and click the primary **Sync Existing Host Bots** button to scan and link them non-destructively.

### 4. Send Your First Domain Task

Send a concrete technical or domain request in any regular session with `Agency Router · ON`:

```text
Optimize rendering performance for this React + Tailwind table component and audit keyboard focus accessibility
```

Within `5 ms`, the plugin matches `ag-frontend-developer` (non-destructively reusing a matching custom host Bot if present, or creating `@ag-frontend-developer` on demand), attaches a non-destructive routing card guiding the active agent to dispatch a `handoff_to_bot` job, and wakes the main thread with a consolidated summary when the specialist Bot finishes.

---

## Usage & Agent Tools

### Slash Commands

All 3 slash commands work explicitly regardless of whether the current session's statusbar toggle is `ON` or `OFF`:

| Command | Syntax | Behavior |
| --- | --- | --- |
| `/agency` | `/agency <task>` | Routes and dispatches a single task in English or Chinese to the best-matching domain specialist Bot. |
| `/agency-team` | `/agency-team <goal>` | Decomposes a cross-functional goal across 2–5 complementary specialists, fanning out parallel `handoff_to_bot` jobs in one turn and synthesizing their deliverables. |
| `/agency-hire` | `/agency-hire <specialist>` | Searches and provisions Bots by role ID, handle, division slug, or NEXUS playbook slug (e.g., `frontend-developer`, `security`, `startup-mvp`, `ag-director`). |

### `@` Mentions & `Cmd/Ctrl+K` Global Search Actions

- **Composer `@` Role Mentions (`mentions: ["role"]`)**: Type `@ag-` or domain keywords (`@ag-frontend-developer`, `@security`, `@postgis`, `@gaussdb`) in the chat composer to attach a specialist's `ROLE.md` workflow and target Bot readiness card to the current message (bounded under `16,000` characters).
- **Global Search Source (`agency-search`)**: Search all 284 specialist roles directly from `Cmd/Ctrl+K` and open their full profile view.
- **5 Global Command Palette Actions (`actions`)**:
  - `open-hub`: Open the Agency Command Center page.
  - `open-pane`: Open the 18-division Agency Specialists side panel.
  - `sync-host-bots`: Scan and link pre-existing host specialist Bots.
  - `toggle-session-routing`: Toggle auto-routing (`ON / OFF`) for the active session only.
  - `create-director-bot`: Provision or sync the optional `@ag-director` external-channel switchboard Bot.

### 5 Agent MCP Tools Contract (`agency_agents__*`)

Every tool uses flat scalar JSON Schema parameters (no nested objects or array inputs) per Kettu's plugin specification and pairs with `skills/agency-router/SKILL.md`:

| Full Tool Name | Flat Scalar Parameters (`inputSchema`) | Returned Data & Purpose |
| --- | --- | --- |
| `agency_agents__route_task` | `task` (required), `division?`, `topK?` (1..10) | Runs offline bilingual scoring across 284 roles, returning Top-K candidates, confidence scores, matched signals, host Bot readiness, and multi-role team decompositions. |
| `agency_agents__provision_bot` | `role` (required), `agent?`, `grantProject?`, `forceUpdate?` | Ensures a Kettu Bot exists for a specialist (including `ag-director`): reuses linked host Bots in read-only mode or creates `@ag-*` with project folder (or cross-project `computer`) grants. |
| `agency_agents__dispatch_bot` | `task` (required), `role?`, `title?`, `contextSummary?`, `grantProject?`, `mode?` | One-step auto-routing (when `role` is omitted), on-demand Bot provisioning, `handoff_to_bot` job dispatch, and local dispatch ledger recording. |
| `agency_agents__list_roles` | `division?`, `query?`, `onlyProvisioned?`, `limit?` (1..284) | Filters and searches the 284-role catalog by division slug, bilingual keyword query, or active Bot link status. |
| `agency_agents__get_role` | `role` (required), `includePrompt?` (default `true`) | Reads full bilingual metadata, live linked Bot status, recent `read_bot_work` job summaries, and full `ROLE.md` instructions for any role or `ag-director`. |

---

## Views & Settings

### Declarative Views & UI Slots

| View / Slot ID | Kind | Key Capabilities |
| --- | --- | --- |
| `hub` (mounted at `sidebar.page: agency-hub`) | `page` | Agency Command Center: global and active-session routing status, metrics overview, host Bot sync and 4 NEXUS team pack buttons, collapsed optional `@ag-director` disclosure, interactive route tester & dispatch form, live Bot work ledger (zero idle polling when empty), and 18-division filter table. |
| `catalog-pane` (mounted at `statusbar.item: agency-status`) | `list` (`pane: true`) | Session side-panel directory: browse all 284 specialists grouped by 18 divisions with accessible `Linked`, `Ready`, or `On-demand` status badges. |
| `role-detail` | `detail` | Specialist profile view: inspect bilingual specialties, ideal scenarios, host Bot affinity, recent work items, and full `ROLE.md` prompts (including `ag-director`), with 1-click dispatch or new-chat `@handle` prefill. |
| `dispatch-form` | `form` | Standalone dispatch form: auto-match best specialist or use first-letter keyboard type-ahead across 18 divisions (no leading decorative emojis), manual `@handle` override, and project grant toggle. |
| `plugin-status` | `actions` (`page: true`) | Plugin management quick-setup card: summarizes routing mode, threshold, linked Bots, dispatches, and 3-step quick guide with shortcuts to Command Center, side directory, host Bot sync, Startup MVP pack, and optional `@ag-director`. |
| `tool-card` (mounted at `thread.tool-card: agency-tool-card`) | `detail` | Inline conversation card: renders matched specialists, confidence scores, and Bot job links directly inside the thread whenever `route_task`, `provision_bot`, or `dispatch_bot` runs. |
| `agency-route-toggle` / `match-specialist` / `dispatch-message` | `statusbar` / `composer` / `message` | Per-session `ON / OFF / DIRECT` statusbar switch, composer draft matcher (passing drafts up to `12,000` chars losslessly via bounded memory cache), and message/selection 1-click Bot dispatch action. |

**Anti-False-Positive Tuning & UI Streamlining**:
- **Default Confidence Threshold Tuned to `55%`**: Raised `minConfidence` default to `55%`, paired with `GENERIC_META_TOKENS` capping (`<= 20%`) and unresolved `@ag-*` fallthrough fixes so discussions about plugins, toggles, thresholds, or standalone words like `Bot` never misroute, while concrete engineering and domain tasks (`60%–98%`) route reliably.
- **De-emphasized `@ag-director` on Hero Screen, Completed External Switchboard Support**: Because regular desktop sessions already auto-route seamlessly via the statusbar `Agency Router · ON/OFF` pill without needing a director Bot, `hub` keeps `Sync Existing Host Bots` as the primary setup action, tucks `@ag-director` inside the collapsed `hub-director-disclosure` (`open: false`) section, and equips provisioned `@ag-director` Bots with cross-project `computer` grants and attachment-free `route_task` triage for Feishu, Telegram, Webhooks, and scheduled Routines.

### Plugin Settings (Kettu `Plugin Settings → Agency Agents`)

| Setting Key | Type | Description |
| --- | --- | --- |
| `autoRouteMode` | `select` | Global default routing mode for regular sessions: `auto_handoff` (default, hand off to specialist Bot), `auto_persona` (attach specialist `ROLE.md` inline), `suggest_only` (quiet recommendation note), `off` (disable auto-routing unless toggled `ON` per session or invoked via `/agency*` / UI). |
| `minConfidence` | `number` | Minimum routing confidence threshold from `10%` to `100%` (step `5%`), **default `55%`**. Messages scoring below this threshold stay in the current session. |
| `autoProvisionBots` | `boolean` | Default `true`. Lazily creates missing `@ag-<slug>` specialist Bots on demand when a matched role has no Bot yet. |
| `reuseExistingHostBots` | `boolean` | Default `true`. Non-destructively routes matching tasks to custom domain Bots already configured on your host first without overwriting user configurations. |
| `defaultBotAgent` | `agent` | Default Kettu agent bound to newly created `@ag-*` Bots; leave empty to inherit the calling session's agent or workspace default. |
| `defaultProjectGrantLevel` | `select` | Default `"commands"`. Project access level granted when provisioning a Bot: `none`, `read`, `write`, `commands`, `full` (also controls the cross-project `computer` grant level when creating `@ag-director`). |
| `showBotWorkInProjects` | `boolean` | Default `true`. Displays specialist Bot work sessions in the project sidebar so you can inspect progress and collaborate directly. |

---

## Permissions & Privacy

| Permission | Purpose |
| --- | --- |
| `tools` | Exposes the 5 `agency_agents__*` routing and Bot orchestration tools (`route_task`, `provision_bot`, `dispatch_bot`, `list_roles`, `get_role`) to workspace agents. |
| `workspace.read` | Reads `workspace.bots`, agents, and projects, and listens to `workspace.changed` for live host Bot affinity matching. |
| `sessions.summary` | Inspects session origin (`user`, `bot_main`, `bot_work`, etc.) and project metadata for loop-guard protection and per-session toggle scoping. |
| `prompt.attach` | Attaches non-destructive specialist dispatch cards in `session.beforeSend` and powers `@` specialist role mentions in the composer. |
| `projects.paths` | Resolves `projectPath` for the active session's project so newly provisioned `@ag-*` Bots can be pre-granted project folder access per user settings. |
| `bots.manage` | Calls Kettu's native `create_bot`, `update_bot`, `get_bot`, `handoff_to_bot`, and `read_bot_work` tools to manage `@ag-*` Bots and live work ledgers. |
| `sessions.content` | Reads outgoing message text in `session.beforeSend` for sub-5ms local intent scoring (paired with `prompt.attach`; never rewrites user message bubbles). |

- **Zero External Network Access**: `plugin.json` requests zero `network` permissions and the QuickJS sandbox exposes no `fetch` or socket APIs. All tokenization, scoring, and Bot resolution execute 100% offline in local memory with zero cloud calls or telemetry.
- **Read-Only Host Bot Preservation**: Pre-existing non-`@ag-*` user Bots on the host are only linked for `handoff_to_bot` job dispatch; the plugin never calls `update_bot` or `delete_bot` on user-created Bots.
- **Non-Destructive Prompt Attachments**: Uses `prompt.attach` rather than `prompt.rewrite`, keeping the user's original chat message untouched.
- **Explicit Least-Privilege Grants**: Folder and computer grants for newly provisioned `@ag-*` Bots strictly follow `defaultProjectGrantLevel`; setting it to `none` grants zero pre-authorized paths.
- **Bounded Local Storage**: Plugin `storage` retains only custom role bindings (`roleBindings`), the 50 most recent job summaries (`dispatchHistory`), aggregate counters (`routerStats`), and a 300-session LRU toggle map (`sessionRouteOverrides`), storing zero secrets or raw conversation transcripts.

---

## Development & Testing

```bash
# 1. Deterministically compile the embedded multi-line catalog + src/*.mjs into readable sh.kettu/main.js
npm run build

# 2. Run strict TypeScript typechecking against @kettuai/plugin-api/index.d.ts
npm run check

# 3. Execute all sandbox integration, anti-false-positive, WCAG accessibility, listing & Tier-2 scanner tests
node --test
```

When upstream `msitarzewski/agency-agents` adds roles or updates NEXUS playbooks, clone upstream into a temporary folder outside the repo and run the sync pipeline:

```bash
git clone --depth 1 https://github.com/msitarzewski/agency-agents.git /tmp/agency-agents-upstream
node scripts/sync-upstream.mjs --upstream /tmp/agency-agents-upstream
rm -rf /tmp/agency-agents-upstream
npm run build && npm run check && node --test
```

**Kettu Marketplace Build & Readability Constraints**:
- Zero binary archives (`.gz`, `.zip`) in the repository; `assets/icon.png` and `.kettu/screenshots/*.png` (`<= 512 KB` each) are the only binary files, total non-ignored files stay `< 400`, and total package size stays `< 10 MB`.
- `sh.kettu/main.js` remains `< 8 MB` in human-readable multi-line format (`avgLineLength < 60`, `maxLineLength <= 450`) with zero Kettu Marketplace Tier-2 static scanner hits.
- Root [`README.md`](../README.md) and [`README.zh-CN.md`](../README.zh-CN.md) stay concise and HTML-free for Kettu's in-app plugin page, while `.github/README.md` and `.github/README.zh-CN.md` serve full GitHub repository documentation.
- See [`docs/USAGE.md`](../docs/USAGE.md), [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md), and [`CHANGELOG.md`](../CHANGELOG.md) for further details.

### Repository Structure

```text
agency-agents/
├── plugin.json                      # Agent Plugins 1.1.0 manifest (extensions["sh.kettu"], v0.1.4)
├── package.json                     # Build, typecheck, and test scripts (zero runtime npm dependencies)
├── jsconfig.json                    # Strict TypeScript CommonJS + ES2022 typecheck configuration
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
├── LICENSE                          # MIT License including upstream attribution notice
├── assets/
│   └── icon.png                     # Square PNG plugin icon
├── data/
│   └── i18n-zh-supplement.json      # Simplified Chinese role names, summaries, and localized domain keywords
├── docs/
│   ├── USAGE.md                     # Default English scenario handbook and troubleshooting guide
│   ├── USAGE.zh-CN.md               # Simplified Chinese scenario handbook and troubleshooting guide
│   ├── ARCHITECTURE.md              # Default English architecture and maintainer guide
│   ├── ARCHITECTURE.zh-CN.md        # Simplified Chinese architecture and maintainer guide
│   ├── plugin-api-spec.md           # @kettuai/plugin-api v1.1.0 contract and capability reference
│   └── assets/
│       ├── architecture.svg         # Default English layered architecture diagram (pure UTF-8 XML)
│       ├── architecture.zh-CN.svg   # Simplified Chinese layered architecture diagram (pure UTF-8 XML)
│       ├── routing-flow.svg         # Default English routing guards & 3-tier Bot dispatch diagram
│       └── routing-flow.zh-CN.svg   # Simplified Chinese routing guards & 3-tier Bot dispatch diagram
├── scripts/
│   ├── catalog-loader.mjs           # Lossless loader extracting the 284-role catalog from sh.kettu/main.js
│   ├── build.mjs                    # Zero-dependency readable bundler compiling sh.kettu/main.js
│   └── sync-upstream.mjs            # Upstream msitarzewski/agency-agents sync and Kettu contract validator
├── src/
│   ├── router.mjs                   # Pure ES2022 bilingual intent router, meta-word guard, and team decomposer
│   ├── bot-manager.mjs              # Host Bot affinity, lazy provisioning, computer grants, and LRU toggles
│   ├── views.mjs                    # 6 WCAG 2.1 AA declarative views, 7 slots, @mentions, and search actions
│   └── runtime.mjs                  # Top-level synchronous event listeners and 5 Agent MCP tool exports
├── sh.kettu/
│   ├── main.js                      # Compiled single-file human-readable sandbox script (< 8 MB, avgLine < 60)
│   ├── commands/
│   │   ├── agency.md                # /agency single-task specialist routing command
│   │   ├── agency-team.md           # /agency-team parallel multi-specialist orchestration command
│   │   └── agency-hire.md           # /agency-hire role, division, and NEXUS playbook provisioning command
│   └── roles/
│       └── agency-director.md       # Agency Director (@ag-director) session role definition
├── skills/
│   └── agency-router/
│       └── SKILL.md                 # Workspace skill governing routing cards and native handoff_to_bot protocol
└── test/
    ├── plugin.test.mjs              # End-to-end sandbox, accessibility, listing, and bundle tests
    └── router.test.mjs              # 284-role contract, bilingual benchmark accuracy, and latency tests
```

---

## Acknowledgements & License

| Project / Resource | License | Contribution & Reference |
| --- | --- | --- |
| [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) | MIT | Upstream 18 specialist divisions, 284 domain specialist role definitions, and 4 cross-functional NEXUS team workflows. |
| [Kettu](https://www.kettu.sh) & `@kettuai/plugin-api` | Kettu Plugin API v1 | QuickJS WebAssembly sandbox runtime, declarative view system, native Bot lifecycle management, and `handoff_to_bot` coordination APIs. |
| [FJCPC-EDU/kettu-gateway](https://github.com/FJCPC-EDU/kettu-gateway) | MIT | Reference for Kettu plugin engineering documentation layout and dark-theme vector architecture diagram design tokens. |

### Open-Source License Attribution

- **Plugin License**: **Agency Agents for Kettu (`agency-agents`)** is released under the [MIT License](../LICENSE).
- **Upstream Role Catalog Attribution**: Specialist role prompts and NEXUS team playbooks compiled into `sh.kettu/main.js` are adapted from [The Agency (`msitarzewski/agency-agents`)](https://github.com/msitarzewski/agency-agents) created by Michael Sitarzewski (`Copyright (c) 2025 Michael Sitarzewski`, MIT License). Full copyright and permission notices are preserved in [`LICENSE`](../LICENSE).
- **Kettu Plugin API Types**: Type definitions and local sandbox test harnesses under `node_modules/@kettuai/plugin-api` are generated by Kettu's `create_plugin` toolchain.

<p align="center"><sub>Questions, bug reports, or feature ideas? Open an issue on <a href="https://github.com/SakurajimMai/agency-agents/issues">GitHub Issues</a>.</sub></p>
