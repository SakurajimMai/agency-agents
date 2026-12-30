# Agency Agents

Brings **284 specialist roles** across 18 domains and **4 cross-functional team templates** into Kettu. When you send a concrete engineering or domain task, the plugin identifies the right specialist locally and hands the work to a Kettu Bot—non-destructively reusing matching custom Bots already configured on your host, creating missing `@ag-*` Bots on demand, and returning a summary to your chat when finished.

## 3 Ways to Use It

- **Automatic Dispatch**: Type your task naturally (frontend tuning, SQL indexing, security review, product or marketing plans); casual chat and short replies like `ok` or `continue` stay in the current conversation.
- **Two Statusbar Controls**: Click **`Agency Router · ON / OFF`** in the composer statusbar to toggle auto-dispatch for the **current chat only** (turning it `OFF` gives you plain 1-on-1 chat without affecting other tabs); click **`Specialists · 284`** beside it to browse and pick roles by domain.
- **Manual Commands & Mentions**: Use `/agency <task>` for a single specialist, `/agency-team <goal>` to coordinate multiple specialists in parallel, or `@ag-<role>` in the composer—even in sessions where auto-routing is `OFF`.

## Common Settings

- **Automatic Message Routing**: Defaults to handing tasks off to the matched Bot; can also inject the specialist persona inline, show a quiet suggestion, or default to manual-only.
- **Minimum Routing Confidence**: Defaults to **55%** so ambiguous or casual prompts stay in your active chat.
- **Reuse Existing Host Bots**: Enabled by default; routes matching work to your existing domain Bots first in read-only mode without modifying their prompts or models.

## Permissions & Privacy

All intent matching runs **100% locally offline with zero network permissions** and never uploads your conversations; `bots.manage` and `sessions.content` are used strictly locally to classify outgoing tasks and dispatch your local Kettu Bots.
