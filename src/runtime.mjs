// QuickJS-safe top-level Kettu plugin runtime wiring hooks, tools, settings, and views.
// Zero Node.js or Browser globals.

const DEFAULT_SETTINGS = {
  autoRouteMode: 'auto_handoff',
  minConfidence: 55,
  autoProvisionBots: true,
  reuseExistingHostBots: true,
  defaultBotAgent: '',
  defaultProjectGrantLevel: 'commands',
  showBotWorkInProjects: true,
}

const SETTING_KEYS = [
  'autoRouteMode',
  'minConfidence',
  'autoProvisionBots',
  'reuseExistingHostBots',
  'defaultBotAgent',
  'defaultProjectGrantLevel',
  'showBotWorkInProjects',
]

/**
 * @param {string} text
 * @returns {boolean}
 */
function hasChinese(text) {
  return /[\u4e00-\u9fff]/.test(text)
}

/**
 * Detects explicit /agency slash triggers or resolved @ag-<284-role> specialist mentions in user text.
 * Mentioning @ag-director or an unknown @ag-* handle is NOT treated as a 284-specialist explicit trigger.
 * @param {string} text
 * @param {any[]} roles
 * @param {any} router
 * @returns {{ isExplicit: boolean, isSlashCommand: boolean, explicitRole: any | null, explicitHandle: string | null }}
 */
function detectExplicitAgencyTrigger(text, roles, router) {
  const isSlashCommand = /^\s*\/agency(?:-(?:team|hire|role))?\b/i.test(text)
  const mentionRe = /(?:^|\s)@(ag-[a-z0-9][a-z0-9_-]{0,32})\b/gi
  let explicitRole = null
  for (const match of text.matchAll(mentionRe)) {
    const candidateHandle = match[1].toLowerCase()
    const resolved = router.resolveRole(candidateHandle, roles)
    if (resolved) {
      explicitRole = resolved
      break
    }
  }
  return {
    isExplicit: Boolean(isSlashCommand || explicitRole),
    isSlashCommand,
    explicitRole,
    explicitHandle: explicitRole ? explicitRole.handle : null,
  }
}

/**
 * Formats the <500ms `session.beforeSend` attachment directive for automatic Bot routing.
 * @param {{
 *   userText: string,
 *   routed: any,
 *   team: any,
 *   settings: typeof DEFAULT_SETTINGS,
 *   botManager: any,
 *   getRoleMarkdown: (id: string) => string,
 *   useZh: boolean,
 *   isDirectorChat: boolean,
 * }} params
 * @returns {{ title: string, text: string } | null}
 */
