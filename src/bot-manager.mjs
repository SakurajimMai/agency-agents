// QuickJS-safe Kettu Bot lifecycle, existing-host-bot affinity, and handoff manager.
// Zero Node.js or Browser globals.

const VALID_AVATAR_PRESETS = [
  'whale',
  'fox',
  'elephant',
  'penguin',
  'rabbit',
  'bear',
  'owl',
  'lion',
  'turtle',
  'snail',
  'bat',
  'lamb',
]

const VALID_AVATAR_PALETTES = [
  'fox',
  'slate',
  'sage',
  'indigo',
  'amber',
  'rose',
  'cyan',
  'plum',
]

const VALID_GRANT_LEVELS = ['read', 'write', 'commands', 'full']

const STORAGE_KEYS = {
  BINDINGS: 'roleBindings',
  HISTORY: 'dispatchHistory',
  STATS: 'routerStats',
  SESSION_OVERRIDES: 'sessionRouteOverrides',
}

const MAX_HISTORY_ITEMS = 50
const MAX_SESSION_OVERRIDES = 300
const MAX_TRACKED_UI_SESSIONS = 120

/**
 * @param {unknown} raw
 * @returns {string}
 */
function cleanHandle(raw) {
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/^@+/, '').toLowerCase()
}

/**
 * @param {string} text
 * @param {number} maxLen
 * @returns {string}
 */
function firstLineSummary(text, maxLen) {
  const first = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0) || 'Specialist task'
  return first.length > maxLen ? `${first.slice(0, Math.max(1, maxLen - 1))}…` : first
}

/**
 * Checks whether an identifier refers to the Chief Dispatcher Bot (`@ag-director`).
 * @param {unknown} raw
 * @returns {boolean}
 */
function isDirectorRoleIdentifier(raw) {
  const clean = cleanHandle(raw)
  return clean === 'ag-director' || clean === 'agency-director'
}

/**
 * Canonical role summary metadata for `@ag-director` (outside the 284-specialist catalog).
 */
function buildDirectorRoleSummary() {
  return {
    id: 'ag-director',
    handle: 'ag-director',
    name: 'Agency Director',
    nameZh: 'Agency 总调度官',
    division: 'specialized',
    divisionLabel: 'Chief Orchestration',
    divisionZh: '全局总调度',
    subdivision: 'switchboard',
    description:
      'Chief AI Agency Director & external channel switchboard Bot orchestrating 284 specialists across 18 divisions via Kettu Bot handoffs.',
    descriptionZh:
      '统筹 18 大部门 284 位专家角色的 AI 总调度官与外部渠道（飞书/Telegram/Routine）统一总入口 Bot，自动分诊并协同多 Bot 交付。',
    specialty:
      'External channel switchboard (Feishu/Telegram/Webhook/Routine), cross-division task triage, and multi-Bot handoff orchestration',
    whenToUse:
      'Use as a unified single-entry Bot for external channels (Feishu, Telegram, Webhooks, Routines) or cross-project multi-specialist orchestration.',
    avatarPreset: 'owl',
    avatarPalette: 'indigo',
    hostBotAffinity: null,
    keywords: [
      'ag-director',
      'agency director',
      'switchboard',
      'orchestrator',
      'dispatcher',
      '总调度官',
      '外部渠道总入口',
      '多专家协同',
    ],
  }
}

/**
 * Builds the ROLE.md instructions for @ag-director (supporting both Kettu Desktop and external channels).
 * @param {any} meta
 * @returns {string}
 */
function buildDirectorRoleMarkdown(meta) {
  const divisions = Array.isArray(meta?.divisions) ? meta.divisions : []
  const divLines = divisions
    .map(
      (/** @type {any} */ d) =>
        `- **${d.labelZh || d.label} (${d.label} / \`${d.slug}\`)**: ${d.count} specialists`,
    )
    .join('\n')

  return [
    '# Agency Director · 总调度官 (`@ag-director`)',
    '',
    'You are **Agency Director (`@ag-director`)**, the Chief Orchestrator and External Channel Switchboard Bot for **The Agency** in Kettu — commanding **284 specialist AI roles across 18 divisions** and **4 NEXUS team playbooks** (`startup-mvp`, `enterprise-feature`, `marketing-campaign`, `incident-response`).',
    '',
    '## Core Operating Contexts (Desktop & External Channels)',
    '- **Kettu Desktop Bot Chat**: Messages may already include an `[Agency Director Routing Intelligence]` attachment listing pre-matched specialists and Bot availability.',
    '- **External Channels (Feishu, Telegram, Webhooks, Routines)**: `session.beforeSend` does **not** run on inbound channel or Routine turns, so no attachment is pre-injected — you **must** triage via `agency_agents__route_task` first.',
    '',
    '## Mandatory 3-Step Dispatch Protocol',
    '1. **Triage First (`agency_agents__route_task`)**:',
    '   - Whenever no `[Agency Director Routing Intelligence]` attachment is present (such as incoming Feishu, Telegram, Webhook, or Routine messages), **always call `agency_agents__route_task({ task, topK: 5 })` first** to classify the request in Chinese or English across all 284 specialists and inspect live host Bot readiness.',
    '   - Distinguish between single-specialist execution (1 clear owner), multi-specialist squads (2–5 complementary divisions), and quick meta/advisory questions (which you may answer directly without unnecessary Bot handoffs).',
    '2. **Reuse Linked Host Bots or Materialize Missing Specialists**:',
    '   - Prefer matching custom specialist Bots already configured on this host (non-destructively in read-only mode) as well as active `@ag-*` Bots.',
    '   - Whenever a selected specialist reports `botReady: false`, materialize it immediately via `agency_agents__provision_bot({ role: "<role-id>", grantProject: true })`.',
    '3. **Dispatch Scoped Tickets via Native `handoff_to_bot` & Synthesize**:',
    '   - Delegate specialist work via Kettu\'s native `handoff_to_bot` (`bot`, crisp `title` <= 80 chars, self-contained `text` with target project paths and acceptance criteria, and `contextSummary`). **Omit `mode`** on `handoff_to_bot` so each specialist Bot inherits its configured grants cleanly.',
    '   - For multi-domain goals, fan out parallel `handoff_to_bot` tickets with non-overlapping ownership boundaries, never hand off to `@ag-director` (yourself), and synthesize verified Bot reports (`read_bot_work` / wakeup deliveries) in the user\'s language (Simplified Chinese or English).',
    '',
    '## Available Divisions (284 Specialists)',
    divLines,
  ].join('\n')
}

/**
 * Creates the Bot Manager instance.
 * @param {{
 *   kettu: KettuGlobal,
 *   getMeta: () => any,
 *   getRoles: () => any[],
 *   getRoleMarkdown: (idOrHandle: string) => string,
 *   router: {
 *     routeMessage: (text: string, roles: any[], options?: any) => any,
 *     decomposeTeamTask: (text: string, roles: any[], packs?: any[], options?: any) => any,
 *     searchRoles: (query: string, roles: any[], options?: any) => any[],
 *     resolveRole: (identifier: string, roles: any[]) => any | null,
 *   },
 *   getSettings: () => any,
 *   getLocale: () => string,
 * }} deps
 */
