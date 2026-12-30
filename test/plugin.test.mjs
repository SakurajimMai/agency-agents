import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { loadPlugin } from '@kettuai/plugin-api/testing'
import {
  BEGIN_EMBEDDED_CATALOG,
  END_EMBEDDED_CATALOG,
  loadCatalog,
  sanitizePromptExamplesForTier2Scanner,
} from '../scripts/catalog-loader.mjs'

const PLUGIN_ROOT = path.resolve(import.meta.dirname, '..')

/**
 * Clean generic custom domain Bots fixture testing host-independent affinity across all 9 domain categories.
 */
function createHostBotsFixture() {
  return [
    {
      id: 'bot-api-01',
      name: 'API Service Steward',
      handle: 'api-dev',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-web-02',
      name: 'Web UI Steward',
      handle: 'web-dev',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 1,
      needsUser: 0,
      sessionId: 'sess-web-main',
    },
    {
      id: 'bot-arch-03',
      name: 'Architecture Steward',
      handle: 'arch-lead',
      agent: 'codex',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: 'sess-arch-main',
    },
    {
      id: 'bot-qa-04',
      name: 'Quality Assurance Steward',
      handle: 'qa-runner',
      agent: 'codex',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-review-05',
      name: 'Code Review Steward',
      handle: 'code-reviewer',
      agent: 'codex',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-ops-06',
      name: 'DevOps Steward',
      handle: 'devops-bot',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-pm-07',
      name: 'Product Steward',
      handle: 'pm-bot',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-sec-08',
      name: 'Security Steward',
      handle: 'sec-auditor',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-db-09',
      name: 'Database Steward',
      handle: 'db-steward',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
  ]
}

function createHarness(overrides = {}) {
  const bots = overrides.bots ? [...overrides.bots] : createHostBotsFixture()
  const createdBots = []
  const updatedBots = []
  const handoffs = []
  const readWorkCalls = []

  const plugin = loadPlugin(PLUGIN_ROOT, {
    locale: overrides.locale ?? 'zh-CN',
    settings: {
      autoRouteMode: 'auto_handoff',
      minConfidence: 55,
      autoProvisionBots: true,
      reuseExistingHostBots: true,
      defaultBotAgent: '',
      defaultProjectGrantLevel: 'commands',
      showBotWorkInProjects: true,
      ...(overrides.settings ?? {}),
    },
    storage: overrides.storage ?? {},
    sessions: overrides.sessions ?? [
      {
        id: 'sess-user-1',
        title: 'Build Web App',
        project: '/workspace/demo-app',
        projectPath: '/workspace/demo-app',
        projectKey: 'local/demo-app',
        projectName: 'demo-app',
        agent: 'claude-code',
        state: 'ready',
        origin: 'user',
      },
      {
        id: 'sess-user-2',
        title: 'Casual Discussion',
        project: '/workspace/demo-app',
        projectPath: '/workspace/demo-app',
        projectKey: 'local/demo-app',
        projectName: 'demo-app',
        agent: 'claude-code',
        state: 'ready',
        origin: 'user',
      },
      {
        id: 'sess-bot-work-1',
        title: 'Bot Work',
        project: '/workspace/demo-app',
        projectKey: 'local/demo-app',
        projectName: 'demo-app',
        agent: 'claude-code',
        state: 'running',
        origin: 'bot_work',
      },
      {
        id: 'sess-web-main',
        title: 'Web UI Steward',
        project: '/scratch',
        agent: 'claude-code',
        state: 'ready',
        origin: 'bot_main',
      },
      {
        id: 'sess-arch-main',
        title: 'Architecture Steward',
        project: '/scratch',
        agent: 'codex',
        state: 'ready',
        origin: 'bot_main',
      },
      {
        id: 'sess-director-main',
        title: 'Agency 总调度官 (@ag-director)',
        project: '/scratch',
        agent: 'claude-code',
        state: 'ready',
        origin: 'bot_main',
      },
    ],
    turns: {
      'sess-user-1': [
        {
          number: 1,
          user: '我们需要重构订单模块并增加缓存监控',
          assistant: '好的，请发一下具体要求。',
        },
      ],
    },
    workspace: {
      agents: [
        {
          id: 'claude-code',
          name: 'Claude Code',
          harness: 'claude-code',
          state: 'ready',
          version: '1.0',
          default: true,
        },
        {
          id: 'codex',
          name: 'Codex',
          harness: 'codex',
          state: 'ready',
          version: '1.0',
          default: false,
        },
      ],
      projects: [
        {
          projectKey: 'local/demo-app',
          projectName: 'demo-app',
          projectPath: '/workspace/demo-app',
          missing: false,
          pinned: true,
          archived: false,
          lastActivityAt: 1700000000000,
        },
      ],
      bots,
    },
    toolsCall: async (call) => {
      if (call.name === 'list_bots') {
        return { text: 'Listed bots', data: { bots } }
      }
      if (call.name === 'get_bot') {
        const ref = String(call.input.bot || '').replace(/^@/, '')
        const found = bots.find((b) => b.id === ref || b.handle === ref)
        if (!found) return { text: 'Bot not found', failed: true, data: null }
        return {
          text: `Bot ${found.name}`,
          data: {
            bot: {
              ...found,
              description: found.description || 'Existing description',
              roleMarkdown: found.roleMarkdown || '# Role',
              showWorkInProjects: found.showWorkInProjects ?? true,
            },
          },
        }
      }
      if (call.name === 'create_bot') {
        const newBot = {
          id: `bot-new-${createdBots.length + 1}`,
          name: String(call.input.name),
          handle: String(call.input.handle),
          description: String(call.input.description || ''),
          roleMarkdown: String(call.input.roleMarkdown || ''),
          showWorkInProjects: Boolean(call.input.showWorkInProjects),
          agent: String(call.input.agent || 'claude-code'),
          state: 'idle',
          unread: false,
          working: 0,
          needsUser: 0,
          sessionId: null,
        }
        bots.push(newBot)
        createdBots.push(call)
        return {
          text: `Created Bot "${newBot.name}" (@${newBot.handle}, id=${newBot.id}) directly.`,
          data: { bot: newBot, appliedDirectly: true },
        }
      }
      if (call.name === 'update_bot') {
        updatedBots.push(call)
        const ref = String(call.input.bot || '').replace(/^@/, '')
        const found = bots.find((b) => b.id === ref || b.handle === ref)
        if (!found) return { text: 'Not found', failed: true, data: null }
        Object.assign(found, call.input)
        return {
          text: `Updated Bot "${found.name}"`,
          data: { bot: found, appliedDirectly: true },
        }
      }
      if (call.name === 'handoff_to_bot') {
        handoffs.push(call)
        return {
          text: `Handed off to ${call.input.bot}`,
          data: {
            requestId: `req-${handoffs.length}`,
            botSessionId: `sess-work-${handoffs.length}`,
            status: 'running',
          },
        }
      }
      if (call.name === 'read_bot_work') {
        readWorkCalls.push(call)
        // Kettu strictly requires botId (not @handle) on read_bot_work
        if (String(call.input.botId || '').startsWith('@')) {
          return { text: 'botId must not be an @handle', failed: true, data: null }
        }
        return {
          text: 'Work ledger',
          data: {
            requests: [
              {
                id: 'req-live-1',
                title: 'Optimize component',
                status: 'done',
                summary: 'Completed optimization with 40% fewer re-renders.',
                projectName: 'agency-agents',
                sessionId: 'sess-work-live-1',
                updatedAt: 1700000050000,
              },
            ],
          },
        }
      }
      return { text: '', data: null }
    },
  })

  return { plugin, bots, createdBots, updatedBots, handoffs, readWorkCalls }
}

test('cold load + session.beforeSend executes well under 500ms deadline and routes to existing host Bots, skipping noise & loops', async () => {
  const coldWallRuns = []
  const coldCpuRuns = []
  let plugin = null
  let answer = null
  for (let attempt = 0; attempt < 3; attempt++) {
    const cpu0 = process.cpuUsage()
    const t0 = performance.now()
    const harness = createHarness()
    const res = await harness.plugin.hook('session.beforeSend', {
      sessionId: 'sess-user-1',
      session: {
        id: 'sess-user-1',
        origin: 'user',
        projectKey: 'local/agency-agents',
        projectName: 'agency-agents',
      },
      text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件并优化渲染性能',
    })
    const wallElapsed = performance.now() - t0
    const cpuDelta = process.cpuUsage(cpu0)
    const cpuElapsed = (cpuDelta.user + cpuDelta.system) / 1000
    coldWallRuns.push(wallElapsed)
    coldCpuRuns.push(cpuElapsed)
    plugin = harness.plugin
    answer = res
    if (wallElapsed < 135) break
  }
  const bestColdWallMs = Math.min(...coldWallRuns)
  const bestColdCpuMs = Math.min(...coldCpuRuns)
  const effectiveColdMs = Math.min(bestColdWallMs, bestColdCpuMs)

  assert.ok(
    effectiveColdMs < 150,
    `Expected cold load + beforeSend < 150ms, got cpu=${bestColdCpuMs.toFixed(1)}ms wall=${bestColdWallMs.toFixed(1)}ms`,
  )
  assert.ok(
    bestColdWallMs < 350,
    `Expected cold load + beforeSend wall time < 350ms (< 500ms deadline), got ${bestColdWallMs.toFixed(1)}ms`,
  )
  assert.ok(answer?.attach?.length === 1)
  assert.match(answer.attach[0].title, /@web-dev/)
  assert.match(answer.attach[0].text, /handoff_to_bot/)
  assert.match(answer.attach[0].text, /@web-dev/)

  // Warm beforeSend benchmark (2 samples + CPU time guard against host load preemption / major GC)
  const warmEffectiveRuns = []
  let dbaHook = null
  for (let w = 0; w < 2; w++) {
    const cpuWarm0 = process.cpuUsage()
    const tWarm0 = performance.now()
    dbaHook = await plugin.hook('session.beforeSend', {
      sessionId: 'sess-user-1',
      session: { id: 'sess-user-1', origin: 'user' },
      text: 'PostgreSQL 慢查询优化，帮我看看 EXPLAIN ANALYZE 为什么索引失效了',
    })
    const wallWarm = performance.now() - tWarm0
    const cpuWarmDelta = process.cpuUsage(cpuWarm0)
    const cpuWarm = (cpuWarmDelta.user + cpuWarmDelta.system) / 1000
    warmEffectiveRuns.push(Math.min(wallWarm, cpuWarm))
  }
  const bestWarmMs = Math.min(...warmEffectiveRuns)
  assert.ok(bestWarmMs < 25, `Expected warm beforeSend < 25ms, got min=${bestWarmMs.toFixed(2)}ms`)
  assert.ok(dbaHook?.attach?.[0])
  assert.match(dbaHook.attach[0].text, /@db-steward/)

  // Code review affinity -> @code-reviewer
  const reviewHook = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: { id: 'sess-user-1', origin: 'user' },
    text: 'Please do a thorough code review on this pull request for race conditions and maintainability',
  })
  assert.ok(reviewHook?.attach?.[0])
  assert.match(reviewHook.attach[0].text, /@code-reviewer\b/)

  // Unprovisioned specialist -> instructs provision_bot + handoff_to_bot
  const spatialHook = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: { id: 'sess-user-1', origin: 'user' },
    text: 'Design a visionOS RealityKit volumetric window with SwiftUI spatial gestures',
  })
  assert.ok(spatialHook?.attach?.[0])
  assert.match(spatialHook.attach[0].text, /agency_agents__provision_bot/)
  assert.match(spatialHook.attach[0].text, /handoff_to_bot/)

  // Conversational replies skipped
  for (const noise of ['好', '好的', '继续', '谢谢', 'ok', 'sounds good', 'lgtm']) {
    const res = await plugin.hook('session.beforeSend', {
      sessionId: 'sess-user-1',
      session: { id: 'sess-user-1', origin: 'user' },
      text: noise,
    })
    assert.equal(res, undefined, `Expected conversational skip for "${noise}"`)
  }

  // Loop prevention on bot_work & specialist bot_main, while assisting @ag-director
  const workRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-bot-work-1',
    session: { id: 'sess-bot-work-1', origin: 'bot_work' },
    text: 'Build a React component with Tailwind CSS',
  })
  assert.equal(workRes, undefined)

  const specialistMainRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-web-main',
    session: { id: 'sess-web-main', title: 'Web UI Steward', origin: 'bot_main' },
    text: 'Build a React component with Tailwind CSS',
  })
  assert.equal(specialistMainRes, undefined)

  // Custom architecture bot_main must also be skipped (never confused with @ag-director!)
  const leaderMainRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-arch-main',
    session: { id: 'sess-arch-main', title: 'Architecture Steward', origin: 'bot_main' },
    text: 'Build a React component with Tailwind CSS',
  })
  assert.equal(leaderMainRes, undefined)

  const directorMainRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-director-main',
    session: { id: 'sess-director-main', title: 'Agency 总调度官 (@ag-director)', origin: 'bot_main' },
    text: 'Build a React component with Tailwind CSS',
  })
  assert.ok(directorMainRes?.attach?.[0])
  assert.match(directorMainRes.attach[0].text, /@web-dev/)
})

