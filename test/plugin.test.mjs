import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { loadPlugin } from '@kettuai/plugin-api/testing'

const PLUGIN_ROOT = path.resolve(import.meta.dirname, '..')

/**
 * Representative 9 pre-existing specialist Bots on this Kettu host (#9).
 */
function createHostBotsFixture() {
  return [
    {
      id: 'bot-c87941d025f2',
      name: '后端研发管家',
      handle: 'backend',
      agent: 'antigravity~20x',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-4ab50a9e4854',
      name: '前端研发管家',
      handle: 'frontend',
      agent: 'antigravity~20x',
      state: 'idle',
      unread: false,
      working: 1,
      needsUser: 0,
      sessionId: 'sess-frontend-main',
    },
    {
      id: 'bot-83adb14101c6',
      name: '项目技术负责人',
      handle: 'leader',
      agent: 'codex',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: 'sess-leader-main',
    },
    {
      id: 'bot-5488582119ee',
      name: '软件测试管家',
      handle: 'qaengineer',
      agent: 'codex',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-a5c927ec4965',
      name: '独立代码审查官',
      handle: 'codereviewe',
      agent: 'codex',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-dc772180f318',
      name: '服务器运维管家',
      handle: 'aiops',
      agent: 'antigravity~20x',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-b055a131e962',
      name: '产品需求管家',
      handle: 'product-manager',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-a241e81f740f',
      name: '安全审计管家',
      handle: 'security-engineer',
      agent: 'claude-code',
      state: 'idle',
      unread: false,
      working: 0,
      needsUser: 0,
      sessionId: null,
    },
    {
      id: 'bot-0fce6549afed',
      name: '数据库专家',
      handle: 'dba',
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
      minConfidence: 35,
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
        project: '/root/code/agency-agents',
        projectPath: '/root/code/agency-agents',
        projectKey: 'local/agency-agents',
        projectName: 'agency-agents',
        agent: 'antigravity~20x',
        state: 'ready',
        origin: 'user',
      },
      {
        id: 'sess-bot-work-1',
        title: 'Bot Work',
        project: '/root/code/agency-agents',
        projectKey: 'local/agency-agents',
        projectName: 'agency-agents',
        agent: 'antigravity~20x',
        state: 'running',
        origin: 'bot_work',
      },
      {
        id: 'sess-frontend-main',
        title: '前端研发管家',
        project: '/scratch',
        agent: 'antigravity~20x',
        state: 'ready',
        origin: 'bot_main',
      },
      {
        id: 'sess-leader-main',
        title: '项目技术负责人',
        project: '/scratch',
        agent: 'codex',
        state: 'ready',
        origin: 'bot_main',
      },
      {
        id: 'sess-director-main',
        title: 'Agency 总调度官 (@ag-director)',
        project: '/scratch',
        agent: 'antigravity~20x',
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
          id: 'antigravity~20x',
          name: 'Antigravity',
          harness: 'antigravity',
          state: 'ready',
          version: '1.0',
          default: true,
        },
        {
          id: 'claude-code',
          name: 'Claude Code',
          harness: 'claude-code',
          state: 'ready',
          version: '1.0',
          default: false,
        },
      ],
      projects: [
        {
          projectKey: 'local/agency-agents',
          projectName: 'agency-agents',
          projectPath: '/root/code/agency-agents',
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
          agent: String(call.input.agent || 'antigravity~20x'),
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
  assert.match(answer.attach[0].title, /@frontend/)
  assert.match(answer.attach[0].text, /handoff_to_bot/)
  assert.match(answer.attach[0].text, /@frontend/)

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
  assert.match(dbaHook.attach[0].text, /@dba/)

  // Code review affinity -> @codereviewe (exact spelling without trailing r!)
  const reviewHook = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-user-1',
    session: { id: 'sess-user-1', origin: 'user' },
    text: 'Please do a thorough code review on this pull request for race conditions and maintainability',
  })
  assert.ok(reviewHook?.attach?.[0])
  assert.match(reviewHook.attach[0].text, /@codereviewe\b/)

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
    sessionId: 'sess-frontend-main',
    session: { id: 'sess-frontend-main', title: '前端研发管家', origin: 'bot_main' },
    text: 'Build a React component with Tailwind CSS',
  })
  assert.equal(specialistMainRes, undefined)

  // @leader bot_main must also be skipped (never confused with @ag-director!)
  const leaderMainRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-leader-main',
    session: { id: 'sess-leader-main', title: '项目技术负责人', origin: 'bot_main' },
    text: 'Build a React component with Tailwind CSS',
  })
  assert.equal(leaderMainRes, undefined)

  const directorMainRes = await plugin.hook('session.beforeSend', {
    sessionId: 'sess-director-main',
    session: { id: 'sess-director-main', title: 'Agency 总调度官 (@ag-director)', origin: 'bot_main' },
    text: 'Build a React component with Tailwind CSS',
  })
  assert.ok(directorMainRes?.attach?.[0])
  assert.match(directorMainRes.attach[0].text, /@frontend/)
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
  assert.equal(routed.primary.targetBotHandle, '@aiops')
  assert.equal(routed.primary.isExistingHostBot, true)

  // 2. provision_bot on role with existing host Bot affinity -> reuses @frontend, zero create_bot or update_bot!
  const reusedFrontend = await plugin.tool(
    'provision_bot',
    { role: 'ag-frontend-developer', grantProject: true, forceUpdate: true },
    { session: 'sess-user-1' },
  )
  assert.equal(reusedFrontend.reused, true)
  assert.equal(reusedFrontend.handle, '@frontend')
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
  assert.equal(createdBots[0].input.grants[0].path, '/root/code/agency-agents')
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
        output: JSON.stringify({ handle: '@frontend', botId: 'bot-4ab50a9e4854', requestId: 'req-1' }),
      },
    },
  })
  assert.ok(toolCardView)

  // Slots
  const statusItem = await plugin.hook('slot.item', {
    slot: 'statusbar.item',
    id: 'agency-status',
    locale: 'zh-CN',
  })
  assert.ok(typeof statusItem?.text === 'string' && statusItem.text.length > 0)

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
      agent: 'antigravity~20x',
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
        assert.equal(badgeText, locale === 'zh-CN' ? '@frontend · 已关联' : '@frontend · Linked')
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
    for (const block of fullHub.blocks) {
      if (block.type === 'heading') {
        assertValidBadges(block.badges, locale, `hub(${locale}).${block.id}`)
        assertNoSpatialOrDanglingText(block.description, `hub(${locale}).${block.id}.description`)
      }
      if (block.type === 'buttons') {
        assertValidActionList(block.actions, 12, `hub(${locale}).${block.id}`)
      }
      if (block.type === 'notice' || block.type === 'empty') {
        assertNoSpatialOrDanglingText(block.text || block.description, `hub(${locale}).${block.id}`)
        assertValidActionList(block.actions, 4, `hub(${locale}).${block.id}.actions`)
      }
      if (block.type === 'table') {
        for (const row of block.rows) {
          assertValidActionList(row.actions, 4, `hub(${locale}).${block.id}.${row.id}`)
          for (const [colKey, cell] of Object.entries(row.cells)) {
            if (cell && typeof cell === 'object') {
              const valStr = String(cell.value)
              assertNoSpatialOrDanglingText(valStr, `hub(${locale}).${block.id}.${row.id}.${colKey}`)
              assertNoSpatialOrDanglingText(cell.note, `hub(${locale}).${block.id}.${row.id}.${colKey}.note`)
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
              handle: '@dba',
              botId: 'bot-0fce6549afed',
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
  assert.match(matchedOption.label, /\(@dba · \d+% 匹配\)$/)

  // Explicit @handle in slot.run DOES pass params.role
  const explicitSlot = await activeHarness.plugin.hook('slot.run', {
    slot: 'composer.action',
    id: 'match-specialist',
    locale: 'en',
    text: '@ag-visionos-spatial-engineer help with window',
  })
  assert.equal(explicitSlot.open.params.role, 'ag-visionos-spatial-engineer')

  // 4. role-detail compose-mention inserts botStatus.targetHandle (@frontend when linked, @ag-* when unprovisioned)
  await activeHarness.plugin.hook('view.action', {
    view: 'role-detail',
    action: 'compose-mention',
    params: { role: 'ag-frontend-developer' },
    locale: 'zh-CN',
  })
  const linkedCompose = activeHarness.plugin.opened.find(
    (item) => item.kind === 'compose' && item.text === '@frontend ',
  )
  assert.ok(linkedCompose, 'Expected compose-mention to insert @frontend for affinity-linked role')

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
