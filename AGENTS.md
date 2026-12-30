# AGENTS.md

This folder is a Kettu plugin: `plugin.json` says what it is and what it may do, and `sh.kettu/main.js` is its script, which Kettu runs in a sandbox.

## Read first

- <https://www.kettu.sh/docs/plugins/llms-full.txt>: the whole developer guide as one text. Every page of <https://www.kettu.sh/docs/plugins/> is also there as Markdown, with `.md` in place of the last `/`.
- `node_modules/@kettuai/plugin-api/index.d.ts`: every call and event with its types, for the version of Kettu that made this folder. `capabilities.json` beside it lists each permission with its calls and events.

Use only calls, events and manifest fields that are there. Do not guess names.

## Rules

- `permissions` in `plugin.json` lists what the script uses and nothing more. The user agrees to each one, and high-risk ones are reviewed by a person before the Marketplace lists the plugin.
- The script has `kettu` and the language itself: no Node.js, no DOM, no `import`, no `eval`. A library has to be bundled into `sh.kettu/main.js`, readable and not minified.
- Listeners are registered at the top level, and nothing slow runs before them.
- Text the user reads is short. Titles in the manifest take a language map such as `{ "en": "Open", "zh-CN": "打开" }`; the event's `locale` says the language of the app that asks, which may differ from one call to the next.
- Secrets are settings of type `secret`, never text in a file.

## Work in a loop

1. Change the manifest or the script.
2. `node --test` runs `test/` against a fake Kettu. `npm run check` checks the types.
3. In Kettu, load the folder once with `install_extension` (`kind: plugin`, `source`: this folder), then use `reload_plugin` after each change. When the change adds or edits a skill, command, role or workflow, or asks for more, the user agrees first: call `install_extension` again.
4. `check_plugin` gives the plugin's state and log, and with `view` or `action` what that answers. Fix what it reports and go on until each view and action does what it should.
5. To publish, when the user asks: raise `version`, then `marketplace_check` and `marketplace_publish` with this folder.

## Repository Build & Shipped Surface (`agency-agents` v0.1.4)

- **Do NOT run bare `npm install`**: `@kettuai/plugin-api` is injected locally into `node_modules/@kettuai/plugin-api/` by Kettu's `create_plugin` and is not published on the public npm registry.
- **Zero Binary Archives**: `assets/icon.png` and `.kettu/screenshots/*.png` (`<= 512 KB` each) are the only binary files in the repository. Do not commit `.gz`, `.zip`, or duplicate raw `data/catalog.json` files; the single canonical human-readable multi-line catalog lives between `// === BEGIN_EMBEDDED_CATALOG ===` and `// === END_EMBEDDED_CATALOG ===` inside `sh.kettu/main.js` and is loaded losslessly by `scripts/catalog-loader.mjs`.
- **Build, Typecheck & Test**:
  1. `npm run build` (`node scripts/build.mjs`) deterministically compiles the multi-line catalog (loaded via `scripts/catalog-loader.mjs`) + `src/{router,bot-manager,views,runtime}.mjs` into a single human-readable, non-minified `sh.kettu/main.js` (`< 8 MB`, `avgLineLength < 60`, `maxLineLength <= 450`).
  2. `npm run check` (`tsc -p jsconfig.json`) typechecks `sh.kettu/main.js` against `@kettuai/plugin-api`.
  3. `node --test` (`npm test`) runs all sandbox, anti-false-positive, readability, listing, and router tests in `test/plugin.test.mjs` and `test/router.test.mjs`.
- **Shipped Inventory (`v0.1.4`)**:
  - **Catalog**: 284 specialist roles across 18 divisions + 4 NEXUS team playbooks (`startup-mvp`, `enterprise-feature`, `marketing-campaign`, `incident-response`).
  - **Manifest (`plugin.json`) & Marketplace Listing (`.kettu/listing.json`)**: 7 permissions (`tools`, `bots.manage`, `workspace.read`, `sessions.summary`, `sessions.content`, `prompt.attach`, `projects.paths`), 2 events (`session.beforeSend`, `workspace.changed`), 7 settings, 5 agent tools (`route_task`, `provision_bot`, `dispatch_bot`, `list_roles`, `get_role`), 6 views (`hub`, `catalog-pane`, `role-detail`, `dispatch-form`, `plugin-status`, `tool-card`), 7 UI slots (including dual statusbar pills `agency-status` and `agency-route-toggle`), 1 `@` mention source (`role`), 5 Search actions (`open-hub`, `open-pane`, `create-director-bot`, `sync-host-bots`, `toggle-session-routing`), 4 `1600×1000` product screenshots (`.kettu/screenshots/01..04.png`), concise plain-Markdown root `README*.md` for Kettu's plugin page, and full `.github/README*.md` landing pages for GitHub.
  - **Static Extensions**: 1 skill (`skills/agency-router/SKILL.md`), 3 slash commands (`/agency`, `/agency-team`, `/agency-hire`), and 1 session role (`sh.kettu/roles/agency-director.md`).
  - **Marketplace Budgets**: Keep `description` and `locales.*.description` in `plugin.json` concise (one line), non-ignored files `< 400`, and total package size `< 10 MB`.