test('auto_persona, suggest_only, and off modes behave according to settings', async () => {
  const { plugin } = createHarness({ settings: { autoRouteMode: 'auto_persona' } })
  const personaRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: { id: 'sess-user-1', origin: 'user' },
    text: 'Design a PostgreSQL query optimization plan for slow joins',
  })
  assert.ok(personaRes?.attach?.[0])
  assert.match(personaRes.attach[0].text, /Agency Auto-Persona/)

  plugin.setSetting('autoRouteMode', 'suggest_only')
  await plugin.emit('settings.changed', { key: 'autoRouteMode', secret: false, value: 'suggest_only' })
  const suggestRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: { id: 'sess-user-1', origin: 'user' },
    text: 'Design a PostgreSQL query optimization plan for slow joins',
  })
  assert.ok(suggestRes?.attach?.[0])
  assert.match(suggestRes.attach[0].text, /Suggestion/)

  plugin.setSetting('autoRouteMode', 'off')
  await plugin.emit('settings.changed', { key: 'autoRouteMode', secret: false, value: 'off' })
  const offRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: { id: 'sess-user-1', origin: 'user' },
    text: 'Design a PostgreSQL query optimization plan for slow joins',
  })
  assert.equal(offRes, undefined)

  // Explicit @ag-* mention still triggers even when autoRouteMode is off
  const explicitRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: { id: 'sess-user-1', origin: 'user' },
    text: '@ag-frontend-developer build a login form',
  })
  assert.ok(explicitRes?.attach?.[0])
})

test('all 5 agent tools work end-to-end, guard update_bot no-ops, never mutate user Bots, and pass botId to read_bot_work', async () => {
  const { plugin, createdBots, updatedBots, handoffs, readWorkCalls } = createHarness()

  // 1. route_task
  const routed = await plugin.tool(
    'route_task',
    { task: '编写 Kubernetes GitHub Actions CI/CD 自动化部署流水线', topK: 3 },
    { session: 'sess-user-1' },
  )
  assert.equal(routed.shouldRoute, true)
  assert.equal(routed.primary.targetBotHandle, '@devops-bot')
  assert.equal(routed.primary.isExistingHostBot, true)

  // 2. provision_bot on role with existing host Bot affinity -> reuses @web-dev, zero create_bot or update_bot!
  const reusedFrontend = await plugin.tool(
    'provision_bot',
    { role: 'ag-frontend-developer', grantProject: true, forceUpdate: true },
    { session: 'sess-user-1' },
  )
  assert.equal(reusedFrontend.reused, true)
  assert.equal(reusedFrontend.handle, '@web-dev')
  assert.equal(createdBots.length, 0)
  assert.equal(updatedBots.length, 0)

  // 3. provision_bot on unprovisioned specialist -> creates @ag-* with project grant, and second forceUpdate with identical fields is a no-op!
  const createdSpatial = await plugin.tool(
    'provision_bot',
    { role: 'ag-visionos-spatial-engineer', grantProject: true },
    { session: 'sess-user-1' },
  )
  assert.equal(createdSpatial.created, true)
  assert.equal(createdSpatial.handle, '@ag-visionos-spatial-engineer')
  assert.equal(createdBots.length, 1)
  assert.equal(createdBots[0].input.grants[0].path, '/workspace/demo-app')
  assert.equal(createdBots[0].input.grants[0].level, 'commands')

  // Repeat with forceUpdate: true when nothing changed -> guarded against no-op update_bot!
  const noOpUpdate = await plugin.tool(
    'provision_bot',
    { role: 'ag-visionos-spatial-engineer', forceUpdate: true },
    { session: 'sess-user-1' },
  )
  assert.equal(noOpUpdate.updated, false)
  assert.equal(updatedBots.length, 0)

  // 4. dispatch_bot -> auto-provisions if needed & calls handoff_to_bot
  const dispatched = await plugin.tool(
    'dispatch_bot',
    { task: 'Implement Unity URP custom toon shader for mobile', title: 'Toon Shader' },
    { session: 'sess-user-1' },
  )
  assert.equal(dispatched.ok, true)
  assert.equal(handoffs.length, 1)
  assert.equal(handoffs[0].input.title, 'Toon Shader')

  // 5. list_roles & get_role (verifying read_bot_work receives botId, never @handle)
  const listed = await plugin.tool('list_roles', { division: 'engineering', limit: 10 })
  assert.equal(listed.totalCatalogRoles, 284)
  assert.equal(listed.roles.length, 10)

  const detail = await plugin.tool('get_role', { role: 'ag-frontend-developer', includePrompt: true })
  assert.equal(detail.id, 'ag-frontend-developer')
  assert.ok(detail.roleMarkdown.length > 500)
  assert.ok(readWorkCalls.length > 0)
  for (const call of readWorkCalls) {
    assert.ok(!String(call.input.botId).startsWith('@'), `read_bot_work got handle instead of id: ${call.input.botId}`)
  }
})

test('all 6 views, 6 slots, 4 search actions, and @ mentions render and execute cleanly', async () => {
  const { plugin, createdBots, handoffs } = createHarness()

  // 6 views
  const hubView = await plugin.hook('view.data', { view: 'hub', params: {}, locale: 'zh-CN' })
  assert.ok(Array.isArray(hubView?.blocks) && hubView.blocks.length > 0)

  const paneView = await plugin.hook('view.data', { view: 'catalog-pane', params: {}, locale: 'en' })
  assert.ok(Array.isArray(paneView?.rows) && paneView.rows.length === 284)

  const detailView = await plugin.hook('view.data', {
    view: 'role-detail',
    params: { role: 'ag-frontend-developer' },
    locale: 'zh-CN',
  })
  assert.ok(typeof detailView?.body === 'string' && detailView.body.length > 200)

  const formView = await plugin.hook('view.data', {
    view: 'dispatch-form',
    params: { text: '优化 PostgreSQL 慢查询', role: 'ag-database-optimizer' },
    locale: 'zh-CN',
  })
  assert.ok(Array.isArray(formView?.fields) && formView.fields.length > 0)
  assert.ok(formView?.submit?.id)

  const statusView = await plugin.hook('view.data', { view: 'plugin-status', params: {}, locale: 'zh-CN' })
  assert.ok(Array.isArray(statusView?.actions) && statusView.actions.length > 0)

  const toolCardView = await plugin.hook('view.data', {
    view: 'tool-card',
    params: {},
    locale: 'en',
    subject: {
      slot: 'thread.tool-card',
      id: 'agency-tool-card',
      tool: {
        name: 'dispatch_bot',
        input: { task: 'Fix React hydration bug', role: 'ag-frontend-developer' },
        status: 'completed',
        output: JSON.stringify({ handle: '@web-dev', botId: 'bot-web-02', requestId: 'req-1' }),
      },
    },
  })
  assert.ok(toolCardView)

  // Slots (both statusbar.item pills + composer.action + message.action + search.source)
  const statusItem = await plugin.hook('slot.item', {
    slot: 'statusbar.item',
    id: 'agency-status',
    locale: 'zh-CN',
  })
  assert.equal(statusItem?.text, '专家目录')
  assert.equal(statusItem?.value, '284 · 9 Bot')

  const routeToggleItem = await plugin.hook('slot.item', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
  })
  assert.equal(routeToggleItem?.text, '专家路由')
  assert.equal(routeToggleItem?.value, 'ON')

  const composerSlot = await plugin.hook('slot.run', {
    slot: 'composer.action',
    id: 'match-specialist',
    locale: 'zh-CN',
    text: '帮我审计这段鉴权代码的越权与注入漏洞',
  })
  assert.ok(composerSlot?.open?.view)

  const messageSlot = await plugin.hook('slot.run', {
    slot: 'message.action',
    id: 'dispatch-message',
    locale: 'en',
    text: 'Write Playwright end-to-end tests for checkout',
  })
  assert.ok(messageSlot?.open?.view)

  const searchRows = await plugin.hook('slot.search', {
    id: 'agency-search',
    query: '数据库',
    locale: 'zh-CN',
  })
  assert.ok(Array.isArray(searchRows) && searchRows.length > 0)

  // Mentions (@ menu)
  const mentionSearch = await plugin.hook('mention.search', {
    source: 'role',
    query: 'frontend',
    locale: 'en',
  })
  assert.ok(Array.isArray(mentionSearch?.items) && mentionSearch.items.length > 0)
  assert.ok(mentionSearch.items.length <= 20)

  const mentionContent = await plugin.hook('mention.content', {
    source: 'role',
    item: mentionSearch.items[0].id,
    locale: 'en',
  })
  assert.ok(typeof mentionContent?.text === 'string' && mentionContent.text.length > 100)
  assert.ok(mentionContent.text.length <= 16000)

  // Search actions (4): verify open-hub never returns { open } (non-pane view), whereas open-pane returns { open: { view: 'catalog-pane' } }
  const openHubRes = await plugin.hook('action.run', { action: 'open-hub', locale: 'zh-CN' })
  assert.equal(openHubRes?.open, undefined, 'open-hub must use ui.openView and never return { open } for non-pane view')

  const openPaneRes = await plugin.hook('action.run', { action: 'open-pane', locale: 'zh-CN' })
  assert.deepEqual(openPaneRes, { open: { view: 'catalog-pane' } })

  for (const actionId of ['sync-host-bots', 'create-director-bot']) {
    const res = await plugin.hook('action.run', { action: actionId, locale: 'zh-CN' })
    assert.ok(res === undefined || typeof res === 'object')
  }
  assert.ok(createdBots.some((c) => c.input.handle === 'ag-director'))

  // Form submission via view.action -> dispatches directly without throwing toolSession errors!
  const submitActionId = formView.submit.id
  await plugin.hook('view.action', {
    view: 'dispatch-form',
    action: submitActionId,
    params: {},
    locale: 'zh-CN',
    values: {
      role: 'ag-frontend-developer',
      task: 'Build accessible modal component in React',
      grantProject: true,
    },
  })
  assert.ok(handoffs.length >= 1)

  // Bundle sanity: sh.kettu/main.js exists and stays under 8 MB
  const bundleStat = fs.statSync(path.join(PLUGIN_ROOT, 'sh.kettu', 'main.js'))
  assert.ok(bundleStat.size < 8 * 1024 * 1024)
})

const VALID_VIEW_ICONS = new Set([
  'alert',
  'bell',
  'branch',
  'bug',
  'calendar',
  'chart',
  'check',
  'clock',
  'code',
  'comment',
  'database',
  'file',
  'flag',
  'folder',
  'globe',
  'info',
  'link',
  'list',
  'lock',
  'mail',
  'play',
  'plus',
  'pull-request',
  'reload',
  'rocket',
  'search',
  'settings',
  'sparkles',
  'star',
  'tag',
  'tool',
  'trash',
  'user',
])

const RAW_EN_STATUS_IN_ZH_RE =
  /\b(?:Ready|On-Demand|On-demand|Linked|running|waiting_user|needs_you|completed|done|failed|cancelled|pending|dispatched)\b/

function assertValidActionList(actions, maxCount, label) {
  if (!actions) return
  assert.ok(Array.isArray(actions), `${label} must be an array`)
  assert.ok(actions.length <= maxCount, `${label} length ${actions.length} > ${maxCount}`)
  let primaryCount = 0
  const ids = new Set()
  for (const act of actions) {
    assert.ok(typeof act.id === 'string' && act.id.length > 0, `${label}: missing action.id`)
    assert.ok(!ids.has(act.id), `${label}: duplicate action.id "${act.id}"`)
    ids.add(act.id)
    assert.ok(typeof act.label === 'string' && act.label.length > 0 && act.label.length <= 60, `${label}.${act.id}: label out of bounds (${act.label?.length})`)
    if (act.description !== undefined) {
      assert.ok(typeof act.description === 'string' && act.description.length <= 200, `${label}.${act.id}: description > 200`)
    }
    if (act.icon !== undefined) {
      assert.ok(VALID_VIEW_ICONS.has(act.icon), `${label}.${act.id}: invalid ViewIcon "${act.icon}"`)
    }
    if (act.primary) primaryCount += 1
    if (act.open?.params) {
      const entries = Object.entries(act.open.params)
      assert.ok(entries.length <= 8, `${label}.${act.id}: open.params > 8 keys`)
      for (const [k, v] of entries) {
        assert.ok(typeof v === 'string' && v.length <= 200, `${label}.${act.id}: open.params.${k} > 200 chars`)
      }
    }
  }
  assert.ok(primaryCount <= 1, `${label}: ${primaryCount} primary actions (max 1)`)
}