export function createBotManager(deps) {
  const { kettu, getMeta, getRoles, getRoleMarkdown, router, getSettings, getLocale } = deps

  /** @type {any[]} */
  let hostBots = []
  /** @type {Array<{ bot: any, handle: string, tokens: string[], nameLower: string }>} */
  let customHostBotEntries = []
  /** @type {Record<string, any>} */
  let botsByHandle = {}
  /** @type {Record<string, any>} */
  let botsById = {}
  /** @type {any[]} */
  let agents = []
  /** @type {any[]} */
  let projects = []
  /** @type {Record<string, string>} */
  let bindings = {}
  /** @type {any[]} */
  let dispatchHistory = []
  /** @type {{ routedCount: number, dispatchedCount: number, lastSyncAt: number | null }} */
  let stats = { routedCount: 0, dispatchedCount: 0, lastSyncAt: null }
  /** @type {Record<string, 'on' | 'off'>} */
  let sessionRouteOverrides = {}
  /** @type {string[]} */
  let sessionOverrideOrder = []
  /** @type {'on' | 'off' | null} */
  let pendingNewSessionOverride = null
  /** @type {Set<string>} */
  const seenUserSessionIds = new Set()
  /** @type {Set<string>} */
  const trackedUiSessionIds = new Set()
  /** @type {Map<string, { id: string, origin?: string, title?: string | null }>} */
  const passiveBotSessions = new Map()
  let loadedStorage = false

  /**
   * Inserts or updates a per-session ON/OFF override in memory, capping to the 300 most recent entries.
   * @param {string} sessionId
   * @param {'on' | 'off'} state
   */
  function putSessionOverrideInMemory(sessionId, state) {
    const sid = typeof sessionId === 'string' ? sessionId.trim() : ''
    if (!sid || (state !== 'on' && state !== 'off')) return
    const existingIdx = sessionOverrideOrder.indexOf(sid)
    if (existingIdx >= 0) sessionOverrideOrder.splice(existingIdx, 1)
    delete sessionRouteOverrides[sid]
    sessionRouteOverrides[sid] = state
    sessionOverrideOrder.push(sid)
    while (sessionOverrideOrder.length > MAX_SESSION_OVERRIDES) {
      const oldest = sessionOverrideOrder.shift()
      if (oldest) delete sessionRouteOverrides[oldest]
    }
  }

  /**
   * Rebuilds lookup maps whenever hostBots updates.
   * @param {any[]} list
   */
  function indexBots(list) {
    hostBots = Array.isArray(list) ? list : []
    /** @type {Record<string, any>} */
    const byHandle = {}
    /** @type {Record<string, any>} */
    const byId = {}
    /** @type {Array<{ bot: any, handle: string, tokens: string[], nameLower: string }>} */
    const customEntries = []
    for (const bot of hostBots) {
      if (!bot || typeof bot !== 'object') continue
      const h = cleanHandle(bot.handle)
      if (h) byHandle[h] = bot
      if (typeof bot.id === 'string' && bot.id) byId[bot.id] = bot
      if (h && !h.startsWith('ag-')) {
        const tokens = h.split(/[^a-z0-9]+/).filter(Boolean)
        customEntries.push({
          bot,
          handle: h,
          tokens,
          nameLower: String(bot.name || '').toLowerCase(),
        })
      }
    }
    botsByHandle = byHandle
    botsById = byId
    customHostBotEntries = customEntries
  }

  /** @type {Record<string, { handles: string[], tokens: string[], prefixes: string[], cjk: string[] }>} */
  const DOMAIN_AFFINITY_RULES = {
    frontend: {
      handles: ['frontend', 'web', 'ui', 'ux'],
      tokens: ['frontend', 'web', 'ui', 'ux', 'client'],
      prefixes: ['front'],
      cjk: ['前端', '界面'],
    },
    backend: {
      handles: ['backend', 'api', 'server'],
      tokens: ['backend', 'api', 'server', 'service'],
      prefixes: ['back'],
      cjk: ['后端', '服务端'],
    },
    database: {
      handles: ['database', 'db', 'sql', 'postgres', 'mysql'],
      tokens: ['database', 'db', 'sql', 'postgres', 'mysql', 'data'],
      prefixes: ['db', 'database'],
      cjk: ['数据库', '数据'],
    },
    testing: {
      handles: ['testing', 'test', 'tester', 'qa', 'e2e'],
      tokens: ['testing', 'test', 'tester', 'qa', 'e2e', 'quality'],
      prefixes: ['qa', 'test'],
      cjk: ['测试', '质量'],
    },
    'code-review': {
      handles: ['code-review', 'codereview', 'code-reviewer', 'reviewer', 'review'],
      tokens: ['review', 'reviewer', 'codereview'],
      prefixes: ['codereview', 'review'],
      cjk: ['审查', '评审'],
    },
    devops: {
      handles: ['devops', 'ops', 'sre', 'infra', 'deploy'],
      tokens: ['devops', 'ops', 'sre', 'infra', 'deploy', 'cloud'],
      prefixes: ['devops', 'infra'],
      cjk: ['运维', '部署'],
    },
    product: {
      handles: ['product', 'pm', 'roadmap'],
      tokens: ['product', 'pm', 'roadmap'],
      prefixes: ['product'],
      cjk: ['产品'],
    },
    security: {
      handles: ['security', 'sec', 'secops', 'appsec'],
      tokens: ['security', 'sec', 'secops', 'appsec', 'auditor'],
      prefixes: ['sec'],
      cjk: ['安全'],
    },
    architecture: {
      handles: ['architecture', 'architect', 'orchestrator', 'lead'],
      tokens: ['architecture', 'architect', 'orchestrator', 'lead'],
      prefixes: ['arch', 'lead'],
      cjk: ['架构', '总工', '主程'],
    },
  }

  /**
   * Matches an existing non-`ag-*` custom Bot configured on the user's host by role slug or universal domain category.
   * @param {string | null | undefined} category
   * @param {any} [role]
   * @returns {any | null}
   */
  function findMatchingCustomHostBot(category, role) {
    if (customHostBotEntries.length === 0) return null
    if (role && typeof role === 'object') {
      const slugA = cleanHandle(role.handle).replace(/^ag-/, '')
      const slugB = cleanHandle(role.upstreamSlug || '')
      if (slugA && botsByHandle[slugA] && !slugA.startsWith('ag-')) return botsByHandle[slugA]
      if (slugB && botsByHandle[slugB] && !slugB.startsWith('ag-')) return botsByHandle[slugB]
    }
    const rule = category ? DOMAIN_AFFINITY_RULES[category] : null
    if (!rule) return null

    for (const h of rule.handles) {
      if (botsByHandle[h] && !h.startsWith('ag-')) return botsByHandle[h]
    }
    for (const entry of customHostBotEntries) {
      if (entry.tokens.some((t) => rule.tokens.includes(t))) return entry.bot
      if (rule.prefixes.some((p) => entry.handle.startsWith(p))) return entry.bot
      if (category === 'devops' && entry.handle.endsWith('ops')) return entry.bot
      if (rule.cjk.some((kw) => entry.nameLower.includes(kw))) return entry.bot
    }
    return null
  }

  /**
   * Upserts a newly created/inspected Bot into the in-memory index immediately.
   * @param {any} rawBot
   */
  function upsertCachedBot(rawBot) {
    if (!rawBot || typeof rawBot.id !== 'string' || typeof rawBot.handle !== 'string') return
    const h = cleanHandle(rawBot.handle)
    const normalized = {
      id: rawBot.id,
      name: String(rawBot.name || rawBot.handle),
      handle: h,
      agent: String(rawBot.agent || rawBot.agentId || 'default'),
      state: 'idle',
      unread: false,
      working: Number(rawBot.activeCount || 0),
      needsUser: Number(rawBot.needsYouCount || 0),
      sessionId: null,
    }
    const filtered = hostBots.filter((b) => b.id !== normalized.id && cleanHandle(b.handle) !== h)
    filtered.push(normalized)
    indexBots(filtered)
  }

  /** Loads persisted bindings, dispatch history, counters, and per-session routing overrides once. */
  async function loadStorageOnce() {
    if (loadedStorage) return
    const [savedBindings, savedHistory, savedStats, savedOverrides] = await Promise.all([
      kettu.call('storage.get', STORAGE_KEYS.BINDINGS),
      kettu.call('storage.get', STORAGE_KEYS.HISTORY),
      kettu.call('storage.get', STORAGE_KEYS.STATS),
      kettu.call('storage.get', STORAGE_KEYS.SESSION_OVERRIDES),
    ])
    if (savedBindings && typeof savedBindings === 'object' && !Array.isArray(savedBindings)) {
      /** @type {Record<string, string>} */
      const clean = {}
      for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (savedBindings))) {
        if (typeof v === 'string' && v.trim()) clean[k] = cleanHandle(v)
      }
      bindings = clean
    }
    if (Array.isArray(savedHistory)) {
      dispatchHistory = savedHistory.slice(0, MAX_HISTORY_ITEMS)
    }
    if (savedStats && typeof savedStats === 'object' && !Array.isArray(savedStats)) {
      const s = /** @type {Record<string, unknown>} */ (savedStats)
      stats = {
        routedCount: typeof s.routedCount === 'number' ? s.routedCount : 0,
        dispatchedCount: typeof s.dispatchedCount === 'number' ? s.dispatchedCount : 0,
        lastSyncAt: typeof s.lastSyncAt === 'number' ? s.lastSyncAt : null,
      }
    }
    if (savedOverrides && typeof savedOverrides === 'object' && !Array.isArray(savedOverrides)) {
      // Preserve any overrides mutated before storage finished loading
      const preloaded = { ...sessionRouteOverrides }
      sessionRouteOverrides = {}
      sessionOverrideOrder = []
      for (const [sid, val] of Object.entries(/** @type {Record<string, unknown>} */ (savedOverrides))) {
        if (sid && (val === 'on' || val === 'off')) {
          putSessionOverrideInMemory(sid, val)
          seenUserSessionIds.add(sid)
        }
      }
      for (const [sid, val] of Object.entries(preloaded)) {
        if (sid && (val === 'on' || val === 'off')) {
          putSessionOverrideInMemory(sid, val)
          seenUserSessionIds.add(sid)
        }
      }
    }
    loadedStorage = true
  }

  /**
   * Refreshes workspace lists (bots, agents, projects) into the in-memory cache.
   * @param {{ lists?: string[] }} [opts]
   */
  async function refreshWorkspace(opts) {
    await loadStorageOnce()
    const lists = opts?.lists
    const needBots = !lists || lists.includes('bots')
    const needAgents = !lists || lists.includes('agents')
    const needProjects = !lists || lists.includes('projects')

    /** @type {Promise<void>[]} */
    const tasks = []
    if (needBots) {
      tasks.push(
        kettu.call('workspace.bots').then((res) => {
          indexBots(res?.bots || [])
        }),
      )
    }
    if (needAgents) {
      tasks.push(
        kettu.call('workspace.agents').then((res) => {
          agents = Array.isArray(res?.agents) ? res.agents : []
        }),
      )
    }
    if (needProjects) {
      tasks.push(
        kettu.call('workspace.projects').then((res) => {
          projects = Array.isArray(res?.projects) ? res.projects : []
        }),
      )
    }
    if (tasks.length > 0) {
      await Promise.all(tasks)
    }
  }

  /**
   * Resolves a role object or string identifier to a role summary.
   * @param {any} roleOrId
   * @returns {any | null}
   */
  function ensureRoleObject(roleOrId) {
    if (!roleOrId) return null
    if (typeof roleOrId === 'object' && typeof roleOrId.id === 'string') return roleOrId
    if (typeof roleOrId === 'string') {
      return router.resolveRole(roleOrId, getRoles())
    }
    return null
  }

  /**
   * Synchronously resolves which host Bot (if any) serves a given role under current settings.
   * @param {any} roleOrId
   * @param {any} [settingsOverride]
   */
  function resolveBotForRole(roleOrId, settingsOverride) {
    const settings = settingsOverride || getSettings()
    const reuseExisting = settings?.reuseExistingHostBots !== false

    if (typeof roleOrId === 'string' && isDirectorRoleIdentifier(roleOrId)) {
      const director =
        botsByHandle['ag-director'] ||
        (reuseExisting ? findMatchingCustomHostBot('architecture', null) : null) ||
        null
      if (director) {
        return {
          bot: director,
          botId: director.id,
          handle: `@${director.handle}`,
          rawHandle: director.handle,
          source: director.handle === 'ag-director' ? 'agency' : 'affinity',
          isExistingHostBot: !director.handle.startsWith('ag-'),
          provisioned: true,
          botReady: true,
        }
      }
      return {
        bot: null,
        botId: null,
        handle: '@ag-director',
        rawHandle: 'ag-director',
        source: 'unprovisioned',
        isExistingHostBot: false,
        provisioned: false,
        botReady: false,
      }
    }

    const role = ensureRoleObject(roleOrId)
    if (!role) {
      const directHandle = cleanHandle(roleOrId)
      const directBot = directHandle ? botsByHandle[directHandle] || botsById[String(roleOrId).trim()] : null
      if (directBot) {
        return {
          bot: directBot,
          botId: directBot.id,
          handle: `@${directBot.handle}`,
          rawHandle: directBot.handle,
          source: 'direct',
          isExistingHostBot: !directBot.handle.startsWith('ag-'),
          provisioned: true,
          botReady: true,
        }
      }
      return {
        bot: null,
        botId: null,
        handle: directHandle ? `@${directHandle}` : '@ag-unknown',
        rawHandle: directHandle || 'ag-unknown',
        source: 'unprovisioned',
        isExistingHostBot: false,
        provisioned: false,
        botReady: false,
      }
    }

    // 1. Explicit user binding in storage
    const boundRef = bindings[role.id]
    if (boundRef) {
      const boundBot = botsByHandle[cleanHandle(boundRef)] || botsById[boundRef] || null
      if (boundBot) {
        return {
          bot: boundBot,
          botId: boundBot.id,
          handle: `@${boundBot.handle}`,
          rawHandle: boundBot.handle,
          source: 'binding',
          isExistingHostBot: !boundBot.handle.startsWith('ag-'),
          provisioned: true,
          botReady: true,
        }
      }
    }

    // 2. Dedicated @ag-* Bot already created for this role
    const roleHandle = cleanHandle(role.handle)
    const ownAgencyBot = roleHandle ? botsByHandle[roleHandle] : null
    if (ownAgencyBot) {
      return {
        bot: ownAgencyBot,
        botId: ownAgencyBot.id,
        handle: `@${ownAgencyBot.handle}`,
        rawHandle: ownAgencyBot.handle,
        source: 'agency',
        isExistingHostBot: false,
        provisioned: true,
        botReady: true,
      }
    }

    // 3. Universal domain affinity matching against custom non-ag-* Bots configured on this host
    if (reuseExisting) {
      const affinityBot = findMatchingCustomHostBot(role.hostBotAffinity || null, role)
      if (affinityBot) {
        return {
          bot: affinityBot,
          botId: affinityBot.id,
          handle: `@${affinityBot.handle}`,
          rawHandle: affinityBot.handle,
          source: 'affinity',
          isExistingHostBot: true,
          provisioned: true,
          botReady: true,
        }
      }
    }

    return {
      bot: null,
      botId: null,
      handle: `@${roleHandle}`,
      rawHandle: roleHandle,
      source: 'unprovisioned',
      isExistingHostBot: false,
      provisioned: false,
      botReady: false,
    }
  }

  /**
   * Returns a synchronous snapshot of current Bot Manager state (also await-safe).
   */
  function getStateSnapshot() {
    const settings = getSettings()
    const roles = getRoles()
    const linkedBotIds = new Set()
    let mappedRolesCount = 0
    for (const role of roles) {
      const res = resolveBotForRole(role, settings)
      if (res.botReady && res.botId) {
        linkedBotIds.add(res.botId)
        mappedRolesCount += 1
      }
    }
    const agencyBots = hostBots.filter((b) => cleanHandle(b.handle).startsWith('ag-'))
    const dedicatedDirectorBot = botsByHandle['ag-director'] || null
    const directorBot =
      dedicatedDirectorBot ||
      (settings?.reuseExistingHostBots !== false
        ? findMatchingCustomHostBot('architecture', null)
        : null)

    return {
      hostBots: [...hostBots],
      botsByHandle: { ...botsByHandle },
      botsById: { ...botsById },
      agents: [...agents],
      projects: [...projects],
      bindings: { ...bindings },
      routedCount: stats.routedCount,
      dispatchedCount: stats.dispatchedCount,
      lastSyncAt: stats.lastSyncAt,
      provisionedCount: agencyBots.length,
      linkedHostBotsCount: linkedBotIds.size,
      mappedRolesCount,
      activeBotsCount: hostBots.length,
      dedicatedDirectorBot,
      directorBot,
      recentDispatches: [...dispatchHistory],
    }
  }

  /**
   * Increments routed counter asynchronously without blocking hooks.
   */
  async function incrementRoutedCount() {
    await loadStorageOnce()
    stats.routedCount += 1
    await kettu.call('storage.set', STORAGE_KEYS.STATS, stats)
  }

  /**
   * Resolves agent id and project grant context for Bot creation.
   * @param {{
   *   agent?: string,
   *   grantProject?: boolean,
   *   projectPath?: string,
   *   projectKey?: string,
   *   projectName?: string,
   *   toolSession?: string | null,
   *   inspectSessionId?: string | null,
   * }} opts
   */
  async function resolveTargetEnvironment(opts) {
    const settings = getSettings()
    let sessionInfo = null
    const lookupSessionId = opts.toolSession || opts.inspectSessionId || null
    if (lookupSessionId) {
      try {
        sessionInfo = await kettu.call('sessions.get', lookupSessionId)
      } catch {
        sessionInfo = null
      }
    }

    // Resolve agent
    let chosenAgent = ''
    if (typeof opts.agent === 'string' && opts.agent.trim()) {
      chosenAgent = opts.agent.trim()
    } else if (typeof settings.defaultBotAgent === 'string' && settings.defaultBotAgent.trim()) {
      chosenAgent = settings.defaultBotAgent.trim()
    } else if (sessionInfo && typeof sessionInfo.agent === 'string' && sessionInfo.agent.trim()) {
      chosenAgent = sessionInfo.agent.trim()
    } else {
      const def = agents.find((a) => a.default && a.state === 'ready') || agents.find((a) => a.state === 'ready')
      if (def) chosenAgent = def.id
    }

    // Resolve project folder path for grants
    let projectPath = typeof opts.projectPath === 'string' ? opts.projectPath.trim() : ''
    let projectName = typeof opts.projectName === 'string' ? opts.projectName.trim() : ''
    const projectKey = opts.projectKey || sessionInfo?.projectKey || null

    if (!projectPath && sessionInfo?.projectPath) {
      projectPath = sessionInfo.projectPath
      projectName = projectName || sessionInfo.projectName || ''
    }
    if (!projectPath && projectKey) {
      const matchedProj = projects.find((p) => p.projectKey === projectKey && !p.missing && !p.archived)
      if (matchedProj?.projectPath) {
        projectPath = matchedProj.projectPath
        projectName = projectName || matchedProj.projectName || ''
      }
    }

    const level = String(settings.defaultProjectGrantLevel || 'commands')
    const shouldGrant =
      opts.grantProject !== false &&
      VALID_GRANT_LEVELS.includes(level) &&
      projectPath.length > 0 &&
      projectPath !== '/scratch'

    const grants = shouldGrant
      ? [
          {
            kind: 'project',
            hostId: null,
            path: projectPath,
            level,
            ...(projectName ? { name: projectName.slice(0, 120) } : {}),
          },
        ]
      : []

    return { chosenAgent, grants, projectPath, projectName, sessionInfo }
  }

  /**
   * Formats a clean <= 60 char Bot display name.
   * @param {any} role
   * @param {string} [locale]
   */
  function formatBotDisplayName(role, locale) {
    const zh = String(role.nameZh || '').trim()
    const en = String(role.name || role.handle).trim()
    const isZh = String(locale || getLocale() || 'en').toLowerCase().startsWith('zh')
    if (zh && en && zh !== en) {
      const combined = isZh ? `${zh} · ${en}` : `${en} · ${zh}`
      if (combined.length <= 60) return combined
    }
    const preferred = isZh ? zh || en : en || zh
    return preferred.slice(0, 60)
  }

  /**
   * Ensures a Kettu Bot exists for an Agency specialist role.
   * Never mutates pre-existing non-ag user Bots.
   * @param {any} roleOrId
   * @param {{
   *   agent?: string,
   *   grantProject?: boolean,
   *   projectPath?: string,
   *   projectKey?: string,
   *   projectName?: string,
   *   session?: string | null,
   *   toolSession?: string | null,
   *   inspectSessionId?: string | null,
   *   forceUpdate?: boolean,
   *   forceCreateAgencyBot?: boolean,
   *   locale?: string,
   * }} [opts]
   */
  async function provisionRoleBot(roleOrId, opts = {}) {
    await refreshWorkspace({ lists: ['bots', 'agents', 'projects'] })
    if (typeof roleOrId === 'string' && isDirectorRoleIdentifier(roleOrId)) {
      return provisionDirectorBot(opts)
    }

    const role = ensureRoleObject(roleOrId)
    if (!role) {
      throw new Error(`Unknown Agency specialist role: "${String(roleOrId)}"`)
    }

    const settings = getSettings()
    const resolved = resolveBotForRole(role, settings)

    // Reuse bound or affinity-matched pre-existing host Bot without ever mutating it
    if (resolved.botReady && resolved.bot && resolved.isExistingHostBot && !opts.forceCreateAgencyBot) {
      return {
        ok: true,
        bot: resolved.bot,
        botId: resolved.bot.id,
        handle: `@${resolved.bot.handle}`,
        rawHandle: resolved.bot.handle,
        created: false,
        updated: false,
        reused: true,
        isExistingHostBot: true,
        source: resolved.source,
        role,
      }
    }

    const toolSession = typeof opts.toolSession === 'string' ? opts.toolSession : typeof opts.session === 'string' ? opts.session : null
    const env = await resolveTargetEnvironment({
      agent: opts.agent,
      grantProject: opts.grantProject,
      projectPath: opts.projectPath,
      projectKey: opts.projectKey,
      projectName: opts.projectName,
      toolSession,
      inspectSessionId: opts.inspectSessionId,
    })

    const isZh = String(opts.locale || getLocale() || 'en').toLowerCase().startsWith('zh')
    const desiredName = formatBotDisplayName(role, opts.locale)
    const desiredDesc = String(
      (isZh ? role.descriptionZh || role.description : role.description || role.descriptionZh) || role.specialty || '',
    ).slice(0, 240)
    const desiredPreset = VALID_AVATAR_PRESETS.includes(role.avatarPreset) ? role.avatarPreset : 'fox'
    const desiredPalette = VALID_AVATAR_PALETTES.includes(role.avatarPalette) ? role.avatarPalette : 'indigo'
    const desiredRoleMd = String(getRoleMarkdown(role.id) || '').slice(0, 20000)
    const showWork = settings.showBotWorkInProjects !== false

    const existingAgencyBot = botsByHandle[cleanHandle(role.handle)] || null
    if (existingAgencyBot) {
      if (!opts.forceUpdate) {
        return {
          ok: true,
          bot: existingAgencyBot,
          botId: existingAgencyBot.id,
          handle: `@${existingAgencyBot.handle}`,
          rawHandle: existingAgencyBot.handle,
          created: false,
          updated: false,
          reused: true,
          isExistingHostBot: false,
          source: 'agency',
          role,
        }
      }

      // Guard update_bot against no-op calls (which return failed: true in Kettu)
      const inspectRes = await kettu.call(
        'tools.call',
        'get_bot',
        { bot: existingAgencyBot.id, includeRole: true },
        toolSession ? { session: toolSession } : {},
      )
      const current =
        !inspectRes.failed && inspectRes.data && typeof inspectRes.data === 'object'
          ? /** @type {any} */ (inspectRes.data).bot
          : null

      /** @type {Record<string, unknown>} */
      const patch = { bot: existingAgencyBot.id }
      let changedCount = 0
      if (!current || current.name !== desiredName) {
        patch.name = desiredName
        changedCount += 1
      }
      if (!current || current.description !== desiredDesc) {
        patch.description = desiredDesc
        changedCount += 1
      }
      if (desiredRoleMd && (!current || current.roleMarkdown !== desiredRoleMd)) {
        patch.roleMarkdown = desiredRoleMd
        changedCount += 1
      }
      if (!current || Boolean(current.showWorkInProjects) !== showWork) {
        patch.showWorkInProjects = showWork
        changedCount += 1
      }
      if (opts.agent && (!current || current.agent !== opts.agent)) {
        patch.agent = opts.agent
        changedCount += 1
      }

      if (changedCount === 0) {
        return {
          ok: true,
          bot: existingAgencyBot,
          botId: existingAgencyBot.id,
          handle: `@${existingAgencyBot.handle}`,
          rawHandle: existingAgencyBot.handle,
          created: false,
          updated: false,
          noOp: true,
          reused: true,
          isExistingHostBot: false,
          source: 'agency',
          role,
        }
      }

      const updateRes = await kettu.call(
        'tools.call',
        'update_bot',
        patch,
        toolSession ? { session: toolSession } : {},
      )
      if (updateRes.failed) {
        throw new Error(updateRes.text || `Failed to update Bot @${existingAgencyBot.handle}`)
      }
      const updatedObj =
        updateRes.data && typeof updateRes.data === 'object' ? /** @type {any} */ (updateRes.data).bot : null
      if (updatedObj) upsertCachedBot(updatedObj)
      return {
        ok: true,
        bot: botsById[existingAgencyBot.id] || existingAgencyBot,
        botId: existingAgencyBot.id,
        handle: `@${existingAgencyBot.handle}`,
        rawHandle: existingAgencyBot.handle,
        created: false,
        updated: true,
        reused: false,
        isExistingHostBot: false,
        source: 'agency',
        role,
      }
    }

    /** @type {Record<string, unknown>} */
    const createInput = {
      name: desiredName,
      handle: cleanHandle(role.handle),
      description: desiredDesc,
      avatarPreset: desiredPreset,
      avatarPalette: desiredPalette,
      roleMarkdown: desiredRoleMd,
      showWorkInProjects: showWork,
      ...(env.chosenAgent ? { agent: env.chosenAgent } : {}),
      ...(env.grants.length > 0 ? { grants: env.grants } : {}),
    }

    const createRes = await kettu.call(
      'tools.call',
      'create_bot',
      createInput,
      toolSession ? { session: toolSession } : {},
    )
    if (createRes.failed) {
      throw new Error(createRes.text || `Failed to create Bot @${role.handle}`)
    }

    const createdBotData =
      createRes.data && typeof createRes.data === 'object' ? /** @type {any} */ (createRes.data).bot : null
    if (createdBotData) {
      upsertCachedBot(createdBotData)
    } else {
      await refreshWorkspace({ lists: ['bots'] })
    }

    const finalBot =
      (createdBotData && botsById[createdBotData.id]) ||
      botsByHandle[cleanHandle(role.handle)] || {
        id: createdBotData?.id || `bot-${cleanHandle(role.handle)}`,
        handle: cleanHandle(role.handle),
        name: desiredName,
        agent: env.chosenAgent || 'default',
        state: 'idle',
        unread: false,
        working: 0,
        needsUser: 0,
        sessionId: null,
      }
    upsertCachedBot(finalBot)

    return {
      ok: true,
      bot: finalBot,
      botId: finalBot.id,
      handle: `@${finalBot.handle}`,
      rawHandle: finalBot.handle,
      created: true,
      updated: false,
      reused: false,
      isExistingHostBot: false,
      source: 'agency',
      role,
    }
  }

  /**
   * Provisions or reuses the @ag-director Chief Dispatcher & External Channel Switchboard Bot.
   * Grants host-wide `{ kind: 'computer', hostId: null, level }` access when `defaultProjectGrantLevel !== 'none'`
   * so `@ag-director` can orchestrate across all host projects when triggered from Feishu/Telegram/Routines.
   * @param {any} [opts]
   */
  async function provisionDirectorBot(opts = {}) {
    await refreshWorkspace({ lists: ['bots', 'agents', 'projects'] })
    const existing = botsByHandle['ag-director'] || null
    const directorRole = buildDirectorRoleSummary()
    const toolSession =
      typeof opts.toolSession === 'string'
        ? opts.toolSession
        : typeof opts.session === 'string'
          ? opts.session
          : null

    if (existing && !opts.forceUpdate) {
      return {
        ok: true,
        bot: existing,
        botId: existing.id,
        handle: '@ag-director',
        rawHandle: 'ag-director',
        created: false,
        updated: false,
        reused: true,
        isExistingHostBot: false,
        source: 'agency',
        role: directorRole,
      }
    }

    const settings = getSettings()
    const env = await resolveTargetEnvironment({
      agent: opts.agent,
      grantProject: opts.grantProject,
      projectPath: opts.projectPath,
      projectKey: opts.projectKey,
      projectName: opts.projectName,
      toolSession,
      inspectSessionId: opts.inspectSessionId,
    })

    const grantLevel = String(settings.defaultProjectGrantLevel || 'commands')
    const directorGrants =
      opts.grantProject !== false && VALID_GRANT_LEVELS.includes(grantLevel)
        ? [
            { kind: 'computer', hostId: null, level: grantLevel },
            ...env.grants,
          ]
        : []

    const isZh = String(opts.locale || getLocale() || 'en').toLowerCase().startsWith('zh')
    const name = isZh ? 'Agency 总调度官 · Director' : 'Agency Director · 总调度官'
    const description = isZh
      ? '统筹 18 大部门 284 位专家角色的外部渠道（飞书/Telegram/Routine）与跨项目 AI 总调度官 Bot。'
      : 'Chief AI Agency Director & external channel switchboard Bot orchestrating 284 specialists across 18 divisions.'
    const roleMarkdown = buildDirectorRoleMarkdown(getMeta()).slice(0, 20000)
    const showWork = settings.showBotWorkInProjects !== false

    if (existing && opts.forceUpdate) {
      const inspectRes = await kettu.call(
        'tools.call',
        'get_bot',
        { bot: existing.id, includeRole: true },
        toolSession ? { session: toolSession } : {},
      )
      const current =
        !inspectRes.failed && inspectRes.data && typeof inspectRes.data === 'object'
          ? /** @type {any} */ (inspectRes.data).bot
          : null

      /** @type {Record<string, unknown>} */
      const patch = { bot: existing.id }
      let changed = 0
      if (!current || current.name !== name) {
        patch.name = name
        changed += 1
      }
      if (!current || current.roleMarkdown !== roleMarkdown) {
        patch.roleMarkdown = roleMarkdown
        changed += 1
      }
      if (!current || current.description !== description) {
        patch.description = description
        changed += 1
      }
      if (!current || Boolean(current.showWorkInProjects) !== showWork) {
        patch.showWorkInProjects = showWork
        changed += 1
      }
      if (opts.agent && (!current || current.agent !== opts.agent)) {
        patch.agent = opts.agent
        changed += 1
      }
      if (changed > 0) {
        const up = await kettu.call(
          'tools.call',
          'update_bot',
          patch,
          toolSession ? { session: toolSession } : {},
        )
        if (up.failed) throw new Error(up.text || 'Failed to update @ag-director')
        const updatedObj =
          up.data && typeof up.data === 'object' ? /** @type {any} */ (up.data).bot : null
        if (updatedObj) upsertCachedBot(updatedObj)
      }
      return {
        ok: true,
        bot: botsById[existing.id] || existing,
        botId: existing.id,
        handle: '@ag-director',
        rawHandle: 'ag-director',
        created: false,
        updated: changed > 0,
        noOp: changed === 0,
        reused: changed === 0,
        isExistingHostBot: false,
        source: 'agency',
        role: directorRole,
      }
    }

    /** @type {Record<string, unknown>} */
    const createInput = {
      name,
      handle: 'ag-director',
      description,
      avatarPreset: 'owl',
      avatarPalette: 'indigo',
      roleMarkdown,
      showWorkInProjects: showWork,
      ...(env.chosenAgent ? { agent: env.chosenAgent } : {}),
      ...(directorGrants.length > 0 ? { grants: directorGrants } : {}),
    }

    const res = await kettu.call(
      'tools.call',
      'create_bot',
      createInput,
      toolSession ? { session: toolSession } : {},
    )
    if (res.failed) {
      throw new Error(res.text || 'Failed to create @ag-director Bot')
    }
    const createdObj = res.data && typeof res.data === 'object' ? /** @type {any} */ (res.data).bot : null
    const finalBot = createdObj || {
      id: 'bot-ag-director',
      handle: 'ag-director',
      name,
      agent: env.chosenAgent || 'default',
    }
    upsertCachedBot(finalBot)

    return {
      ok: true,
      bot: botsByHandle['ag-director'] || finalBot,
      botId: finalBot.id,
      handle: '@ag-director',
      rawHandle: 'ag-director',
      created: true,
      updated: false,
      reused: false,
      isExistingHostBot: false,
      source: 'agency',
      role: directorRole,
    }
  }

  /**
   * Provisions all core roles of a NEXUS scenario pack (reusing existing host Bots when enabled).
   * @param {string} packSlug
   * @param {any} [opts]
   */
  async function provisionPack(packSlug, opts = {}) {
    await refreshWorkspace({ lists: ['bots', 'agents', 'projects'] })
    const packs = Array.isArray(getMeta()?.packs) ? getMeta().packs : []
    const slug = String(packSlug || '').trim().toLowerCase()
    const pack = packs.find((/** @type {any} */ p) => String(p.slug).toLowerCase() === slug) || packs[0]
    if (!pack) {
      throw new Error(`NEXUS pack "${packSlug}" not found`)
    }

    const groups = Array.isArray(pack.groups) ? pack.groups : []
    const targetGroups = opts.allGroups
      ? groups
      : groups.filter((/** @type {any} */ g) => g.activation === 'always')
    const chosenGroups = targetGroups.length > 0 ? targetGroups : groups.slice(0, 1)
    const handles = [
      ...new Set(
        chosenGroups.flatMap((/** @type {any} */ g) => (Array.isArray(g.handles) ? g.handles : [])),
      ),
    ]

    const created = []
    const reused = []
    const bots = []
    for (const handle of handles) {
      const outcome = await provisionRoleBot(handle, opts)
      bots.push(outcome)
      if (outcome.created) created.push(outcome.handle)
      else reused.push(outcome.handle)
    }

    return {
      ok: true,
      pack,
      total: handles.length,
      created,
      reused,
      bots,
    }
  }

  /**
   * Scans host Bots and builds a complete affinity linkage summary without mutating user Bots.
   */
  async function syncExistingHostBots() {
    await refreshWorkspace({ lists: ['bots', 'agents', 'projects'] })
    const settings = getSettings()
    const roles = getRoles()
    const matchedHandles = new Set()
    let mappedRolesCount = 0

    for (const role of roles) {
      const res = resolveBotForRole(role, settings)
      if (res.botReady) {
        matchedHandles.add(res.handle)
        mappedRolesCount += 1
      }
    }

    stats.lastSyncAt = Date.now()
    await kettu.call('storage.set', STORAGE_KEYS.STATS, stats)

    const agencyBotsCount = hostBots.filter((b) => cleanHandle(b.handle).startsWith('ag-')).length
    return {
      ok: true,
      totalHostBots: hostBots.length,
      agencyBotsCount,
      affinityMatchedBots: [...matchedHandles],
      mappedRolesCount,
    }
  }

  /**
   * Binds (or unbinds when empty/null) an Agency role id to a specific host Bot handle or id.
   * @param {string} roleId
   * @param {string | null} botHandleOrId
   */
  async function bindRoleToBot(roleId, botHandleOrId) {
    await refreshWorkspace({ lists: ['bots'] })
    const role = ensureRoleObject(roleId)
    if (!role) throw new Error(`Unknown role "${roleId}"`)

    const raw = typeof botHandleOrId === 'string' ? botHandleOrId.trim() : ''
    if (!raw || raw === 'none' || raw === 'clear') {
      delete bindings[role.id]
      await kettu.call('storage.set', STORAGE_KEYS.BINDINGS, bindings)
      return { ok: true, roleId: role.id, boundTo: null }
    }

    const target = botsByHandle[cleanHandle(raw)] || botsById[raw] || null
    const handleToSave = target ? cleanHandle(target.handle) : cleanHandle(raw)
    bindings[role.id] = handleToSave
    await kettu.call('storage.set', STORAGE_KEYS.BINDINGS, bindings)
    return { ok: true, roleId: role.id, boundTo: `@${handleToSave}`, bot: target }
  }

  /**
   * Routes (if needed), ensures Bot availability, and dispatches work via `handoff_to_bot`.
   * @param {{
   *   task: string,
   *   role?: string,
   *   title?: string,
   *   contextSummary?: string,
   *   grantProject?: boolean,
   *   projectPath?: string,
   *   projectKey?: string,
   *   projectName?: string,
   *   session?: string | null,
   *   toolSession?: string | null,
   *   inspectSessionId?: string | null,
   *   mode?: string,
   *   locale?: string,
   * }} opts
   */
  async function dispatchToBot(opts) {
    await refreshWorkspace({ lists: ['bots', 'agents', 'projects'] })
    const taskText = typeof opts?.task === 'string' ? opts.task.trim() : ''
    if (!taskText) {
      throw new Error('Task description is required to dispatch to a specialist Bot.')
    }

    const settings = getSettings()
    const roles = getRoles()
    let role = opts.role ? ensureRoleObject(opts.role) : null
    let routeInfo = null

    if (!role && opts.role) {
      // Allow direct dispatch to an existing custom host @handle or @ag-director
      const direct = resolveBotForRole(opts.role, settings)
      if (direct.botReady && direct.bot) {
        const toolSession = typeof opts.toolSession === 'string' ? opts.toolSession : typeof opts.session === 'string' ? opts.session : null
        const jobTitle = String(opts.title || `${direct.bot.name}: ${firstLineSummary(taskText, 56)}`).slice(0, 80)
        /** @type {Record<string, unknown>} */
        const handoffArgs = {
          bot: `@${direct.bot.handle}`,
          title: jobTitle,
          text: taskText.slice(0, 12000),
          ...(opts.contextSummary ? { contextSummary: String(opts.contextSummary).trim().slice(0, 4000) } : {}),
          ...(opts.mode ? { mode: String(opts.mode).trim().slice(0, 40) } : {}),
        }
        const res = await kettu.call(
          'tools.call',
          'handoff_to_bot',
          handoffArgs,
          toolSession ? { session: toolSession } : {},
        )
        if (res.failed) throw new Error(res.text || `Handoff to @${direct.bot.handle} failed`)
        const resData = res.data && typeof res.data === 'object' ? /** @type {any} */ (res.data) : {}
        if (typeof resData.botSessionId === 'string' && resData.botSessionId.trim()) {
          pinNewBotWorkSession(resData.botSessionId.trim(), jobTitle, opts.locale)
        }
        await recordDispatch({
          role: null,
          bot: direct.bot,
          title: jobTitle,
          task: taskText,
          requestId: resData.requestId || null,
          botSessionId: resData.botSessionId || null,
        })
        return {
          ok: true,
          role: null,
          bot: direct.bot,
          botId: direct.bot.id,
          handle: `@${direct.bot.handle}`,
          createdBot: false,
          reusedHostBot: !direct.bot.handle.startsWith('ag-'),
          requestId: resData.requestId || null,
          botSessionId: resData.botSessionId || null,
          text: res.text,
          data: res.data,
        }
      }
      throw new Error(`Specialist role or Bot "${opts.role}" was not found.`)
    }

    if (!role) {
      routeInfo = router.routeMessage(taskText, roles, { minConfidence: 10, topK: 3 })
      role = routeInfo?.primary?.role || roles[0] || null
    }
    if (!role) {
      throw new Error('No matching specialist role found for this task.')
    }

    const preResolved = resolveBotForRole(role, settings)
    if (!preResolved.botReady && settings.autoProvisionBots === false) {
      throw new Error(
        `Specialist Bot @${role.handle} is not provisioned yet and autoProvisionBots is turned off. Provision @${role.handle} first or enable on-demand provisioning.`,
      )
    }

    const toolSession = typeof opts.toolSession === 'string' ? opts.toolSession : typeof opts.session === 'string' ? opts.session : null
    const provisioned = await provisionRoleBot(role, {
      grantProject: opts.grantProject,
      projectPath: opts.projectPath,
      projectKey: opts.projectKey,
      projectName: opts.projectName,
      toolSession,
      inspectSessionId: opts.inspectSessionId,
      locale: opts.locale,
    })

    const isZh = String(opts.locale || getLocale() || 'en').toLowerCase().startsWith('zh')
    const roleLabel = isZh ? role.nameZh || role.name : role.name
    const jobTitle = String(opts.title || `[${roleLabel}] ${firstLineSummary(taskText, 54)}`).slice(0, 80)

    /** @type {Record<string, unknown>} */
    const handoffInput = {
      bot: provisioned.handle,
      title: jobTitle,
      text: taskText.slice(0, 12000),
      ...(opts.contextSummary ? { contextSummary: String(opts.contextSummary).trim().slice(0, 4000) } : {}),
      ...(opts.mode ? { mode: String(opts.mode).trim().slice(0, 40) } : {}),
    }

    const handoffRes = await kettu.call(
      'tools.call',
      'handoff_to_bot',
      handoffInput,
      toolSession ? { session: toolSession } : {},
    )
    if (handoffRes.failed) {
      throw new Error(handoffRes.text || `Failed to hand off task to ${provisioned.handle}`)
    }

    const handoffData =
      handoffRes.data && typeof handoffRes.data === 'object' ? /** @type {any} */ (handoffRes.data) : {}
    if (typeof handoffData.botSessionId === 'string' && handoffData.botSessionId.trim()) {
      pinNewBotWorkSession(handoffData.botSessionId.trim(), jobTitle, opts.locale)
    }

    await recordDispatch({
      role,
      bot: provisioned.bot,
      title: jobTitle,
      task: taskText,
      confidence: routeInfo?.confidence ?? null,
      requestId: handoffData.requestId || null,
      botSessionId: handoffData.botSessionId || null,
    })

    return {
      ok: true,
      role,
      bot: provisioned.bot,
      botId: provisioned.botId,
      handle: provisioned.handle,
      createdBot: provisioned.created,
      reusedHostBot: provisioned.isExistingHostBot,
      confidence: routeInfo?.confidence ?? null,
      requestId: handoffData.requestId || null,
      botSessionId: handoffData.botSessionId || null,
      text: handoffRes.text,
      data: handoffRes.data,
    }
  }

  /**
   * Records a dispatch entry in plugin storage.
   * @param {{
   *   role: any | null,
   *   bot: any,
   *   title: string,
   *   task: string,
   *   confidence?: number | null,
   *   requestId: string | null,
   *   botSessionId: string | null,
   * }} entry
   */
  async function recordDispatch(entry) {
    await loadStorageOnce()
    const item = {
      id: entry.requestId || `disp-${Date.now()}-${dispatchHistory.length + 1}`,
      requestId: entry.requestId,
      botSessionId: entry.botSessionId,
      botId: entry.bot?.id || null,
      botHandle: `@${cleanHandle(entry.bot?.handle || '')}`,
      botName: entry.bot?.name || entry.bot?.handle || 'Bot',
      roleId: entry.role?.id || null,
      roleName: entry.role?.name || null,
      roleNameZh: entry.role?.nameZh || null,
      title: entry.title,
      summary: firstLineSummary(entry.task, 160),
      confidence: entry.confidence ?? null,
      status: 'dispatched',
      dispatchedAt: Date.now(),
    }
    dispatchHistory = [item, ...dispatchHistory.filter((x) => x.id !== item.id)].slice(
      0,
      MAX_HISTORY_ITEMS,
    )
    stats.dispatchedCount += 1
    stats.routedCount += 1
    await Promise.all([
      kettu.call('storage.set', STORAGE_KEYS.HISTORY, dispatchHistory),
      kettu.call('storage.set', STORAGE_KEYS.STATS, stats),
    ])
  }

  /**
   * Reads live Bot work items via `read_bot_work` (ALWAYS passing `bot.id`, never `@handle`)
   * merged with local dispatchHistory.
   * @param {number} [limit]
   */
  async function getRecentWork(limit = 15) {
    await refreshWorkspace({ lists: ['bots'] })
    const maxItems = Math.max(1, Math.min(50, Number(limit) || 15))

    // Pick active/working Bots + recently dispatched Bots (by valid bot.id!)
    /** @type {string[]} */
    const candidateBotIds = []
    for (const bot of hostBots) {
      if ((bot.working > 0 || bot.state === 'running' || bot.state === 'needs_you') && bot.id) {
        if (!candidateBotIds.includes(bot.id)) candidateBotIds.push(bot.id)
      }
    }
    for (const item of dispatchHistory) {
      if (typeof item.botId === 'string' && botsById[item.botId] && !candidateBotIds.includes(item.botId)) {
        candidateBotIds.push(item.botId)
      }
      if (candidateBotIds.length >= 6) break
    }
    for (const bot of hostBots) {
      if (candidateBotIds.length >= 6) break
      if (cleanHandle(bot.handle).startsWith('ag-') && bot.id && !candidateBotIds.includes(bot.id)) {
        candidateBotIds.push(bot.id)
      }
    }

    /** @type {Map<string, any>} */
    const liveByRequestId = new Map()
    /** @type {any[]} */
    const liveItems = []

    await Promise.all(
      candidateBotIds.slice(0, 6).map(async (botId) => {
        const bot = botsById[botId]
        if (!bot) return
        try {
          // CRITICAL: Always pass bot.id (NOT @handle) to read_bot_work!
          const res = await kettu.call('tools.call', 'read_bot_work', { botId: bot.id })
          if (res.failed || !res.data || typeof res.data !== 'object') return
          const requests = Array.isArray(/** @type {any} */ (res.data).requests)
            ? /** @type {any} */ (res.data).requests
            : []
          for (const req of requests.slice(0, 10)) {
            if (!req || typeof req !== 'object') continue
            const normalized = {
              id: String(req.id || `${bot.id}-${liveItems.length}`),
              requestId: req.id || null,
              botId: bot.id,
              botHandle: `@${bot.handle}`,
              botName: bot.name,
              title: String(req.title || 'Bot work item'),
              status: String(req.status || 'running'),
              summary: String(req.summary || req.error || ''),
              projectName: req.projectName || null,
              sessionId: req.sessionId || null,
              updatedAt: Number(req.updatedAt || req.createdAt || Date.now()),
            }
            if (normalized.requestId) liveByRequestId.set(normalized.requestId, normalized)
            liveItems.push(normalized)
          }
        } catch {
          // Ignore individual read_bot_work errors so UI never breaks
        }
      }),
    )

    const merged = []
    const seenIds = new Set()

    for (const hist of dispatchHistory) {
      const live = hist.requestId ? liveByRequestId.get(hist.requestId) : null
      const entry = live
        ? {
            ...hist,
            status: live.status || hist.status,
            summary: live.summary || hist.summary,
            projectName: live.projectName || hist.projectName || null,
            botSessionId: live.sessionId || hist.botSessionId || null,
          }
        : hist
      merged.push(entry)
      seenIds.add(entry.id)
      if (entry.requestId) seenIds.add(entry.requestId)
    }

    for (const live of liveItems) {
      if (seenIds.has(live.id) || (live.requestId && seenIds.has(live.requestId))) continue
      merged.push(live)
      seenIds.add(live.id)
    }

    return merged.slice(0, maxItems)
  }

  /**
   * O(1) check whether a `bot_main` session belongs specifically to the dedicated `@ag-director`
   * Bot (never matching pre-existing custom specialist Bots, and never loading ROLE_EXTRAS).
   * @param {string | null | undefined} sessionId
   * @param {string | null | undefined} sessionTitle
   * @returns {boolean}
   */
  function isDedicatedDirectorSession(sessionId, sessionTitle) {
    const dedicatedDirector = botsByHandle['ag-director'] || null
    if (dedicatedDirector?.sessionId && sessionId && dedicatedDirector.sessionId === sessionId) {
      return true
    }
    const title = String(sessionTitle || '').toLowerCase()
    return (
      title.includes('ag-director') ||
      title.includes('agency director') ||
      title.includes('总调度官')
    )
  }

  /**
   * Resolves effective auto-routing ON/OFF state and mode using Three-Tier Priority:
   * 1. Per-session override (`sessionRouteOverrides[sessionId]`, `'on' | 'off'`)
   * 2. Pending New Session draft override (`pendingNewSessionOverride`, when `sessionId` is absent)
   * 3. Global Plugin Setting (`settings.autoRouteMode`)
   *
   * When `enabled` is true and global `settings.autoRouteMode === 'off'`, `effectiveMode` promotes
   * to `'auto_handoff'` for that session.
   * @param {string | null | undefined} sessionId
   * @param {any} [settingsOverride]
   */
  function resolveEffectiveRouteConfig(sessionId, settingsOverride) {
    const settings = settingsOverride || getSettings() || {}
    const globalMode = String(settings.autoRouteMode || 'auto_handoff')
    const globalEnabled = globalMode !== 'off'
    const sid = typeof sessionId === 'string' && sessionId.trim() ? sessionId.trim() : null
    const rawOverride = sid ? sessionRouteOverrides[sid] : pendingNewSessionOverride
    const override = rawOverride === 'on' || rawOverride === 'off' ? rawOverride : null
    const enabled = override === 'on' ? true : override === 'off' ? false : globalEnabled
    const effectiveMode = !enabled
      ? 'off'
      : globalMode === 'off'
        ? 'auto_handoff'
        : globalMode

    return {
      sessionId: sid,
      globalMode,
      globalEnabled,
      override,
      hasOverride: override !== null,
      enabled,
      effectiveMode,
    }
  }

  /**
   * Persists a per-session `'on' | 'off'` override (capped to 300 most recent sessions) in storage.
   * @param {string} sessionId
   * @param {'on' | 'off' | null} state
   */
  async function setSessionRouteOverride(sessionId, state) {
    await loadStorageOnce()
    const sid = typeof sessionId === 'string' ? sessionId.trim() : ''
    if (!sid) return resolveEffectiveRouteConfig(null)

    seenUserSessionIds.add(sid)
    if (state === 'on' || state === 'off') {
      putSessionOverrideInMemory(sid, state)
      trackUiPinnedSession(sid)
    } else {
      delete sessionRouteOverrides[sid]
      const idx = sessionOverrideOrder.indexOf(sid)
      if (idx >= 0) sessionOverrideOrder.splice(idx, 1)
    }
    await kettu.call('storage.set', STORAGE_KEYS.SESSION_OVERRIDES, sessionRouteOverrides)
    return resolveEffectiveRouteConfig(sid)
  }

  /**
   * Gets or sets the in-memory `pendingNewSessionOverride` for a New Session draft composer.
   * @param {'on' | 'off' | null} state
   */
  function setPendingNewSessionOverride(state) {
    pendingNewSessionOverride = state === 'on' || state === 'off' ? state : null
    return pendingNewSessionOverride
  }

  function getPendingNewSessionOverride() {
    return pendingNewSessionOverride
  }

  /**
   * Synchronously records a newly seen `origin === 'user'` session in `session.beforeSend`,
   * transferring `pendingNewSessionOverride` (if set and the session has no override yet)
   * and firing `storage.set('sessionRouteOverrides', ...)` without blocking the 500ms hook budget.
   * @param {string} sessionId
   * @returns {'on' | 'off' | null} The handed-off override applied to this new session, or null.
   */
  function consumePendingOverrideForNewSession(sessionId) {
    const sid = typeof sessionId === 'string' ? sessionId.trim() : ''
    if (!sid) return null
    if (seenUserSessionIds.has(sid)) return null
    seenUserSessionIds.add(sid)

    if (
      (pendingNewSessionOverride === 'on' || pendingNewSessionOverride === 'off') &&
      !sessionRouteOverrides[sid]
    ) {
      const chosen = pendingNewSessionOverride
      pendingNewSessionOverride = null
      putSessionOverrideInMemory(sid, chosen)
      trackUiPinnedSession(sid)
      void kettu
        .call('storage.set', STORAGE_KEYS.SESSION_OVERRIDES, sessionRouteOverrides)
        .catch(() => {})
      return chosen
    }
    return null
  }

  /**
   * Tracks user session IDs that have a per-session `ui.setItem('agency-route-toggle', ..., { session })`
   * so `syncUiIndicators()` can re-push their exact badge on global settings/locale/workspace updates.
   * @param {string} sessionId
   */
  function trackUiPinnedSession(sessionId) {
    const sid = typeof sessionId === 'string' ? sessionId.trim() : ''
    if (!sid) return
    if (trackedUiSessionIds.has(sid)) trackedUiSessionIds.delete(sid)
    trackedUiSessionIds.add(sid)
    while (trackedUiSessionIds.size > MAX_TRACKED_UI_SESSIONS) {
      const oldest = trackedUiSessionIds.values().next().value
      if (oldest) trackedUiSessionIds.delete(oldest)
      else break
    }
  }

  /**
   * Marks an existing user session ID as already seen so it cannot steal `pendingNewSessionOverride`.
   * @param {string} sessionId
   */
  function markUserSessionSeen(sessionId) {
    const sid = typeof sessionId === 'string' ? sessionId.trim() : ''
    if (sid) seenUserSessionIds.add(sid)
  }

  /**
   * Remembers specialist Bot sessions (`bot_work` or non-director `bot_main`)
   * so global `ui.setItem` calls never overwrite their passive loop-guard badge.
   * @param {any} session
   */
  function rememberPassiveBotSession(session) {
    const sid = typeof session?.id === 'string' ? session.id.trim() : ''
    if (!sid) return
    if (passiveBotSessions.has(sid)) passiveBotSessions.delete(sid)
    passiveBotSessions.set(sid, {
      id: sid,
      origin: session.origin || 'bot_work',
      title: session.title ?? null,
    })
    while (passiveBotSessions.size > MAX_TRACKED_UI_SESSIONS) {
      const oldest = passiveBotSessions.keys().next().value
      if (oldest) passiveBotSessions.delete(oldest)
      else break
    }
  }

  /**
   * Immediately registers and pins a newly spawned `bot_work` session's passive loop-guard statusbar badge.
   * @param {string} botSessionId
   * @param {string} [title]
   * @param {string} [localeOverride]
   */
  function pinNewBotWorkSession(botSessionId, title, localeOverride) {
    const sid = typeof botSessionId === 'string' ? botSessionId.trim() : ''
    if (!sid) return
    rememberPassiveBotSession({ id: sid, origin: 'bot_work', title: title ?? null })
    const zh = String(localeOverride || getLocale() || 'en').toLowerCase().startsWith('zh')
    void kettu
      .call(
        'ui.setItem',
        'agency-route-toggle',
        {
          id: 'agency-route-bot',
          icon: 'user',
          text: zh ? '专家会话' : 'Specialist Bot',
          value: zh ? '直连' : 'DIRECT',
          tone: 'info',
          detail: zh
            ? '当前处于专家 Bot 独立会话，自动防循环已生效'
            : 'Inside specialist Bot session (loop guard active)',
        },
        { session: sid },
      )
      .catch(() => {})
  }

  /**
   * Discovers any currently open passive specialist Bot sessions (`bot_work` & non-director `bot_main`)
   * from `hostBots` and `sessions.list` so un-scoped `ui.setItem` calls never overwrite unvisited Bot tabs.
   */
  async function discoverOpenPassiveBotSessions() {
    for (const bot of hostBots) {
      if (
        bot &&
        typeof bot.sessionId === 'string' &&
        bot.sessionId.trim() &&
        cleanHandle(bot.handle) !== 'ag-director' &&
        !isDedicatedDirectorSession(bot.sessionId, bot.name)
      ) {
        rememberPassiveBotSession({
          id: bot.sessionId.trim(),
          origin: 'bot_main',
          title: bot.name || null,
        })
      }
    }
    try {
      const listed = await kettu.call('sessions.list', {
        origins: ['bot_main', 'bot_work'],
        limit: 100,
      })
      const sessions = Array.isArray(listed?.sessions) ? listed.sessions : []
      for (const s of sessions) {
        if (!s || typeof s.id !== 'string' || !s.id.trim()) continue
        if (
          s.origin === 'bot_work' ||
          (s.origin === 'bot_main' && !isDedicatedDirectorSession(s.id, s.title))
        ) {
          rememberPassiveBotSession(s)
        }
      }
    } catch {
      // Optional session scan
    }
  }

  /**
   * Returns active overridden/pinned user session IDs and remembered passive Bot sessions for `syncUiIndicators()`.
   */
  function getTrackedStatusbarTargets() {
    const userSessionIds = new Set([
      ...Object.keys(sessionRouteOverrides),
      ...trackedUiSessionIds,
    ])
    for (const botSid of passiveBotSessions.keys()) {
      userSessionIds.delete(botSid)
    }
    return {
      userSessionIds: [...userSessionIds],
      passiveBotSessions: [...passiveBotSessions.values()],
      overrides: { ...sessionRouteOverrides },
    }
  }

  /**
   * Returns live `@ag-director` role metadata, dedicated `@ag-director` Bot status (never conflated with custom host Bots),
   * and full `ROLE.md` instructions for `get_role` and `role-detail`.
   */
  function getDirectorRoleProfile() {
    const dedicatedBot = botsByHandle['ag-director'] || null
    const role = buildDirectorRoleSummary()
    return {
      role,
      bot: dedicatedBot,
      botStatus: {
        botReady: Boolean(dedicatedBot),
        handle: '@ag-director',
        targetHandle: '@ag-director',
        botId: dedicatedBot?.id || null,
        source: dedicatedBot ? 'agency' : 'unprovisioned',
        isExistingHostBot: false,
        affinityHandle: null,
        bot: dedicatedBot,
      },
      roleMarkdown: buildDirectorRoleMarkdown(getMeta()).slice(0, 20000),
    }
  }

  return {
    refreshWorkspace,
    getStateSnapshot,
    isDedicatedDirectorSession,
    isDirectorRoleRef: isDirectorRoleIdentifier,
    getDirectorRoleProfile,
    resolveEffectiveRouteConfig,
    setSessionRouteOverride,
    setPendingNewSessionOverride,
    getPendingNewSessionOverride,
    consumePendingOverrideForNewSession,
    trackUiPinnedSession,
    markUserSessionSeen,
    rememberPassiveBotSession,
    discoverOpenPassiveBotSessions,
    getTrackedStatusbarTargets,
    resolveBotForRole,
    provisionRoleBot,
    provisionDirectorBot,
    provisionPack,
    syncExistingHostBots,
    bindRoleToBot,
    dispatchToBot,
    getRecentWork,
    incrementRoutedCount,
  }
}
