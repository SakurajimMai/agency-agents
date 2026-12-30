# Agency Agents Usage & Scenario Guide (USAGE.md)

> **English** · [简体中文](./USAGE.zh-CN.md)
>
> Step-by-step usage guide, multi-session workflow patterns, external-channel `@ag-director` setup, and troubleshooting for **Agency Agents (`agency-agents` v0.1.4)**. For architecture overview and installation, see [`.github/README.md`](../.github/README.md) (or the concise in-app guide [`README.md`](../README.md)); for internal design and build rules, see [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md); for release history, see [`CHANGELOG.md`](../CHANGELOG.md).

---

## Table of Contents

1. [First-Time Setup Checklist](#1-first-time-setup-checklist)
2. [Scenario 1: Mixing Casual Chat and Specialist Auto-Routing](#2-scenario-1-mixing-casual-chat-and-specialist-auto-routing)
3. [Scenario 2: Reusing Pre-Existing Host Steward Bots (Host Affinity)](#3-scenario-2-reusing-pre-existing-host-steward-bots-host-affinity)
4. [Scenario 3: Launching NEXUS Cross-Functional Team Playbooks](#4-scenario-3-launching-nexus-cross-functional-team-playbooks)
5. [Scenario 4: Per-Session Routing Toggle Isolation & Draft Presetting](#5-scenario-4-per-session-routing-toggle-isolation--draft-presetting)
6. [Scenario 5: Composer Match, Selection Dispatch, `@` Mentions & Optional `@ag-director`](#6-scenario-5-composer-match-selection-dispatch--mentions--optional-ag-director)
7. [Settings Tuning Reference](#7-settings-tuning-reference)
8. [Troubleshooting & FAQ](#8-troubleshooting--faq)

---

## 1. First-Time Setup Checklist

1. **Enable Native Bot Handoff in Kettu**:
   Open **Kettu Settings → Agents → Bots** and verify **Allow agent handoff** is enabled. This allows agents in regular sessions to invoke Kettu's native `handoff_to_bot` tool, render live Bot job cards, and wake the calling thread automatically upon completion.
2. **Check the Dual Statusbar Pills Beneath the Composer**:
   Open any chat session and confirm two statusbar pills appear side by side below the input box:
   - **`Specialists · 284 · N Bots` (`agency-status`)**: Click to open the 18-division, 284-specialist directory side panel (`catalog-pane`).
   - **`Agency Router · ON` (`agency-route-toggle`)**: Green `ON` indicates automatic specialist triage is active for the current session (default minimum confidence `55%`).
3. **Sync Existing Host Steward Bots (Recommended)**:
   If your host already has custom domain Bots configured, open **Agency** in the left sidebar and click the primary **Sync Existing Host Bots** button (or press `Cmd/Ctrl+K` and run `Sync Existing Host Bots`) to refresh affinity link counts immediately.

---

## 2. Scenario 1: Mixing Casual Chat and Specialist Auto-Routing

Most workspaces keep several chat tabs open simultaneously: some for general brainstorming, copy editing, or meta questions about tools, and others for frontend engineering, SQL tuning, or security reviews.

### Pattern A: Keep Global `auto_handoff` (Default) and Toggle Specific Tabs `OFF`
- **Built-In Anti-False-Positive Guards (`v0.1.3`)**: Keep `autoRouteMode = "auto_handoff"` and `minConfidence = 55%`.
  - **Short-Reply Bypass**: Conversational acknowledgements (`ok`, `thanks`, `continue`, `got it`, `LGTM`, `好的`, `继续`) are skipped immediately by `isConversationalNoise`.
  - **Generic Meta-Word Suppression**: Prompts matching only general vocabulary in `GENERIC_META_TOKENS` (for example, asking *"Do we still need an @ag-director Bot for desktop chat?"* or typing standalone words like `Bot`, `plugin`, `switch`, `threshold`, `changelog`) are hard-capped at `<= 20%` confidence and marked `generic_only`, staying in the current session without misrouting.
  - **Automatic Dispatch on Concrete Domain Signals**: Tasks carrying clear tech-stack or deliverable signals (such as *"Optimize rendering performance on this React + Tailwind data grid"* or *"Diagnose slow PostgreSQL queries and index bloat"*, typically scoring `60%–98%`) automatically receive a target specialist dispatch attachment.
- **Turn a Single Tab into Plain 1-on-1 Chat**:
  - Click **`Agency Router · ON`** in that session's statusbar to flip it to **`Agency Router · OFF`**.
  - That tab stays in plain 1-on-1 chat mode while your other engineering tabs remain `ON`.
  - Even inside an `OFF` session, explicit `/agency <task>`, `/agency-team <goal>`, or `@ag-<284-specialist-handle>` invocations remain available on demand.

### Pattern B: Set Global Mode to `off` and Opt In Specific Project Tabs
1. Set `autoRouteMode` to **`off`** in Plugin Settings so all new sessions start in plain chat mode (`Agency Router · OFF`).
2. Click **`Agency Router · OFF`** in any heavy engineering project tab to switch that session to **`ON`**, promoting it individually to `auto_handoff`.

### Pattern C: Use `auto_persona` for Inline Specialist Execution
- Set `autoRouteMode` to **`auto_persona`** in Plugin Settings.
- Whenever a message scores `>= 55%`, the plugin attaches the matched specialist's `ROLE.md` workflow directly to the current conversation instead of spawning a separate Bot thread, letting the active agent answer inline under those quality gates.

---

## 3. Scenario 2: Reusing Pre-Existing Host Steward Bots (Host Affinity)

When `reuseExistingHostBots` is `true` (default), target Bots are resolved in three tiers:

1. **Custom User Binding (`roleBindings`)**: User-pinned role-to-Bot bindings stored in plugin storage take top priority.
2. **Dedicated `@ag-<slug>` Bot**: If an `@ag-*` Bot with that exact role handle already exists on the host, it is reused directly.
3. **Host Steward Bot Affinity (`hostBotAffinity`)**: Dynamically matches 37 high-frequency specialist roles across 9 universal domain categories against custom non-`@ag-*` Bots already configured on your host:

| Domain Affinity Category | Automatically Linked Agency Specialist Roles (`hostBotAffinity`) |
| --- | --- |
| `frontend` | `Frontend Developer`, `UI Designer`, `UX Architect` |
| `backend` | `Backend Architect`, `API Platform Engineer`, `Senior Developer` |
| `architecture` | `Software Architect`, `Agents Orchestrator`, `Multi-Agent Systems Architect`, `Master Plan Architect`, `Senior Project Manager` |
| `testing` | `Test Automation Engineer`, `API Tester`, `Reality Checker`, `Evidence Collector`, `Performance Benchmarker`, `Test Results Analyzer` |
| `code-review` | `Code Reviewer`, `UI Finish-Gate Reviewer`, `Minimal Change Engineer` |
| `devops` | `DevOps Automator`, `Infrastructure Maintainer`, `Incident Response Commander`, `Platform Engineer` |
| `product` | `Product Manager`, `Sprint Prioritizer`, `Feedback Synthesizer` |
| `security` | `Application Security Engineer`, `Security Architect`, `Senior SecOps Engineer`, `AI-Generated Code Security Auditor`, `Penetration Tester`, `Cloud Security Architect` |
| `database` | `Database Optimizer`, `Database Reliability Engineer`, `GaussDB Expert Engineer`, `Data Engineer` |

> **Read-Only Preservation Rule**: When routing through affinity to a non-`@ag-*` user Bot, the plugin only dispatches `handoff_to_bot` work items and never calls `update_bot` to alter its name, underlying agent, avatar, grants, or `ROLE.md`. Disable `reuseExistingHostBots` in settings if you prefer every role to provision its own `@ag-*` Bot.

---

## 4. Scenario 3: Launching NEXUS Cross-Functional Team Playbooks

Four NEXUS playbooks (`startup-mvp`, `enterprise-feature`, `marketing-campaign`, `incident-response`) let you pre-provision a coordinated squad and fan out parallel work orders in a single turn.

### Step 1: Provision a NEXUS Team Pack
- **1-Click from Command Center**: Open **Agency** in the sidebar and click any playbook button under **Quick Setup & NEXUS Team Packs** (reuses linked host Bots automatically and creates `@ag-*` Bots only for missing core roles).
- **Via Slash Command**:
  ```text
  /agency-hire startup-mvp
  /agency-hire enterprise-feature
  /agency-hire marketing-campaign
  /agency-hire incident-response
  ```

### Step 2: Dispatch a Parallel Multi-Specialist Goal

```text
/agency-team Build a 0-to-1 SaaS subscription billing MVP:
1. Design the landing page and dashboard information architecture;
2. Implement the React + Tailwind workspace UI;
3. Design the PostgreSQL schema and REST authentication endpoints;
4. Set up GitHub Actions + Docker builds and Playwright smoke tests.
```

The main-session agent calls `agency_agents__route_task`, detects the `startup-mvp` playbook decomposition, fans out non-overlapping `handoff_to_bot` work items in parallel within the same turn, and synthesizes all deliverables once the specialist Bots wake the main thread.

---

## 5. Scenario 4: Per-Session Routing Toggle Isolation & Draft Presetting

You can toggle automatic routing for the active session from three entry points:
1. **Bottom Statusbar Pill**: Click **`Agency Router · ON / OFF`** (`agency-route-toggle`).
2. **`Cmd/Ctrl+K` Command Palette**: Run **`Toggle Auto-Routing for Current Session (ON/OFF)`**.
3. **Agency Command Center (`hub`) Banner**: When opened from a session context, the top status notice includes a session-scoped toggle button.

| Session Context | Statusbar Label | Runtime Behavior |
| --- | --- | --- |
| **Regular User Chat (`origin = "user"`)** | `Agency Router · ON` or `OFF` | Persisted per `sessionId` in local storage `sessionRouteOverrides` (300-session LRU) and restored across Kettu restarts. |
| **New Session Draft (before first message)** | `Agency Router · ON` or `OFF` | Presets the initial state for the upcoming session while explicitly locking all already-open tabs so their badges remain unaffected; atomically binds to the new `sessionId` once the first message is sent and resets the draft pill to the global default. |
| **Specialist Bot Thread (`bot_work` or specialist `bot_main`)** | `Specialist Bot · DIRECT` | Automatic anti-recursion loop guard is active; follow-up replies inside a specialist Bot session go straight to that specialist without secondary routing. |
| **`@ag-director` Main Thread** | `Agency Router · ON` or `OFF` | When `ON` inside `@ag-director`'s main chat, attaches `[Agency Director Routing Intelligence]` candidate rankings and Bot readiness metadata. |

---

## 6. Scenario 5: Composer Match, Selection Dispatch, `@` Mentions & Optional `@ag-director`

1. **Composer Toolbar `Match Specialist` (`match-specialist`)**:
   Write a task draft in the composer (supports lossless drafts up to `12,000` chars via bounded memory cache) and click `Match Specialist` to open a pre-filled **Dispatch to Specialist Bot (`dispatch-form`)** view. When the draft scores at or above `minConfidence` (default `55%`), the top specialist is pre-selected; otherwise it defaults to `Auto-match best specialist` for 1-click confirmation. Clicking with an empty composer opens the side directory panel.
2. **Message or Text Selection `Dispatch to Agency Bot` (`dispatch-message`)**:
   Highlight a plan snippet in an assistant response or click `Dispatch to Agency Bot` on any message action bar to convert that excerpt directly into an isolated specialist Bot job.
3. **Composer `@` Role Menu (`mentions: ["role"]`)**:
   Type `@ag-` or `@` followed by English or Chinese domain terms (`@ag-frontend-developer`, `@security`, `@godot`, `@小红书`) and pick a specialist to attach its `ROLE.md` specification and target Bot status to that turn.
4. **Optional Advanced Feature: External-Channel Switchboard Bot (`@ag-director`)**:
   - **When You Do Not Need It**: Everyday desktop chats in Kettu already triage and hand off tasks via the bottom `Agency Router · ON/OFF` pill without `@ag-director`.
   - **When to Use It**: Inbound messages from **Feishu, Telegram, Webhooks, or scheduled Routines** connect directly to a bound Bot rather than passing through a desktop user chat's `session.beforeSend` hook. Expand **Optional: External Channel Switchboard Bot (`@ag-director`)** in the **Agency (`hub`)** page (or run `/agency-hire ag-director`) to create a single unified entry Bot for those external channels.
   - **Cross-Project & Attachment-Free Self-Triage**: Provisioning `@ag-director` automatically attaches a host-wide `{ kind: "computer", hostId: null, level }` grant matching `defaultProjectGrantLevel`, and its `ROLE.md` instructs it to call `agency_agents__route_task({ task, topK: 5 })` first whenever no routing attachment is present, provision missing Bots on demand, and invoke `handoff_to_bot` (omitting `mode` to inherit grants cleanly) across projects.

---

## 7. Settings Tuning Reference

| Goal | Recommended Configuration |
| --- | --- |
| Trigger auto-handoff only on highly specific deep-domain prompts | Raise **`minConfidence`** from `55%` to **`65%–75%`**. |
| Route broader, shorter technical questions more eagerly | Lower **`minConfidence`** to **`40%–45%`** (`GENERIC_META_TOKENS` meta-word protection still applies). |
| Never auto-create new `@ag-*` Bots in the sidebar; use only existing host Bots | Set **`autoProvisionBots`** to **`false`** (unprovisioned roles fall back to reading `ROLE.md` inline). |
| Pin newly created `@ag-*` Bots to a specific harness/agent (e.g., `claude-code` or `codex`) | Pick the target agent in **`defaultBotAgent`**. |
| Restrict newly provisioned review or audit Bots to read-only project access by default | Set **`defaultProjectGrantLevel`** to **`"read"`** (or `"none"` to prompt when needed). |
| Hide child Bot work threads from the project sidebar | Set **`showBotWorkInProjects`** to **`false`** (progress remains visible in the Command Center work ledger). |

---

## 8. Troubleshooting & FAQ

### Q1: I sent a message, why didn't automatic specialist dispatch trigger?
Check the following in order:
1. Verify the bottom-right statusbar pill is not set to `Agency Router · OFF` (disabled for this session) or `Specialist Bot · DIRECT` (already inside a specialist Bot's own session).
2. Check whether the prompt is a short acknowledgement, contains only generic meta terms (`Bot`, `plugin`, `feature`, `switch`, `threshold`), or lacks concrete domain signals and scored below `minConfidence` (default `55%`). Prepend `/agency ` or mention `@ag-<specialist-handle>` to force explicit routing.
3. Verify `autoRouteMode` in Plugin Settings is not set to `off`.

### Q2: A specialist role matched, why did the current agent answer inline instead of creating a Bot job card?
This is the safe fallback path (Case D) defined in `skills/agency-router/SKILL.md`, typically caused by one of:
1. **Settings → Agents → Bots → Allow agent handoff** is turned off in Kettu, so `handoff_to_bot` is unavailable in the session.
2. `autoRouteMode` is set to `auto_persona` (inline persona attachment) or `suggest_only` (quiet suggestion).
3. `autoProvisionBots` is `false` and the matched niche specialist has no provisioned Bot on this host yet.
4. The active thread is running inside a subagent or workflow step.

### Q3: Why didn't mentioning `@ag-director` in a question trigger automatic Bot handoff?
`@ag-director` is the optional switchboard entry Bot rather than one of the 284 domain execution specialists. Version `0.1.3` specifically prevents unresolved `@ag-*` mentions in prose from dropping the confidence gate to `10%` or misrouting to unrelated Bots. To provision `@ag-director`, expand the optional disclosure in the Agency Command Center or run `/agency-hire ag-director`.

### Q4: Does the plugin send my chat messages to an external server for intent classification?
No. `plugin.json` requests zero `network` permissions and the QuickJS sandbox has no outbound network APIs. All bilingual vocabulary indexes, scoring logic, and readable `ROLE.md` prompts live inside local `sh.kettu/main.js` memory and execute 100% offline.