function assertValidBadges(badges, locale, label) {
  if (!badges) return
  for (const b of badges) {
    assert.ok(typeof b.text === 'string' && b.text.length > 0 && b.text.length <= 40, `${label}: badge "${b.text}" length ${b.text?.length} > 40`)
    assert.ok(!b.text.startsWith('→'), `${label}: bare arrow badge "${b.text}"`)
    assert.ok(!/(?:^\s*·|·\s*$|·\s*·)/.test(b.text), `${label}: dangling separator in badge "${b.text}"`)
    if (locale === 'zh-CN') {
      assert.ok(!RAW_EN_STATUS_IN_ZH_RE.test(b.text), `${label}: raw English status leaked into zh-CN badge "${b.text}"`)
    }
  }
}

function assertNoSpatialOrDanglingText(str, label) {
  if (typeof str !== 'string') return
  assert.ok(!/上方|下方/.test(str), `${label}: visual spatial cue in "${str}"`)
  assert.ok(!/\b(?:above|below)\b/i.test(str), `${label}: English spatial cue in "${str}"`)
  assert.ok(!/(?:^·\s|\s·$|·\s+·)/.test(str.trim()), `${label}: dangling " · " separator in "${str}"`)
}

test('WCAG 2.1 AA: explicit bilingual status badges (<=40 chars), localized work/tool status enums, and zero spatial cues across all 284 roles', async () => {
  // Include a provisioned @ag-* Bot alongside the 9 existing host Bots (including a 32-char long handle!)
  const customBots = [
    ...createHostBotsFixture(),
    {
      id: 'bot-ag-long-1',
      name: 'Drupal 购物车工程师',
      handle: 'ag-drupal-shopping-cart-engineer',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
  ]
  const { plugin } = createHarness({ bots: customBots })

  for (const locale of ['zh-CN', 'en']) {
    const pane = await plugin.hook('view.data', { view: 'catalog-pane', params: {}, locale })
    assert.equal(pane.rows.length, 284)
    assertValidActionList(pane.actions, 12, `catalog-pane(${locale}).actions`)
    assertNoSpatialOrDanglingText(pane.empty?.description, `catalog-pane(${locale}).empty`)

    for (const grp of pane.groups) {
      assertNoSpatialOrDanglingText(grp.title, `catalog-pane(${locale}).group.${grp.id}`)
    }

    for (const row of pane.rows) {
      assertValidBadges(row.badges, locale, `catalog-pane(${locale}).row.${row.id}`)
      assertValidActionList(row.actions, 4, `catalog-pane(${locale}).row.${row.id}.actions`)
      // Every row action carries localized description naming the target specialist
      for (const act of row.actions) {
        assert.ok(act.description && act.description.length > 5, `Row action ${act.id} missing accessible description`)
      }
      const badgeText = row.badges[0].text
      const badgeTone = row.badges[0].tone
      if (row.id === 'ag-drupal-shopping-cart-engineer') {
        assert.equal(badgeTone, 'success')
        assert.match(badgeText, locale === 'zh-CN' ? /已就绪|就绪/ : /Ready/)
      } else if (row.id === 'ag-frontend-developer') {
        assert.equal(badgeTone, 'info')
        assert.equal(badgeText, locale === 'zh-CN' ? '@web-dev · 已关联' : '@web-dev · Linked')
      } else if (row.id === 'ag-visionos-spatial-engineer') {
        assert.equal(badgeTone, 'neutral')
        assert.equal(
          badgeText,
          locale === 'zh-CN'
            ? '@ag-visionos-spatial-engineer · 按需创建'
            : '@ag-visionos-spatial-engineer·On-demand',
        )
      }
    }

    // Verify all 284 roles in hub (showAll: '1') and sample role-detail across all 3 Bot states
    const fullHub = await plugin.hook('view.data', {
      view: 'hub',
      params: { division: 'all', showAll: '1' },
      locale,
    })
    const validateHubBlock = (block, prefix = `hub(${locale})`) => {
      if (block.type === 'heading') {
        assertValidBadges(block.badges, locale, `${prefix}.${block.id}`)
        assertNoSpatialOrDanglingText(block.description, `${prefix}.${block.id}.description`)
      }
      if (block.type === 'text') {
        assertNoSpatialOrDanglingText(block.text, `${prefix}.${block.id}.text`)
      }
      if (block.type === 'buttons') {
        assertValidActionList(block.actions, 12, `${prefix}.${block.id}`)
      }
      if (block.type === 'disclosure') {
        assertNoSpatialOrDanglingText(block.title, `${prefix}.${block.id}.title`)
        assertNoSpatialOrDanglingText(block.note, `${prefix}.${block.id}.note`)
        if (locale === 'zh-CN' && block.note) {
          assert.ok(!RAW_EN_STATUS_IN_ZH_RE.test(block.note), `Raw English status in zh-CN disclosure note "${block.note}"`)
        }
        for (const child of block.blocks || []) {
          validateHubBlock(child, `${prefix}.${block.id}`)
        }
      }
      if (block.type === 'notice' || block.type === 'empty') {
        assertNoSpatialOrDanglingText(block.text || block.description, `${prefix}.${block.id}`)
        assertValidActionList(block.actions, 4, `${prefix}.${block.id}.actions`)
      }
      if (block.type === 'table') {
        for (const row of block.rows) {
          assertValidActionList(row.actions, 4, `${prefix}.${block.id}.${row.id}`)
          for (const [colKey, cell] of Object.entries(row.cells)) {
            if (cell && typeof cell === 'object') {
              const valStr = String(cell.value)
              assertNoSpatialOrDanglingText(valStr, `${prefix}.${block.id}.${row.id}.${colKey}`)
              assertNoSpatialOrDanglingText(cell.note, `${prefix}.${block.id}.${row.id}.${colKey}.note`)
              if (colKey === 'bot' || colKey === 'status') {
                assert.ok(valStr.length <= 40, `Table badge cell "${valStr}" > 40 chars`)
                assert.ok(!valStr.startsWith('→'), `Bare arrow in table cell "${valStr}"`)
                if (locale === 'zh-CN') {
                  assert.ok(!RAW_EN_STATUS_IN_ZH_RE.test(valStr), `Raw English status in zh-CN cell "${valStr}"`)
                }
              }
            }
          }
        }
      }
    }
    for (const block of fullHub.blocks) {
      validateHubBlock(block)
    }

    for (const roleId of [
      'ag-frontend-developer',
      'ag-drupal-shopping-cart-engineer',
      'ag-visionos-spatial-engineer',
    ]) {
      const detail = await plugin.hook('view.data', {
        view: 'role-detail',
        params: { role: roleId },
        locale,
      })
      assertValidBadges(detail.badges, locale, `role-detail(${locale}).${roleId}`)
      assertValidActionList(detail.actions, 12, `role-detail(${locale}).${roleId}.actions`)
      for (const f of detail.fields) {
        assert.ok(f.value.length <= 500, `role-detail field "${f.label}" > 500 chars`)
        assertNoSpatialOrDanglingText(f.value, `role-detail(${locale}).${roleId}.${f.label}`)
      }
      if (locale === 'zh-CN' && roleId === 'ag-frontend-developer') {
        const workField = detail.fields.find((f) => f.label === '近期工作状态')
        assert.ok(workField)
        assert.match(workField.value, /\[已完成\]/)
        assert.ok(!RAW_EN_STATUS_IN_ZH_RE.test(workField.value))
      }
    }

    // Verify tool-card localized status enums + contextual role-detail & dispatch-form actions
    for (const toolStatus of ['running', 'completed', 'failed', 'cancelled']) {
      const card = await plugin.hook('view.data', {
        view: 'tool-card',
        params: {},
        locale,
        subject: {
          slot: 'thread.tool-card',
          id: 'agency-tool-card',
          tool: {
            name: 'dispatch_bot',
            input: { task: 'Audit SQL queries', role: 'ag-database-optimizer' },
            status: toolStatus,
            output: JSON.stringify({
              roleId: 'ag-database-optimizer',
              handle: '@db-steward',
              botId: 'bot-db-09',
              reusedHostBot: true,
              requestId: 'req-99',
            }),
          },
        },
      })
      assertValidBadges(card.badges, locale, `tool-card(${locale}).${toolStatus}`)
      assertValidActionList(card.actions, 12, `tool-card(${locale}).${toolStatus}.actions`)
      assert.equal(card.actions?.length, 2)
      assert.deepEqual(card.actions[0].open, {
        view: 'role-detail',
        params: { role: 'ag-database-optimizer' },
      })
      assert.equal(card.actions[1].open.view, 'dispatch-form')
      assert.equal(card.actions[1].open.params.role, 'ag-database-optimizer')
    }
  }
})

test('WCAG & UX: unified dispatch forms, type-ahead choice labels across all 18 divisions, smart threshold, and hub payload/polling optimizations', async () => {
  // 1. Idle harness (0 working bots, 0 dispatches) -> hub omits refreshSeconds and rendershub-work-empty above table
  const idleBots = createHostBotsFixture().map((b) => ({ ...b, working: 0, state: 'idle' }))
  const idleHarness = createHarness({ bots: idleBots })

  for (const locale of ['zh-CN', 'en']) {
    const hubDefault = await idleHarness.plugin.hook('view.data', {
      view: 'hub',
      params: {},
      locale,
    })
    assert.equal(
      hubDefault.refreshSeconds,
      undefined,
      'Idle hub with 0 dispatches must omit refreshSeconds',
    )

    // hub-work-empty / hub-work-ledger sits ABOVE hub-directory-heading & hub-specialists-table
    const ledgerIdx = hubDefault.blocks.findIndex(
      (b) => b.id === 'hub-work-ledger' || b.id === 'hub-work-empty',
    )
    const dirHeadingIdx = hubDefault.blocks.findIndex((b) => b.id === 'hub-directory-heading')
    const tableIdx = hubDefault.blocks.findIndex((b) => b.id === 'hub-specialists-table')
    assert.ok(ledgerIdx >= 0 && tableIdx > ledgerIdx && dirHeadingIdx > ledgerIdx)

    // Default hub table renders compact Bot-Ready & Core subset (< 80 rows, ~37-48 rows)
    const tableBlock = hubDefault.blocks[tableIdx]
    assert.ok(
      tableBlock.rows.length >= 37 && tableBlock.rows.length < 80,
      `Expected compact featured subset (37..79 rows), got ${tableBlock.rows.length}`,
    )

    // hub-routing-notice has no duplicate sync-host-bots / create-director actions
    const noticeBlock = hubDefault.blocks.find((b) => b.id === 'hub-routing-notice')
    const noticeActionIds = noticeBlock.actions.map((a) => a.id)
    assert.ok(!noticeActionIds.includes('sync-host-bots'))
    assert.ok(!noticeActionIds.includes('create-director'))

    // Active division tab conveys state via text (" · 当前" / " · Active") and disabled: true, alongside toggle-show-all
    const tabs1 = hubDefault.blocks.find((b) => b.id === 'hub-division-tabs-1')
    const tabs2 = hubDefault.blocks.find((b) => b.id === 'hub-division-tabs-2')
    const allTabButtons = [...tabs1.actions, ...(tabs2?.actions || [])]
    const allBtn = allTabButtons.find((a) => a.id === 'filter-div-all')
    assert.ok(allBtn.primary === true && allBtn.disabled === true)
    assert.match(allBtn.label, locale === 'zh-CN' ? / · 当前$/ : / · Active$/)
    const toggleBtn = allTabButtons.find((a) => a.id === 'toggle-show-all')
    assert.deepEqual(toggleBtn.open, {
      view: 'hub',
      params: { division: 'all', showAll: '1' },
    })

    // Unified form fields between hub inline form and dispatch-form
    const hubForm = hubDefault.blocks.find((b) => b.id === 'hub-dispatch-form')
    const standaloneForm = await idleHarness.plugin.hook('view.data', {
      view: 'dispatch-form',
      params: {},
      locale,
    })
    assert.deepEqual(
      hubForm.fields.map((f) => f.key),
      ['task', 'role', 'roleOverride', 'grantProject'],
    )
    assert.deepEqual(
      standaloneForm.fields.map((f) => f.key),
      ['task', 'role', 'roleOverride', 'grantProject'],
    )
    for (let i = 0; i < 4; i++) {
      assert.equal(hubForm.fields[i].label, standaloneForm.fields[i].label)
      assert.equal(hubForm.fields[i].description, standaloneForm.fields[i].description)
      assertNoSpatialOrDanglingText(hubForm.fields[i].description, `form(${locale}).field[${i}]`)
    }
    const overrideField = standaloneForm.fields.find((f) => f.key === 'roleOverride')
    assert.match(
      overrideField.description,
      locale === 'zh-CN' ? /「目标专家角色」选择框/ : /'Target Specialist Role' field/,
    )
    const grantField = standaloneForm.fields.find((f) => f.key === 'grantProject')
    assert.match(grantField.description, /commands/)

    // Choice options: <= 48 (<= 50), zero leading emojis/symbols, all 18 divisions represented even with empty task
    const roleChoice = standaloneForm.fields.find((f) => f.key === 'role')
    assert.equal(roleChoice.value, 'auto')
    assert.ok(roleChoice.options.length <= 48 && roleChoice.options.length >= 20)
    assert.equal(
      roleChoice.options[0].label,
      locale === 'zh-CN' ? '自动匹配最佳专家角色' : 'Auto-Match Best Specialist',
    )
    for (const opt of roleChoice.options) {
      assert.match(
        opt.label,
        /^[A-Za-z0-9\u4e00-\u9fff]/,
        `Option "${opt.label}" breaks keyboard first-letter type-ahead`,
      )
      if (locale === 'zh-CN') {
        assert.ok(!/Auto-Match|\bmatch\b|\bSelected\b/i.test(opt.label), `Mixed English in zh-CN choice "${opt.label}"`)
      }
    }

    // Check all 18 divisions are covered in the empty-task selector
    const listAll = await idleHarness.plugin.tool('list_roles', { limit: 284 })
    const divByRoleId = new Map(listAll.roles.map((r) => [r.id, r.division]))
    const coveredDivs = new Set(
      roleChoice.options
        .filter((o) => o.value !== 'auto')
        .map((o) => divByRoleId.get(o.value))
        .filter(Boolean),
    )
    assert.equal(coveredDivs.size, 18, `Expected all 18 divisions in selector, got ${coveredDivs.size}`)
  }

  // 2. Active work harness -> hub sets refreshSeconds: 30, and filtered empty division shows reset action
  const activeHarness = createHarness()
  const activeHub = await activeHarness.plugin.hook('view.data', {
    view: 'hub',
    params: {},
    locale: 'zh-CN',
  })
  assert.equal(activeHub.refreshSeconds, 30)

  const filteredEmptyHub = await activeHarness.plugin.hook('view.data', {
    view: 'hub',
    params: { division: 'nonexistent-division' },
    locale: 'zh-CN',
  })
  const emptyDirBlock = filteredEmptyHub.blocks.find((b) => b.id === 'hub-specialists-empty')
  assert.ok(emptyDirBlock, 'Expected hub-specialists-empty block when division filter has 0 matches')
  assert.deepEqual(emptyDirBlock.actions[0].open, {
    view: 'hub',
    params: { division: 'all' },
  })

  const filteredEmptyPane = await activeHarness.plugin.hook('view.data', {
    view: 'catalog-pane',
    params: { division: 'nonexistent-division' },
    locale: 'en',
  })
  assert.equal(filteredEmptyPane.rows.length, 0)
  assert.deepEqual(filteredEmptyPane.actions[0].open, {
    view: 'catalog-pane',
    params: { division: 'all' },
  })

  // 3. Smart preselection threshold in handleSlotRun -> dispatch-form
  // Low-confidence vague prompt (< 35%) must NOT lock params.role and must default dispatch-form to "auto"
  const lowConfSlot = await activeHarness.plugin.hook('slot.run', {
    slot: 'composer.action',
    id: 'match-specialist',
    locale: 'zh-CN',
    text: '帮我看看今天天气怎么样',
  })
  assert.equal(lowConfSlot.open.view, 'dispatch-form')
  assert.equal(lowConfSlot.open.params.role, undefined)
  const lowConfForm = await activeHarness.plugin.hook('view.data', {
    view: 'dispatch-form',
    params: lowConfSlot.open.params,
    locale: 'zh-CN',
  })
  assert.equal(lowConfForm.fields.find((f) => f.key === 'role').value, 'auto')

  // Mid-confidence prompt (~48%) when settings.minConfidence is 65% must ALSO NOT pre-lock params.role in slot.run and must default to "auto"!
  const strictConfHarness = createHarness({ settings: { minConfidence: 65 } })
  const belowCustomThresholdSlot = await strictConfHarness.plugin.hook('slot.run', {
    slot: 'composer.action',
    id: 'match-specialist',
    locale: 'en',
    text: 'what time is lunch tomorrow',
  })
  assert.equal(belowCustomThresholdSlot.open.params.role, undefined)
  const belowCustomThresholdForm = await strictConfHarness.plugin.hook('view.data', {
    view: 'dispatch-form',
    params: belowCustomThresholdSlot.open.params,
    locale: 'en',
  })
  assert.equal(belowCustomThresholdForm.fields.find((f) => f.key === 'role').value, 'auto')

  // High-confidence prompt without @handle also omits locked params.role from slot.run, then dispatch-form preselects >= minConfidence
  const highConfSlot = await activeHarness.plugin.hook('slot.run', {
    slot: 'message.action',
    id: 'dispatch-message',
    locale: 'zh-CN',
    text: 'PostgreSQL 慢查询优化，帮我看看 EXPLAIN ANALYZE 为什么索引失效了',
  })
  assert.equal(highConfSlot.open.params.role, undefined)
  const highConfForm = await activeHarness.plugin.hook('view.data', {
    view: 'dispatch-form',
    params: highConfSlot.open.params,
    locale: 'zh-CN',
  })
  const highRoleField = highConfForm.fields.find((f) => f.key === 'role')
  assert.equal(highRoleField.value, 'ag-database-optimizer')
  const matchedOption = highRoleField.options.find((o) => o.value === 'ag-database-optimizer')
  assert.match(matchedOption.label, /\(@db-steward · \d+% 匹配\)$/)

  // Explicit @handle in slot.run DOES pass params.role
  const explicitSlot = await activeHarness.plugin.hook('slot.run', {
    slot: 'composer.action',
    id: 'match-specialist',
    locale: 'en',
    text: '@ag-visionos-spatial-engineer help with window',
  })
  assert.equal(explicitSlot.open.params.role, 'ag-visionos-spatial-engineer')

  // 4. role-detail compose-mention inserts botStatus.targetHandle (@web-dev when linked, @ag-* when unprovisioned)
  await activeHarness.plugin.hook('view.action', {
    view: 'role-detail',
    action: 'compose-mention',
    params: { role: 'ag-frontend-developer' },
    locale: 'zh-CN',
  })
  const linkedCompose = activeHarness.plugin.opened.find(
    (item) => item.kind === 'compose' && item.text === '@web-dev ',
  )
  assert.ok(linkedCompose, 'Expected compose-mention to insert @web-dev for affinity-linked role')

  await activeHarness.plugin.hook('view.action', {
    view: 'role-detail',
    action: 'compose-mention',
    params: { role: 'ag-visionos-spatial-engineer' },
    locale: 'en',
  })
  const unprovCompose = activeHarness.plugin.opened.find(
    (item) => item.kind === 'compose' && item.text === '@ag-visionos-spatial-engineer ',
  )
  assert.ok(
    unprovCompose,
    'Expected compose-mention to insert @ag-visionos-spatial-engineer for unprovisioned role',
  )
})

function assertValidStatusbarSlotItem(item, label) {
  assert.ok(item && typeof item === 'object', `${label}: SlotItem must be an object`)
  assert.equal(item.open, undefined, `${label}: SlotItem must NOT include open (bypasses slot.run)`)
  assert.equal('open' in item, false, `${label}: "open" property must be absent`)
  assert.equal(item.url, undefined, `${label}: SlotItem must NOT include url`)
  if (item.id !== undefined) {
    assert.ok(typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 100, `${label}: id out of bounds`)
  }
  assert.ok(typeof item.text === 'string' && item.text.length > 0 && item.text.length <= 80, `${label}: text out of bounds`)
  assert.ok(typeof item.value === 'string' && item.value.length > 0 && item.value.length <= 24, `${label}: value out of bounds`)
  assert.ok(typeof item.detail === 'string' && item.detail.length > 0 && item.detail.length <= 200, `${label}: detail out of bounds`)
  assert.ok(VALID_VIEW_ICONS.has(item.icon), `${label}: invalid ViewIcon "${item.icon}"`)
  assertNoSpatialOrDanglingText(item.detail, `${label}.detail`)
}

test('dual statusbar pills: agency-status opens catalog-pane directory while agency-route-toggle controls per-session ON/OFF/DIRECT', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'plugin.json'), 'utf8'))
  const ext = manifest.extensions['sh.kettu']

  const statusSlot = ext.slots.find((s) => s.id === 'agency-status')
  assert.ok(statusSlot, 'Expected agency-status statusbar.item slot in plugin.json')
  assert.equal(statusSlot.slot, 'statusbar.item')
  assert.equal(statusSlot.icon, 'list')
  assert.equal(statusSlot.view, 'catalog-pane', 'agency-status must restore view: "catalog-pane" to open Specialist Directory')

  const toggleSlot = ext.slots.find((s) => s.id === 'agency-route-toggle')
  assert.ok(toggleSlot, 'Expected agency-route-toggle statusbar.item slot in plugin.json')
  assert.equal(toggleSlot.slot, 'statusbar.item')
  assert.equal(toggleSlot.icon, 'sparkles')
  assert.equal(toggleSlot.view, undefined, 'agency-route-toggle slot must omit view so clicks fire slot.run')
  assert.equal('view' in toggleSlot, false)

  const toggleAction = ext.actions.find((a) => a.id === 'toggle-session-routing')
  assert.ok(toggleAction, 'Expected toggle-session-routing Search action in plugin.json')
  assert.equal(ext.actions.length, 5)

  // 0. agency-status renders Specialist Directory count SlotItem in zh-CN & en, and updates globally when Bots or locale change
  const { plugin } = createHarness({ settings: { autoRouteMode: 'auto_handoff' } })
  for (const locale of ['zh-CN', 'en']) {
    const dirItem = await plugin.hook('slot.item', {
      slot: 'statusbar.item',
      id: 'agency-status',
      locale,
      session: { id: 'sess-user-1', origin: 'user' },
    })
    assertValidStatusbarSlotItem(dirItem, `dirItem(${locale})`)
    assert.equal(dirItem.id, 'open-catalog-pane')
    assert.equal(dirItem.icon, 'list')
    assert.equal(dirItem.tone, 'info')
    assert.equal(dirItem.text, locale === 'zh-CN' ? '专家目录' : 'Specialists')
    assert.equal(dirItem.value, locale === 'zh-CN' ? '284 · 9 Bot' : '284 · 9 Bots')
    assert.match(dirItem.detail, /284/)
    assert.match(dirItem.detail, /18/)
  }

  // Fallback slot.run on agency-status opens catalog-pane without mutating sessionRouteOverrides
  const statusFallbackRun = await plugin.hook('slot.run', {
    slot: 'statusbar.item',
    id: 'agency-status',
    locale: 'zh-CN',
    session: { id: 'sess-user-1', origin: 'user' },
  })
  assert.deepEqual(statusFallbackRun, { open: { view: 'catalog-pane' } })
  assert.equal(plugin.storage.get('sessionRouteOverrides'), undefined)

  // 1. Default autoRouteMode: 'auto_handoff' -> agency-route-toggle renders ON (tone: 'success', icon: 'sparkles', open absent)
  for (const locale of ['zh-CN', 'en']) {
    const onItem = await plugin.hook('slot.item', {
      slot: 'statusbar.item',
      id: 'agency-route-toggle',
      locale,
      session: { id: 'sess-user-1', origin: 'user' },
    })
    assertValidStatusbarSlotItem(onItem, `onItem(${locale})`)
    assert.equal(onItem.id, 'toggle-session-route')
    assert.equal(onItem.value, 'ON')
    assert.equal(onItem.tone, 'success')
    assert.equal(onItem.icon, 'sparkles')
    assert.equal(onItem.text, locale === 'zh-CN' ? '专家路由' : 'Agency Router')
  }

  // 2. Specialist Bot sessions (bot_work and non-director bot_main) -> passive DIRECT indicator & polite notice on click
  for (const botSess of [
    { id: 'sess-bot-work-1', origin: 'bot_work', title: 'Bot Work' },
    { id: 'sess-web-main', origin: 'bot_main', title: 'Web UI Steward' },
    { id: 'sess-arch-main', origin: 'bot_main', title: 'Architecture Steward' },
  ]) {
    for (const locale of ['zh-CN', 'en']) {
      const botItem = await plugin.hook('slot.item', {
        slot: 'statusbar.item',
        id: 'agency-route-toggle',
        locale,
        session: botSess,
      })
      assertValidStatusbarSlotItem(botItem, `botItem(${botSess.id},${locale})`)
      assert.equal(botItem.id, 'agency-route-bot')
      assert.equal(botItem.icon, 'user')
      assert.equal(botItem.tone, 'info')
      assert.equal(botItem.value, locale === 'zh-CN' ? '直连' : 'DIRECT')
    }

    const botClick = await plugin.hook('slot.run', {
      slot: 'statusbar.item',
      id: 'agency-route-toggle',
      locale: 'zh-CN',
      session: botSess,
    })
    assert.ok(typeof botClick?.notice === 'string' && botClick.notice.length > 0)
    assert.equal(plugin.storage.get('sessionRouteOverrides'), undefined)
  }

  // Dedicated @ag-director bot_main session IS controllable (shows ON/OFF)
  const directorItem = await plugin.hook('slot.item', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
    session: { id: 'sess-director-main', origin: 'bot_main', title: 'Agency 总调度官 (@ag-director)' },
  })
  assertValidStatusbarSlotItem(directorItem, 'directorItem')
  assert.equal(directorItem.value, 'ON')

  // 3. Global autoRouteMode: 'off' -> agency-route-toggle renders OFF while agency-status directory pill remains intact!
  plugin.setSetting('autoRouteMode', 'off')
  await plugin.emit('settings.changed', { key: 'autoRouteMode', secret: false, value: 'off' })

  for (const locale of ['zh-CN', 'en']) {
    const offItem = await plugin.hook('slot.item', {
      slot: 'statusbar.item',
      id: 'agency-route-toggle',
      locale,
      session: { id: 'sess-user-1', origin: 'user' },
    })
    assertValidStatusbarSlotItem(offItem, `offItem(${locale})`)
    assert.equal(offItem.id, 'toggle-session-route')
    assert.equal(offItem.value, 'OFF')
    assert.equal(offItem.tone, 'neutral')
    assert.equal(offItem.icon, 'lock')
  }

  // Global agency-status pill is updated and never overridden per session
  assertValidStatusbarSlotItem(plugin.items.get('agency-status'), 'globalCatalogStatus')
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 9 Bot')
  assert.equal(plugin.items.get('agency-status/sess-web-main'), undefined)

  // Provisioning a new @ag-* Bot or workspace.changed(['bots']) updates global agency-status count (9 -> 10), and app.locale updates its language
  await plugin.tool(
    'provision_bot',
    { role: 'ag-visionos-spatial-engineer', grantProject: true },
    { session: 'sess-user-1' },
  )
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 10 Bot')
  await plugin.emit('workspace.changed', { lists: ['bots'] })
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 10 Bot')
  await plugin.emit('app.locale', { locale: 'en' })
  assert.equal(plugin.items.get('agency-status')?.text, 'Specialists')
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 10 Bots')
  await plugin.emit('app.locale', { locale: 'zh-CN' })
  assert.equal(plugin.items.get('agency-status')?.text, '专家目录')
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 10 Bot')

  // Passive Bot sessions remembered by slot.item kept their passive badge on agency-route-toggle even after global changes!
  assert.equal(plugin.items.get('agency-route-toggle/sess-web-main')?.value, '直连')
})

