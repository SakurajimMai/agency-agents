---
description: Search and provision an Agency specialist Bot (or division / NEXUS team pack) onto this Kettu host
arguments:
  - name: specialist
    help: Role handle/name, division, or NEXUS pack (e.g. frontend-developer, security, startup-mvp, 前端, 安全)
    required: true
skills: [agency-router]
---
Find and provision the requested Agency specialist Bot(s) on this Kettu host:

{{arguments}}

Steps:
1. Match `{{arguments}}` using `agency_agents__list_roles` or `agency_agents__route_task` (supports role IDs, `ag-*` handles, English/Chinese role names, division slugs across all 18 divisions, or NEXUS scenario concepts like `startup-mvp`, `enterprise-feature`, `marketing-campaign`, `incident-response`).
2. Call `agency_agents__provision_bot` (`grantProject: true`) for the matched specialist role(s) (up to 6 core Bots if the user asked for a division or team pack, respecting existing host Bot mappings unless the user explicitly asked for dedicated `@ag-*` Bots).
3. Confirm each ready Bot's `@handle`, division, specialty summary, and an example prompt or `handoff_to_bot` command in the user's language (中文 / English).