function buildBeforeSendAttachment(params) {
  const { userText, routed, team, settings, botManager, getRoleMarkdown, useZh, isDirectorChat } =
    params
  const primary = routed?.primary
  if (!primary?.role) return null

  const role = primary.role
  const resolved = botManager.resolveBotForRole(role, settings)
  const confidence = Number(routed.confidence || primary.confidence || 0)
  const matchedKw = Array.isArray(primary.matchedKeywords)
    ? primary.matchedKeywords.slice(0, 6).join(', ')
    : ''

  // Inside @ag-director main chat: provide concise specialist Bot lookup context without hijacking
  if (isDirectorChat) {
    const members =
      team?.isMultiRole && Array.isArray(team.members) && team.members.length >= 2
        ? team.members.slice(0, 4)
        : [primary]
    const lines = members.map((/** @type {any} */ m) => {
      const r = m.role
      const b = botManager.resolveBotForRole(r, settings)
      const status = b.botReady
        ? `ready -> ${b.handle} (id=${b.botId})`
        : `unprovisioned -> call agency_agents__provision_bot(role="${r.id}") then handoff_to_bot("${b.handle}")`
      return `- ${r.nameZh || r.name} (${r.name}, ${r.divisionLabel}): ${status}`
    })
    return {
      title: useZh
        ? `Agency 调度情报 · 匹配 ${members.length} 位专家`
        : `Agency Dispatch Intel · ${members.length} Matched Specialist(s)`,
      text: [
        '[Agency Director Routing Intelligence]',
        ...lines,
      ].join('\n'),
    }
  }

  // Mode: auto_persona — inject full ROLE.md persona directly into the current session
  if (settings.autoRouteMode === 'auto_persona') {
    const roleMd = String(getRoleMarkdown(role.id) || '').slice(0, 15200)
    return {
      title: useZh
        ? `Agency 专家角色注入 → ${role.nameZh} (${role.name})`
        : `Agency Specialist Persona → ${role.name} (${role.nameZh})`,
      text: [
        `[Agency Auto-Persona: ${role.name} / ${role.nameZh} (${confidence}% match)]`,
        `Adopt the following specialist role instructions to answer the user's request directly in this session:`,
        '',
        roleMd,
      ].join('\n'),
    }
  }

  // Mode: suggest_only — attach quiet recommendation without forcing handoff
  if (settings.autoRouteMode === 'suggest_only') {
    const botNote = resolved.botReady
      ? `Active Kettu Bot available: ${resolved.handle} (id=${resolved.botId}). Hand off via \`handoff_to_bot\` ONLY if the user asks or the task benefits from an isolated Bot work session.`
      : `Specialist role \`${role.id}\` (${role.handle}) matched. Call \`agency_agents__get_role\` to adopt its persona or \`agency_agents__provision_bot\` if the user wants a dedicated Bot.`
    return {
      title: useZh
        ? `推荐专家：${role.nameZh} (${resolved.handle})`
        : `Suggested Specialist: ${role.name} (${resolved.handle})`,
      text: `[Agency Specialist Suggestion — ${confidence}% confidence${matchedKw ? ` | signals: ${matchedKw}` : ''}]\n${botNote}`,
    }
  }

  // Mode: auto_handoff (default)
  const isMulti =
    Boolean(team?.isMultiRole) && Array.isArray(team?.members) && team.members.length >= 2

  if (isMulti) {
    const members = team.members.slice(0, 4)
    const memberLines = []
    const unprovisionedIds = []
    for (const m of members) {
      const r = m.role
      const b = botManager.resolveBotForRole(r, settings)
      if (!b.botReady) unprovisionedIds.push(r.id)
      const hint = m.subTaskHint ? ` — Focus: ${m.subTaskHint}` : ''
      memberLines.push(
        `- **${r.nameZh} / ${r.name}** (\`${r.divisionLabel}\`) → Target Bot: \`${b.handle}\` (${b.botReady ? `ready, id=${b.botId}` : 'needs provision_bot'})${hint}`,
      )
    }

    const provisionStep =
      unprovisionedIds.length > 0 && settings.autoProvisionBots
        ? `1. First materialize missing Bot(s) by calling \`agency_agents__provision_bot\` with \`grantProject: true\` for: ${unprovisionedIds.map((id) => `\`${id}\``).join(', ')}.`
        : null

    return {
      title: useZh
        ? `Agency 多专家协同路由 → ${members.map((/** @type {any} */ m) => botManager.resolveBotForRole(m.role, settings).handle).join(' + ')}`
        : `Agency Multi-Bot Team Dispatch → ${members.map((/** @type {any} */ m) => botManager.resolveBotForRole(m.role, settings).handle).join(' + ')}`,
      text: [
        `[Agency Auto-Router · Multi-Specialist Team Dispatch (${confidence}% confidence)]`,
        `This request spans multiple specialist domains:`,
        ...memberLines,
        '',
        'Execution Protocol:',
        ...(provisionStep ? [provisionStep] : []),
        `${provisionStep ? '2.' : '1.'} Call Kettu's native \`handoff_to_bot\` tool for each ready specialist Bot above with a clear scoped \`title\`, focused \`text\`, and \`contextSummary\` so Kettu dispatches them in parallel and automatically wakes this session with their finished reports.`,
        `Fallback: If \`handoff_to_bot\` is unavailable in this session context, call \`agency_agents__get_role\` for \`${role.id}\` and execute inline.`,
      ].join('\n'),
    }
  }

  // Single specialist auto_handoff
  const briefTitle = userText.replace(/\s+/g, ' ').trim().slice(0, 64)
  if (resolved.botReady) {
    return {
      title: useZh
        ? `Agency 自动派发 → ${resolved.handle} (${role.nameZh})`
        : `Agency Auto-Dispatch → ${resolved.handle} (${role.name})`,
      text: [
        `[Agency Auto-Router · Matched Specialist: ${role.name} / ${role.nameZh} (${role.divisionLabel} · ${confidence}% confidence)]`,
        ...(matchedKw ? [`Matched signals: ${matchedKw}`] : []),
        `Target Kettu Bot: \`${resolved.handle}\` (id=\`${resolved.botId}\`, ${resolved.isExistingHostBot ? 'linked existing host specialist Bot' : 'Agency specialist Bot'}).`,
        '',
        'Execution Protocol:',
        `1. Immediately delegate this request to \`${resolved.handle}\` by calling Kettu's native \`handoff_to_bot\` tool (` +
          `\`bot: "${resolved.handle}"\`, \`title: "${briefTitle.replace(/"/g, "'")}"\`, full task \`text\`, and concise project \`contextSummary\`).`,
        `2. Kettu will execute \`${resolved.handle}\` in its own Bot work session and automatically wake this conversation with its delivery report. Do not duplicate the implementation work yourself before the Bot reports back (unless \`handoff_to_bot\` is unavailable in this session).`,
      ].join('\n'),
    }
  }

  if (settings.autoProvisionBots) {
    return {
      title: useZh
        ? `Agency 按需创建并派发 → @${role.handle} (${role.nameZh})`
        : `Agency On-Demand Bot Dispatch → @${role.handle} (${role.name})`,
      text: [
        `[Agency Auto-Router · Matched Specialist: ${role.name} / ${role.nameZh} (${role.divisionLabel} · ${confidence}% confidence)]`,
        ...(matchedKw ? [`Matched signals: ${matchedKw}`] : []),
        `Target specialist \`@${role.handle}\` (\`${role.id}\`) does not have a provisioned Kettu Bot on this host yet (on-demand provisioning is ENABLED).`,
        '',
        'Execution Protocol:',
        `1. Call \`agency_agents__provision_bot\` with \`{ "role": "${role.id}", "grantProject": true }\` to create \`@${role.handle}\` immediately.`,
        `2. Then immediately call Kettu's native \`handoff_to_bot\` with \`{ "bot": "@${role.handle}", "title": "${briefTitle.replace(/"/g, "'")}", "text": <user task>, "contextSummary": <project context> }\` so Kettu links the Bot work card and wakes this session with the result.`,
        `Fallback: If \`handoff_to_bot\` is unavailable in this session, call \`agency_agents__get_role\` (\`role: "${role.id}"\`) and execute inline as that specialist.`,
      ].join('\n'),
    }
  }

  return {
    title: useZh
      ? `Agency 匹配专家 → ${role.nameZh} (@${role.handle} 未创建)`
      : `Agency Matched Specialist → ${role.name} (@${role.handle} unprovisioned)`,
    text: [
      `[Agency Auto-Router · Matched Specialist: ${role.name} / ${role.nameZh} (${confidence}% confidence)]`,
      `On-demand Bot creation is currently disabled in plugin settings, so \`@${role.handle}\` was not auto-created.`,
      `Call \`agency_agents__get_role\` with \`{ "role": "${role.id}", "includePrompt": true }\` to adopt this specialist's ROLE.md instructions directly in this session.`,
    ].join('\n'),
  }
}