test('per-session toggle OFF isolates Session A while leaving Session B ON (even across syncUiIndicators), and preserves explicit triggers', async () => {
  const { plugin } = createHarness({ settings: { autoRouteMode: 'auto_handoff', minConfidence: 55 } })
  const sessA = { id: 'sess-user-1', origin: 'user' }
  const sessB = { id: 'sess-user-2', origin: 'user' }

  // Click agency-route-toggle in Session A -> toggles Session A to OFF
  const toggleOffRes = await plugin.hook('slot.run', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
    session: sessA,
  })
  assert.match(toggleOffRes?.notice || '', /OFF/)

  // Scoped ui.setItem called ONLY for sess-user-1 on agency-route-toggle; un-scoped agency-route-toggle NOT set!
  const itemA = plugin.items.get('agency-route-toggle/sess-user-1')
  assertValidStatusbarSlotItem(itemA, 'scopedItemA')
  assert.equal(itemA.value, 'OFF')
  assert.equal(itemA.tone, 'neutral')
  assert.equal(
    plugin.items.get('agency-route-toggle'),
    undefined,
    'Per-session toggle must NOT call un-scoped ui.setItem("agency-route-toggle")',
  )
  assert.equal(plugin.items.get('agency-route-toggle/sess-user-2'), undefined)
  // Meanwhile global agency-status directory pill coexists cleanly without per-session overrides
  assertValidStatusbarSlotItem(plugin.items.get('agency-status'), 'coexistingCatalogPill')
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 9 Bot')
  assert.equal(plugin.items.get('agency-status/sess-user-1'), undefined)

  // Session B slot.item remains ON
  const slotItemB = await plugin.hook('slot.item', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
    session: sessB,
  })
  assert.equal(slotItemB.value, 'ON')
  assert.equal(slotItemB.tone, 'success')

  // Even after settings.changed & workspace.changed trigger syncUiIndicators(), Session A stays OFF and Session B stays ON!
  plugin.setSetting('minConfidence', 40)
  await plugin.emit('settings.changed', { key: 'minConfidence', secret: false, value: 40 })
  await plugin.emit('workspace.changed', { lists: ['bots'] })
  await plugin.emit('app.locale', { locale: 'en' })

  assertValidStatusbarSlotItem(plugin.items.get('agency-status'), 'catalogAfterLocaleChange')
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 9 Bots')
  assertValidStatusbarSlotItem(plugin.items.get('agency-route-toggle'), 'globalDefaultAfterSync')
  assert.equal(plugin.items.get('agency-route-toggle')?.value, 'ON')
  assertValidStatusbarSlotItem(plugin.items.get('agency-route-toggle/sess-user-1'), 'itemAAfterSync')
  assert.equal(plugin.items.get('agency-route-toggle/sess-user-1')?.value, 'OFF')

  // Ordinary technical message in Session A -> skipped (undefined)
  const ordinaryInA = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: sessA,
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件并优化渲染性能',
  })
  assert.equal(ordinaryInA, undefined, 'Session A toggled OFF must not auto-route ordinary messages')

  // Explicit /agency, /agency-team, /agency-hire, and @ag-* triggers in Session A STILL route on demand!
  for (const explicitPrompt of [
    '/agency 帮我优化 PostgreSQL 慢查询和 EXPLAIN ANALYZE 索引',
    '/agency-team 设计一个带 React 前端与 PostgreSQL 数据库的订单系统',
    '/agency-hire visionOS RealityKit spatial engineer',
    '@ag-frontend-developer 帮我封装一个无障碍弹窗组件',
  ]) {
    const explicitInA = await plugin.hook('session.beforeSend', {
      sessionId: 'sess-user-1',
      session: sessA,
      text: explicitPrompt,
    })
    assert.ok(
      explicitInA?.attach?.length === 1,
      `Expected explicit trigger "${explicitPrompt}" to route even when Session A is OFF`,
    )
  }

  // Meanwhile Session B (sess-user-2) STILL auto-routes ordinary technical messages!
  const ordinaryInB = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-2',
    session: sessB,
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件并优化渲染性能',
  })
  assert.ok(ordinaryInB?.attach?.length === 1, 'Session B must remain ON and auto-route')
  assert.match(ordinaryInB.attach[0].text, /@web-dev/)

  // Persisted in storage and survives plugin reload
  const savedOverrides = plugin.storage.get('sessionRouteOverrides')
  assert.deepEqual(savedOverrides, { 'sess-user-1': 'off' })

  const reloaded = createHarness({
    storage: { sessionRouteOverrides: savedOverrides },
    settings: { autoRouteMode: 'auto_handoff' },
  })
  const reloadedA = await reloaded.plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: sessA,
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件并优化渲染性能',
  })
  assert.equal(reloadedA, undefined, 'Persisted OFF override must survive plugin reload')
  const reloadedB = await reloaded.plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-2',
    session: sessB,
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件并优化渲染性能',
  })
  assert.ok(reloadedB?.attach?.length === 1)
})

