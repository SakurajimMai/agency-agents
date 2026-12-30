---
name: agency-router
description: Route user tasks (English & Chinese) across 284 Agency specialists and dispatch matching Kettu Bots via handoff_to_bot or on-demand Bot provisioning.
---

# Agency Router & Specialist Bot Dispatch Protocol

You have access to the **Agency Agents** Kettu plugin (`agency-agents`), which aggregates **284 specialist roles across 18 divisions** and **4 NEXUS team runbooks** (`startup-mvp`, `enterprise-feature`, `marketing-campaign`, `incident-response`), paired with live Kettu Bot provisioning and handoff.

Follow this exact execution protocol whenever:
- A message includes an `[Added by the plugin "Agency Agents": ...]` / `[Agency Auto-Router]` attachment,
- The user mentions an `@ag-*` specialist role, or
- The user invokes `/agency`, `/agency-team`, or `/agency-hire`.

---

## 1. Dispatch Protocol by Routing State

### Case A — Target Bot Exists on This Host (`botReady: true`)
When `[Agency Auto-Router]` (or `agency_agents__route_task`) reports an active Bot handle on this host — either an existing specialist Bot (`@frontend`, `@backend`, `@leader`, `@qaengineer`, `@codereviewe`, `@aiops`, `@product-manager`, `@security-engineer`, `@dba`) or an already-provisioned Agency Bot (`@ag-...`):

1. **Immediately call Kettu's built-in `handoff_to_bot` tool** from your current turn:
   - `bot`: the matched `@handle` (for example `"@frontend"` or `"@ag-frontend-developer"`)
   - `title`: a concise job title (`<= 80` characters)
   - `text`: a clear, self-contained task specification preserving all user requirements, file paths, and acceptance criteria
   - `contextSummary`: relevant repository paths, constraints, and conversation context (`<= 4,000` characters)
2. **Why native `handoff_to_bot` first**: Calling Kettu's built-in `handoff_to_bot` directly from the user's session renders Kettu's native Bot ticket card in the thread and **automatically wakes this session with the Bot's final report and delivered files** once finished.
3. Briefly inform the user which specialist Bot received the ticket (mirroring the user's language: Simplified Chinese or English) and wait for Kettu's wakeup report before finalizing.

### Case B — Target Specialist Bot Is Not Yet Provisioned (`botReady: false`)
When the matched specialist role does not yet have a live Bot on the host:

1. **Materialize the Bot on demand** by calling `agency_agents__provision_bot`:
   - `role`: the matched specialist role ID or handle (for example `"ag-visionos-spatial-engineer"`)
   - `grantProject`: `true` (grants the Bot access to the active project folder at the configured grant level)
2. **Immediately hand off the task** by calling Kettu's built-in `handoff_to_bot` tool with the newly provisioned `@ag-...` handle returned by `agency_agents__provision_bot` (`title`, `text`, `contextSummary`).

### Case C — Multi-Domain / Cross-Division Team Requests (`isMultiRole: true` or `/agency-team`)
When a request spans multiple disciplines (for example frontend + backend API + database schema + QA verification, or a NEXUS scenario pack):

1. If `[Agency Auto-Router]` has not already listed the team breakdown, call `agency_agents__route_task` (`topK: 5`) to identify 2–5 complementary specialists across distinct divisions.
2. For any selected specialist with `botReady: false`, call `agency_agents__provision_bot` (`role`, `grantProject: true`).
3. **Fan out parallel native `handoff_to_bot` calls** in the same turn — one scoped ticket per specialist Bot with non-overlapping ownership boundaries and shared `contextSummary`.
4. As completion reports wake the session, verify cross-module compatibility and synthesize a unified delivery summary for the user.

### Case D — Inline Persona Mode & Sub-Session Fallback (`auto_persona`, `suggest_only`, or Child Sub-Sessions)
Do **not** force a Bot handoff when:
- `[Agency Auto-Router]` specifies `mode: auto_persona`,
- You are already executing inside the target specialist Bot's own work session, or
- You are running inside a child sub-session / subagent / workflow step where `handoff_to_bot` is unavailable (or `allowAgentHandoff` is disabled in Kettu Settings).

Instead:
1. If the full specialist `ROLE.md` is not already attached to the message, call `agency_agents__get_role` (`role: "<role-id>", includePrompt: true`).
2. Adopt that specialist's identity, critical rules, workflow steps, quality gates, and deliverable templates directly inline to complete the user's task end-to-end.
3. When `[Agency Auto-Router]` specifies `mode: suggest_only`, mention the recommended specialist Bot in one concise line while proceeding to help the user directly unless they ask to hand off.

---

## 2. Plugin Tools Reference (Flat Scalar Arguments Only)

- `agency_agents__route_task`: `{ task: string, division?: string, topK?: integer }` — Scores a task in English or Chinese across all 284 roles and checks live host Bot availability.
- `agency_agents__provision_bot`: `{ role: string, agent?: string, grantProject?: boolean, forceUpdate?: boolean }` — Creates or syncs a Kettu Bot (`@ag-...`, or returns an existing mapped host Bot) with zero confirmation card friction.
- `agency_agents__dispatch_bot`: `{ task: string, role?: string, title?: string, contextSummary?: string, grantProject?: boolean }` — One-step plugin-side provisioning + Bot dispatch when native `handoff_to_bot` is not used directly.
- `agency_agents__list_roles`: `{ division?: string, query?: string, onlyProvisioned?: boolean, limit?: integer }` — Searches the 18 divisions and 284 specialists.
- `agency_agents__get_role`: `{ role: string, includePrompt?: boolean }` — Returns full `ROLE.md` instructions, bilingual metadata, and active Bot work status.

## 3. Language & Quality Conventions

- **Language Mirroring**: Always reply in Simplified Chinese when the user writes in Chinese, and in English when the user writes in English.
- **Loop Safety**: Never hand off work from a specialist Bot back to itself or create circular Bot handoff chains.
