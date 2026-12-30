# Agency Agents for Kettu · Agency 专家团队插件

Aggregates **284 specialist AI roles across 18 divisions** and **4 NEXUS team runbooks** from [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) into a native [Kettu](https://www.kettu.sh) plugin — with `< 5 ms` bilingual (中文 + English) intent routing, Existing Host Bot Affinity, on-demand Kettu Bot provisioning, and automatic `handoff_to_bot` task dispatch.

将 [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) 的 **18 大部门、284 位领域专家角色** 与 **4 套 NEXUS 实战团队剧本** 深度集成至 Kettu：支持毫秒级中英双语意图路由、自动复用宿主机已有专家 Bot、按需一键创建专属 `@ag-*` Bot，并在发送消息时自动派发给匹配的专家 Bot 执行任务。

---

## Key Features · 核心特性

- **284 Specialists · 18 Divisions · 4 NEXUS Team Packs**
  Covers Engineering (67), Specialized (59), Marketing (37), Game Development (21), GIS (13), Security (12), Design (10), Sales (9), Testing (9), Paid Media (7), Project Management (7), Academic (6), Product (6), Spatial Computing (6), Support (6), Finance (5), Healthcare (3), and Research (1), with idiomatic English and Simplified Chinese metadata and `ROLE.md` instructions.
- **Automatic Bilingual Message Routing (`session.beforeSend`, `< 5 ms`)**
  Classifies incoming user prompts in Chinese, English, or mixed technical stacks strictly inside Kettu's 500 ms pre-send hook budget using a zero-network in-memory scorer, attaching structured `[Agency Auto-Router]` dispatch directives without modifying or cluttering the user's message bubble.
- **Existing Host Bot Affinity + Lazy On-Demand `@ag-*` Provisioning**
  Avoids flooding your sidebar with 284 Bots at install time. Automatically maps matching tasks to existing specialist Bots on your host (such as `@frontend`, `@backend`, `@leader`, `@qaengineer`, `@codereviewe`, `@aiops`, `@product-manager`, `@security-engineer`, `@dba`) when `reuseExistingHostBots` is enabled, and lazily creates missing `@ag-<slug>` Bots on demand (`create_bot` + optional active project folder grant).
- **Native Kettu `handoff_to_bot` Ticket Flow**
  Coordinates with `skills/agency-router/SKILL.md` so the active session agent delegates via Kettu's built-in `handoff_to_bot` tool — displaying native Bot ticket cards in the thread and automatically waking your session when the specialist Bot finishes.
- **Rich Native Kettu UI, Commands, `@` Mentions & Agent Tools**
  - **Sidebar Page (`Agency` / `专家团队`)**: Stats dashboard, routing mode banner, interactive 1-click Router & Dispatch form, NEXUS Team Pack installers, 18-division filter bar, 284-specialist directory, and Bot Work Ledger.
  - **Session Side Panel (`Agency Catalog`)**: Grouped 18-division specialist browser beside your active conversation.
  - **Dual Bottom Statusbar Pills (`专家目录` + `专家路由 ON / OFF`)**: Two side-by-side statusbar pills under the composer — **`专家目录` / `Specialists` (`agency-status`)** shows `284 · N Bot(s)` and opens the 18-division `catalog-pane` side panel on click, while **`专家路由 ON / OFF` / `Agency Router ON / OFF` (`agency-route-toggle`)** toggles automatic specialist Bot routing ON or OFF for the active conversation in 1 click.
  - **Composer & Message Actions**: 1-click **Match Specialist** button in the composer, **Dispatch to Agency Bot** action on any message or text selection, and `Cmd/Ctrl+K` global Search source & toggle action.
  - **Composer `@` Menu**: Type `@ag-` (or search in Chinese/English) to attach any specialist persona and routing brief.
  - **Slash Commands**: `/agency <task>`, `/agency-team <goal>`, `/agency-hire <specialist>`.
  - **Agent Role**: Start any new session as **Agency Director** (`@ag-director`).

---

## Two-Tier Routing Control · 全局默认 + 单会话独立开关 (`Settings` + `Statusbar ON/OFF`)

Auto-routing supports **two-tier control** so you can mix specialist Bot dispatch with normal 1-on-1 chat effortlessly across concurrent tabs:

1. **Tier 1 — Global Default (`Settings → autoRouteMode`)**: Sets the workspace-wide default routing behavior for all conversations.
2. **Tier 2 — Per-Session Bottom Toggle (`专家路由 ON / OFF` / `Agency Router ON / OFF`)**: Right beside the **`专家目录` / `Specialists`** directory opener (`agency-status`) in the bottom statusbar under the message composer, click the **`专家路由 ON / OFF` (`agency-route-toggle`)** pill (or run **`Toggle Auto-Routing for Current Session (ON/OFF)`** from `Cmd/Ctrl+K` Search / the Agency Command Center) to flip auto-routing **ON** or **OFF** for **that conversation alone**:
   - Turning a session **OFF** puts it into normal chat mode while keeping explicit `/agency`, `/agency-team`, `/agency-hire`, and `@ag-*` triggers working on demand — without affecting any other open session.
   - Turning a session **ON** even when global `autoRouteMode` is `off` enables `auto_handoff` specifically for that conversation.
   - Clicking the **ON / OFF** pill inside a **New Session** draft composer before sending your first message pre-arms the chosen state for that new conversation and automatically resets subsequent new sessions back to your global default.

| Mode (`autoRouteMode`) | Behavior / 行为说明 |
| --- | --- |
| `auto_handoff` *(Default)* | Automatically scores user messages and instructs the session agent to hand off the task to the matched Kettu Bot (provisioning `@ag-<slug>` on demand if `autoProvisionBots` is on). |
| `auto_persona` | Attaches the matched specialist's `ROLE.md` instructions inline so the current session agent adopts the specialist persona directly without opening a separate Bot session. |
| `suggest_only` | Quietly attaches the top specialist recommendation while letting the current agent answer normally unless asked to hand off. |
| `off` | Disables automatic pre-send routing by default (unless a specific session is toggled **ON** via its bottom statusbar button); explicit `@ag-*` mentions, `/agency*` slash commands, UI dispatch buttons, and `agency_agents__*` tools remain active. |

---

## Slash Commands & Agent Tools · 命令与工具

### Slash Commands
- `/agency <task>` — Route a Chinese or English task and dispatch it to the best matching specialist Bot.
- `/agency-team <goal>` — Decompose a cross-functional goal into 2–5 specialists and fan out parallel `handoff_to_bot` tickets.
- `/agency-hire <specialist>` — Search and provision a specialist Bot, division lead, or NEXUS pack onto this Kettu host.

### Agent Tools (`agency_agents__*`)
- `agency_agents__route_task` (`{ task, division?, topK? }`)
- `agency_agents__provision_bot` (`{ role, agent?, grantProject?, forceUpdate? }`)
- `agency_agents__dispatch_bot` (`{ task, role?, title?, contextSummary?, grantProject? }`)
- `agency_agents__list_roles` (`{ division?, query?, onlyProvisioned?, limit? }`)
- `agency_agents__get_role` (`{ role, includePrompt? }`)

---

## Permissions · 权限说明

| Permission | Why It Is Needed / 用途 |
| --- | --- |
| `tools` | Exposes the 5 `agency_agents__*` routing, catalog, provisioning, and dispatch tools to all agents. |
| `bots.manage` | Creates/updates `@ag-*` specialist Bots (`create_bot`, `update_bot`), dispatches tasks (`handoff_to_bot`), and reads Bot work ledgers (`read_bot_work`). |
| `workspace.read` | Reads active Bots (`workspace.bots`), agents (`workspace.agents`), and projects (`workspace.projects`) to match existing host Bots in `< 5 ms`. |
| `sessions.summary` | Identifies session origin (`user` vs `bot_main` / `bot_work`) to prevent routing loops and scopes UI views to the active project. |
| `sessions.content` | Allows `session.beforeSend` to read the outgoing user prompt text so it can score specialist intent before the turn runs. |
| `prompt.attach` | Attaches non-destructive `[Agency Auto-Router]` directives on `session.beforeSend` and powers the composer `@` specialist mention menu. |
| `projects.paths` | Resolves the active project's folder path when granting newly provisioned `@ag-*` Bots access to the current project. |

---

## Development · 本地开发与测试

```bash
npm run build   # Bundles data/catalog.json.gz + src/*.mjs -> readable sh.kettu/main.js
npm test        # Runs zero-dependency sandbox tests via node --test (@kettuai/plugin-api/testing)
npm run check   # Typechecks sh.kettu/main.js against @kettuai/plugin-api/index.d.ts
```