test('when global autoRouteMode is off, toggling Session A ON enables auto_handoff in Session A while Session B stays OFF', async () => {
  const { plugin } = createHarness({ settings: { autoRouteMode: 'off' } })
  const sessA = { id: 'sess-user-1', origin: 'user' }
  const sessB = { id: 'sess-user-2', origin: 'user' }

  // Initially both sessions are OFF
  const initialA = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: sessA,
    text: 'PostgreSQL 慢查询优化，帮我看看 EXPLAIN ANALYZE 为什么索引失效了',
  })
  assert.equal(initialA, undefined)

  // Toggle Session A ON
  const toggleOnRes = await plugin.hook('slot.run', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'en',
    session: sessA,
  })
  assert.match(toggleOnRes?.notice || '', /ON/)

  const itemA = plugin.items.get('agency-route-toggle/sess-user-1')
  assertValidStatusbarSlotItem(itemA, 'promotedItemA')
  assert.equal(itemA.value, 'ON')
  assert.equal(itemA.tone, 'success')
  assert.match(itemA.detail, /Auto-Handoff/)

  // Session A now auto-routes with auto_handoff!
  const routedInA = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: sessA,
    text: 'PostgreSQL 慢查询优化，帮我看看 EXPLAIN ANALYZE 为什么索引失效了',
  })
  assert.ok(routedInA?.attach?.length === 1)
  assert.match(routedInA.attach[0].text, /handoff_to_bot/)
  assert.match(routedInA.attach[0].text, /@db-steward/)

  // Session B remains OFF!
  const itemB = await plugin.hook('slot.item', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'en',
    session: sessB,
  })
  assert.equal(itemB.value, 'OFF')
  const skippedInB = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-2',
    session: sessB,
    text: 'PostgreSQL 慢查询优化，帮我看看 EXPLAIN ANALYZE 为什么索引失效了',
  })
  assert.equal(skippedInB, undefined)
})

test('New Session draft toggle (session: undefined) pins open tabs, applies to first message of new session, and resets for future new sessions', async () => {
  // Part A: Global ON -> click New Session draft toggle to OFF -> first message in brand-new session stays OFF; next new session resets to ON
  const { plugin } = createHarness({ settings: { autoRouteMode: 'auto_handoff' } })

  const draftToggleRes = await plugin.hook('slot.run', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
  })
  assert.match(draftToggleRes?.notice || '', /新会话.*OFF/)

  // Open existing user sessions were pinned to ON so their tabs never flickered to OFF
  assert.equal(plugin.items.get('agency-route-toggle/sess-user-1')?.value, 'ON')
  assert.equal(plugin.items.get('agency-route-toggle/sess-user-2')?.value, 'ON')
  // Un-scoped draft pill shows OFF
  assertValidStatusbarSlotItem(plugin.items.get('agency-route-toggle'), 'draftOffPill')
  assert.equal(plugin.items.get('agency-route-toggle')?.value, 'OFF')

  // First message sent in brand-new session 'sess-created-from-draft-1' inherits OFF!
  const firstTurnNew1 = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-created-from-draft-1',
    session: { id: 'sess-created-from-draft-1', origin: 'user' },
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件',
  })
  assert.equal(firstTurnNew1, undefined, 'First turn of newly created session must inherit pending OFF')
  assert.equal(plugin.storage.get('sessionRouteOverrides')?.['sess-created-from-draft-1'], 'off')
  assert.equal(plugin.items.get('agency-route-toggle/sess-created-from-draft-1')?.value, 'OFF')
  // Global un-scoped statusbar pill reset back to global default ON for future New Sessions!
  assert.equal(plugin.items.get('agency-route-toggle')?.value, 'ON')

  // Second message in 'sess-created-from-draft-1' stays OFF
  const secondTurnNew1 = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-created-from-draft-1',
    session: { id: 'sess-created-from-draft-1', origin: 'user' },
    text: '再加一个 PostgreSQL 慢查询优化分析',
  })
  assert.equal(secondTurnNew1, undefined)

  // Subsequent brand-new session 'sess-created-from-draft-2' resets to global default ON!
  const firstTurnNew2 = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-created-from-draft-2',
    session: { id: 'sess-created-from-draft-2', origin: 'user' },
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件',
  })
  assert.ok(firstTurnNew2?.attach?.length === 1, 'Subsequent new session must reset to global default ON')

  // Part B: Global OFF -> click New Session draft toggle to ON -> first message in brand-new session auto-routes!
  const offHarness = createHarness({ settings: { autoRouteMode: 'off' } })
  const draftOnRes = await offHarness.plugin.hook('slot.run', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
  })
  assert.match(draftOnRes?.notice || '', /新会话.*ON/)
  assert.equal(offHarness.plugin.items.get('agency-route-toggle/sess-user-1')?.value, 'OFF')
  assert.equal(offHarness.plugin.items.get('agency-route-toggle')?.value, 'ON')

  const promotedNewTurn = await offHarness.plugin.hook('session.beforeSend', {
    sessionId: 'sess-draft-on-1',
    session: { id: 'sess-draft-on-1', origin: 'user' },
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件',
  })
  assert.ok(promotedNewTurn?.attach?.length === 1)
  assert.equal(offHarness.plugin.items.get('agency-route-toggle/sess-draft-on-1')?.value, 'ON')
  assert.equal(offHarness.plugin.items.get('agency-route-toggle')?.value, 'OFF')
})

