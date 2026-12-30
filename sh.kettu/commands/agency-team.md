---
description: Decompose a multi-domain goal into 2-5 complementary Agency specialist Bots and dispatch parallel handoffs
arguments:
  - name: goal
    help: Cross-functional project goal or feature request (English or 中文)
    required: true
skills: [agency-router]
---
Coordinate a multi-specialist Agency team to deliver the following cross-functional goal:

{{arguments}}

Follow the `agency-router` multi-specialist orchestration protocol:
1. Analyze the goal across engineering, design, product, testing, security, operations, or growth domains using `agency_agents__route_task` (`topK: 5`) and any `[Agency Auto-Router]` multi-role recommendations.
2. Select 2 to 5 complementary specialists with clear, non-overlapping responsibilities (reusing existing host Bots such as `@frontend`, `@backend`, `@leader`, `@qaengineer`, `@codereviewe`, `@aiops`, `@product-manager`, `@security-engineer`, `@dba` where matched, and calling `agency_agents__provision_bot` with `grantProject: true` for any unprovisioned `@ag-*` specialists).
3. Dispatch parallel native `handoff_to_bot` tickets to each selected specialist Bot with its scoped deliverable brief, file/module boundaries, and shared `contextSummary`.
4. Present a concise bilingual-aware dispatch roster table (`@handle`, specialist role, owned slice) and synthesize the Bots' reports as Kettu wakes this session.