/**
 * Registers all top-level Kettu plugin listeners and exported agent tools.
 * @param {{
 *   kettu: KettuGlobal,
 *   exportsObj: Record<string, unknown>,
 *   getMeta: () => any,
 *   getRoles: () => any[],
 *   getRoutingRoles?: () => any[],
 *   getRoleMarkdown: (idOrHandle: string) => string,
 *   router: any,
 *   createBotManager: (deps: any) => any,
 *   createViewsController: (deps: any) => any,
 * }} env
 */
export function registerPluginRuntime(env) {
  const {
    kettu,
    exportsObj,
    getMeta,
    getRoles,
    getRoutingRoles,
    getRoleMarkdown,
    router,
    createBotManager,
    createViewsController,
  } = env

  /** @type {typeof DEFAULT_SETTINGS} */
  let currentSettings = { ...DEFAULT_SETTINGS }
  let currentLocale = 'en'
  /** @type {Promise<void> | null} */
  let fastInitPromise = null
  /** @type {Promise<void> | null} */
  let initPromise = null

  const getSettings = () => currentSettings
  const getLocale = () => currentLocale

  const botManager = createBotManager({
    kettu,
    getMeta,
    getRoles,
    getRoleMarkdown,
    router,
    getSettings,
    getLocale,
  })

  const viewsController = createViewsController({
    getMeta,
    getRoles,
    getRoleMarkdown,
    router,
    botManager,
    getSettings,
    kettu,
  })

  /**
   * Reads one setting value safely with fallback.
   * @param {string} key
   * @param {unknown} fallback
   */
  async function readSettingSafe(key, fallback) {
    try {
      const val = /** @type {unknown} */ (await kettu.call('settings.get', key))
      if (val === null || val === undefined || val === '') return fallback
      return val
    } catch {
      return fallback
    }
  }

  /** Reloads all 7 plugin settings into memory. */
  async function refreshSettings() {
    const values = await Promise.all(
      SETTING_KEYS.map((key) =>
        readSettingSafe(key, DEFAULT_SETTINGS[/** @type {keyof typeof DEFAULT_SETTINGS} */ (key)]),
      ),
    )
    currentSettings = {
      autoRouteMode: String(values[0] || 'auto_handoff'),
      minConfidence: typeof values[1] === 'number' ? values[1] : Number(values[1]) || 55,
      autoProvisionBots: Boolean(values[2]),
      reuseExistingHostBots: Boolean(values[3]),
      defaultBotAgent: typeof values[4] === 'string' ? values[4] : '',
      defaultProjectGrantLevel: String(values[5] || 'commands'),
      showBotWorkInProjects: Boolean(values[6]),
    }
  }

  /**
   * Updates sidebar badge, plugin status line, and (when `opts.syncStatusbar === true`)
   * refreshes global + per-session overridden statusbar pills without clobbering active session overrides.
   * @param {{ syncStatusbar?: boolean }} [opts]
   */
  async function syncUiIndicators(opts = {}) {
    try {
      const snap = botManager.getStateSnapshot()
      const isZh = currentLocale.toLowerCase().startsWith('zh')
      const modeLabels = isZh
        ? {
            auto_handoff: '自动派发',
            auto_persona: '角色注入',
            suggest_only: '智能推荐',
            off: '手动模式',
          }
        : {
            auto_handoff: 'Auto-Handoff',
            auto_persona: 'Auto-Persona',
            suggest_only: 'Suggest',
            off: 'Manual',
          }
      const modeText =
        modeLabels[/** @type {keyof typeof modeLabels} */ (currentSettings.autoRouteMode)] ||
        currentSettings.autoRouteMode
      const statusLine = isZh
        ? `284 专家 · ${snap.linkedHostBotsCount} 已关联 Bot · ${modeText}`
        : `284 roles · ${snap.linkedHostBotsCount} linked Bots · ${modeText}`

      const catalogItem = viewsController.buildCatalogStatusbarSlotItem({
        zh: isZh,
      })

      /** @type {Promise<unknown>[]} */
      const tasks = [
        kettu.call('status.set', statusLine.slice(0, 120)),
        kettu.call(
          'ui.setBadge',
          'agency-hub',
          snap.linkedHostBotsCount > 0 ? snap.linkedHostBotsCount : null,
        ),
        kettu.call('ui.setItem', 'agency-status', catalogItem),
      ]

      if (opts.syncStatusbar) {
        await botManager.discoverOpenPassiveBotSessions()

        const defaultItem = viewsController.buildRouteToggleSlotItem({
          session: null,
          sessionId: null,
          settings: currentSettings,
          zh: isZh,
        })
        tasks.push(kettu.call('ui.setItem', 'agency-route-toggle', defaultItem))

        const targets = botManager.getTrackedStatusbarTargets()
        for (const sid of targets.userSessionIds) {
          const overrideItem = viewsController.buildRouteToggleSlotItem({
            session: { id: sid, origin: 'user' },
            sessionId: sid,
            settings: currentSettings,
            zh: isZh,
          })
          tasks.push(
            kettu.call('ui.setItem', 'agency-route-toggle', overrideItem, { session: sid }),
          )
        }
        for (const botSess of targets.passiveBotSessions) {
          const botItem = viewsController.buildRouteToggleSlotItem({
            session: botSess,
            sessionId: botSess.id,
            settings: currentSettings,
            zh: isZh,
          })
          tasks.push(
            kettu.call('ui.setItem', 'agency-route-toggle', botItem, { session: botSess.id }),
          )
        }
      }

      await Promise.all(tasks)
    } catch {
      // Non-fatal UI indicator update
    }
  }

  /** Minimal <5ms warmup for `session.beforeSend` (only settings + bots list). */
  function ensureFastBeforeSendInit() {
    if (initPromise) return initPromise
    if (!fastInitPromise) {
      fastInitPromise = Promise.all([
        refreshSettings(),
        botManager.refreshWorkspace({ lists: ['bots'] }),
      ])
        .then(() => {})
        .catch((err) => {
          fastInitPromise = null
          throw err
        })
    }
    return fastInitPromise
  }

  /** Warms settings, locale, storage, and all workspace lists once; subsequent calls resolve in <0.1ms. */
  function ensureInitialized() {
    if (!initPromise) {
      initPromise = Promise.all([
        fastInitPromise || refreshSettings(),
        kettu
          .call('app.locale')
          .then((loc) => {
            if (typeof loc === 'string' && loc) currentLocale = loc
          })
          .catch(() => {}),
        botManager.refreshWorkspace(),
      ])
        .then(() => {})
        .catch((err) => {
          initPromise = null
          throw err
        })
    }
    return initPromise
  }

  // ============================================================================
  // 1.Top-Level Event & Hook Listeners
  // ============================================================================

  kettu.on('app.locale', async ({ locale }) => {
    await ensureInitialized()
    if (typeof locale === 'string' && locale) {
      currentLocale = locale
      await syncUiIndicators({ syncStatusbar: true })
    }
  })

  kettu.on('settings.changed', async () => {
    await ensureInitialized()
    await refreshSettings()
    await syncUiIndicators({ syncStatusbar: true })
    await kettu.call('views.refresh').catch(() => {})
  })

  kettu.on('workspace.changed', async ({ lists }) => {
    await ensureInitialized()
    await botManager.refreshWorkspace({ lists })
    if (lists.includes('bots')) {
      await syncUiIndicators({ syncStatusbar: true })
      await kettu.call('views.refresh').catch(() => {})
    }
  })

  // <500ms hard-deadline message classification & Bot dispatch routing hook
  kettu.on('session.beforeSend', async (payload) => {
    const rawText = typeof payload?.text === 'string' ? payload.text : ''
    const trimmed = rawText.trim()
    if (!trimmed) return undefined

    const origin = payload?.session?.origin || 'user'
    // Never recursively route inside Bot work sessions, subagents, routines, or workflow task steps
    if (
      origin === 'bot_work' ||
      origin === 'subagent' ||
      origin === 'routine' ||
      origin === 'task'
    ) {
      return undefined
    }

    await ensureFastBeforeSendInit()

    // Check specialist bot_main loop prevention (allow dedicated @ag-director main chat to get dispatch intel)
    let isDirectorChat = false
    if (origin === 'bot_main') {
      if (!botManager.isDedicatedDirectorSession(payload?.sessionId, payload?.session?.title)) {
        return undefined
      }
      isDirectorChat = true
    }

    const sessionId =
      typeof payload?.sessionId === 'string' && payload.sessionId.trim()
        ? payload.sessionId.trim()
        : typeof payload?.session?.id === 'string' && payload.session.id.trim()
          ? payload.session.id.trim()
          : null

    // Transfer pending New Session draft toggle (if any) onto message #1 of a newly created user session
    if (origin === 'user' && sessionId) {
      const handedOff = botManager.consumePendingOverrideForNewSession(sessionId)
      if (handedOff) {
        const isZh = currentLocale.toLowerCase().startsWith('zh')
        const itemForThisSession = viewsController.buildRouteToggleSlotItem({
          session: payload?.session || { id: sessionId, origin: 'user' },
          sessionId,
          settings: currentSettings,
          zh: isZh,
        })
        const itemForGlobalDefault = viewsController.buildRouteToggleSlotItem({
          session: null,
          sessionId: null,
          settings: currentSettings,
          zh: isZh,
        })
        void kettu
          .call('ui.setItem', 'agency-route-toggle', itemForThisSession, { session: sessionId })
          .catch(() => {})
        void kettu
          .call('ui.setItem', 'agency-route-toggle', itemForGlobalDefault)
          .catch(() => {})
        // Ensure any unvisited passive Bot sessions also stay pinned to DIRECT/直连 after un-scoped reset
        void botManager
          .discoverOpenPassiveBotSessions()
          .then(() => {
            const zhNow = currentLocale.toLowerCase().startsWith('zh')
            const { passiveBotSessions } = botManager.getTrackedStatusbarTargets()
            for (const botSess of passiveBotSessions) {
              const botItem = viewsController.buildRouteToggleSlotItem({
                session: botSess,
                sessionId: botSess.id,
                settings: currentSettings,
                zh: zhNow,
              })
              void kettu
                .call('ui.setItem', 'agency-route-toggle', botItem, { session: botSess.id })
                .catch(() => {})
            }
          })
          .catch(() => {})
      }
    }

    const routeCfg = botManager.resolveEffectiveRouteConfig(sessionId, currentSettings)
    const roles = typeof getRoutingRoles === 'function' ? getRoutingRoles() : getRoles()
    const explicit = detectExplicitAgencyTrigger(trimmed, roles, router)
    if (!routeCfg.enabled && !explicit.isExplicit) {
      return undefined
    }

    const routingQuery = explicit.isSlashCommand
      ? trimmed.replace(/^\s*\/agency(?:-(?:team|hire|role))?\s+/i, '').trim() || trimmed
      : trimmed

    // Fast explicit @ag-<284-specialist> override (never triggered by @ag-director or unknown @ag-*)
    let routed = null
    if (explicit.explicitRole) {
      const explicitRole = explicit.explicitRole
      routed = {
        shouldRoute: true,
        reason: 'explicit_handle',
        isConversationalSkip: false,
        isMultiRole: false,
        confidence: 98,
        explicitHandle: explicitRole.handle,
        primary: {
          role: explicitRole,
          score: 100,
          confidence: 98,
          matchedKeywords: [`@${explicitRole.handle}`],
          suggestedHostBot: explicitRole.hostBotAffinity || null,
        },
        candidates: [
          {
            role: explicitRole,
            score: 100,
            confidence: 98,
            matchedKeywords: [`@${explicitRole.handle}`],
            suggestedHostBot: explicitRole.hostBotAffinity || null,
          },
        ],
      }
    }

    const minConfidence = explicit.isSlashCommand ? 10 : currentSettings.minConfidence
    if (!routed) {
      routed = router.routeMessage(routingQuery, roles, { minConfidence, topK: 4 })
    }

    if (!routed || (!explicit.isExplicit && routed.isConversationalSkip) || !routed.shouldRoute || !routed.primary) {
      return undefined
    }

    const shouldDecomposeTeam =
      !explicit.explicitHandle &&
      (Boolean(routed.isMultiRole) || /^\s*\/agency-team\b/i.test(trimmed))
    const team = shouldDecomposeTeam
      ? router.decomposeTeamTask(routingQuery, roles, getMeta()?.packs || [], { minConfidence })
      : null

    const useZh = hasChinese(trimmed) || currentLocale.toLowerCase().startsWith('zh')
    const effectiveMode = routeCfg.enabled
      ? routeCfg.effectiveMode
      : currentSettings.autoRouteMode === 'off'
        ? 'auto_handoff'
        : currentSettings.autoRouteMode
    const effectiveSettings =
      effectiveMode !== currentSettings.autoRouteMode
        ? { ...currentSettings, autoRouteMode: effectiveMode }
        : currentSettings

    const attachment = buildBeforeSendAttachment({
      userText: routingQuery,
      routed,
      team,
      settings: effectiveSettings,
      botManager,
      getRoleMarkdown,
      useZh,
      isDirectorChat,
    })

    if (!attachment) return undefined

    // Fire-and-forget counter update so beforeSend returns immediately
    void botManager.incrementRoutedCount().catch(() => {})

    return { attach: [attachment] }
  })

  // Views, Actions, Slots & Mentions (req.locale applies to that single answer alone; app.locale owns currentLocale)
  kettu.on('view.data', async (req) => {
    await ensureInitialized()
    return viewsController.renderView(req)
  })

  kettu.on('view.action', async (req) => {
    await ensureInitialized()
    const res = await viewsController.handleViewAction(req)
    await syncUiIndicators()
    return res
  })

  kettu.on('action.run', async (req) => {
    await ensureInitialized()
    const res = await viewsController.handleSearchAction(req)
    await syncUiIndicators()
    return res
  })

  kettu.on('slot.item', async (req) => {
    await ensureInitialized()
    return viewsController.renderSlotItem(req)
  })

  kettu.on('slot.run', async (req) => {
    await ensureInitialized()
    const res = await viewsController.handleSlotRun(req)
    await syncUiIndicators()
    return res
  })

  kettu.on('slot.search', async (req) => {
    await ensureInitialized()
    return viewsController.handleSlotSearch(req)
  })

  kettu.on('mention.search', async (req) => {
    await ensureInitialized()
    return viewsController.handleMentionSearch(req)
  })

  kettu.on('mention.content', async (req) => {
    await ensureInitialized()
    return viewsController.handleMentionContent(req)
  })

  // ============================================================================
  // 2. Exported Agent Tools (permissions: ["tools"])
  // ============================================================================

  /**
   * `agency_agents__route_task`
   * @param {{ task: string, division?: string, topK?: number }} args
   */
  exportsObj.route_task = async (args) => {
    await ensureInitialized()
    const task = String(args?.task || '').trim()
    if (!task) throw new Error('task must be a non-empty string.')

    const topK = Math.max(1, Math.min(10, Number(args?.topK) || 5))
    const division = typeof args?.division === 'string' && args.division.trim() ? args.division.trim().toLowerCase() : undefined
    const roles = getRoles()
    const meta = getMeta()

    const routed = router.routeMessage(task, roles, {
      minConfidence: 10,
      topK,
      ...(division ? { division } : {}),
    })
    const team = router.decomposeTeamTask(task, roles, meta?.packs || [], { minConfidence: 25 })

    const candidates = (routed.candidates || []).map((/** @type {any} */ c) => {
      const resolved = botManager.resolveBotForRole(c.role, currentSettings)
      return {
        roleId: c.role.id,
        handle: `@${c.role.handle}`,
        name: c.role.name,
        nameZh: c.role.nameZh,
        division: c.role.division,
        divisionZh: c.role.divisionZh,
        specialty: c.role.specialty,
        confidence: c.confidence,
        matchedKeywords: c.matchedKeywords,
        targetBotHandle: resolved.handle,
        targetBotId: resolved.botId,
        botReady: resolved.botReady,
        botSource: resolved.source,
        isExistingHostBot: resolved.isExistingHostBot,
      }
    })

    const primary = candidates[0] || null
    return {
      shouldRoute: Boolean(routed.shouldRoute),
      confidence: routed.confidence,
      autoRouteMode: currentSettings.autoRouteMode,
      primary,
      candidates,
      team: team?.isMultiRole
        ? {
            isMultiRole: true,
            matchedPack: team.matchedPack || null,
            members: (team.members || []).map((/** @type {any} */ m) => {
              const b = botManager.resolveBotForRole(m.role, currentSettings)
              return {
                roleId: m.role.id,
                name: m.role.name,
                nameZh: m.role.nameZh,
                division: m.role.division,
                targetBotHandle: b.handle,
                targetBotId: b.botId,
                botReady: b.botReady,
                subTaskHint: m.subTaskHint || null,
              }
            }),
          }
        : { isMultiRole: false, members: [] },
      nextStep: primary
        ? primary.botReady
          ? `Call Kettu's native handoff_to_bot with bot="${primary.targetBotHandle}" to dispatch directly.`
          : `Call agency_agents__provision_bot(role="${primary.roleId}", grantProject=true) first, then call handoff_to_bot(bot="${primary.handle}").`
        : 'No strong specialist match found.',
    }
  }

  /**
   * `agency_agents__provision_bot`
   * @param {{ role: string, agent?: string, grantProject?: boolean, forceUpdate?: boolean }} args
   * @param {{ session: string | null }} context
   */
  exportsObj.provision_bot = async (args, context) => {
    await ensureInitialized()
    const roleRef = String(args?.role || '').trim()
    if (!roleRef) throw new Error('role is required.')

    const outcome = await botManager.provisionRoleBot(roleRef, {
      agent: args?.agent,
      grantProject: args?.grantProject !== false,
      forceUpdate: args?.forceUpdate === true,
      toolSession: context?.session || null,
      locale: currentLocale,
    })
    await syncUiIndicators()
    await kettu.call('views.refresh').catch(() => {})

    return {
      ok: true,
      roleId: outcome.role?.id || 'ag-director',
      roleName: outcome.role?.name || 'Agency Director',
      roleNameZh: outcome.role?.nameZh || 'Agency 总调度官',
      botId: outcome.botId,
      handle: outcome.handle,
      created: outcome.created,
      updated: Boolean(outcome.updated),
      reused: outcome.reused,
      isExistingHostBot: outcome.isExistingHostBot,
      nextStep: `Target Bot ${outcome.handle} (id=${outcome.botId}) is ready. Call Kettu's native handoff_to_bot(bot="${outcome.handle}", title=..., text=..., contextSummary=...) to hand off the task.`,
    }
  }

  /**
   * `agency_agents__dispatch_bot`
   * @param {{ task: string, role?: string, title?: string, contextSummary?: string, grantProject?: boolean, mode?: string }} args
   * @param {{ session: string | null }} context
   */
  exportsObj.dispatch_bot = async (args, context) => {
    await ensureInitialized()
    const task = String(args?.task || '').trim()
    if (!task) throw new Error('task is required.')

    // If contextSummary was omitted and we have a calling session, extract brief context via sessions.read (uses sessions.content)
    let contextSummary = typeof args?.contextSummary === 'string' ? args.contextSummary.trim() : ''
    if (!contextSummary && context?.session) {
      try {
        const recent = await kettu.call('sessions.read', { id: context.session, limit: 2 })
        if (Array.isArray(recent?.turns) && recent.turns.length > 0) {
          const lastTurn = recent.turns[recent.turns.length - 1]
          if (lastTurn?.user) {
            contextSummary = `Originating user context: ${String(lastTurn.user).slice(0, 800)}`
          }
        }
      } catch {
        // Optional enrichment
      }
    }

    const result = await botManager.dispatchToBot({
      task,
      role: args?.role,
      title: args?.title,
      contextSummary: contextSummary || undefined,
      grantProject: args?.grantProject !== false,
      mode: args?.mode,
      toolSession: context?.session || null,
      locale: currentLocale,
    })
    await syncUiIndicators()
    await kettu.call('views.refresh').catch(() => {})

    return {
      ok: true,
      roleId: result.role?.id || null,
      roleName: result.role?.name || null,
      roleNameZh: result.role?.nameZh || null,
      botId: result.botId,
      handle: result.handle,
      createdBot: result.createdBot,
      reusedHostBot: result.reusedHostBot,
      requestId: result.requestId,
      botSessionId: result.botSessionId,
      summary: result.text,
    }
  }

  /**
   * `agency_agents__list_roles`
   * @param {{ division?: string, query?: string, onlyProvisioned?: boolean, limit?: number }} args
   */
  exportsObj.list_roles = async (args) => {
    await ensureInitialized()
    const roles = getRoles()
    const division = typeof args?.division === 'string' && args.division.trim() ? args.division.trim().toLowerCase() : ''
    const query = typeof args?.query === 'string' ? args.query.trim() : ''
    const onlyProvisioned = args?.onlyProvisioned === true
    const limit = Math.max(1, Math.min(284, Number(args?.limit) || 30))

    let matched = query
      ? router.searchRoles(query, roles, {
          ...(division ? { division } : {}),
          limit: 284,
          locale: currentLocale,
        })
      : division
        ? roles.filter((r) => String(r.division).toLowerCase() === division)
        : roles

    const enriched = []
    for (const r of matched) {
      const resolved = botManager.resolveBotForRole(r, currentSettings)
      if (onlyProvisioned && !resolved.botReady) continue
      enriched.push({
        id: r.id,
        handle: `@${r.handle}`,
        name: r.name,
        nameZh: r.nameZh,
        division: r.division,
        divisionZh: r.divisionZh,
        specialty: r.specialty,
        description: r.description,
        descriptionZh: r.descriptionZh,
        botReady: resolved.botReady,
        linkedBotHandle: resolved.botReady ? resolved.handle : null,
        linkedBotId: resolved.botId,
        botSource: resolved.source,
      })
      if (enriched.length >= limit) break
    }

    return {
      totalCatalogRoles: roles.length,
      returned: enriched.length,
      roles: enriched,
    }
  }

  /**
   * `agency_agents__get_role`
   * @param {{ role: string, includePrompt?: boolean }} args
   */
  exportsObj.get_role = async (args) => {
    await ensureInitialized()
    const roleRef = String(args?.role || '').trim()
    if (!roleRef) throw new Error('role is required.')

    const includePrompt = args?.includePrompt !== false

    if (
      typeof botManager.isDirectorRoleRef === 'function' &&
      botManager.isDirectorRoleRef(roleRef)
    ) {
      const directorProfile = botManager.getDirectorRoleProfile()
      const dedicatedBot = directorProfile.bot
      /** @type {any[]} */
      let directorWork = []
      if (dedicatedBot?.id) {
        try {
          const workRes = await kettu.call('tools.call', 'read_bot_work', {
            botId: dedicatedBot.id,
          })
          if (!workRes.failed && workRes.data && typeof workRes.data === 'object') {
            directorWork = (/** @type {any} */ (workRes.data).requests || []).slice(0, 5)
          }
        } catch {
          directorWork = []
        }
      }
      const role = directorProfile.role
      return {
        id: role.id,
        handle: `@${role.handle}`,
        name: role.name,
        nameZh: role.nameZh,
        division: role.division,
        divisionLabel: role.divisionLabel,
        divisionZh: role.divisionZh,
        subdivision: role.subdivision,
        description: role.description,
        descriptionZh: role.descriptionZh,
        specialty: role.specialty,
        whenToUse: role.whenToUse,
        avatarPreset: role.avatarPreset,
        avatarPalette: role.avatarPalette,
        hostBotAffinity: null,
        keywords: role.keywords,
        botStatus: directorProfile.botStatus,
        recentWork: directorWork,
        ...(includePrompt ? { roleMarkdown: directorProfile.roleMarkdown } : {}),
      }
    }

    const role = router.resolveRole(roleRef, getRoles())
    if (!role) {
      throw new Error(`Specialist role "${roleRef}" not found in the 284-role catalog.`)
    }
    const resolved = botManager.resolveBotForRole(role, currentSettings)
    /** @type {any[]} */
    let workItems = []
    if (resolved.botReady && resolved.botId) {
      try {
        const workRes = await kettu.call('tools.call', 'read_bot_work', { botId: resolved.botId })
        if (!workRes.failed && workRes.data && typeof workRes.data === 'object') {
          workItems = (/** @type {any} */ (workRes.data).requests || []).slice(0, 5)
        }
      } catch {
        workItems = []
      }
    }

    return {
      id: role.id,
      handle: `@${role.handle}`,
      name: role.name,
      nameZh: role.nameZh,
      division: role.division,
      divisionLabel: role.divisionLabel,
      divisionZh: role.divisionZh,
      subdivision: role.subdivision,
      description: role.description,
      descriptionZh: role.descriptionZh,
      specialty: role.specialty,
      whenToUse: role.whenToUse,
      avatarPreset: role.avatarPreset,
      avatarPalette: role.avatarPalette,
      hostBotAffinity: role.hostBotAffinity,
      keywords: (role.keywords || []).slice(0, 25),
      botStatus: {
        botReady: resolved.botReady,
        targetHandle: resolved.handle,
        botId: resolved.botId,
        source: resolved.source,
        isExistingHostBot: resolved.isExistingHostBot,
      },
      recentWork: workItems,
      ...(includePrompt ? { roleMarkdown: getRoleMarkdown(role.id) } : {}),
    }
  }
}