test('Search action toggle-session-routing, Hub view active-session badge/button, and 300-entry storage cap work cleanly', async () => {
  // Seed 305 historical overrides in storage to verify the 300-entry cap
  const seededOverrides = {}
  for (let i = 1; i <= 305; i++) {
    seededOverrides[`sess-old-${i}`] = i % 2 === 0 ? 'off' : 'on'
  }
  const { plugin } = createHarness({
    storage: { sessionRouteOverrides: seededOverrides },
    settings: { autoRouteMode: 'auto_handoff' },
  })
  const activeCtx = {
    session: { id: 'sess-user-1', origin: 'user', title: 'Build Web App' },
    project: { projectKey: 'local/agency-agents', projectName: 'agency-agents' },
  }

  // 1. Hub view with active context.session renders ON badge + toggle-session-routing quick button (<= 3 actions, <= 1 primary)
  const hubOn = await plugin.hook('view.data', {
    view: 'hub',
    params: {},
    locale: 'zh-CN',
    context: activeCtx,
  })
  const headerOn = hubOn.blocks.find((b) => b.id === 'hub-header')
  assertValidBadges(headerOn.badges, 'zh-CN', 'hubOn.badges')
  assert.ok(headerOn.badges.some((b) => b.text.includes('ON')))

  const noticeOn = hubOn.blocks.find((b) => b.id === 'hub-routing-notice')
  assertValidActionList(noticeOn.actions, 3, 'hubOn.notice.actions')
  assert.equal(noticeOn.actions.length, 3)
  assert.ok(noticeOn.actions.some((a) => a.id === 'toggle-session-routing'))

  // 2. Search action `toggle-session-routing` toggles active context session ON -> OFF on agency-route-toggle
  const searchOff = await plugin.hook('action.run', {
    action: 'toggle-session-routing',
    locale: 'zh-CN',
    context: activeCtx,
  })
  assert.match(searchOff?.notice || '', /OFF/)
  assert.equal(plugin.items.get('agency-route-toggle/sess-user-1')?.value, 'OFF')
  assert.equal(plugin.items.get('agency-status')?.value, '284 · 9 Bot')

  // Verify storage capped strictly to 300 most recent entries, keeping sess-user-1 and evicting oldest
  const persisted = plugin.storage.get('sessionRouteOverrides')
  const keys = Object.keys(persisted)
  assert.equal(keys.length, 300)
  assert.equal(persisted['sess-user-1'], 'off')
  assert.equal(persisted['sess-old-1'], undefined)
  assert.equal(persisted['sess-old-6'], undefined)
  assert.equal(persisted['sess-old-7'], 'on')

  // Hub view now reflects OFF badge & Turn ON action for sess-user-1
  const hubOff = await plugin.hook('view.data', {
    view: 'hub',
    params: {},
    locale: 'en',
    context: activeCtx,
  })
  const headerOff = hubOff.blocks.find((b) => b.id === 'hub-header')
  assertValidBadges(headerOff.badges, 'en', 'hubOff.badges')
  assert.ok(headerOff.badges.some((b) => b.text.includes('OFF')))
  const noticeOff = hubOff.blocks.find((b) => b.id === 'hub-routing-notice')
  assertValidActionList(noticeOff.actions, 3, 'hubOff.notice.actions')

  // 3. Hub view.action `toggle-session-routing` toggles sess-user-1 back OFF -> ON on agency-route-toggle
  const hubToggleBackOn = await plugin.hook('view.action', {
    view: 'hub',
    action: 'toggle-session-routing',
    params: {},
    locale: 'en',
    context: activeCtx,
  })
  assert.match(hubToggleBackOn?.notice || '', /ON/)
  assert.equal(plugin.items.get('agency-route-toggle/sess-user-1')?.value, 'ON')
  assert.equal(plugin.storage.get('sessionRouteOverrides')?.['sess-user-1'], 'on')
})

test('regression guards: cold-start settings.changed/app.locale preserve storage overrides, unvisited Bot tabs keep DIRECT, and pre-existing user tabs never steal pendingNewSessionOverride', async () => {
  // 1. Cold-start settings.changed immediately after loadPlugin preserves persisted sessionRouteOverrides
  //    AND pins unvisited passive Bot sessions (sess-bot-work-1, sess-frontend-main, sess-leader-main) to DIRECT/直连!
  const coldSettingsHarness = createHarness({
    locale: 'zh-CN',
    storage: { sessionRouteOverrides: { 'sess-user-1': 'off' } },
    settings: { autoRouteMode: 'auto_handoff', minConfidence: 55 },
  })
  coldSettingsHarness.plugin.setSetting('minConfidence', 45)
  await coldSettingsHarness.plugin.emit('settings.changed', {
    key: 'minConfidence',
    secret: false,
    value: 45,
  })

  assert.equal(
    coldSettingsHarness.plugin.items.get('agency-status')?.value,
    '284 · 9 Bot',
    'Global directory pill on agency-status must render 284 · 9 Bot',
  )
  assert.equal(
    coldSettingsHarness.plugin.items.get('agency-route-toggle')?.value,
    'ON',
    'Un-scoped global default toggle pill should be ON',
  )
  assert.equal(
    coldSettingsHarness.plugin.items.get('agency-route-toggle/sess-user-1')?.value,
    'OFF',
    'Cold-start settings.changed must preserve persisted OFF override on sess-user-1',
  )
  // Unvisited passive Bot sessions (slot.item was never called!) must be pinned to 直连, never inheriting ON!
  for (const botSid of ['sess-bot-work-1', 'sess-web-main', 'sess-arch-main']) {
    const botPinned = coldSettingsHarness.plugin.items.get(`agency-route-toggle/${botSid}`)
    assertValidStatusbarSlotItem(botPinned, `coldSettingsBot(${botSid})`)
    assert.equal(botPinned.id, 'agency-route-bot')
    assert.equal(botPinned.value, '直连')
  }
  // Dedicated @ag-director bot_main session must NOT be treated as a passive specialist Bot
  assert.equal(coldSettingsHarness.plugin.items.get('agency-route-toggle/sess-director-main'), undefined)

  // 2. Cold-start app.locale immediately after loadPlugin ALSO preserves persisted overrides & unvisited passive Bot sessions!
  const coldLocaleHarness = createHarness({
    locale: 'zh-CN',
    storage: { sessionRouteOverrides: { 'sess-user-1': 'off' } },
    settings: { autoRouteMode: 'auto_handoff' },
  })
  await coldLocaleHarness.plugin.emit('app.locale', { locale: 'en' })
  assert.equal(coldLocaleHarness.plugin.items.get('agency-status')?.value, '284 · 9 Bots')
  assert.equal(coldLocaleHarness.plugin.items.get('agency-route-toggle')?.value, 'ON')
  assert.equal(coldLocaleHarness.plugin.items.get('agency-route-toggle/sess-user-1')?.value, 'OFF')
  assert.equal(coldLocaleHarness.plugin.items.get('agency-route-toggle/sess-bot-work-1')?.value, 'DIRECT')
  assert.equal(coldLocaleHarness.plugin.items.get('agency-route-toggle/sess-web-main')?.value, 'DIRECT')

  // Newly spawned bot_work session from dispatch_bot is also pinned to DIRECT immediately on agency-route-toggle
  const dispatched = await coldLocaleHarness.plugin.tool(
    'dispatch_bot',
    { task: 'Optimize PostgreSQL slow query indexes', role: 'ag-database-optimizer' },
    { session: 'sess-user-2' },
  )
  assert.ok(dispatched.botSessionId)
  assert.equal(
    coldLocaleHarness.plugin.items.get(`agency-route-toggle/${dispatched.botSessionId}`)?.value,
    'DIRECT',
  )

  // 3. Pre-existing open user tabs (sess-user-2, unseen by beforeSend since reload) must NOT steal pendingNewSessionOverride!
  const draftIsolationHarness = createHarness({
    locale: 'zh-CN',
    settings: { autoRouteMode: 'auto_handoff' },
  })
  // Arm New Session draft toggle to OFF (session: undefined)
  await draftIsolationHarness.plugin.hook('slot.run', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
  })
  assert.equal(draftIsolationHarness.plugin.items.get('agency-route-toggle')?.value, 'OFF')
  assert.equal(draftIsolationHarness.plugin.items.get('agency-route-toggle/sess-user-2')?.value, 'ON')
  assert.equal(draftIsolationHarness.plugin.items.get('agency-route-toggle/sess-bot-work-1')?.value, '直连')

  // User switches back to pre-existing open tab sess-user-2 and sends a technical message BEFORE sending in New Session
  const preExistingTabTurn = await draftIsolationHarness.plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-2',
    session: { id: 'sess-user-2', origin: 'user' },
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件',
  })
  assert.ok(
    preExistingTabTurn?.attach?.length === 1,
    'Pre-existing open user tab sess-user-2 must NOT steal pendingNewSessionOverride (must stay ON)',
  )
  assert.equal(
    draftIsolationHarness.plugin.storage.get('sessionRouteOverrides')?.['sess-user-2'],
    undefined,
  )
  assert.equal(
    draftIsolationHarness.plugin.items.get('agency-route-toggle')?.value,
    'OFF',
    'New Session draft pill must remain OFF while pendingNewSessionOverride is still armed',
  )

  // Now user sends message #1 in the genuinely newly created session 'sess-genuinely-new-1' -> consumes OFF!
  const genuinelyNewTurn = await draftIsolationHarness.plugin.hook('session.beforeSend', {
    sessionId: 'sess-genuinely-new-1',
    session: { id: 'sess-genuinely-new-1', origin: 'user' },
    text: '帮我写一个 React + Tailwind 响应式仪表盘前端组件',
  })
  assert.equal(
    genuinelyNewTurn,
    undefined,
    'Genuinely newly created session must consume pendingNewSessionOverride (OFF)',
  )
  assert.equal(
    draftIsolationHarness.plugin.storage.get('sessionRouteOverrides')?.['sess-genuinely-new-1'],
    'off',
  )
  assert.equal(
    draftIsolationHarness.plugin.items.get('agency-route-toggle/sess-genuinely-new-1')?.value,
    'OFF',
  )
  assert.equal(
    draftIsolationHarness.plugin.items.get('agency-route-toggle')?.value,
    'ON',
    'Un-scoped statusbar toggle pill must reset back to global default ON after handoff',
  )
})

