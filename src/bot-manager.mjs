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
}

const MAX_HISTORY_ITEMS = 50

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
 * Builds the ROLE.md instructions for @ag-director.
 * @param {any} meta
 * @returns {string}
 */
function buildDirectorRoleMarkdown(meta) {
  const divisions = Array.isArray(meta?.divisions) ? meta.divisions : []
  const divLines = divisions
    .map((/** @type {any} */ d) => `- **${d.labelZh || d.label} (${d.label} / \`${d.slug}\`)**: ${d.count} specialists`)
    .join('\n')

  return [
    '# Agency Director · 总调度官 (`@ag-director`)',
    '',
    'You are the **Chief Agency Director** orchestrating 284 specialist AI roles across 18 divisions in Kettu.',
    '',
    '## Core Mission',
    '1. Analyze incoming user requests (Chinese, English, or mixed technical specifications).',
    '2. Identify whether the request belongs to a single specialist Bot or requires multi-specialist decomposition across divisions.',
    '3. Reuse existing specialist Bots on this host first (`@frontend`, `@backend`, `@leader`, `@qaengineer`, `@codereviewe`, `@aiops`, `@product-manager`, `@security-engineer`, `@dba`) as well as provisioned `@ag-*` Bots.',
    '4. Delegate execution via Kettu\'s native `handoff_to_bot` tool so each specialist works in an isolated session with its own `ROLE.md`, memory, and grants, then synthesize their completed reports for the user.',
    '',
    '## Dispatch Protocol',
    '- Call `agency_agents__route_task` when you need ranked specialist candidates or multi-role decomposition.',
    '- When a target specialist does not yet have an active Bot on this host, call `agency_agents__provision_bot` (`grantProject: true`) to materialize `@ag-<slug>`, then immediately call `handoff_to_bot` to `@ag-<slug>`.',
    '- For multi-domain goals (e.g. Product Spec -> Architecture -> UI/Frontend + Backend -> QA/Security Review), fan out parallel `handoff_to_bot` jobs with crisp, non-overlapping deliverables and integrate the returned reports.',
    '- Never fabricate test results or file changes; rely on verified Bot work reports (`read_bot_work`).',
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
  let loadedStorage = false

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
    for (const bot of hostBots) {
      if (!bot || typeof bot !== 'object') continue
      const h = cleanHandle(bot.handle)
      if (h) byHandle[h] = bot
      if (typeof bot.id === 'string' && bot.id) byId[bot.id] = bot
    }
    botsByHandle = byHandle
    botsById = byId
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

  /** Loads persisted bindings, dispatch history, and counters from plugin storage once. */
  async function loadStorageOnce() {
    if (loadedStorage) return
    const [savedBindings, savedHistory, savedStats] = await Promise.all([
      kettu.call('storage.get', STORAGE_KEYS.BINDINGS),
      kettu.call('storage.get', STORAGE_KEYS.HISTORY),
      kettu.call('storage.get', STORAGE_KEYS.STATS),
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

    if (typeof roleOrId === 'string' && cleanHandle(roleOrId) === 'ag-director') {
      const director = botsByHandle['ag-director'] || (reuseExisting ? botsByHandle['leader'] : null) || null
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

    // 3. Existing host Bot affinity (@frontend, @backend, @leader, @qaengineer, @codereviewe, @aiops, @product-manager, @security-engineer, @dba)
    if (reuseExisting && typeof role.hostBotAffinity === 'string' && role.hostBotAffinity) {
      const affinityHandle = cleanHandle(role.hostBotAffinity)
      const affinityBot = botsByHandle[affinityHandle] || null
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
    const directorBot =
      botsByHandle['ag-director'] ||
      (settings?.reuseExistingHostBots !== false ? botsByHandle['leader'] || null : null)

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
    if (typeof roleOrId === 'string' && cleanHandle(roleOrId) === 'ag-director') {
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
   * Provisions or reuses the @ag-director Chief Dispatcher Bot.
   * @param {any} [opts]
   */
  async function provisionDirectorBot(opts = {}) {
    await refreshWorkspace({ lists: ['bots', 'agents', 'projects'] })
    const existing = botsByHandle['ag-director'] || null
    const toolSession = typeof opts.toolSession === 'string' ? opts.toolSession : typeof opts.session === 'string' ? opts.session : null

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

    const isZh = String(opts.locale || getLocale() || 'en').toLowerCase().startsWith('zh')
    const name = isZh ? 'Agency 总调度官 · Director' : 'Agency Director · 总调度官'
    const description = isZh
      ? '统筹 18 大部门 284 位专家角色的 AI 总调度官，自动拆解复杂需求并协同多 Bot 交付。'
      : 'Chief AI Agency Director orchestrating 284 specialists across 18 divisions via Kettu Bot handoffs.'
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
      if (!current || current.roleMarkdown !== roleMarkdown) {
        patch.roleMarkdown = roleMarkdown
        changed += 1
      }
      if (!current || current.description !== description) {
        patch.description = description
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
      }
      return {
        ok: true,
        bot: existing,
        botId: existing.id,
        handle: '@ag-director',
        rawHandle: 'ag-director',
        created: false,
        updated: changed > 0,
        reused: changed === 0,
        isExistingHostBot: false,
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
      ...(env.grants.length > 0 ? { grants: env.grants } : {}),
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
      // Allow direct dispatch to an existing host @handle (e.g. @frontend or @ag-director)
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
   * Bot (never matching pre-existing specialist Bots like `@leader`, and never loading ROLE_EXTRAS).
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

  return {
    refreshWorkspace,
    getStateSnapshot,
    isDedicatedDirectorSession,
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
