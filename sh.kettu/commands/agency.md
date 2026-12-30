---
description: Route a task (English or 中文) to the best matching Agency specialist Bot and dispatch via handoff_to_bot
arguments:
  - name: task
    help: Task description in Chinese or English to route and dispatch
    required: true
skills: [agency-router]
---
Route and execute the following user request through the best matching specialist Bot from Agency Agents:

{{arguments}}

Follow the `agency-router` skill protocol:
1. Identify the highest-confidence specialist role (use the `[Agency Auto-Router]` attachment if present, otherwise call `agency_agents__route_task` with the task above).
2. If the matched specialist already maps to an active Kettu Bot on this host (`botReady: true`, such as an existing host Bot like `@frontend` / `@backend` / `@qaengineer` / `@dba` or an `@ag-*` Bot), immediately call Kettu's native `handoff_to_bot` tool with a crisp `title`, complete `text`, and current project `contextSummary`.
3. If the matched specialist Bot is not yet provisioned (`botReady: false`), call `agency_agents__provision_bot` (`grantProject: true`) first, then immediately call native `handoff_to_bot` to the provisioned `@ag-*` Bot (or fall back to inline `agency_agents__get_role` persona execution if `handoff_to_bot` is unavailable in this session).
4. Mirror the user's language (中文 / English) and report the dispatched specialist Bot handle and task summary concisely.