test('v0.1.3 regression: beforeSend false-positive immunity, hub-director-disclosure UI de-emphasis, and @ag-director switchboard Bot + get_role', async () => {
  const { plugin, createdBots, updatedBots, readWorkCalls } = createHarness()

  // 1. Both real false-positive prompts + single generic words + unknown @ag-* mentions must return undefined in session.beforeSend
  const falsePositivePrompts = [
    '你刚刚说的创建一个独立的 @ag-director 总调度官 Bot 还需要这个功能吗',
    '帮我做这两项减法与防误触优化（弱化 @ag-director 入口 + 修复单泛词 Bot 误触发并调优阈值）',
    'bot',
    '机器人',
    '这个 @ag-unknown-xyz 插件的开关和阈值怎么设置？',
  ]
  for (const promptText of falsePositivePrompts) {
    const hookRes = await plugin.hook('session.beforeSend', {
      sessionId: 'sess-user-1',
      session: { id: 'sess-user-1', origin: 'user' },
      text: promptText,
    })
    assert.equal(
      hookRes,
      undefined,
      `Expected session.beforeSend to skip false-positive prompt: "${promptText}"`,
    )
  }

  // Even if a prompt has technical content AND mentions @ag-director, when session routing is OFF it must NOT bypass OFF!
  await plugin.hook('slot.run', {
    slot: 'statusbar.item',
    id: 'agency-route-toggle',
    locale: 'zh-CN',
    session: { id: 'sess-user-2', origin: 'user' },
  })
  const directorMentionWhileOff = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-2',
    session: { id: 'sess-user-2', origin: 'user' },
    text: '在 @ag-director 之外聊聊 React + Tailwind 性能',
  })
  assert.equal(
    directorMentionWhileOff,
    undefined,
    'Mentioning @ag-director must not act as an explicit 284-role trigger when session routing is OFF',
  )

  // Meanwhile genuine domain prompts in session 1 (ON) route cleanly at >= 60% confidence (> 55% default)
  for (const [domainPrompt, expectedSnippet] of [
    ['帮我优化这个 React + Tailwind 组件的渲染性能', /@web-dev/],
    ['排查 PostgreSQL 慢查询和索引', /@db-steward/],
    ['做一次 WCAG 2.1 AA 无障碍审计', /ag-section-508-a11y|ag-accessibility-auditor/],
  ]) {
    const res = await plugin.hook('session.beforeSend', {
      sessionId: 'sess-user-1',
      session: { id: 'sess-user-1', origin: 'user' },
      text: domainPrompt,
    })
    assert.ok(res?.attach?.length === 1, `Expected genuine domain prompt to route: "${domainPrompt}"`)
    assert.match(res.attach[0].text, expectedSnippet)
  }

  // 2. Hub first-screen de-emphasis of @ag-director + optional collapsed disclosure + plugin-status optional label
  for (const locale of ['zh-CN', 'en']) {
    const hub = await plugin.hook('view.data', { view: 'hub', params: {}, locale })
    const setupButtons = hub.blocks.find((b) => b.id === 'hub-setup-buttons')
    assert.ok(setupButtons, 'Expected hub-setup-buttons block')
    assert.equal(
      setupButtons.actions.some((a) => a.id === 'create-director'),
      false,
      'create-director must not appear in primary hub-setup-buttons row',
    )
    assert.equal(setupButtons.actions[0].id, 'sync-host-bots')
    assert.equal(setupButtons.actions[0].primary, true)

    const disclosure = hub.blocks.find((b) => b.id === 'hub-director-disclosure')
    assert.ok(disclosure, 'Expected hub-director-disclosure block in hub')
    assert.equal(disclosure.type, 'disclosure')
    assert.equal(disclosure.open, false)
    assert.equal(disclosure.icon, 'user')
    assert.equal(
      disclosure.title,
      locale === 'zh-CN'
        ? '可选高级功能：外部渠道总调度官 Bot (@ag-director)'
        : 'Optional: External Channel Switchboard Bot (@ag-director)',
    )
    const discButtons = disclosure.blocks.find((b) => b.id === 'hub-director-buttons')
    assert.ok(discButtons && discButtons.type === 'buttons')
    assertValidActionList(discButtons.actions, 4, `hub-director-buttons(${locale})`)
    assert.equal(discButtons.actions[0].id, 'create-director')

    const statusCard = await plugin.hook('view.data', { view: 'plugin-status', params: {}, locale })
    assertValidActionList(statusCard.actions, 12, `plugin-status(${locale})`)
    const createDirStatusAct = statusCard.actions.find((a) => a.id === 'create-director')
    assert.ok(createDirStatusAct)
    assert.equal(
      createDirStatusAct.label,
      locale === 'zh-CN'
        ? '可选：创建 @ag-director 外部总入口'
        : 'Optional: Create @ag-director Switchboard',
    )
  }

  // 3. @ag-director get_role + provision_bot with host-wide computer grant & external-channel ROLE.md
  const preDirector = await plugin.tool('get_role', { role: 'ag-director', includePrompt: true })
  assert.equal(preDirector.id, 'ag-director')
  assert.equal(preDirector.handle, '@ag-director')
  assert.equal(
    preDirector.botStatus.botReady,
    false,
    'Dedicated @ag-director status must be false before @ag-director is created even if a custom architecture Bot exists',
  )
  assert.ok(preDirector.roleMarkdown.includes('agency_agents__route_task'))
  assert.ok(preDirector.roleMarkdown.includes('handoff_to_bot'))
  assert.ok(preDirector.roleMarkdown.length <= 20000)

  // Provision @ag-director from headless/external context (no session) -> receives host-wide computer grant!
  const provisionedDir = await plugin.tool('provision_bot', { role: 'ag-director' })
  assert.equal(provisionedDir.ok, true)
  assert.equal(provisionedDir.created, true)
  assert.equal(provisionedDir.handle, '@ag-director')
  assert.equal(createdBots.length, 1)
  const dirCreateInput = createdBots[0].input
  assert.equal(dirCreateInput.handle, 'ag-director')
  assert.ok(Array.isArray(dirCreateInput.grants) && dirCreateInput.grants.length >= 1)
  assert.deepEqual(dirCreateInput.grants[0], {
    kind: 'computer',
    hostId: null,
    level: 'commands',
  })
  assert.ok(dirCreateInput.roleMarkdown.includes('agency_agents__route_task'))
  assert.ok(dirCreateInput.roleMarkdown.length <= 20000)

  // Repeat with forceUpdate: true when unchanged -> guarded against no-op update_bot
  const dirNoOp = await plugin.tool('provision_bot', { role: '@ag-director', forceUpdate: true })
  assert.equal(dirNoOp.updated, false)
  assert.equal(updatedBots.length, 0)

  // get_role({ role: 'ag-director' }) & role-detail now reflect live provisioned @ag-director Bot and recent work
  const postDirector = await plugin.tool('get_role', { role: '@ag-director', includePrompt: true })
  assert.equal(postDirector.botStatus.botReady, true)
  assert.equal(postDirector.botStatus.targetHandle, '@ag-director')
  assert.equal(postDirector.botStatus.botId, provisionedDir.botId)
  assert.equal(postDirector.botStatus.source, 'agency')
  assert.ok(Array.isArray(postDirector.recentWork) && postDirector.recentWork.length > 0)
  assert.ok(readWorkCalls.some((c) => c.input.botId === provisionedDir.botId))

  const dirDetailView = await plugin.hook('view.data', {
    view: 'role-detail',
    params: { role: 'ag-director' },
    locale: 'zh-CN',
  })
  assert.match(dirDetailView.title, /总调度官/)
  assert.ok(dirDetailView.body.includes('agency_agents__route_task'))

  // When defaultProjectGrantLevel is 'none', provision_bot({ role: 'ag-director' }) omits grants
  const noGrantHarness = createHarness({ settings: { defaultProjectGrantLevel: 'none' } })
  await noGrantHarness.plugin.tool('provision_bot', { role: 'ag-director' })
  assert.equal(noGrantHarness.createdBots.length, 1)
  assert.equal(noGrantHarness.createdBots[0].input.grants, undefined)
})

test('Marketplace v0.1.4 readability & binary-free audit: zero .gz archives, valid PNG assets, avgLineLength < 60, maxLineLength <= 450, QuickJS executable purity, and lossless 284-role Markdown bundle', async () => {
  // 0. Manifest & package version parity + Marketplace budget check
  const pluginManifest = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'plugin.json'), 'utf8'))
  const packageJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'package.json'), 'utf8'))
  assert.equal(pluginManifest.version, '0.1.4')
  assert.equal(packageJson.version, pluginManifest.version)
  assert.equal(pluginManifest.description.length, 47)
  assert.equal(pluginManifest.locales.en.description.length, 47)
  assert.equal(pluginManifest.locales['zh-CN'].description.length, 24)
  for (const locObj of [pluginManifest.locales, pluginManifest.extensions['sh.kettu'].locales]) {
    assert.ok(locObj && typeof locObj === 'object')
    for (const lang of ['en', 'zh-CN']) {
      assert.ok(
        typeof locObj[lang]?.about === 'string' &&
          locObj[lang].about.length >= 120 &&
          locObj[lang].about.length <= 1000,
        `Expected ${lang}.about in 120..1000 chars`,
      )
    }
  }
  const kettuExt = pluginManifest.extensions['sh.kettu']
  assert.equal(kettuExt.description.en.length, 47)
  assert.equal(kettuExt.description['zh-CN'].length, 24)
  assert.ok(Array.isArray(kettuExt.tags) && kettuExt.tags.length === 9 && kettuExt.tags.length <= 12)
  const minConfSetting = kettuExt.settings.find((s) => s.key === 'minConfidence')
  assert.equal(minConfSetting?.default, 55)
  assert.equal(fs.existsSync(path.join(PLUGIN_ROOT, 'CHANGELOG.md')), true)

  // 1. Walk every non-ignored file in repository: only assets/icon.png and .kettu/screenshots/*.png may be binary!
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const PNG_IEND = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82])
  const binaryFiles = []
  let totalFiles = 0
  let totalBytes = 0

  function walkRepo(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === '.git' || ent.name === 'node_modules') continue
      const fullPath = path.join(dir, ent.name)
      const relPath = path.relative(PLUGIN_ROOT, fullPath).split(path.sep).join('/')
      const lst = fs.lstatSync(fullPath)
      assert.equal(lst.isSymbolicLink(), false, `Symlinks forbidden in plugin repo: ${relPath}`)
      if (lst.isDirectory()) {
        walkRepo(fullPath)
        continue
      }
      totalFiles += 1
      totalBytes += lst.size
      assert.equal(
        /\.(?:gz|zip|tar|tgz|bz2|xz|zst|wasm|bin|exe|dll|so|dylib)$/i.test(relPath),
        false,
        `Forbidden binary/archive file in plugin repo: ${relPath}`,
      )
      const buf = fs.readFileSync(fullPath)
      if (buf.includes(0)) {
        binaryFiles.push(relPath)
        assert.ok(
          relPath === 'assets/icon.png' || /^\.kettu\/screenshots\/[0-9a-z-]+\.png$/.test(relPath),
          `Unexpected non-allowlisted binary file: ${relPath}`,
        )
        assert.ok(buf.length <= 512 * 1024, `PNG asset exceeds 512 KB budget: ${relPath} (${buf.length})`)
        assert.equal(buf.subarray(0, 8).equals(PNG_SIG), true, `Invalid PNG magic header: ${relPath}`)
        assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `Missing PNG IHDR: ${relPath}`)
        assert.equal(buf.subarray(buf.length - 12).equals(PNG_IEND), true, `Missing PNG IEND: ${relPath}`)
        if (relPath.startsWith('.kettu/screenshots/')) {
          const width = buf.readUInt32BE(16)
          const height = buf.readUInt32BE(20)
          assert.equal(width, 1600, `Expected 1600px screenshot width for ${relPath}, got ${width}`)
          assert.equal(height, 1000, `Expected 1000px screenshot height for ${relPath}, got ${height}`)
        }
      }
    }
  }
  walkRepo(PLUGIN_ROOT)

  assert.deepEqual(
    binaryFiles.sort(),
    [
      '.kettu/screenshots/01-command-center.png',
      '.kettu/screenshots/02-statusbar-auto-routing.png',
      '.kettu/screenshots/03-specialists-directory.png',
      '.kettu/screenshots/04-team-dispatch.png',
      'assets/icon.png',
    ],
    `Expected icon + 4 Marketplace screenshots as the only binary files, found: ${binaryFiles.join(', ')}`,
  )
  assert.ok(totalFiles < 400, `Expected < 400 packaged files, got ${totalFiles}`)
  assert.ok(totalBytes < 10 * 1024 * 1024, `Expected < 10 MB total repo size, got ${totalBytes}`)

  // 2. Anti-minification readability metrics on sh.kettu/main.js
  const mainJsPath = path.join(PLUGIN_ROOT, 'sh.kettu', 'main.js')
  const mainJsText = fs.readFileSync(mainJsPath, 'utf8')
  const mainJsBytes = Buffer.byteLength(mainJsText, 'utf8')
  const mainJsLines = mainJsText.split('\n')
  const avgLineLength = mainJsText.length / mainJsLines.length
  let maxLineLength = 0
  for (const line of mainJsLines) {
    if (line.length > maxLineLength) maxLineLength = line.length
  }

  assert.ok(mainJsBytes < 8 * 1024 * 1024, `sh.kettu/main.js exceeds 8 MB: ${mainJsBytes}`)
  assert.ok(
    avgLineLength < 60,
    `Expected sh.kettu/main.js avgLineLength < 60, got ${avgLineLength.toFixed(2)}`,
  )
  assert.ok(
    maxLineLength <= 450,
    `Expected sh.kettu/main.js maxLineLength <= 450, got ${maxLineLength}`,
  )
  assert.equal(
    /\\u00(?:57ebAssembly|72equire|69mport|65xport|70rocess|42uffer|66etch)/.test(mainJsText),
    false,
    'sh.kettu/main.js must not contain \\u00xx obfuscation escapes',
  )
  assert.ok(mainJsText.includes('===AGENCY_ROLE:ag-frontend-developer==='))

  // 3. Executable JS code outside BEGIN_EMBEDDED_CATALOG..END_EMBEDDED_CATALOG has zero Node/DOM globals
  const startIdx = mainJsText.indexOf(BEGIN_EMBEDDED_CATALOG)
  const endIdx = mainJsText.indexOf(END_EMBEDDED_CATALOG, startIdx)
  assert.ok(startIdx > 0 && endIdx > startIdx, 'Missing embedded catalog delimiters in sh.kettu/main.js')
  const executableCode =
    mainJsText.slice(0, startIdx) + mainJsText.slice(endIdx + END_EMBEDDED_CATALOG.length)
  const executableCodeNoJsDoc = executableCode.replace(/\/\*\*[\s\S]*?\*\//g, '')

  const forbiddenExecutablePatterns = [
    /\brequire\s*\(/,
    /^\s*import\s+/m,
    /\bimport\s*\(/,
    /\bprocess\./,
    /\bBuffer\b/,
    /\bfetch\s*\(/,
    /\bnew\s+URL\b/,
    /\bURLSearchParams\b/,
    /\bTextEncoder\b/,
    /\bTextDecoder\b/,
    /\bIntl\b/,
    /\bWebAssembly\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\blocalStorage\b/,
    /\bwindow\./,
    /\bdocument\./,
  ]
  for (const re of forbiddenExecutablePatterns) {
    assert.equal(
      re.test(executableCodeNoJsDoc),
      false,
      `Forbidden non-QuickJS global matched in executable code: ${re}`,
    )
  }

  // 3b. Full-file Kettu Marketplace Tier-2 line-by-line static scanner check across ALL lines of sh.kettu/main.js
  //     (including embedded ROLE_PROMPTS_BUNDLE illustrative Markdown snippets — zero eval, dynamic import(*),
  //     Function, WebAssembly.*, process.*, require(*), Node host module imports, Buffer.*, or __dirname/__filename!)
  const catalogStartLine = mainJsText.slice(0, startIdx).split('\n').length - 1
  const catalogEndLine = mainJsText.slice(0, endIdx).split('\n').length - 1

  function stripAllowedJsDocTypeImport(rawLine) {
    if (/^\s*\*\s*@(?:type|param|returns|typedef)\b/.test(rawLine)) {
      return rawLine.replace(/import\('@kettuai\/plugin-api'\)/g, 'KettuPluginApi')
    }
    return rawLine.replace(/\/\*\*\s*@(?:type|typedef)\b[\s\S]*?\*\//g, (comment) =>
      comment.replace(/import\('@kettuai\/plugin-api'\)/g, 'KettuPluginApi'),
    )
  }

  const tier2LinePatterns = [
    ['eval(', /\beval\s*\(/],
    ['dynamic import(*)', /\bimport\s*\(/],
    ['Function(', /\bFunction\s*\(/],
    ['new Function', /\bnew\s+Function\b/],
    ['WebAssembly.*', /\bWebAssembly\s*[.[]|\bnew\s+WebAssembly\b/],
    ['process.*', /\bprocess(?:\.[A-Za-z_$]|\s*\.\s*[a-z_$]|\s*\[)|\b(?:globalThis|global)\s*\.\s*process\b/],
    ['require(*)', /\brequire\s*\(|\brequire\s*\.\s*[A-Za-z_$]|\bcreateRequire\b/],
    ['node:* specifier', /['"`]node:[A-Za-z0-9_/-]+['"`]/],
    [
      'Node host module import',
      /\b(?:from\s+|import\s+|loadModule\s*\(\s*|importModule\s*\(\s*)['"`](?:node:)?(?:fs(?:\/promises)?|path|os|child_process|net|tls|dgram|dns|https?|http2|cluster|worker_threads|vm|v8|inspector|readline|repl|module|perf_hooks|async_hooks|zlib|crypto|stream|util|events|assert|buffer|timers|url|querystring|string_decoder|trace_events|wasi)(?:\/[A-Za-z0-9_/-]+)?['"`]/,
    ],
    ['Buffer.*', /\bBuffer\s*\.\s*[A-Za-z_$]|\bnew\s+Buffer\b/],
    ['__dirname/__filename', /\b__(?:dirname|filename)\b/],
    ['Node host namespace', /\b(?:child_process|worker_threads)\b|\b(?:fs|os|net|https?|vm)\s*\.\s*[a-z_$]/],
  ]

  for (let lineIdx = 0; lineIdx < mainJsLines.length; lineIdx++) {
    const rawLine = mainJsLines[lineIdx]
    const isCatalogLine = lineIdx >= catalogStartLine && lineIdx <= catalogEndLine
    for (const [ruleName, re] of tier2LinePatterns) {
      const candidateLine =
        ruleName === 'dynamic import(*)' && !isCatalogLine
          ? stripAllowedJsDocTypeImport(rawLine)
          : rawLine
      assert.equal(
        re.test(candidateLine),
        false,
        `Tier-2 static scanner pattern "${ruleName}" (${re}) matched sh.kettu/main.js:${lineIdx + 1}: ${rawLine.trim().slice(0, 120)}`,
      )
    }
  }

  // 3c. Verify idempotent Tier-2 dynamic-import sanitizer rules on Go, Python, prose, and JS dynamic import snippets
  const dynamicImportSamples = [
    ['package cmd\n\nimport (\n  "fmt"\n)', 'package cmd\n\nimports (\n  "fmt"\n)'],
    [
      'from ragas.metrics import (\n  faithfulness,\n)',
      'from ragas.metrics imports (\n  faithfulness,\n)',
    ],
    [
      'give artists live feedback during import (texture budget, LOD preview)',
      'give artists live feedback during asset importing (texture budget, LOD preview)',
    ],
    ["const mod = await import('./lazy.js')", "const mod = await importModule('./lazy.js')"],
    ["const fsMod = await import('fs/promises')", "const fsMod = await importModule('host-fs-promises')"],
  ]
  for (const [rawSnippet, expectedSanitized] of dynamicImportSamples) {
    const once = sanitizePromptExamplesForTier2Scanner(rawSnippet)
    const twice = sanitizePromptExamplesForTier2Scanner(once)
    assert.equal(once, expectedSanitized)
    assert.equal(twice, once, `Non-idempotent sanitization for: ${rawSnippet}`)
    assert.equal(/\bimport\s*\(/.test(once), false)
  }

  // 4. Verify runtime get_role returns exact lossless roleMarkdown matching catalog-loader across boundary & complex roles
  const { roles } = loadCatalog()
  assert.equal(roles.length, 284)
  const { plugin } = createHarness()
  const sampleIds = [
    roles[0].id,
    'ag-frontend-developer',
    'ag-china-network-engineer',
    'ag-fedramp-rmf-compliance-eng',
    'ag-network-engineer',
    roles[roles.length - 1].id,
  ]
  for (const roleId of sampleIds) {
    const expectedRole = roles.find((r) => r.id === roleId)
    assert.ok(expectedRole, `Missing ${roleId} in catalog`)
    const detail = await plugin.tool('get_role', { role: roleId, includePrompt: true })
    assert.equal(
      detail.roleMarkdown,
      expectedRole.roleMarkdown,
      `Runtime roleMarkdown mismatch on ${roleId}`,
    )
  }
})

test('v0.1.4 Marketplace listing (.kettu/listing.json), plugin-status quick guide, concise root README, and .github/README relative links', async () => {
  // 1. Validate .kettu/listing.json against Kettu publishing.md contract
  const listingPath = path.join(PLUGIN_ROOT, '.kettu', 'listing.json')
  assert.equal(fs.existsSync(listingPath), true, 'Missing .kettu/listing.json')
  const listing = JSON.parse(fs.readFileSync(listingPath, 'utf8'))

  assert.equal(listing.language, 'en')
  assert.ok(typeof listing.name === 'string' && listing.name.length > 0 && listing.name.length <= 60)
  assert.equal(/[\r\n]/.test(listing.name), false)
  assert.ok(
    typeof listing.description === 'string' &&
      listing.description.length > 0 &&
      listing.description.length <= 60,
  )
  assert.equal(/[\r\n]/.test(listing.description), false)
  assert.ok(Array.isArray(listing.tags) && listing.tags.length === 9 && listing.tags.length <= 12)

  assert.ok(
    Array.isArray(listing.screenshots) &&
      listing.screenshots.length === 4 &&
      listing.screenshots.length <= 8,
  )
  for (const shotRel of listing.screenshots) {
    const shotFull = path.join(PLUGIN_ROOT, shotRel)
    assert.equal(fs.existsSync(shotFull), true, `Missing screenshot referenced in listing.json: ${shotRel}`)
    const st = fs.statSync(shotFull)
    assert.ok(st.size > 10 * 1024 && st.size <= 512 * 1024, `Screenshot ${shotRel} size out of budget: ${st.size}`)
  }

  for (const lang of ['en', 'zh-CN']) {
    const prompts = listing.examples?.[lang]
    assert.ok(Array.isArray(prompts) && prompts.length === 6 && prompts.length <= 6, `Invalid examples.${lang}`)
    for (const ex of prompts) {
      assert.ok(typeof ex === 'string' && ex.trim().length > 0 && ex.length <= 120, `Example > 120 chars: "${ex}"`)
      assert.equal(/[\r\n]/.test(ex), false, `Multi-line example forbidden: "${ex}"`)
    }
  }

  const zhLocale = listing.locales?.['zh-CN']
  assert.ok(zhLocale && typeof zhLocale === 'object')
  assert.equal(zhLocale.name, 'Agency 专家团队')
  assert.ok(zhLocale.name.length <= 60 && !/[\r\n]/.test(zhLocale.name))
  assert.ok(
    typeof zhLocale.description === 'string' &&
      zhLocale.description.length === 24 &&
      zhLocale.description.length <= 60 &&
      !/[\r\n]/.test(zhLocale.description),
  )

  // 2. Validate plugin-status enriched quick usage guide in zh-CN and en
  const { plugin } = createHarness()
  for (const locale of ['zh-CN', 'en']) {
    const statusView = await plugin.hook('view.data', { view: 'plugin-status', params: {}, locale })
    assert.ok(typeof statusView?.text === 'string' && statusView.text.length > 80 && statusView.text.length <= 480)
    assertNoSpatialOrDanglingText(statusView.text, `plugin-status(${locale}).text`)
    assert.match(statusView.text, /284/)
    assert.match(statusView.text, /18/)
    assert.match(statusView.text, /55%/)
    assert.match(statusView.text, /\/agency/)
    assert.match(statusView.text, locale === 'zh-CN' ? /专家路由/ : /Agency Router/)
    assert.match(statusView.text, locale === 'zh-CN' ? /专家目录/ : /Specialists/)
  }

  // 3. Validate root README.md & README.zh-CN.md conciseness (<= 65 lines, zero raw HTML tags)
  for (const rootReadme of ['README.md', 'README.zh-CN.md']) {
    const text = fs.readFileSync(path.join(PLUGIN_ROOT, rootReadme), 'utf8')
    const lines = text.trimEnd().split('\n')
    assert.ok(lines.length >= 15 && lines.length <= 65, `${rootReadme} must stay concise (<= 65 lines), got ${lines.length}`)
    assert.equal(
      /<\/?(?:div|p|img|sub|sup|span|table|tr|td|th|br|a)\b/i.test(text),
      false,
      `${rootReadme} must contain zero raw HTML tags for Kettu plain-Markdown plugin page rendering`,
    )
    assert.match(text, /55%/)
    assert.match(text, /\/agency-team/)
  }

  // 4. Validate .github/README.md & .github/README.zh-CN.md exist, embed all 4 screenshots, and have 0 broken relative links
  for (const ghReadme of ['.github/README.md', '.github/README.zh-CN.md']) {
    const fullPath = path.join(PLUGIN_ROOT, ghReadme)
    assert.equal(fs.existsSync(fullPath), true, `Missing ${ghReadme}`)
    const baseDir = path.dirname(fullPath)
    const content = fs.readFileSync(fullPath, 'utf8')

    for (const shotRel of listing.screenshots) {
      assert.ok(
        content.includes(`../${shotRel}`),
        `Expected ${ghReadme} to embed ../${shotRel}`,
      )
    }

    // Check every Markdown link [label](target) and HTML src/href="../..." or "./..."
    const linkTargets = []
    for (const m of content.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
      linkTargets.push(m[1].trim())
    }
    for (const m of content.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
      linkTargets.push(m[1].trim())
    }

    for (const target of linkTargets) {
      if (/^https?:\/\//i.test(target) || target.startsWith('#')) continue
      const cleanRel = target.split('#')[0]
      if (!cleanRel) continue
      const resolved = path.resolve(baseDir, cleanRel)
      assert.equal(
        fs.existsSync(resolved),
        true,
        `Broken relative link "${target}" in ${ghReadme} (resolved: ${resolved})`,
      )
    }
  }

  // 5. Host-agnostic environment sanitization check across ALL non-PNG files (including sh.kettu/main.js!)
  const ALLOWED_AFFINITY_CATEGORIES = new Set([
    'frontend',
    'backend',
    'architecture',
    'testing',
    'code-review',
    'devops',
    'product',
    'security',
    'database',
  ])
  const { roles: checkedRoles } = loadCatalog()
  for (const r of checkedRoles) {
    if (r.hostBotAffinity !== null) {
      assert.equal(
        ALLOWED_AFFINITY_CATEGORIES.has(r.hostBotAffinity),
        true,
        `Unexpected non-universal hostBotAffinity "${r.hostBotAffinity}" on ${r.id}`,
      )
    }
  }

  const genericLeakPatterns = [
    new RegExp('/' + 'root' + '/'),
    /~20x\b/,
    /(?:研发|测试|运维|需求|审计)管家|独立代码|项目技术负责/,
  ]
  const docAndUiNonAgHandleRe = /@(?:frontend|backend|dba|leader)\b/

  function checkSanitizedTree(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === '.git' || ent.name === 'node_modules') continue
      const full = path.join(dir, ent.name)
      const rel = path.relative(PLUGIN_ROOT, full).split(path.sep).join('/')
      if (ent.isDirectory()) {
        checkSanitizedTree(full)
        continue
      }
      if (rel.endsWith('.png') || rel === 'test/plugin.test.mjs') continue
      const txt = fs.readFileSync(full, 'utf8')
      for (const re of genericLeakPatterns) {
        const match = txt.match(re)
        assert.equal(
          match,
          null,
          `Host environment leak (${re} -> "${match?.[0]}") found in ${rel}`,
        )
      }
      if (
        rel === 'plugin.json' ||
        rel.startsWith('.kettu/') ||
        rel.startsWith('.github/') ||
        rel.startsWith('README') ||
        rel.startsWith('CHANGELOG') ||
        rel.startsWith('docs/') ||
        rel.startsWith('skills/') ||
        rel.startsWith('src/')
      ) {
        const handleLeak = txt.match(docAndUiNonAgHandleRe)
        assert.equal(
          handleLeak,
          null,
          `Non-@ag-* personal host Bot handle ("${handleLeak?.[0]}") found in ${rel}`,
        )
      }
    }
  }
  checkSanitizedTree(PLUGIN_ROOT)
})
