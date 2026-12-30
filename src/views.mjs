// QuickJS-safe Kettu Views, Slots, Mentions, and Search Actions controller for Agency Agents.
// Zero Node.js or Browser globals; strictly adheres to @kettuai/plugin-api v1.1.0 shapes and limits.

/** @typedef {import('@kettuai/plugin-api').Kettu} KettuClient */

const DIVISION_ICONS = {
  academic: 'file',
  design: 'sparkles',
  engineering: 'code',
  finance: 'database',
  'game-development': 'play',
  gis: 'globe',
  healthcare: 'check',
  marketing: 'rocket',
  'paid-media': 'chart',
  product: 'flag',
  'project-management': 'calendar',
  research: 'search',
  sales: 'chart',
  security: 'lock',
  'spatial-computing': 'globe',
  specialized: 'star',
  support: 'comment',
  testing: 'bug',
}

const CORE_FALLBACK_HANDLES = [
  'ag-agents-orchestrator',
  'ag-frontend-developer',
  'ag-backend-architect',
  'ag-fullstack-developer',
  'ag-ui-designer',
  'ag-ux-architect',
  'ag-devops-automator',
  'ag-security-engineer',
  'ag-database-optimizer',
  'ag-api-tester',
  'ag-reality-checker',
  'ag-sprint-prioritizer',
  'ag-senior-project-manager',
  'ag-ai-engineer',
  'ag-growth-hacker',
  'ag-content-creator',
]

const MAX_SPECIALIST_CHOICES = 48

/**
 * @param {unknown} locale
 * @returns {boolean}
 */
function isZhLocale(locale) {
  return typeof locale === 'string' && locale.toLowerCase().startsWith('zh')
}

/**
 * @param {unknown} divisionSlug
 * @returns {import('@kettuai/plugin-api').ViewIcon}
 */
function iconForDivision(divisionSlug) {
  const key = typeof divisionSlug === 'string' ? divisionSlug.toLowerCase() : ''
  return /** @type {import('@kettuai/plugin-api').ViewIcon} */ (DIVISION_ICONS[key] || 'user')
}

/**
 * Ensures a handle string has a single leading `@`.
 * @param {unknown} handle
 * @returns {string}
 */
function formatAtHandle(handle) {
  const clean = String(handle || '')
    .trim()
    .replace(/^@+/, '')
  return clean ? `@${clean}` : '@ag-unknown'
}

/**
 * Joins non-empty trimmed strings with a separator (default `' · '`), preventing dangling separators.
 * @param {unknown[]} parts
 * @param {string} [sep]
 * @returns {string}
 */
function joinParts(parts, sep = ' · ') {
  return parts
    .map((p) => String(p ?? '').trim())
    .filter(Boolean)
    .join(sep)
}

/**
 * Strips any accidental leading non-word decorative symbols/emojis so keyboard first-letter type-ahead works.
 * @param {unknown} text
 * @returns {string}
 */
function stripLeadingDecorations(text) {
  return String(text ?? '')
    .replace(/^[^A-Za-z0-9\u4e00-\u9fff@]+/, '')
    .trim()
}

/**
 * Truncates text cleanly to a maximum character count, collapsing line breaks when `singleLine` is true.
 * @param {unknown} value
 * @param {number} maxLen
 * @param {boolean} [singleLine]
 * @returns {string}
 */
function clipText(value, maxLen, singleLine = false) {
  let str = String(value ?? '')
  if (singleLine) {
    str = str.replace(/\s+/g, ' ').trim()
  } else {
    str = str.trim()
  }
  if (str.length <= maxLen) return str
  return `${str.slice(0, Math.max(1, maxLen - 1))}…`
}

/**
 * Guarantees a non-empty field value within Kettu's 500-char `DetailViewData.fields` cap.
 * @param {unknown} value
 * @param {string} [fallback]
 * @returns {string}
 */
function fieldVal(value, fallback = '—') {
  const clipped = clipText(value, 480, false)
  return clipped.length > 0 ? clipped : fallback
}

/**
 * Localized human label for `autoRouteMode` (explicit status without relying on color).
 * @param {string} mode
 * @param {boolean} zh
 * @returns {string}
 */
function formatRouteModeLabel(mode, zh) {
  if (zh) {
    switch (mode) {
      case 'auto_handoff':
        return '自动派发给专家 Bot'
      case 'auto_persona':
        return '当前会话注入专家角色'
      case 'suggest_only':
        return '仅智能推荐专家'
      case 'off':
        return '自动路由已关闭（手动模式）'
      default:
        return mode || '自动派发给专家 Bot'
    }
  }
  switch (mode) {
    case 'auto_handoff':
      return 'Auto-Handoff to Bot'
    case 'auto_persona':
      return 'Inline Specialist Persona'
    case 'suggest_only':
      return 'Quiet Suggestion'
    case 'off':
      return 'Auto-Routing Off (Manual)'
    default:
      return mode || 'Auto-Handoff to Bot'
  }
}

/**
 * Localized role title (`nameZh · name` or `name · nameZh`) without dangling separators.
 * @param {any} role
 * @param {boolean} zh
 * @param {number} [maxLen]
 * @returns {string}
 */
function formatRoleTitle(role, zh, maxLen = 180) {
  if (!role) return zh ? '未知专家' : 'Unknown Specialist'
  const en = String(role.name || role.handle || role.id || '').trim()
  const cn = String(role.nameZh || '').trim()
  if (cn && en && cn !== en) {
    return clipText(joinParts(zh ? [cn, en] : [en, cn]), maxLen, true)
  }
  return clipText(zh ? cn || en : en || cn, maxLen, true) || (zh ? '领域专家' : 'Specialist')
}

/**
 * Localized role summary description.
 * @param {any} role
 * @param {boolean} zh
 * @param {number} [maxLen]
 * @returns {string}
 */
function formatRoleSummary(role, zh, maxLen = 260) {
  if (!role) return ''
  const raw = zh
    ? role.descriptionZh || role.specialty || role.description || ''
    : role.description || role.specialty || role.descriptionZh || ''
  return clipText(raw, maxLen, true)
}

/**
 * Maps a Bot or tool/work status enum to a localized human-readable label in `zh-CN` or `en`.
 * Covers `running`, `idle`, `waiting_user`, `needs_you`, `completed`, `done`, `failed`, `error`,
 * `cancelled`, `pending`, `dispatched`, `accepted`, `queued`, `paused`, `ready`, etc.
 * @param {unknown} status
 * @param {boolean} zh
 * @returns {string}
 */
function formatWorkStatusLabel(status, zh) {
  const raw = String(status || '').trim()
  const s = raw.toLowerCase()
  if (zh) {
    switch (s) {
      case 'running':
      case 'working':
        return '执行中'
      case 'dispatched':
      case 'accepted':
        return '已派发'
      case 'pending':
      case 'queued':
      case 'starting':
        return '待处理'
      case 'idle':
      case 'ready':
        return '空闲就绪'
      case 'paused':
        return '已暂停'
      case 'waiting_user':
      case 'needs_you':
      case 'awaiting_permission':
        return '等待用户确认'
      case 'completed':
      case 'done':
      case 'succeeded':
        return '已完成'
      case 'failed':
      case 'error':
        return '执行失败'
      case 'cancelled':
      case 'canceled':
        return '已取消'
      default:
        return '执行中'
    }
  }
  switch (s) {
    case 'running':
    case 'working':
      return 'Running'
    case 'dispatched':
    case 'accepted':
      return 'Dispatched'
    case 'pending':
    case 'queued':
    case 'starting':
      return 'Pending'
    case 'idle':
    case 'ready':
      return 'Idle'
    case 'paused':
      return 'Paused'
    case 'waiting_user':
    case 'needs_you':
    case 'awaiting_permission':
      return 'Waiting for You'
    case 'completed':
    case 'done':
    case 'succeeded':
      return 'Completed'
    case 'failed':
    case 'error':
      return 'Failed'
    case 'cancelled':
    case 'canceled':
      return 'Cancelled'
    default:
      return raw || 'Running'
  }
}

/**
 * Maps a Bot or work status string to a valid `UiTone`.
 * @param {unknown} status
 * @returns {import('@kettuai/plugin-api').UiTone}
 */
function toneForWorkStatus(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'done' || s === 'completed' || s === 'succeeded') return 'success'
  if (s === 'failed' || s === 'error') return 'danger'
  if (
    s === 'waiting_user' ||
    s === 'needs_you' ||
    s === 'awaiting_permission' ||
    s === 'cancelled' ||
    s === 'canceled'
  ) {
    return 'warning'
  }
  if (
    s === 'running' ||
    s === 'working' ||
    s === 'dispatched' ||
    s === 'accepted' ||
    s === 'queued' ||
    s === 'pending' ||
    s === 'starting'
  ) {
    return 'info'
  }
  return 'neutral'
}

/**
 * Formats an explicit `@handle` + localized status badge text strictly `<= 40` chars,
 * never truncating away the status word (`已就绪`/`Ready`, `已关联`/`Linked`, `按需创建`/`On-demand`).
 * @param {string} rawHandle
 * @param {string} fullStatus
 * @param {string} compactStatus
 * @returns {string}
 */
function formatClampedHandleStatus(rawHandle, fullStatus, compactStatus) {
  const handle = formatAtHandle(rawHandle)
  const full = `${handle} · ${fullStatus}`
  if (full.length <= 40) return full

  const compact = `${handle}·${compactStatus}`
  if (compact.length <= 40) return compact

  const maxHandleLen = Math.max(4, 40 - 1 - compactStatus.length)
  return `${clipText(handle, maxHandleLen, true)}·${compactStatus}`
}

/**
 * Builds an accessible, WCAG 1.4.1 & 3.1.2 compliant `ViewBadge` (`text.length <= 40`)
 * that never relies on `tone` color or bare `→ @handle` alone:
 * - Provisioned `@ag-*` Bot: `${handle} · 已就绪` / `${handle} · Ready` (`tone: 'success'`)
 * - Affinity-linked existing host Bot: `${handle} · 已关联` / `${handle} · Linked` (`tone: 'info'`)
 * - Unprovisioned role: `${handle} · 按需创建` / `${handle} · On-demand` (`tone: 'neutral'`)
 * @param {{ botReady: boolean, isExistingHostBot: boolean, handle: string, targetHandle?: string }} resolved
 * @param {any} role
 * @param {boolean} zh
 * @returns {import('@kettuai/plugin-api').ViewBadge}
 */
function buildBotStatusBadge(resolved, role, zh) {
  if (resolved?.botReady && resolved?.isExistingHostBot) {
    const handle = resolved.targetHandle || resolved.handle
    return {
      text: formatClampedHandleStatus(handle, zh ? '已关联' : 'Linked', zh ? '关联' : 'Linked'),
      tone: 'info',
    }
  }
  if (resolved?.botReady) {
    const handle = resolved.targetHandle || resolved.handle
    return {
      text: formatClampedHandleStatus(handle, zh ? '已就绪' : 'Ready', zh ? '就绪' : 'Ready'),
      tone: 'success',
    }
  }
  const unprovisionedHandle = formatAtHandle(role?.handle || resolved?.targetHandle || resolved?.handle)
  return {
    text: formatClampedHandleStatus(
      unprovisionedHandle,
      zh ? '按需创建' : 'On-demand',
      zh ? '按需' : 'On-demand',
    ),
    tone: 'neutral',
  }
}

/**
 * Normalizes `botManager.resolveBotForRole(role, settings)` defensively.
 * @param {any} botManager
 * @param {any} role
 * @param {any} settings
 */
function resolveRoleBotStatus(botManager, role, settings) {
  const raw =
    botManager && typeof botManager.resolveBotForRole === 'function'
      ? botManager.resolveBotForRole(role, settings)
      : null
  const botReady = Boolean(raw?.botReady ?? raw?.provisioned ?? raw?.bot?.id)
  const targetHandle = formatAtHandle(raw?.handle || raw?.bot?.handle || role?.handle || 'ag-unknown')
  const affinityCategory =
    typeof role?.hostBotAffinity === 'string' && role.hostBotAffinity ? role.hostBotAffinity : null
  return {
    botReady,
    handle: targetHandle,
    targetHandle,
    botId: raw?.botId || raw?.bot?.id || null,
    source: String(raw?.source || (botReady ? 'agency' : 'unprovisioned')),
    isExistingHostBot: Boolean(raw?.isExistingHostBot),
    affinityCategory,
    bot: raw?.bot || null,
  }
}

/**
 * Creates a per-render memoized `resolveRoleBotStatus` lookup so each role's Bot mapping
 * is evaluated at most once per render pass.
 * @param {any} botManager
 * @param {any} settings
 * @returns {(role: any) => ReturnType<typeof resolveRoleBotStatus>}
 */
function createBotStatusMemo(botManager, settings) {
  /** @type {Map<string, ReturnType<typeof resolveRoleBotStatus>>} */
  const cache = new Map()
  return (role) => {
    const key =
      role && typeof role === 'object'
        ? String(role.id || role.handle || '')
        : String(role || '')
    if (key && cache.has(key)) {
      return /** @type {ReturnType<typeof resolveRoleBotStatus>} */ (cache.get(key))
    }
    const status = resolveRoleBotStatus(botManager, role, settings)
    if (key) cache.set(key, status)
    return status
  }
}

/**
 * Builds consistent, screen-reader contextualized row actions (`view-role`, `open-dispatch`, `provision-role`)
 * naming the target specialist in `description` (WCAG 2.4.6).
 * @param {any} role
 * @param {ReturnType<typeof resolveRoleBotStatus>} resolved
 * @param {boolean} zh
 * @returns {import('@kettuai/plugin-api').ViewAction[]}
 */
function buildRoleRowActions(role, resolved, zh) {
  const roleName = zh
    ? String(role.nameZh || role.name || role.handle).trim()
    : String(role.name || role.nameZh || role.handle).trim()
  const roleHandle = formatAtHandle(role.handle)
  const targetHandle = resolved.botReady ? resolved.targetHandle : roleHandle

  return [
    {
      id: 'view-role',
      label: zh ? '查看角色详情' : 'View Profile',
      description: clipText(
        zh
          ? `查看「${roleName}」(${roleHandle}) 的完整 ROLE.md 指令与 Bot 状态`
          : `Inspect full ROLE.md instructions and Bot status for ${roleName} (${roleHandle})`,
        190,
        true,
      ),
      icon: /** @type {import('@kettuai/plugin-api').ViewIcon} */ ('info'),
      open: { view: 'role-detail', params: { role: String(role.id) } },
    },
    {
      id: 'open-dispatch',
      label: zh ? '派发任务' : 'Dispatch Task',
      description: clipText(
        zh
          ? `打开派发表单向「${roleName}」(${targetHandle}) 指派任务`
          : `Open dispatch form targeting ${roleName} (${targetHandle})`,
        190,
        true,
      ),
      icon: /** @type {import('@kettuai/plugin-api').ViewIcon} */ ('rocket'),
      open: { view: 'dispatch-form', params: { role: String(role.id) } },
    },
    {
      id: 'provision-role',
      label: zh ? '创建/同步专家 Bot' : 'Create / Sync Bot',
      description: clipText(
        resolved.botReady
          ? zh
            ? `校验并同步「${roleName}」关联的专家 Bot (${resolved.targetHandle})`
            : `Verify and sync linked Bot (${resolved.targetHandle}) for ${roleName}`
          : zh
            ? `为「${roleName}」创建专属 Kettu Bot (${roleHandle})`
            : `Create dedicated Kettu Bot (${roleHandle}) for ${roleName}`,
        190,
        true,
      ),
      icon: /** @type {import('@kettuai/plugin-api').ViewIcon} */ ('plus'),
    },
  ]
}

/**
 * Detects an explicit `@handle` mention in composer/message text (ignoring emails and `@scope/pkg` paths).
 * @param {string} text
 * @param {any[]} roles
 * @param {any} router
 * @returns {any | null}
 */
function extractExplicitRoleFromText(text, roles, router) {
  if (!text || !Array.isArray(roles) || roles.length === 0) return null
  const mentionRe = /(?:^|[\s(（\[])@([a-z0-9][a-z0-9_-]{1,35})(?![a-z0-9_./-])/gi
  for (const match of text.matchAll(mentionRe)) {
    const token = String(match[1] || '').toLowerCase()
    if (!token) continue
    if (token.startsWith('ag-') && typeof router?.resolveRole === 'function') {
      const resolved = router.resolveRole(token, roles)
      if (resolved) return resolved
    }
    const exact = roles.find(
      (r) =>
        String(r.handle || '').toLowerCase() === token ||
        String(r.id || '').toLowerCase() === token ||
        String(r.upstreamSlug || '').toLowerCase() === token,
    )
    if (exact) return exact
  }
  return null
}

/**
 * Collects the core NEXUS lead handles (`activation === 'always'`) merged with `CORE_FALLBACK_HANDLES`.
 * @param {any[]} packs
 * @returns {Set<string>}
 */
function collectCoreLeadHandles(packs) {
  const handles = new Set(CORE_FALLBACK_HANDLES)
  if (Array.isArray(packs)) {
    for (const pack of packs) {
      const groups = Array.isArray(pack?.groups) ? pack.groups : []
      for (const grp of groups) {
        if (grp?.activation === 'always' && Array.isArray(grp.handles)) {
          for (const h of grp.handles) {
            if (h) handles.add(String(h))
          }
        }
      }
    }
  }
  return handles
}

/**
 * Extracts safe project & session inspection options from a UI view/action/slot request.
 * Never sets `toolSession` because `tools.call({ session })` is restricted to active agent tool invocations.
 * @param {any} req
 */
function extractContextEnv(req) {
  const ctxProject = req?.context?.project || req?.project || null
  const ctxSession = req?.context?.session || req?.session || null
  return {
    projectPath: ctxProject?.projectPath || ctxSession?.projectPath || undefined,
    projectKey: ctxProject?.projectKey || ctxSession?.projectKey || undefined,
    projectName: ctxProject?.projectName || ctxSession?.projectName || undefined,
    inspectSessionId: typeof ctxSession?.id === 'string' ? ctxSession.id : null,
    locale: typeof req?.locale === 'string' ? req.locale : 'en',
  }
}

/**
 * Creates the Kettu Views, Slots, Mentions, and Search Actions controller.
 * @param {{
 *   getMeta: () => any,
 *   getRoles: () => any[],
 *   getRoleMarkdown: (roleIdOrHandle: string) => string,
 *   router: {
 *     routeMessage: (text: string, roles: any[], options?: any) => any,
 *     decomposeTeamTask: (text: string, roles: any[], packs?: any[], options?: any) => any,
 *     searchRoles: (query: string, roles: any[], options?: any) => any[],
 *     resolveRole: (identifier: string, roles: any[]) => any | null,
 *   },
 *   botManager: {
 *     getStateSnapshot: () => any,
 *     isDedicatedDirectorSession: (sessionId?: string | null, sessionTitle?: string | null) => boolean,
 *     isDirectorRoleRef?: (raw: unknown) => boolean,
 *     getDirectorRoleProfile?: () => any,
 *     resolveEffectiveRouteConfig: (sessionId?: string | null, settingsOverride?: any) => {
 *       sessionId: string | null,
 *       globalMode: string,
 *       globalEnabled: boolean,
 *       override: 'on' | 'off' | null,
 *       hasOverride: boolean,
 *       enabled: boolean,
 *       effectiveMode: string,
 *     },
 *     setSessionRouteOverride: (sessionId: string, state: 'on' | 'off' | null) => Promise<any>,
 *     setPendingNewSessionOverride: (state: 'on' | 'off' | null) => 'on' | 'off' | null,
 *     getPendingNewSessionOverride: () => 'on' | 'off' | null,
 *     trackUiPinnedSession: (sessionId: string) => void,
 *     markUserSessionSeen: (sessionId: string) => void,
 *     rememberPassiveBotSession: (session: any) => void,
 *     discoverOpenPassiveBotSessions?: () => Promise<void>,
 *     resolveBotForRole: (role: any, settings?: any) => any,
 *     provisionRoleBot: (roleOrId: any, opts?: any) => Promise<any>,
 *     provisionDirectorBot: (opts?: any) => Promise<any>,
 *     provisionPack: (packSlug: string, opts?: any) => Promise<any>,
 *     syncExistingHostBots: () => Promise<any>,
 *     dispatchToBot: (opts: any) => Promise<any>,
 *     getRecentWork: (limit?: number) => Promise<any[]>,
 *     bindRoleToBot: (roleId: string, botHandleOrId: string | null) => Promise<any>,
 *   },
 *   getSettings: () => any,
 *   kettu: KettuClient,
 * }} deps
 */
export function createViewsController(deps) {
  const { getMeta, getRoles, getRoleMarkdown, router, botManager, getSettings, kettu } = deps

  // Bounded in-memory cache holding full composer/message drafts (>180 chars) across `slot.run` -> `dispatch-form`
  // because `open.params` values are capped at 200 characters per key in Kettu's view protocol.
  /** @type {Map<string, string>} */
  const pendingDrafts = new Map()
  let nextDraftSeq = 1

  /**
   * Stores a full draft text in memory and returns compact `<= 200`-char-safe view params.
   * @param {string} fullText
   * @param {string | null} roleId
   * @returns {Record<string, string>}
   */
  function buildDispatchParams(fullText, roleId) {
    /** @type {Record<string, string>} */
    const params = {}
    if (roleId) params.role = String(roleId).slice(0, 120)
    const trimmed = String(fullText || '').trim()
    if (!trimmed) return params

    params.text = trimmed.slice(0, 180)
    if (trimmed.length > 180) {
      const key = `d${nextDraftSeq++}`
      pendingDrafts.set(key, trimmed.slice(0, 12000))
      if (pendingDrafts.size > 16) {
        const oldest = pendingDrafts.keys().next().value
        if (oldest) pendingDrafts.delete(oldest)
      }
      params.draft = key
    }
    return params
  }

  /**
   * Resolves full prefill text from `req.params` (`draft` cache or `text`).
   * @param {Record<string, string> | undefined} params
   * @returns {string}
   */
  function readPrefillText(params) {
    if (!params || typeof params !== 'object') return ''
    if (params.draft && pendingDrafts.has(params.draft)) {
      return pendingDrafts.get(params.draft) || params.text || ''
    }
    return typeof params.text === 'string' ? params.text : ''
  }

  /**
   * Builds deduplicated `choice` options (`<= 48` items, strictly under Kettu's 50-option limit):
   * 1. `"auto"` (`自动匹配最佳专家角色` / `Auto-Match Best Specialist`)
   * 2. Explicit target role (if passed) + Top scored matches for `sampleText`
   * 3. At least 1 representative specialist from EVERY one of the 18 divisions
   * 4. All host-linked / provisioned Bot-ready roles + NEXUS core leads up to 48 options
   *
   * Preselects `primary.role.id` ONLY when `explicitRoleId` is set or `confidence >= (settings.minConfidence || 55)`,
   * defaulting `selectedValue` to `"auto"` otherwise.
   * All option labels start directly with the role name (zero leading emojis/symbols) for keyboard type-ahead.
   * @param {{
   *   roles: any[],
   *   meta?: any,
   *   settings: any,
   *   zh: boolean,
   *   sampleText: string,
   *   explicitRoleId?: string,
   *   includeAutoOption?: boolean,
   *   getBotStatus?: (role: any) => ReturnType<typeof resolveRoleBotStatus>,
   * }} opts
   */
  function buildSpecialistChoices(opts) {
    const {
      roles,
      meta,
      settings,
      zh,
      sampleText,
      explicitRoleId,
      includeAutoOption = true,
    } = opts
    const getBotStatus = opts.getBotStatus || createBotStatusMemo(botManager, settings)
    const coreHandles = collectCoreLeadHandles(meta?.packs)

    /** @type {{ value: string, label: string }[]} */
    const options = []
    /** @type {Set<string>} */
    const seen = new Set()
    /** @type {Set<string>} */
    const coveredDivisions = new Set()

    if (includeAutoOption) {
      seen.add('auto')
      options.push({
        value: 'auto',
        label: zh ? '自动匹配最佳专家角色' : 'Auto-Match Best Specialist',
      })
    }

    /**
     * @param {any} role
     * @param {string} [customSuffixTag]
     */
    const pushRoleOption = (role, customSuffixTag = '') => {
      if (!role || !role.id || seen.has(role.id) || options.length >= MAX_SPECIALIST_CHOICES) {
        return
      }
      seen.add(role.id)
      if (role.division) coveredDivisions.add(String(role.division).toLowerCase())

      const status = getBotStatus(role)
      const handleTag = status.botReady ? status.targetHandle : formatAtHandle(role.handle)
      const statusTag =
        customSuffixTag ||
        (status.botReady
          ? status.isExistingHostBot
            ? zh
              ? '已关联'
              : 'linked'
            : zh
              ? '已就绪'
              : 'ready'
          : zh
            ? '按需创建'
            : 'on-demand')

      const rawName = zh ? role.nameZh || role.name : role.name || role.nameZh
      const namePart = stripLeadingDecorations(rawName) || String(role.handle || role.id)
      const divPart = zh
        ? String(role.divisionZh || role.divisionLabel || role.division || '').trim()
        : String(role.divisionLabel || role.division || '').trim()
      const paren = joinParts([handleTag, statusTag])
      const label = clipText(
        divPart ? `${namePart} [${divPart}] (${paren})` : `${namePart} (${paren})`,
        140,
        true,
      )
      options.push({ value: String(role.id), label })
    }

    let resolvedExplicit = null
    if (explicitRoleId && typeof router?.resolveRole === 'function') {
      resolvedExplicit = router.resolveRole(explicitRoleId, roles)
    }
    if (!resolvedExplicit && explicitRoleId) {
      resolvedExplicit =
        roles.find((r) => r.id === explicitRoleId || r.handle === explicitRoleId) || null
    }

    const minConfidence = Math.max(10, Number(settings?.minConfidence) || 55)
    let routedPrimaryId = null
    let routedConfidence = 0
    /** @type {Map<string, number>} */
    const candidateConfidenceById = new Map()
    /** @type {any[]} */
    let routedCandidates = []

    const trimmedSample = String(sampleText || '').trim()
    if (trimmedSample.length > 0 && typeof router?.routeMessage === 'function') {
      const routed = router.routeMessage(trimmedSample, roles, { minConfidence, topK: 8 })
      routedCandidates = Array.isArray(routed?.candidates) ? routed.candidates : []
      for (const cand of routedCandidates) {
        if (cand?.role?.id) {
          candidateConfidenceById.set(cand.role.id, Number(cand.confidence || 0))
        }
      }
      const topCand = !routed?.isConversationalSkip ? routedCandidates[0] : null
      const topConf = Number(routed?.confidence ?? topCand?.confidence ?? 0)
      routedConfidence = topConf
      if (routed?.shouldRoute !== false && topCand?.role?.id && topConf >= minConfidence) {
        routedPrimaryId = String(topCand.role.id)
      }
    }

    if (resolvedExplicit) {
      const explicitPct = candidateConfidenceById.get(resolvedExplicit.id) || 0
      const explicitTag =
        explicitPct > 0
          ? zh
            ? `${explicitPct}% 匹配`
            : `${explicitPct}% match`
          : zh
            ? '当前所选'
            : 'selected'
      pushRoleOption(resolvedExplicit, explicitTag)
    }

    for (const cand of routedCandidates.slice(0, 6)) {
      if (!cand?.role) continue
      const pct = Number(cand.confidence || 0)
      if (pct < 15 && cand.role.id !== routedPrimaryId) continue
      const matchTag = pct > 0 ? (zh ? `${pct}% 匹配` : `${pct}% match`) : ''
      pushRoleOption(cand.role, matchTag)
    }

    // Guarantee at least 1 representative specialist from EVERY one of the 18 divisions
    /** @type {string[]} */
    const orderedDivisions = []
    if (Array.isArray(meta?.divisions)) {
      for (const d of meta.divisions) {
        if (d?.slug) orderedDivisions.push(String(d.slug).toLowerCase())
      }
    }
    for (const r of roles) {
      const d = String(r?.division || '').toLowerCase()
      if (d && !orderedDivisions.includes(d)) orderedDivisions.push(d)
    }

    for (const divSlug of orderedDivisions) {
      if (coveredDivisions.has(divSlug) || options.length >= MAX_SPECIALIST_CHOICES) continue
      const divRoles = roles.filter((r) => String(r.division || '').toLowerCase() === divSlug)
      if (divRoles.length === 0) continue
      const rep =
        divRoles.find((r) => getBotStatus(r).botReady && !seen.has(r.id)) ||
        divRoles.find((r) => coreHandles.has(r.handle) && !seen.has(r.id)) ||
        divRoles.find((r) => !seen.has(r.id))
      if (rep) pushRoleOption(rep)
    }

    // Add all host-linked & provisioned Bot-ready roles (ensuring every distinct linked @handle appears first)
    /** @type {Set<string>} */
    const coveredBotHandles = new Set()
    for (const opt of options) {
      if (opt.value === 'auto') continue
      const existingRole = roles.find((r) => r.id === opt.value)
      if (existingRole) {
        const st = getBotStatus(existingRole)
        if (st.botReady) coveredBotHandles.add(st.targetHandle)
      }
    }
    for (const r of roles) {
      if (options.length >= MAX_SPECIALIST_CHOICES) break
      const st = getBotStatus(r)
      if (st.botReady && !coveredBotHandles.has(st.targetHandle)) {
        coveredBotHandles.add(st.targetHandle)
        pushRoleOption(r)
      }
    }
    for (const r of roles) {
      if (options.length >= MAX_SPECIALIST_CHOICES) break
      if (getBotStatus(r).botReady) {
        pushRoleOption(r)
      }
    }

    // Fill remaining capacity up to 48 with NEXUS core leads and catalog roles
    for (const handle of coreHandles) {
      if (options.length >= MAX_SPECIALIST_CHOICES) break
      const found =
        (typeof router?.resolveRole === 'function' ? router.resolveRole(handle, roles) : null) ||
        roles.find((r) => r.handle === handle || r.id === handle)
      if (found) pushRoleOption(found)
    }
    for (const r of roles) {
      if (options.length >= MAX_SPECIALIST_CHOICES) break
      pushRoleOption(r)
    }

    let selectedValue = 'auto'
    if (resolvedExplicit && seen.has(resolvedExplicit.id)) {
      selectedValue = String(resolvedExplicit.id)
    } else if (routedPrimaryId && seen.has(routedPrimaryId)) {
      selectedValue = routedPrimaryId
    } else if (!includeAutoOption && options[0]) {
      selectedValue = options[0].value
    }

    return {
      options,
      selectedValue,
      routedPrimaryId,
      routedConfidence,
    }
  }

  /**
   * Shared form field builder used by BOTH `hub` (`hub-dispatch-form`) and `dispatch-form`
   * with identical field order (`task` -> `role` -> `roleOverride` -> `grantProject`)
   * and identical localized `label` & `description` (WCAG 3.3.2, 3.2.4, 2.4.6).
   * @param {{
   *   roles: any[],
   *   meta: any,
   *   settings: any,
   *   zh: boolean,
   *   prefillText: string,
   *   explicitRoleId?: string,
   *   taskLines?: number,
   *   getBotStatus?: (role: any) => ReturnType<typeof resolveRoleBotStatus>,
   * }} opts
   */
  function buildDispatchFormFields(opts) {
    const {
      roles,
      meta,
      settings,
      zh,
      prefillText,
      explicitRoleId,
      taskLines = 4,
      getBotStatus,
    } = opts

    const choiceState = buildSpecialistChoices({
      roles,
      meta,
      settings,
      zh,
      sampleText: prefillText,
      explicitRoleId,
      includeAutoOption: true,
      getBotStatus,
    })

    const grantLevel = String(settings?.defaultProjectGrantLevel || 'commands')

    /** @type {import('@kettuai/plugin-api').FormField[]} */
    const fields = [
      {
        key: 'task',
        type: 'text',
        label: zh ? '派发任务描述' : 'Task Description',
        description: zh
          ? '支持中文、英文或技术栈混合描述；提交后将通过 handoff_to_bot 派发给匹配的专家 Bot 独立会话执行。'
          : 'Describe what needs to be built, audited, tested, or planned in English or Chinese; dispatches directly via handoff_to_bot.',
        value: String(prefillText || '').slice(0, 2000),
        lines: taskLines,
        maxLength: 2000,
        required: true,
        placeholder: zh
          ? '例如：优化 React 组件渲染性能并补充无障碍测试 / Audit PostgreSQL slow queries and add indexes'
          : 'e.g. Optimize React component rendering and add accessibility tests, or audit PostgreSQL slow queries',
      },
      {
        key: 'role',
        type: 'choice',
        label: zh ? '目标专家角色' : 'Target Specialist Role',
        description: zh
          ? '默认自动匹配最佳专家角色（覆盖全部 18 大部门，优先复用已关联宿主 Bot，缺失时按需创建 @ag-* Bot）。'
          : 'Defaults to Auto-Match when confidence is under the routing threshold, or select a specialist across all 18 divisions.',
        value: choiceState.selectedValue,
        options: choiceState.options,
      },
      {
        key: 'roleOverride',
        type: 'text',
        label: zh ? '手动指定角色 ID 或 @handle（可选）' : 'Role ID or @handle Override (Optional)',
        description: zh
          ? '填写后将优先于「目标专家角色」选择框（可输入任意 284 位专家的 @ag-* 标识或本机已有管家 Bot 的 @handle）。'
          : "When filled, overrides the 'Target Specialist Role' field (enter any of the 284 @ag-* handles or a custom Bot @handle on this host).",
        value: '',
        maxLength: 120,
        placeholder: '@ag-frontend-developer',
      },
      {
        key: 'grantProject',
        type: 'switch',
        label: zh ? '新建专家 Bot 时授予当前项目目录访问权限' : 'Grant current project folder access when creating Bot',
        description: zh
          ? `开启后，按需新建 @ag-* Bot 时将按插件设置授予当前项目目录访问权限（当前默认级别：${grantLevel}，涵盖 read/write/commands 等文件读写与命令执行权限；复用宿主现有 Bot 时保持其原有权限不变）。`
          : `When enabled, newly created @ag-* Bots receive current project folder access per your plugin setting (currently "${grantLevel}", e.g. read/write/commands access; existing host Bots keep their own permissions).`,
        value: true,
      },
    ]

    return { fields, choiceState }
  }

  // ============================================================================
  // 1. View Renderers (`view.data`)
  // ============================================================================

  /**
   * `hub` (`kind: "page"`): Sidebar Agency Command Center
   * @param {import('@kettuai/plugin-api').ViewRequest} req
   * @returns {Promise<import('@kettuai/plugin-api').PageViewData>}
   */
  async function renderHubView(req) {
    const zh = isZhLocale(req?.locale)
    const meta = getMeta() || { totalRoles: 284, totalDivisions: 18, divisions: [], packs: [] }
    const roles = getRoles() || []
    const settings = getSettings() || {}
    const getBotStatus = createBotStatusMemo(botManager, settings)
    const snap = botManager.getStateSnapshot()
    const recentWork = await botManager.getRecentWork(15)

    const divisions = Array.isArray(meta.divisions) ? meta.divisions : []
    const packs = Array.isArray(meta.packs) ? meta.packs : []
    const totalRoles = Number(meta.totalRoles || roles.length || 0)
    const totalDivisions = Number(meta.totalDivisions || divisions.length || 18)

    const rawDivParam =
      typeof req?.params?.division === 'string' ? req.params.division.trim().toLowerCase() : ''
    const activeDivision = rawDivParam && rawDivParam !== 'all' ? rawDivParam : 'all'
    const activeDivMeta = divisions.find((d) => String(d.slug).toLowerCase() === activeDivision) || null
    const showAll = req?.params?.showAll === '1'

    const modeLabel = formatRouteModeLabel(settings.autoRouteMode, zh)
    const ctxSession = req?.context?.session || null
    const ctxSessionId =
      typeof ctxSession?.id === 'string' && ctxSession.id.trim() ? ctxSession.id.trim() : null
    const isPassiveCtxBotSession = Boolean(
      ctxSession &&
        (ctxSession.origin === 'bot_work' ||
          (ctxSession.origin === 'bot_main' &&
            !botManager.isDedicatedDirectorSession(ctxSession.id, ctxSession.title))),
    )
    const activeUserSessionId =
      ctxSessionId && !isPassiveCtxBotSession ? ctxSessionId : null
    const sessionRouteCfg = activeUserSessionId
      ? botManager.resolveEffectiveRouteConfig(activeUserSessionId, settings)
      : null
    const sessionStateBadge = sessionRouteCfg
      ? {
          text: sessionRouteCfg.enabled
            ? zh
              ? '当前会话路由: ON'
              : 'This Session: ON'
            : zh
              ? '当前会话路由: OFF'
              : 'This Session: OFF',
          tone: /** @type {import('@kettuai/plugin-api').UiTone} */ (
            sessionRouteCfg.enabled ? 'success' : 'neutral'
          ),
        }
      : null

    const projectScope = req?.context?.project?.projectName
      ? `${zh ? '项目' : 'Project'}: ${req.context.project.projectName}`
      : null
    const scope = [
      zh ? `${totalRoles} 专家 · ${totalDivisions} 部门` : `${totalRoles} Specialists · ${totalDivisions} Divisions`,
      modeLabel,
      ...(sessionStateBadge ? [sessionStateBadge.text] : []),
      ...(projectScope ? [projectScope] : []),
    ].slice(0, 4)

    // Existing host Bots affinity summary
    const existingHostBots = (snap.hostBots || []).filter(
      (/** @type {any} */ b) => b?.handle && !String(b.handle).toLowerCase().startsWith('ag-'),
    )
    const existingHandlesPreview = existingHostBots
      .slice(0, 6)
      .map((/** @type {any} */ b) => formatAtHandle(b.handle))
      .join(', ')

    const prefillText = readPrefillText(req?.params)
    const { fields: dispatchFields } = buildDispatchFormFields({
      roles,
      meta,
      settings,
      zh,
      prefillText,
      explicitRoleId: req?.params?.role,
      taskLines: 3,
      getBotStatus,
    })

    // Compute Bot-Ready & Core NEXUS Specialists subset (~37-48 roles) for fast default serialization
    const coreLeadHandles = collectCoreLeadHandles(packs)
    /** @type {any[]} */
    const featuredRoles = []
    /** @type {Set<string>} */
    const featuredSeen = new Set()
    /** @type {Set<string>} */
    const featuredDivisions = new Set()

    for (const role of roles) {
      const st = getBotStatus(role)
      if (st.botReady || coreLeadHandles.has(role.handle)) {
        featuredRoles.push(role)
        featuredSeen.add(role.id)
        if (role.division) featuredDivisions.add(String(role.division).toLowerCase())
      }
    }
    if (featuredRoles.length < 37) {
      for (const div of divisions) {
        const slug = String(div?.slug || '').toLowerCase()
        if (!slug || featuredDivisions.has(slug)) continue
        const rep = roles.find(
          (r) => String(r.division || '').toLowerCase() === slug && !featuredSeen.has(r.id),
        )
        if (rep) {
          featuredRoles.push(rep)
          featuredSeen.add(rep.id)
          featuredDivisions.add(slug)
        }
      }
    }

    // Build 18-division filter buttons + `toggle-show-all` across 2 rows (<= 10 buttons per ButtonsBlock, <= 1 primary per block)
    const allFilterItems = [
      {
        slug: 'all',
        id: 'filter-div-all',
        baseLabel: zh ? `全部部门 (${totalRoles})` : `All Divisions (${totalRoles})`,
        icon: /** @type {import('@kettuai/plugin-api').ViewIcon} */ ('sparkles'),
      },
      ...divisions.map((d) => ({
        slug: String(d.slug).toLowerCase(),
        id: `filter-div-${d.slug}`,
        baseLabel: zh
          ? `${d.labelZh || d.label} (${d.count})`
          : `${d.label} (${d.count})`,
        icon: iconForDivision(d.slug),
      })),
    ]

    const activeSuffix = zh ? ' · 当前' : ' · Active'
    const toFilterAction = (/** @type {any} */ item) => {
      const isSelected = activeDivision === item.slug
      const label = isSelected
        ? `${clipText(item.baseLabel, 60 - activeSuffix.length, true)}${activeSuffix}`
        : clipText(item.baseLabel, 56, true)
      return {
        id: item.id,
        label,
        description: isSelected
          ? zh
            ? `当前已选中「${item.baseLabel}」筛选视图`
            : `Currently active division filter: ${item.baseLabel}`
          : zh
            ? `按「${item.baseLabel}」筛选专家角色目录`
            : `Filter specialist directory by ${item.baseLabel}`,
        icon: item.icon,
        ...(isSelected ? { primary: true, disabled: true } : {}),
        open:
          item.slug === 'all'
            ? { view: 'hub', ...(showAll ? { params: { division: 'all', showAll: '1' } } : {}) }
            : { view: 'hub', params: { division: item.slug } },
      }
    }

    const isShowingAllCatalog = activeDivision === 'all' && showAll
    /** @type {import('@kettuai/plugin-api').ViewAction} */
    const toggleShowAllAction = isShowingAllCatalog
      ? {
          id: 'toggle-show-all',
          label: clipText(
            zh
              ? `收起为精选/已就绪 (${featuredRoles.length})`
              : `Show Bot-Ready & Core (${featuredRoles.length})`,
            58,
            true,
          ),
          description: zh
            ? `收起完整列表，仅展示已关联/已就绪 Bot 与 NEXUS 核心专家 (${featuredRoles.length} 位)`
            : `Collapse to Bot-Ready & Core NEXUS specialists (${featuredRoles.length} roles)`,
          icon: 'sparkles',
          open: { view: 'hub', params: { division: 'all' } },
        }
      : {
          id: 'toggle-show-all',
          label: clipText(
            zh ? `展开全部专家 (${totalRoles})` : `Show All Specialists (${totalRoles})`,
            58,
            true,
          ),
          description: zh
            ? `展开表格以浏览全部 18 大部门 ${totalRoles} 位专家角色`
            : `Expand table to display all ${totalRoles} specialist roles across 18 divisions`,
          icon: 'list',
          open: { view: 'hub', params: { division: 'all', showAll: '1' } },
        }

    const allTabActions = [...allFilterItems.map(toFilterAction), toggleShowAllAction]
    const filterRow1 = allTabActions.slice(0, 10)
    const filterRow2 = allTabActions.slice(10, 22)

    // Filter specialist rows for the active division or compact featured subset
    const visibleRoles =
      activeDivision === 'all'
        ? showAll
          ? roles
          : featuredRoles
        : roles.filter((r) => String(r.division || '').toLowerCase() === activeDivision)

    const tableRows = visibleRoles.slice(0, 1000).map((role) => {
      const resolved = getBotStatus(role)
      const statusBadge = buildBotStatusBadge(resolved, role, zh)
      const botNote = resolved.botReady
        ? resolved.isExistingHostBot
          ? zh
            ? `无损复用本机管家 Bot（角色 @${role.handle}）`
            : `Reuses custom host Bot (role @${role.handle})`
          : zh
            ? '专属 Agency Bot 已就绪'
            : 'Provisioned Agency Bot'
        : settings.reuseExistingHostBots !== false && resolved.affinityCategory
          ? zh
            ? '优先复用本机同领域管家 Bot，缺失按需创建'
            : 'Reuses matching custom host Bot if present, else created on demand'
          : zh
            ? '首次派发任务时按需创建'
            : 'Created automatically on first dispatch'

      const secondaryRoleNote = zh
        ? joinParts([role.name, formatAtHandle(role.handle)])
        : joinParts([role.nameZh, formatAtHandle(role.handle)])

      return {
        id: String(role.id),
        cells: {
          specialist: {
            value: zh ? `${role.nameZh || role.name}` : `${role.name || role.nameZh}`,
            ...(secondaryRoleNote ? { note: secondaryRoleNote } : {}),
            icon: iconForDivision(role.division),
          },
          division: zh
            ? role.divisionZh || role.divisionLabel || role.division
            : role.divisionLabel || role.division,
          bot: {
            value: statusBadge.text,
            note: botNote,
            tone: statusBadge.tone,
          },
          specialty: clipText(
            zh ? role.descriptionZh || role.specialty : role.specialty || role.description,
            140,
            true,
          ),
        },
        actions: buildRoleRowActions(role, resolved, zh),
      }
    })

    // NEXUS pack buttons
    const packActions = packs.slice(0, 6).map((pack) => ({
      id: `provision-pack:${pack.slug}`,
      label: clipText(
        zh
          ? `创建/同步 ${pack.titleZh || pack.title} 包`
          : `Provision ${pack.title} Pack`,
        56,
        true,
      ),
      description: clipText(zh ? pack.summaryZh || pack.summary : pack.summary, 180, true),
      icon: /** @type {import('@kettuai/plugin-api').ViewIcon} */ ('rocket'),
    }))

    const isFilteredDivision = activeDivision !== 'all'
    const activeDivLabel = activeDivMeta
      ? zh
        ? activeDivMeta.labelZh || activeDivMeta.label
        : activeDivMeta.label
      : activeDivision

    const emptyDirectoryTitle = isFilteredDivision
      ? zh
        ? `「${activeDivLabel}」部门筛选下暂无匹配专家`
        : `No specialists matched division "${activeDivLabel}"`
      : zh
        ? '专家角色目录为空'
        : 'Specialist Catalog Is Empty'

    const emptyDirectoryDesc = isFilteredDivision
      ? zh
        ? '当前部门筛选条件没有匹配的专家角色，请执行「重置部门筛选」返回全部部门目录。'
        : 'No specialist roles matched this division filter. Use "Reset Division Filter" to return to all divisions.'
      : zh
        ? '当前未加载到专家角色数据，请执行「同步宿主现有 Bot」刷新工作区目录。'
        : 'No specialist roles are currently loaded in the catalog. Run "Sync Existing Host Bots" to refresh workspace state.'

    const directoryHeadingText = isFilteredDivision
      ? zh
        ? `专家目录 · ${activeDivLabel} (${visibleRoles.length})`
        : `Specialist Directory · ${activeDivLabel} (${visibleRoles.length})`
      : showAll
        ? zh
          ? `18 大部门完整专家目录（全部 ${visibleRoles.length} 位）`
          : `18-Division Full Specialist Directory (All ${visibleRoles.length})`
        : zh
          ? `已就绪 Bot 与核心专家精选（${visibleRoles.length} / ${totalRoles} 位）`
          : `Bot-Ready & Core Specialists (${visibleRoles.length} of ${totalRoles})`

    const hasRecordedWork = Array.isArray(recentWork) && recentWork.length > 0

    /** @type {import('@kettuai/plugin-api').PageBlock[]} */
    const blocks = [
      {
        id: 'hub-header',
        type: 'heading',
        level: 1,
        icon: 'sparkles',
        text: zh ? 'Agency 专家调度中心' : 'Agency Command Center',
        description: zh
          ? '聚合 18 大部门 284 位领域专家角色与 4 套 NEXUS 团队包，支持中英双语自动意图识别与 Kettu Bot 协同派发。'
          : '284 specialist AI roles across 18 divisions and 4 NEXUS playbooks with bilingual auto-routing and native Kettu Bot dispatch.',
        badges: [
          {
            text: clipText(modeLabel, 40, true),
            tone: settings.autoRouteMode === 'off' ? 'neutral' : 'success',
          },
          ...(sessionStateBadge ? [sessionStateBadge] : []),
          {
            text: clipText(
              zh
                ? `${snap.mappedRolesCount || 0} 角色已关联或就绪`
                : `${snap.mappedRolesCount || 0} Roles Linked/Ready`,
              40,
              true,
            ),
            tone: 'info',
          },
        ],
      },
      {
        id: 'hub-stats',
        type: 'stats',
        items: [
          {
            label: zh ? '领域专家总数' : 'Total Specialists',
            value: totalRoles,
            icon: 'sparkles',
            note: zh ? '100% 中英双语角色指令' : 'Bilingual EN + ZH personas',
          },
          {
            label: zh ? '专业部门' : 'Divisions',
            value: totalDivisions,
            icon: 'folder',
            note: zh ? `含 ${packs.length || 4} 套 NEXUS 团队包` : `${packs.length || 4} NEXUS scenario packs`,
          },
          {
            label: zh ? '已关联宿主 Bot' : 'Linked Host Bots',
            value: Number(snap.linkedHostBotsCount || 0),
            icon: 'user',
            note: zh
              ? `宿主共 ${snap.activeBotsCount || 0} 个 Bot (${snap.provisionedCount || 0} 个 @ag-*)`
              : `${snap.activeBotsCount || 0} host Bots (${snap.provisionedCount || 0} @ag-*)`,
          },
          {
            label: zh ? '累计路由 / 派发' : 'Routed & Dispatched',
            value: Number(snap.routedCount || snap.dispatchedCount || 0),
            icon: 'rocket',
            note: zh
              ? `已派发工单 ${snap.dispatchedCount || 0} 次`
              : `${snap.dispatchedCount || 0} Bot tickets dispatched`,
          },
        ],
      },
      {
        id: 'hub-routing-notice',
        type: 'notice',
        tone: sessionRouteCfg
          ? sessionRouteCfg.enabled
            ? 'success'
            : 'neutral'
          : settings.autoRouteMode === 'off'
            ? 'warning'
            : 'info',
        title: sessionRouteCfg
          ? zh
            ? `当前会话专家路由：${sessionRouteCfg.enabled ? 'ON（已开启）' : 'OFF（已关闭）'} · 全局默认：${modeLabel}（阈值 ${settings.minConfidence ?? 55}%）`
            : `Current Session Auto-Routing: ${sessionRouteCfg.enabled ? 'ON' : 'OFF'} · Global Default: ${modeLabel} (Threshold ${settings.minConfidence ?? 55}%)`
          : zh
            ? `当前自动路由模式：${modeLabel}（置信度阈值 ${settings.minConfidence ?? 55}%）`
            : `Active Routing Mode: ${modeLabel} (Threshold ${settings.minConfidence ?? 55}%)`,
        text: zh
          ? `${
              sessionRouteCfg && !sessionRouteCfg.enabled
                ? '当前会话已设为普通对话模式（仍支持 /agency 命令与 @ag-* 显式呼叫）；其他会话不受影响。'
                : '发送消息时将在 5ms 内自动匹配最佳专家并指引转交对应 Bot。'
            }${
              existingHostBots.length > 0
                ? `已自动识别宿主现有专家 Bot（${existingHandlesPreview}${existingHostBots.length > 6 ? ' 等' : ''}），优先复用且绝不覆盖其原有配置。`
                : '缺失的专家角色将在派发时按需自动创建 @ag-* 专属 Bot。'
            }`
          : `${
              sessionRouteCfg && !sessionRouteCfg.enabled
                ? 'Auto-routing is currently OFF for this session (normal chat; /agency & @ag-* still route on demand) without affecting other sessions. '
                : 'Incoming user prompts are scored in <5ms and routed to the matching specialist Bot. '
            }${
              existingHostBots.length > 0
                ? `Detected ${existingHostBots.length} existing host specialist Bot(s) (${existingHandlesPreview}${existingHostBots.length > 6 ? ', …' : ''}) — automatically linked without altering their configs.`
                : 'Unprovisioned specialists are materialized on demand as @ag-* Kettu Bots.'
            }`,
        actions: [
          {
            id: 'open-dispatch-form',
            label: zh ? '打开独立派发表单' : 'Open Dispatch Form',
            description: zh
              ? '打开独立专家任务派发表单视图'
              : 'Open the standalone specialist Bot dispatch form view',
            icon: 'rocket',
            primary: true,
            open: { view: 'dispatch-form' },
          },
          ...(sessionRouteCfg
            ? [
                /** @type {import('@kettuai/plugin-api').ViewAction} */ ({
                  id: 'toggle-session-routing',
                  label: sessionRouteCfg.enabled
                    ? zh
                      ? '关闭当前会话自动路由 (OFF)'
                      : 'Turn Session Auto-Routing OFF'
                    : zh
                      ? '开启当前会话自动路由 (ON)'
                      : 'Turn Session Auto-Routing ON',
                  description: sessionRouteCfg.enabled
                    ? zh
                      ? '仅关闭当前会话的自动专家派发，不影响其他会话'
                      : 'Disable automatic specialist routing for this session only'
                    : zh
                      ? '仅为当前会话开启自动专家派发，不影响其他会话'
                      : 'Enable automatic specialist routing for this session only',
                  icon: sessionRouteCfg.enabled ? 'lock' : 'sparkles',
                }),
              ]
            : []),
          {
            id: 'open-pane',
            label: zh ? '打开侧边栏专家目录' : 'Open Specialists Side Panel',
            description: zh
              ? '在会话侧边面板按 18 大部门浏览全部 284 位专家'
              : 'Browse all 284 specialists grouped by 18 divisions in the side panel',
            icon: 'list',
            open: { view: 'catalog-pane' },
          },
        ],
      },
      {
        id: 'hub-packs-heading',
        type: 'heading',
        level: 2,
        icon: 'rocket',
        text: zh ? '快捷部署与 NEXUS 实战团队包' : 'Quick Setup & NEXUS Team Packs',
        description: zh
          ? '一键扫描并关联本机已有的管家 Bot，或按业务场景批量部署 NEXUS 核心专家团队包。'
          : 'One-click scan and link matching custom Bots on this host, or materialize core NEXUS specialist squads.',
      },
      {
        id: 'hub-setup-buttons',
        type: 'buttons',
        actions: [
          {
            id: 'sync-host-bots',
            label: zh ? '同步宿主现有 Bot' : 'Sync Existing Host Bots',
            description: zh
              ? '扫描本机已有的同领域管家 Bot 并自动建立角色关联（只读无损复用）'
              : 'Scan custom Bots configured on this host and refresh non-destructive role links',
            icon: 'reload',
            primary: true,
          },
          ...packActions,
        ].slice(0, 12),
      },
      {
        id: 'hub-director-disclosure',
        type: 'disclosure',
        open: false,
        icon: 'user',
        title: zh
          ? '可选高级功能：外部渠道总调度官 Bot (@ag-director)'
          : 'Optional: External Channel Switchboard Bot (@ag-director)',
        note: snap.dedicatedDirectorBot
          ? zh
            ? '已创建 @ag-director'
            : '@ag-director active'
          : zh
            ? '按需可选'
            : 'Optional',
        blocks: [
          {
            id: 'hub-director-note',
            type: 'text',
            muted: true,
            text: zh
              ? '桌面端普通会话已通过底部状态栏「专家路由 ON/OFF」开关实现无感自动识别与派发，日常对话无需创建总调度官。仅当你需要在飞书、Telegram、Webhook 或定时 Routine 等外部渠道配置统一单入口 Bot（自动调用 route_task 分诊并通过 handoff_to_bot 跨项目协同多专家）时，按需创建 @ag-director。'
              : 'Desktop chats already auto-route via the bottom statusbar ON/OFF toggle without needing a director Bot. Only create @ag-director if you want a single unified Bot entry point for external channels (Feishu, Telegram, Webhooks, or Routines) to triage tasks via route_task and orchestrate multi-specialist Bot handoffs across projects.',
          },
          {
            id: 'hub-director-buttons',
            type: 'buttons',
            actions: [
              {
                id: 'create-director',
                label: zh
                  ? '创建 / 同步 @ag-director 总调度官'
                  : 'Create / Sync @ag-director Bot',
                description: snap.dedicatedDirectorBot
                  ? zh
                    ? '专属总调度官 @ag-director 已创建，点击校验并同步最新指令与跨项目权限配置'
                    : 'Dedicated @ag-director Bot is provisioned; click to verify and sync its latest configuration'
                  : zh
                    ? '按需创建 @ag-director 外部渠道总调度官 Bot，统一编排跨项目多专家协作'
                    : 'Create @ag-director switchboard Bot for external channels and cross-project orchestration',
                icon: 'user',
                primary: true,
              },
            ],
          },
        ],
      },
      {
        id: 'hub-dispatch-form',
        type: 'form',
        title: zh ? '意图路由测试与一键派发任务' : 'Test Router & 1-Click Bot Dispatch',
        fields: dispatchFields,
        submit: {
          id: 'dispatch-task',
          label: zh ? '立即路由并派发给专家 Bot' : 'Route & Dispatch to Specialist Bot',
          icon: 'rocket',
          primary: true,
        },
      },
      {
        id: 'hub-ledger-heading',
        type: 'heading',
        level: 2,
        icon: 'clock',
        text: zh ? '最近派发记录与 Bot 工作台账' : 'Recent Dispatches & Bot Work Ledger',
        description: zh
          ? '实时汇总通过插件派发的任务与宿主专家 Bot 的最新执行状态（read_bot_work）。'
          : 'Live work ledger combining plugin dispatches with Kettu read_bot_work status across active specialist Bots.',
      },
      ...(hasRecordedWork
        ? [
            /** @type {import('@kettuai/plugin-api').TableBlock} */ ({
              id: 'hub-work-ledger',
              type: 'table',
              columns: [
                { key: 'job', label: zh ? '任务标题' : 'Job Title' },
                { key: 'bot', label: 'Bot' },
                { key: 'status', label: zh ? '执行状态' : 'Status' },
                { key: 'summary', label: zh ? '最新进展 / 摘要' : 'Summary / Latest Reply' },
              ],
              rows: recentWork.slice(0, 30).map((item, idx) => {
                const rawStatus = item.status || 'running'
                const workBotHandle = formatAtHandle(item.botHandle || item.botName || 'bot')
                const workRoleNote = zh
                  ? String(item.roleNameZh || item.roleName || '').trim()
                  : String(item.roleName || item.roleNameZh || '').trim()
                const targetName = workRoleNote || workBotHandle

                return {
                  id: clipText(String(item.id || item.requestId || `work-${idx}`), 120, true),
                  cells: {
                    job: {
                      value: clipText(item.title || (zh ? '专家任务' : 'Specialist Task'), 100, true),
                      ...(item.projectName ? { note: String(item.projectName) } : {}),
                      icon: 'rocket',
                    },
                    bot: {
                      value: workBotHandle,
                      ...(workRoleNote ? { note: workRoleNote } : {}),
                    },
                    status: {
                      value: formatWorkStatusLabel(rawStatus, zh),
                      tone: toneForWorkStatus(rawStatus),
                    },
                    summary: clipText(
                      item.summary || (zh ? '正在独立 Bot 会话中执行…' : 'Executing in isolated Bot session…'),
                      160,
                      true,
                    ),
                  },
                  ...(item.roleId
                    ? {
                        actions: [
                          {
                            id: 'view-work-role',
                            label: zh ? '查看专家角色详情' : 'View Specialist Profile',
                            description: clipText(
                              zh
                                ? `查看「${targetName}」的完整专家角色详情与工作记录`
                                : `View specialist profile and work history for ${targetName}`,
                              190,
                              true,
                            ),
                            icon: /** @type {import('@kettuai/plugin-api').ViewIcon} */ ('info'),
                            open: { view: 'role-detail', params: { role: String(item.roleId) } },
                          },
                        ],
                      }
                    : {}),
                }
              }),
            }),
          ]
        : [
            /** @type {import('@kettuai/plugin-api').EmptyBlock} */ ({
              id: 'hub-work-empty',
              type: 'empty',
              icon: 'rocket',
              title: zh ? '暂无派发记录' : 'No Bot Dispatches Yet',
              description: zh
                ? '在任意会话发送需求消息即可自动路由，也可通过「意图路由测试与一键派发任务」表单或「打开独立派发表单」按钮指派首位专家 Bot。'
                : 'Send a task in any chat session for automatic routing, or use the "Test Router & 1-Click Bot Dispatch" form or "Open Dispatch Form" action to assign your first specialist Bot.',
              actions: [
                {
                  id: 'open-dispatch-empty',
                  label: zh ? '打开独立派发表单' : 'Open Dispatch Form',
                  description: zh
                    ? '打开独立专家任务派发表单指派任务'
                    : 'Open the standalone specialist dispatch form to assign a task',
                  icon: 'rocket',
                  primary: true,
                  open: { view: 'dispatch-form' },
                },
              ],
            }),
          ]),
      {
        id: 'hub-directory-heading',
        type: 'heading',
        level: 2,
        icon: 'list',
        text: directoryHeadingText,
        description: zh
          ? '使用 18 大部门筛选标签按领域过滤，或点击「展开全部专家」查看完整 284 位目录；选择任意专家行可查看 ROLE.md 指令、创建/同步 Bot 或派发任务。'
          : 'Use the 18 division filter tabs to narrow by domain or click "Show All Specialists" for all 284 roles; select any specialist row to inspect ROLE.md, create/sync its Bot, or dispatch work.',
      },
      {
        id: 'hub-division-tabs-1',
        type: 'buttons',
        actions: filterRow1,
      },
      ...(filterRow2.length > 0
        ? [
            /** @type {import('@kettuai/plugin-api').ButtonsBlock} */ ({
              id: 'hub-division-tabs-2',
              type: 'buttons',
              actions: filterRow2,
            }),
          ]
        : []),
      ...(tableRows.length > 0
        ? [
            /** @type {import('@kettuai/plugin-api').TableBlock} */ ({
              id: 'hub-specialists-table',
              type: 'table',
              columns: [
                { key: 'specialist', label: zh ? '专家角色' : 'Specialist' },
                { key: 'division', label: zh ? '所属部门' : 'Division' },
                { key: 'bot', label: zh ? '关联 Kettu Bot 状态' : 'Kettu Bot Status' },
                { key: 'specialty', label: zh ? '核心专长' : 'Core Specialty' },
              ],
              rows: tableRows,
              empty: {
                title: emptyDirectoryTitle,
                description: emptyDirectoryDesc,
              },
            }),
          ]
        : [
            /** @type {import('@kettuai/plugin-api').EmptyBlock} */ ({
              id: 'hub-specialists-empty',
              type: 'empty',
              icon: 'search',
              title: emptyDirectoryTitle,
              description: emptyDirectoryDesc,
              actions: isFilteredDivision
                ? [
                    {
                      id: 'reset-division-filter',
                      label: zh ? '重置部门筛选' : 'Reset Division Filter',
                      description: zh
                        ? '清除当前部门筛选条件并返回全部专家目录'
                        : 'Clear the current division filter and return to all divisions',
                      icon: 'reload',
                      primary: true,
                      open: { view: 'hub', params: { division: 'all' } },
                    },
                  ]
                : [
                    {
                      id: 'sync-host-bots',
                      label: zh ? '同步宿主现有 Bot' : 'Sync Existing Host Bots',
                      description: zh
                        ? '重新扫描宿主现有专家 Bot 并刷新工作区目录'
                        : 'Rescan existing host Bots and refresh workspace state',
                      icon: 'reload',
                      primary: true,
                    },
                  ],
            }),
          ]),
    ]

    return {
      scope,
      ...(hasRecordedWork ? { refreshSeconds: 30 } : {}),
      blocks,
    }
  }

  /**
   * `catalog-pane` (`kind: "list"`, `pane: true`): Session Side-Panel Specialist Browser
   * @param {import('@kettuai/plugin-api').ViewRequest} req
   * @returns {import('@kettuai/plugin-api').ListViewData}
   */
  function renderCatalogPaneView(req) {
    const zh = isZhLocale(req?.locale)
    const meta = getMeta() || { divisions: [] }
    const roles = getRoles() || []
    const settings = getSettings() || {}
    const getBotStatus = createBotStatusMemo(botManager, settings)
    const snap = botManager.getStateSnapshot()

    const divisions = Array.isArray(meta.divisions) ? meta.divisions : []
    const rawDiv =
      typeof req?.params?.division === 'string' ? req.params.division.trim().toLowerCase() : ''
    const filterDiv = rawDiv && rawDiv !== 'all' ? rawDiv : null
    const filterDivMeta = filterDiv
      ? divisions.find((d) => String(d.slug).toLowerCase() === filterDiv) || null
      : null

    const activeDivisions = filterDiv
      ? divisions.filter((d) => String(d.slug).toLowerCase() === filterDiv)
      : divisions
    const groups = activeDivisions.slice(0, 18).map((div) => {
      const primaryLabel = String(
        (zh ? div.labelZh || div.label : div.label || div.labelZh) || div.slug || '',
      ).trim()
      const secondaryLabel = String((zh ? div.label : div.labelZh) || '').trim()
      const bilingualDiv =
        secondaryLabel && secondaryLabel !== primaryLabel
          ? joinParts([primaryLabel, secondaryLabel])
          : primaryLabel
      return {
        id: String(div.slug),
        title: clipText(`${div.emoji ? `${div.emoji} ` : ''}${bilingualDiv}`, 110, true),
        end: String(div.count),
      }
    })

    const visibleRoles = filterDiv
      ? roles.filter((r) => String(r.division || '').toLowerCase() === filterDiv)
      : roles
    const rows = visibleRoles.map((role) => {
      const resolved = getBotStatus(role)
      /** @type {import('@kettuai/plugin-api').ViewBadge[]} */
      const badges = [buildBotStatusBadge(resolved, role, zh)]

      return {
        id: String(role.id),
        group: String(role.division),
        icon: iconForDivision(role.division),
        title: formatRoleTitle(role, zh, 160),
        subtitle: formatRoleSummary(role, zh, 240),
        badges,
        ...(role.subdivision ? { end: clipText(role.subdivision, 36, true) } : {}),
        actions: buildRoleRowActions(role, resolved, zh),
      }
    })

    const filterLabel = filterDivMeta
      ? zh
        ? filterDivMeta.labelZh || filterDivMeta.label
        : filterDivMeta.label
      : filterDiv || ''

    const emptyState = filterDiv
      ? {
          title: zh ? `「${filterLabel}」部门筛选下暂无匹配专家` : `No specialists in "${filterLabel}"`,
          description: zh
            ? '当前部门筛选条件无匹配结果，请执行「重置部门筛选」返回全部 18 大部门目录。'
            : 'No specialist roles matched this division filter. Use "Reset Division Filter" to view all 18 divisions.',
        }
      : {
          title: zh ? '专家角色目录为空' : 'Specialist Catalog Is Empty',
          description: zh
            ? '当前未加载到任何专家角色数据，可执行「同步宿主现有 Bot」刷新目录状态。'
            : 'No specialist roles are currently loaded in the catalog. Use "Sync Existing Host Bots" to refresh.',
        }

    const isFilteredEmpty = Boolean(filterDiv && rows.length === 0)
    /** @type {import('@kettuai/plugin-api').ViewAction[]} */
    const footerActions = [
      ...(filterDiv
        ? [
            /** @type {import('@kettuai/plugin-api').ViewAction} */ ({
              id: 'reset-division-filter',
              label: zh ? '重置部门筛选' : 'Reset Division Filter',
              description: zh
                ? '清除当前部门筛选并显示全部 284 位专家角色'
                : 'Clear division filter and show all 284 specialist roles',
              icon: 'reload',
              ...(isFilteredEmpty ? { primary: true } : {}),
              open: { view: 'catalog-pane', params: { division: 'all' } },
            }),
          ]
        : []),
      {
        id: 'open-hub',
        label: zh ? '打开专家调度中心' : 'Open Agency Hub',
        icon: 'sparkles',
        ...(!isFilteredEmpty ? { primary: true } : {}),
        open: { view: 'hub' },
      },
      {
        id: 'open-dispatch-form',
        label: zh ? '打开独立派发表单' : 'Open Dispatch Form',
        icon: 'rocket',
        open: { view: 'dispatch-form' },
      },
      {
        id: 'sync-host-bots',
        label: zh ? '同步宿主现有 Bot' : 'Sync Existing Host Bots',
        icon: 'reload',
      },
    ]

    const scope = [
      zh ? `${rows.length} 位专家` : `${rows.length} Specialists`,
      zh ? `${snap.linkedHostBotsCount || 0} 个已关联 Bot` : `${snap.linkedHostBotsCount || 0} Linked Bots`,
      ...(req?.context?.project?.projectName ? [req.context.project.projectName] : []),
    ]

    return {
      scope,
      groups,
      rows,
      empty: emptyState,
      actions: footerActions,
    }
  }

  /**
   * `role-detail` (`kind: "detail"`): Full Specialist Profile & ROLE.md Viewer
   * @param {import('@kettuai/plugin-api').ViewRequest} req
   * @returns {Promise<import('@kettuai/plugin-api').DetailViewData>}
   */
  async function renderRoleDetailView(req) {
    const zh = isZhLocale(req?.locale)
    const roles = getRoles() || []
    const settings = getSettings() || {}
    const requestedRef = typeof req?.params?.role === 'string' ? req.params.role.trim() : ''

    const isDirectorLookup =
      Boolean(requestedRef) &&
      typeof botManager?.isDirectorRoleRef === 'function' &&
      botManager.isDirectorRoleRef(requestedRef)
    const directorProfile =
      isDirectorLookup && typeof botManager.getDirectorRoleProfile === 'function'
        ? botManager.getDirectorRoleProfile()
        : null

    const role =
      directorProfile?.role ||
      (requestedRef && typeof router?.resolveRole === 'function'
        ? router.resolveRole(requestedRef, roles)
        : null) ||
      (requestedRef ? roles.find((r) => r.id === requestedRef || r.handle === requestedRef) : roles[0]) ||
      null

    if (!role) {
      return {
        icon: 'alert',
        title: zh ? '未找到该专家角色' : 'Specialist Role Not Found',
        subtitle: requestedRef || (zh ? '未指定角色 ID' : 'No role parameter provided'),
        badges: [{ text: zh ? '未找到角色' : 'Not Found', tone: 'warning' }],
        body: zh
          ? '无法在 284 位专家目录中找到所请求的角色，请执行「返回专家目录」重新选择。'
          : 'The requested specialist identifier was not found in the 284-role catalog. Use "Back to Catalog" to select a specialist.',
        actions: [
          {
            id: 'back-pane',
            label: zh ? '返回专家目录' : 'Back to Catalog',
            icon: 'list',
            primary: true,
            open: { view: 'catalog-pane' },
          },
        ],
      }
    }

    const resolved = directorProfile
      ? directorProfile.botStatus
      : resolveRoleBotStatus(botManager, role, settings)
    const recentWork = await botManager.getRecentWork(12)
    const matchingWork = recentWork.filter(
      (w) =>
        w.roleId === role.id ||
        (resolved.botId && w.botId === resolved.botId) ||
        formatAtHandle(w.botHandle) === resolved.targetHandle,
    )

    const workSummary =
      matchingWork.length > 0
        ? matchingWork
            .slice(0, 3)
            .map((w) => {
              const localizedStatus = formatWorkStatusLabel(w.status || 'running', zh)
              const titleText = clipText(w.title || (zh ? '专家任务' : 'Specialist Task'), 80, true)
              return `[${localizedStatus}] ${titleText}`
            })
            .join('\n')
        : zh
          ? '当前暂无进行中或近期派发记录（可通过「派发任务给该专家」操作发起指派）'
          : 'No active or recent work items recorded (use "Dispatch Task" to assign work)'

    const keywordsText = Array.isArray(role.keywords)
      ? role.keywords.slice(0, 24).join(', ')
      : ''

    const botStatusText = resolved.botReady
      ? resolved.isExistingHostBot
        ? zh
          ? `已关联宿主现有专家 Bot ${resolved.targetHandle} (id=${resolved.botId})`
          : `Linked to existing host Bot ${resolved.targetHandle} (id=${resolved.botId})`
        : zh
          ? `已就绪专属 Agency Bot ${resolved.targetHandle} (id=${resolved.botId})`
          : `Ready Agency Bot ${resolved.targetHandle} (id=${resolved.botId})`
      : zh
        ? `按需创建（@${role.handle} 将在首次派发任务或执行「创建/同步专家 Bot」操作时自动创建）`
        : `On-demand (@${role.handle} will be created on first dispatch or via the "Create / Sync Bot" action)`

    const rawMarkdown = directorProfile
      ? String(directorProfile.roleMarkdown || '')
      : String(getRoleMarkdown(role.id) || '')
    const body = clipText(
      rawMarkdown ||
        `# ${formatRoleTitle(role, zh)}\n\n${formatRoleSummary(role, zh, 500)}`,
      19800,
      false,
    )

    const divBadgeText = clipText(
      zh ? role.divisionZh || role.divisionLabel || role.division : role.divisionLabel || role.division,
      40,
      true,
    )
    const botBadge = buildBotStatusBadge(resolved, role, zh)
    const roleDisplayName = zh
      ? String(role.nameZh || role.name).trim()
      : String(role.name || role.nameZh).trim()

    return {
      scope: [
        zh ? role.divisionZh || role.divisionLabel : role.divisionLabel || role.division,
        formatAtHandle(role.handle),
      ],
      icon: iconForDivision(role.division),
      title: formatRoleTitle(role, zh, 180),
      subtitle: formatRoleSummary(role, zh, 280),
      badges: [{ text: divBadgeText, tone: 'neutral' }, botBadge],
      fields: [
        {
          label: zh ? '专属角色标识' : 'Agency Handle',
          value: fieldVal(formatAtHandle(role.handle)),
          mono: true,
        },
        {
          label: zh ? '所属部门' : 'Division',
          value: fieldVal(
            joinParts([
              zh ? role.divisionZh || role.divisionLabel : role.divisionLabel || role.division,
              role.subdivision || '',
            ]),
          ),
        },
        { label: zh ? '当前 Bot 状态' : 'Kettu Bot Status', value: fieldVal(botStatusText) },
        ...(resolved.botReady && resolved.isExistingHostBot
          ? [
              {
                label: zh ? '已关联管家 Bot' : 'Linked Custom Bot',
                value: fieldVal(resolved.targetHandle),
                mono: true,
              },
            ]
          : []),
        {
          label: zh ? '核心专长' : 'Specialty',
          value: fieldVal(
            zh
              ? role.descriptionZh || role.specialty || formatRoleSummary(role, zh)
              : role.specialty || formatRoleSummary(role, zh),
          ),
        },
        ...(role.whenToUse
          ? [{ label: zh ? '适用场景' : 'When to Use', value: fieldVal(role.whenToUse) }]
          : []),
        {
          label: zh ? '头像预设 / 配色' : 'Bot Avatar',
          value: fieldVal(`${role.avatarPreset || 'fox'} / ${role.avatarPalette || 'indigo'}`),
          mono: true,
        },
        {
          label: zh ? '双语触发关键词' : 'Bilingual Triggers',
          value: fieldVal(keywordsText),
        },
        {
          label: zh ? '近期工作状态' : 'Recent Bot Work',
          value: fieldVal(workSummary),
        },
      ],
      body,
      actions: [
        {
          id: 'open-dispatch',
          label: zh ? '派发任务给该专家' : 'Dispatch Task',
          description: clipText(
            zh
              ? `打开派发表单向「${roleDisplayName}」(${resolved.targetHandle}) 指派任务`
              : `Open dispatch form targeting ${roleDisplayName} (${resolved.targetHandle})`,
            190,
            true,
          ),
          icon: 'rocket',
          primary: true,
          open: { view: 'dispatch-form', params: { role: String(role.id) } },
        },
        {
          id: 'provision-role',
          label: zh ? '创建/同步专家 Bot' : 'Create / Sync Bot',
          description: clipText(
            resolved.botReady
              ? zh
                ? `校验并同步「${roleDisplayName}」关联的专家 Bot (${resolved.targetHandle})`
                : `Verify and sync linked Bot (${resolved.targetHandle}) for ${roleDisplayName}`
              : zh
                ? `立即为「${roleDisplayName}」创建专属 Kettu Bot (@${role.handle})`
                : `Provision dedicated Kettu Bot (@${role.handle}) for ${roleDisplayName}`,
            190,
            true,
          ),
          icon: 'plus',
        },
        {
          id: 'compose-mention',
          label: clipText(
            zh
              ? `新建会话并提及 ${resolved.targetHandle}`
              : `New Session with ${resolved.targetHandle}`,
            58,
            true,
          ),
          description: clipText(
            zh
              ? `打开新会话并在输入框填入 ${resolved.targetHandle}`
              : `Open New Session composer prefilled with ${resolved.targetHandle}`,
            190,
            true,
          ),
          icon: 'comment',
        },
        {
          id: 'back-hub',
          label: zh ? '返回所属部门目录' : 'Back to Division',
          description: clipText(
            zh
              ? `返回专家调度中心查看该部门其他角色`
              : `Return to Agency Command Center filtered to this division`,
            190,
            true,
          ),
          icon: 'sparkles',
          open: { view: 'hub', params: { division: String(role.division) } },
        },
      ],
    }
  }

  /**
   * `dispatch-form` (`kind: "form"`): Prefilled Specialist Dispatch Form
   * @param {import('@kettuai/plugin-api').ViewRequest} req
   * @returns {import('@kettuai/plugin-api').FormViewData}
   */
  function renderDispatchFormView(req) {
    const zh = isZhLocale(req?.locale)
    const meta = getMeta() || { divisions: [], packs: [] }
    const roles = getRoles() || []
    const settings = getSettings() || {}
    const getBotStatus = createBotStatusMemo(botManager, settings)
    const prefillText = readPrefillText(req?.params)
    const explicitRole = typeof req?.params?.role === 'string' ? req.params.role.trim() : ''

    const { fields, choiceState } = buildDispatchFormFields({
      roles,
      meta,
      settings,
      zh,
      prefillText,
      explicitRoleId: explicitRole,
      taskLines: 6,
      getBotStatus,
    })

    const matchedRole =
      choiceState.selectedValue !== 'auto'
        ? roles.find((r) => r.id === choiceState.selectedValue) || null
        : null
    const scope = [
      ...(matchedRole
        ? [
            clipText(
              zh
                ? `已预选: ${matchedRole.nameZh || matchedRole.name}`
                : `Preselected: ${matchedRole.name}`,
              75,
              true,
            ),
          ]
        : [zh ? '自动匹配最佳专家角色' : 'Auto-Match Best Specialist']),
      ...(req?.context?.project?.projectName ? [req.context.project.projectName] : []),
    ]

    return {
      scope,
      fields,
      submit: {
        id: 'dispatch-submit',
        label: zh ? '立即路由并派发给专家 Bot' : 'Route & Dispatch to Specialist Bot',
        icon: 'rocket',
        primary: true,
      },
      actions: [
        {
          id: 'open-pane',
          label: zh ? '打开侧边栏专家目录' : 'Open Specialists Side Panel',
          icon: 'list',
          open: { view: 'catalog-pane' },
        },
        {
          id: 'open-hub',
          label: zh ? '打开专家调度中心' : 'Open Agency Hub',
          icon: 'sparkles',
          open: { view: 'hub' },
        },
      ],
    }
  }

  /**
   * `plugin-status` (`kind: "actions"`, `page: true`): Marketplace Plugin Page Card
   * @param {import('@kettuai/plugin-api').ViewRequest} req
   * @returns {import('@kettuai/plugin-api').ActionsViewData}
   */
  function renderPluginStatusView(req) {
    const zh = isZhLocale(req?.locale)
    const settings = getSettings() || {}
    const snap = botManager.getStateSnapshot()
    const modeLabel = formatRouteModeLabel(settings.autoRouteMode, zh)
    const minConf = settings.minConfidence ?? 55

    const rawText = zh
      ? [
          `已就绪 18 大部门 · 284 位专家 · 4 套团队包（当前模式：${modeLabel} · 阈值 ${minConf}%｜已关联现有 Bot：${snap.linkedHostBotsCount || 0} 个｜已派发：${snap.dispatchedCount || 0} 次）。`,
          '快速上手：① 会话底部「专家路由 ON/OFF」一键控制当前对话自动派发（优先无损复用你本机已有的管家 Bot，缺失按需创建 @ag-*）；' +
            '② 点击底部「专家目录」或左侧「专家团队」浏览 284 位专家；③ 输入 /agency、/agency-team 或 @ag-* 随时手动指派。',
        ].join('\n')
      : [
          `284 specialists · 18 divisions · 4 NEXUS packs (Mode: ${modeLabel} · ${minConf}% | Linked Bots: ${snap.linkedHostBotsCount || 0} | Dispatched: ${snap.dispatchedCount || 0}).`,
          "Quick Guide: (1) Click 'Agency Router · ON/OFF' in the session statusbar to toggle auto-dispatch for that chat " +
            '(non-destructively reuses matching custom Bots on your host or creates @ag-* on demand); ' +
            "(2) Click 'Specialists' in the statusbar or 'Agency' in the sidebar to browse 284 roles; " +
            '(3) Type /agency, /agency-team, or @ag-* anytime.',
        ].join('\n')

    const text = clipText(rawText, 480, false)

    return {
      text,
      actions: [
        {
          id: 'open-hub',
          label: zh ? '打开 Agency 专家调度中心' : 'Open Agency Command Center',
          icon: 'sparkles',
          primary: true,
          open: { view: 'hub' },
        },
        {
          id: 'open-pane',
          label: zh ? '打开侧边栏专家目录' : 'Open Specialists Side Panel',
          icon: 'list',
          open: { view: 'catalog-pane' },
        },
        {
          id: 'sync-host-bots',
          label: zh ? '同步宿主现有 Bot' : 'Sync Existing Host Bots',
          icon: 'reload',
        },
        {
          id: 'provision-pack:startup-mvp',
          label: zh ? '创建/同步初创产品 MVP 团队包' : 'Provision Startup MVP Team Pack',
          icon: 'rocket',
        },
        {
          id: 'create-director',
          label: zh
            ? '可选：创建 @ag-director 外部总入口'
            : 'Optional: Create @ag-director Switchboard',
          icon: 'user',
        },
      ],
    }
  }

  /**
   * `tool-card` (`kind: "detail"`): Inline Thread Card for `route_task`, `provision_bot`, `dispatch_bot`
   * @param {import('@kettuai/plugin-api').ViewRequest} req
   * @returns {import('@kettuai/plugin-api').DetailViewData}
   */
  function renderToolCardView(req) {
    const zh = isZhLocale(req?.locale)
    const tool = req?.subject?.tool
    if (!tool) {
      return {
        icon: 'rocket',
        title: zh ? 'Agency 专家路由调度' : 'Agency Specialist Dispatch',
        subtitle: zh ? '工具调用状态卡片' : 'Inline tool execution card',
        badges: [{ text: zh ? '卡片已就绪' : 'Card Ready', tone: 'info' }],
        fields: [
          {
            label: zh ? '支持工具' : 'Supported Tools',
            value: 'route_task, provision_bot, dispatch_bot',
            mono: true,
          },
        ],
        body: zh
          ? '当会话智能体调用 Agency 路由、Bot 创建或派发工具时，此处实时展示匹配的专家与目标 Kettu Bot 状态。'
          : 'Displays live specialist matching, Bot provisioning, and handoff status inside conversation threads.',
      }
    }

    const roles = getRoles() || []
    const settings = getSettings() || {}
    const name = String(tool.name || 'route_task')
    const rawStatus = String(tool.status || 'completed')
    const input = tool.input && typeof tool.input === 'object' ? tool.input : {}

    /** @type {any} */
    let parsedOut = null
    if (typeof tool.output === 'string' && tool.output.trim().startsWith('{')) {
      try {
        parsedOut = JSON.parse(tool.output)
      } catch {
        parsedOut = null
      }
    }

    const toolTitles = zh
      ? {
          route_task: '专家意图路由分析',
          provision_bot: '专家 Bot 就绪配置',
          dispatch_bot: '任务派发至专家 Bot',
        }
      : {
          route_task: 'Specialist Task Routing',
          provision_bot: 'Specialist Bot Provisioning',
          dispatch_bot: 'Specialist Bot Dispatch',
        }

    const cardTitle =
      toolTitles[/** @type {keyof typeof toolTitles} */ (name)] ||
      joinParts(['Agency', name])

    const candidateRoleRef = String(
      parsedOut?.roleId ||
        parsedOut?.primary?.roleId ||
        (typeof input.role === 'string' ? input.role : '') ||
        parsedOut?.primary?.handle ||
        '',
    ).trim()

    const resolvedRole =
      (candidateRoleRef && typeof router?.resolveRole === 'function'
        ? router.resolveRole(candidateRoleRef, roles)
        : null) ||
      (candidateRoleRef
        ? roles.find(
            (r) =>
              r.id === candidateRoleRef ||
              r.handle === candidateRoleRef.replace(/^@+/, ''),
          ) || null
        : null)

    const resolvedRoleId = resolvedRole ? String(resolvedRole.id) : null
    const liveRoleBotStatus = resolvedRole
      ? resolveRoleBotStatus(botManager, resolvedRole, settings)
      : null

    const rawTargetHandle =
      parsedOut?.handle ||
      parsedOut?.primary?.targetBotHandle ||
      parsedOut?.primary?.handle ||
      liveRoleBotStatus?.targetHandle ||
      (typeof input.role === 'string' && input.role.trim() ? formatAtHandle(input.role) : null)

    const targetHandle = rawTargetHandle ? formatAtHandle(rawTargetHandle) : null

    const roleDisplay =
      (zh
        ? parsedOut?.roleNameZh || parsedOut?.primary?.nameZh || resolvedRole?.nameZh
        : parsedOut?.roleName || parsedOut?.primary?.name || resolvedRole?.name) ||
      parsedOut?.roleName ||
      parsedOut?.primary?.name ||
      resolvedRole?.name ||
      (typeof input.role === 'string' && input.role.trim() ? input.role.trim() : null)

    // Explicit bilingual status badge for target Bot (never bare @handle)
    /** @type {import('@kettuai/plugin-api').ViewBadge | null} */
    let botBadge = null
    if (targetHandle) {
      const outputSaysReady = Boolean(
        parsedOut?.botId ||
          parsedOut?.created ||
          parsedOut?.createdBot ||
          parsedOut?.reused ||
          parsedOut?.reusedHostBot ||
          parsedOut?.botReady ||
          parsedOut?.primary?.botReady,
      )
      if (outputSaysReady) {
        const isExistingHost = Boolean(
          parsedOut?.isExistingHostBot ??
            parsedOut?.reusedHostBot ??
            parsedOut?.primary?.isExistingHostBot ??
            !targetHandle.toLowerCase().startsWith('@ag-'),
        )
        botBadge = buildBotStatusBadge(
          {
            botReady: true,
            isExistingHostBot: isExistingHost,
            handle: targetHandle,
            targetHandle,
          },
          resolvedRole || { handle: targetHandle.replace(/^@+/, '') },
          zh,
        )
      } else if (liveRoleBotStatus && resolvedRole) {
        botBadge = buildBotStatusBadge(liveRoleBotStatus, resolvedRole, zh)
      } else {
        const directStatus = resolveRoleBotStatus(botManager, targetHandle, settings)
        botBadge = buildBotStatusBadge(
          directStatus,
          { handle: targetHandle.replace(/^@+/, '') },
          zh,
        )
      }
    }

    /** @type {{ label: string, value: string, mono?: boolean }[]} */
    const fields = []
    if (roleDisplay) {
      fields.push({ label: zh ? '匹配专家' : 'Specialist', value: fieldVal(roleDisplay) })
    }
    if (targetHandle) {
      fields.push({
        label: zh ? '目标 Bot 状态' : 'Target Bot',
        value: fieldVal(botBadge ? botBadge.text : targetHandle),
        mono: true,
      })
    }
    if (typeof input.task === 'string' && input.task.trim()) {
      fields.push({
        label: zh ? '任务内容' : 'Task',
        value: fieldVal(clipText(input.task, 320, true)),
      })
    }
    if (parsedOut?.confidence !== undefined && parsedOut?.confidence !== null) {
      fields.push({ label: zh ? '匹配置信度' : 'Confidence', value: `${parsedOut.confidence}%` })
    }
    if (parsedOut?.requestId || parsedOut?.botSessionId) {
      fields.push({
        label: zh ? '工单 / 会话' : 'Work Ticket',
        value: fieldVal(joinParts([parsedOut.requestId, parsedOut.botSessionId])),
        mono: true,
      })
    }
    if (fields.length === 0) {
      fields.push({ label: zh ? '工具名称' : 'Tool', value: fieldVal(name), mono: true })
    }

    let bodyText = ''
    if (parsedOut?.nextStep) {
      bodyText = String(parsedOut.nextStep)
    } else if (parsedOut?.summary) {
      bodyText = String(parsedOut.summary)
    } else if (typeof tool.output === 'string' && tool.output.trim()) {
      bodyText = clipText(tool.output, 4000, false)
    }

    const subtitleText = joinParts([roleDisplay, targetHandle])
    const taskPrefill = typeof input.task === 'string' ? input.task.trim() : ''

    /** @type {import('@kettuai/plugin-api').ViewAction[] | undefined} */
    const contextualActions = resolvedRoleId
      ? [
          {
            id: 'view-role',
            label: zh ? '查看角色详情' : 'View Profile',
            description: clipText(
              zh
                ? `查看「${roleDisplay || resolvedRoleId}」的完整 ROLE.md 指令与 Bot 状态`
                : `Inspect full ROLE.md profile and Bot status for ${roleDisplay || resolvedRoleId}`,
              190,
              true,
            ),
            icon: 'info',
            open: { view: 'role-detail', params: { role: resolvedRoleId } },
          },
          {
            id: 'open-dispatch',
            label: zh ? '派发任务' : 'Dispatch Task',
            description: clipText(
              zh
                ? `打开派发表单向「${roleDisplay || resolvedRoleId}」指派任务`
                : `Open dispatch form targeting ${roleDisplay || resolvedRoleId}`,
              190,
              true,
            ),
            icon: 'rocket',
            primary: true,
            open: {
              view: 'dispatch-form',
              params: buildDispatchParams(taskPrefill, resolvedRoleId),
            },
          },
        ]
      : undefined

    return {
      icon: name === 'provision_bot' ? 'plus' : name === 'route_task' ? 'sparkles' : 'rocket',
      title: cardTitle,
      ...(subtitleText ? { subtitle: clipText(subtitleText, 200, true) } : {}),
      badges: [
        {
          text: clipText(formatWorkStatusLabel(rawStatus, zh), 40, true),
          tone: toneForWorkStatus(rawStatus),
        },
        ...(botBadge ? [botBadge] : []),
      ],
      fields,
      ...(bodyText ? { body: bodyText } : {}),
      ...(contextualActions ? { actions: contextualActions } : {}),
    }
  }

  /**
   * Main `view.data` dispatcher for all 6 declared views.
   * @param {import('@kettuai/plugin-api').ViewRequest} req
   */
  async function renderView(req) {
    const viewId = String(req?.view || 'hub')
    switch (viewId) {
      case 'hub':
        return renderHubView(req)
      case 'catalog-pane':
        return renderCatalogPaneView(req)
      case 'role-detail':
        return renderRoleDetailView(req)
      case 'dispatch-form':
        return renderDispatchFormView(req)
      case 'plugin-status':
        return renderPluginStatusView(req)
      case 'tool-card':
        return renderToolCardView(req)
      default:
        return renderHubView(req)
    }
  }

  // ============================================================================
  // 2. Shared Action Execution (`view.action` & `action.run`)
  // ============================================================================

  /**
   * Executes shared Bot provisioning, host sync, and NEXUS pack actions.
   * @param {string} actionId
   * @param {any} req
   * @returns {Promise<import('@kettuai/plugin-api').ViewActionResult | null>}
   */
  async function runSharedOperation(actionId, req) {
    const zh = isZhLocale(req?.locale)
    const env = extractContextEnv(req)

    if (actionId === 'open-hub' || actionId === 'back-hub') {
      const div = typeof req?.params?.division === 'string' ? req.params.division : ''
      return div
        ? { open: { view: 'hub', params: { division: div } } }
        : { open: { view: 'hub' } }
    }

    if (actionId === 'open-pane' || actionId === 'back-pane') {
      return { open: { view: 'catalog-pane' } }
    }

    if (actionId === 'create-director' || actionId === 'create-director-bot') {
      const res = await botManager.provisionDirectorBot({
        grantProject: true,
        ...env,
      })
      await kettu.call('views.refresh').catch(() => {})
      const msg = res.created
        ? zh
          ? `已创建总调度官 Bot ${res.handle}`
          : `Created Agency Director Bot ${res.handle}`
        : zh
          ? `总调度官 Bot ${res.handle} 已就绪`
          : `Agency Director Bot ${res.handle} is ready`
      return { notice: clipText(msg, 240, true) }
    }

    if (actionId === 'sync-host-bots') {
      const res = await botManager.syncExistingHostBots()
      await kettu.call('views.refresh').catch(() => {})
      const matchedList = Array.isArray(res.affinityMatchedBots)
        ? res.affinityMatchedBots.slice(0, 6).join(', ')
        : ''
      const msg = zh
        ? `已同步宿主 ${res.totalHostBots} 个 Bot，关联 ${res.mappedRolesCount} 位专家${
            matchedList ? ` (${matchedList})` : ''
          }`
        : `Synced ${res.totalHostBots} host Bot(s); ${res.mappedRolesCount} roles linked${
            matchedList ? ` (${matchedList})` : ''
          }`
      return { notice: clipText(msg, 240, true) }
    }

    if (actionId === 'toggle-session-routing') {
      return handleToggleSessionRouting(req)
    }

    if (actionId.startsWith('provision-pack:')) {
      const packSlug = actionId.slice('provision-pack:'.length).trim()
      const res = await botManager.provisionPack(packSlug, {
        grantProject: true,
        ...env,
      })
      await kettu.call('views.refresh').catch(() => {})
      const packTitle = zh ? res.pack?.titleZh || res.pack?.title : res.pack?.title || packSlug
      const msg = zh
        ? `团队包「${packTitle}」就绪：新建 ${res.created?.length || 0} 个 Bot，复用 ${res.reused?.length || 0} 个现有 Bot`
        : `Pack "${packTitle}" ready: ${res.created?.length || 0} created, ${res.reused?.length || 0} reused`
      return { notice: clipText(msg, 240, true) }
    }

    return null
  }

  /**
   * Handles all `view.action` events from `hub`, `catalog-pane`, `role-detail`, `dispatch-form`, `plugin-status`, `tool-card`.
   * @param {import('@kettuai/plugin-api').ViewActionRequest} req
   * @returns {Promise<import('@kettuai/plugin-api').ViewActionResult | void>}
   */
  async function handleViewAction(req) {
    const zh = isZhLocale(req?.locale)
    const actionId = String(req?.action || '')
    const env = extractContextEnv(req)

    try {
      const shared = await runSharedOperation(actionId, req)
      if (shared) return shared

      if (actionId === 'provision-role') {
        const roleRef = String(req?.row || req?.params?.role || '').trim()
        if (!roleRef) {
          return { error: zh ? '未指定专家角色 ID' : 'Missing specialist role identifier.' }
        }
        const res = await botManager.provisionRoleBot(roleRef, {
          grantProject: true,
          ...env,
        })
        await kettu.call('views.refresh').catch(() => {})
        const msg = res.created
          ? zh
            ? `已创建专家 Bot ${res.handle}`
            : `Created specialist Bot ${res.handle}`
          : res.isExistingHostBot
            ? zh
              ? `已关联宿主现有专家 Bot ${res.handle}`
              : `Linked existing host Bot ${res.handle}`
            : zh
              ? `专家 Bot ${res.handle} 已就绪`
              : `Specialist Bot ${res.handle} is ready`
        return { notice: clipText(msg, 240, true) }
      }

      if (
        actionId === 'open-dispatch' ||
        actionId === 'open-dispatch-form' ||
        actionId === 'open-dispatch-empty'
      ) {
        const roleRef = String(req?.row || req?.params?.role || '').trim()
        const prefill = readPrefillText(req?.params)
        return {
          open: {
            view: 'dispatch-form',
            params: buildDispatchParams(prefill, roleRef || null),
          },
        }
      }

      if (actionId === 'view-role' || actionId === 'view-work-role') {
        const roleRef = String(req?.row || req?.params?.role || '').trim()
        return roleRef
          ? { open: { view: 'role-detail', params: { role: roleRef } } }
          : { open: { view: 'catalog-pane' } }
      }

      if (actionId === 'compose-mention') {
        const roleRef = String(req?.row || req?.params?.role || '').trim()
        const roles = getRoles() || []
        const settings = getSettings() || {}
        const role =
          (roleRef && typeof router?.resolveRole === 'function'
            ? router.resolveRole(roleRef, roles)
            : null) ||
          roles.find((r) => r.id === roleRef || r.handle === roleRef) ||
          null
        const botStatus = role ? resolveRoleBotStatus(botManager, role, settings) : null
        const targetHandle = botStatus
          ? botStatus.targetHandle
          : role
            ? formatAtHandle(role.handle)
            : '@ag-agents-orchestrator'
        const mentionWord = `${targetHandle} `
        await kettu.call('ui.compose', {
          text: mentionWord,
          ...(env.projectKey ? { project: env.projectKey } : {}),
          focus: true,
        })
        return {
          notice: zh
            ? `已在新会话输入框填入 ${targetHandle}`
            : `Prefilled New Session composer with ${targetHandle}`,
        }
      }

      if (actionId === 'dispatch-submit' || actionId === 'dispatch-task') {
        const values = req?.values && typeof req.values === 'object' ? req.values : {}
        const typedTask = typeof values.task === 'string' ? values.task.trim() : ''
        const cachedFull = readPrefillText(req?.params)
        // If the user submitted an unedited truncated 2000-char preview of a longer cached draft, preserve full draft
        const fullTask =
          typedTask.length === 2000 && cachedFull.length > 2000 && cachedFull.startsWith(typedTask)
            ? cachedFull
            : typedTask || cachedFull.trim()

        if (!fullTask) {
          return {
            error: zh ? '请输入需要派发的任务描述。' : 'Please enter task instructions to dispatch.',
          }
        }

        const overrideRef = typeof values.roleOverride === 'string' ? values.roleOverride.trim() : ''
        const chosenRole =
          typeof values.role === 'string' && values.role !== 'auto' ? values.role.trim() : ''
        const paramRole = typeof req?.params?.role === 'string' ? req.params.role.trim() : ''
        const targetRole = overrideRef || chosenRole || (values.role === 'auto' ? '' : paramRole)
        const grantProject = values.grantProject !== false

        const dispatched = await botManager.dispatchToBot({
          task: fullTask,
          ...(targetRole ? { role: targetRole } : {}),
          grantProject,
          ...env,
        })
        await kettu.call('views.refresh').catch(() => {})

        const roleLabel = dispatched.role
          ? zh
            ? dispatched.role.nameZh || dispatched.role.name
            : dispatched.role.name
          : dispatched.handle
        const notice = zh
          ? `已派发给 ${dispatched.handle} (${roleLabel})${
              dispatched.createdBot ? ' [已自动创建 Bot]' : ''
            }`
          : `Dispatched to ${dispatched.handle} (${roleLabel})${
              dispatched.createdBot ? ' [auto-created Bot]' : ''
            }`
        return { notice: clipText(notice, 240, true) }
      }

      if (actionId === 'toggle-show-all') {
        const currentlyShowingAll = req?.params?.showAll === '1'
        return currentlyShowingAll
          ? { open: { view: 'hub', params: { division: 'all' } } }
          : { open: { view: 'hub', params: { division: 'all', showAll: '1' } } }
      }

      if (actionId === 'reset-division-filter') {
        const targetView = req?.view === 'catalog-pane' ? 'catalog-pane' : 'hub'
        return { open: { view: targetView, params: { division: 'all' } } }
      }

      if (actionId.startsWith('filter-div-')) {
        const slug = actionId.slice('filter-div-'.length)
        return slug === 'all'
          ? { open: { view: 'hub', params: { division: 'all' } } }
          : { open: { view: 'hub', params: { division: slug } } }
      }

      return undefined
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return { error: clipText(message, 280, true) }
    }
  }

  // ============================================================================
  // 3. Slots, `@` Mentions & Global Search Actions
  // ============================================================================

  /**
   * Checks whether a session is an isolated specialist Bot session (`bot_work` or non-director `bot_main`)
   * where loop protection applies instead of automatic user-message routing.
   * @param {any} session
   * @returns {boolean}
   */
  function isPassiveSpecialistBotSession(session) {
    if (!session || typeof session !== 'object') return false
    if (session.origin === 'bot_work') return true
    if (
      session.origin === 'bot_main' &&
      !botManager.isDedicatedDirectorSession(session.id, session.title)
    ) {
      return true
    }
    return false
  }

  /**
   * Builds the Specialist Directory status pill for `agency-status` (`statusbar.item`, `"view": "catalog-pane"`),
   * strictly obeying `text <= 80`, `value <= 24`, and `detail <= 200`.
   * @param {{ zh: boolean }} opts
   * @returns {import('@kettuai/plugin-api').SlotItem}
   */
  function buildCatalogStatusbarSlotItem(opts) {
    const { zh } = opts
    const meta = getMeta() || {}
    const roles = getRoles() || []
    const totalRoles = Number(meta.totalRoles || roles.length || 284)
    const snap = botManager.getStateSnapshot()
    const linkedBotsCount = Number(snap?.linkedHostBotsCount || 0)

    return {
      id: 'open-catalog-pane',
      icon: 'list',
      text: zh ? '专家目录' : 'Specialists',
      value: clipText(
        zh ? `${totalRoles} · ${linkedBotsCount} Bot` : `${totalRoles} · ${linkedBotsCount} Bots`,
        24,
        true,
      ),
      tone: 'info',
      detail: clipText(
        zh
          ? `点击浏览 18 个部门共 ${totalRoles} 位专家角色与 ${linkedBotsCount} 个已关联 Bot`
          : `Click to browse ${totalRoles} specialists across 18 divisions (${linkedBotsCount} linked Bots)`,
        200,
        true,
      ),
    }
  }

  /**
   * Builds a strictly valid `SlotItem` for `agency-route-toggle` (`statusbar.item`) without `open`
   * so clicking the bottom toggle pill always triggers `slot.run` (`text <= 80`, `value <= 24`, `detail <= 200`).
   * @param {{
   *   session?: any,
   *   sessionId?: string | null,
   *   settings?: any,
   *   zh: boolean,
   * }} opts
   * @returns {import('@kettuai/plugin-api').SlotItem}
   */
  function buildRouteToggleSlotItem(opts) {
    const { session, zh } = opts
    const settings = opts.settings || getSettings() || {}

    if (isPassiveSpecialistBotSession(session)) {
      return {
        id: 'agency-route-bot',
        icon: 'user',
        text: zh ? '专家会话' : 'Specialist Bot',
        value: zh ? '直连' : 'DIRECT',
        tone: 'info',
        detail: zh
          ? '当前处于专家 Bot 独立会话，自动防循环已生效'
          : 'Inside specialist Bot session (loop guard active)',
      }
    }

    const sid =
      typeof opts.sessionId === 'string' && opts.sessionId.trim()
        ? opts.sessionId.trim()
        : typeof session?.id === 'string' && session.id.trim()
          ? session.id.trim()
          : null

    const routeCfg = botManager.resolveEffectiveRouteConfig(sid, settings)
    const minConf = settings.minConfidence ?? 55

    if (routeCfg.enabled) {
      const modeLabel = formatRouteModeLabel(routeCfg.effectiveMode, zh)
      return {
        id: 'toggle-session-route',
        icon: 'sparkles',
        text: zh ? '专家路由' : 'Agency Router',
        value: 'ON',
        tone: 'success',
        detail: clipText(
          zh
            ? `当前会话自动派发已开启（${modeLabel} · 阈值 ${minConf}%）· 点击切换为 OFF`
            : `Auto-routing ON for this session (${modeLabel} · ${minConf}%) · Click to turn OFF`,
          200,
          true,
        ),
      }
    }

    return {
      id: 'toggle-session-route',
      icon: 'lock',
      text: zh ? '专家路由' : 'Agency Router',
      value: 'OFF',
      tone: 'neutral',
      detail: clipText(
        zh
          ? '当前会话已关闭自动派发（普通对话模式，仍支持 /agency 与 @ag-*）· 点击切换为 ON'
          : 'Auto-routing OFF for this session (normal chat; /agency & @ag-* still work) · Click to turn ON',
        200,
        true,
      ),
    }
  }

  /**
   * Single-click instant ON/OFF toggle for the active session (or New Session draft when `session?.id` is absent),
   * shared across `slot.run` (`id === 'agency-route-toggle'`), `action.run` (`toggle-session-routing`), and `view.action`.
   * @param {any} req
   * @returns {Promise<import('@kettuai/plugin-api').SlotRunResult>}
   */
  async function handleToggleSessionRouting(req) {
    const zh = isZhLocale(req?.locale)
    const settings = getSettings() || {}
    const session = req?.session || req?.context?.session || null

    if (isPassiveSpecialistBotSession(session)) {
      if (typeof botManager.rememberPassiveBotSession === 'function') {
        botManager.rememberPassiveBotSession(session)
      }
      return {
        notice: zh
          ? '当前处于专家 Bot 独立会话，直连执行且自动防循环已生效，无需递归自动路由。'
          : 'Specialist Bot sessions run directly with loop protection without recursive auto-routing.',
      }
    }

    const sid = typeof session?.id === 'string' && session.id.trim() ? session.id.trim() : ''
    if (sid) {
      const current = botManager.resolveEffectiveRouteConfig(sid, settings)
      const nextEnabled = !current.enabled
      await botManager.setSessionRouteOverride(sid, nextEnabled ? 'on' : 'off')
      const nextSlotItem = buildRouteToggleSlotItem({
        session,
        sessionId: sid,
        settings,
        zh,
      })
      // Strictly scope ui.setItem to `{ session: sid }` so other open sessions keep their own badge!
      await kettu.call('ui.setItem', 'agency-route-toggle', nextSlotItem, { session: sid })
      void kettu.call('views.refresh').catch(() => {})

      const notice = nextEnabled
        ? zh
          ? '已开启当前会话专家自动路由 (ON)'
          : 'Turned ON specialist auto-routing for this session'
        : zh
          ? '已关闭当前会话专家自动路由 (OFF) — 普通对话模式（仍支持 /agency 与 @ag-*）'
          : 'Turned OFF auto-routing for this session (normal chat; /agency & @ag-* still work)'
      return { notice: clipText(notice, 240, true) }
    }

    // No session.id -> clicked in New Session draft composer before message #1 (or Search with no open session).
    // 1. Pin all currently open user & Bot sessions first (and mark existing user tabs seen so they never steal
    //    `pendingNewSessionOverride`), ensuring updating the un-scoped draft item never alters any open tab!
    const listed = await kettu
      .call('sessions.list', { origins: ['user', 'bot_main', 'bot_work'], limit: 100 })
      .catch(() => ({ sessions: [] }))
    const openSessions = Array.isArray(listed?.sessions) ? listed.sessions : []
    await Promise.all(
      openSessions.map(async (/** @type {any} */ s) => {
        if (!s || typeof s.id !== 'string' || !s.id.trim()) return
        const existingSid = s.id.trim()
        const existingItem = buildRouteToggleSlotItem({
          session: s,
          sessionId: existingSid,
          settings,
          zh,
        })
        if (isPassiveSpecialistBotSession(s)) {
          botManager.rememberPassiveBotSession(s)
        } else {
          botManager.trackUiPinnedSession(existingSid)
          if ((s.origin || 'user') === 'user') {
            botManager.markUserSessionSeen(existingSid)
          }
        }
        await kettu
          .call('ui.setItem', 'agency-route-toggle', existingItem, { session: existingSid })
          .catch(() => {})
      }),
    )

    // 2. Flip pendingNewSessionOverride and update the un-scoped statusbar pill for the New Session draft
    const currentDraft = botManager.resolveEffectiveRouteConfig(null, settings)
    const nextEnabled = !currentDraft.enabled
    botManager.setPendingNewSessionOverride(nextEnabled ? 'on' : 'off')
    const nextDraftSlotItem = buildRouteToggleSlotItem({
      session: null,
      sessionId: null,
      settings,
      zh,
    })
    await kettu.call('ui.setItem', 'agency-route-toggle', nextDraftSlotItem)
    void kettu.call('views.refresh').catch(() => {})

    const draftNotice = nextEnabled
      ? zh
        ? '已将新会话初始专家路由设为 ON'
        : 'Set initial specialist auto-routing for New Session to ON'
      : zh
        ? '已将新会话初始专家路由设为 OFF'
        : 'Set initial specialist auto-routing for New Session to OFF'
    return { notice: clipText(draftNotice, 240, true) }
  }

  /**
   * `slot.item` for `agency-status` (Specialist Directory) and `agency-route-toggle` (per-session ON/OFF toggle)
   * @param {import('@kettuai/plugin-api').SlotItemRequest} req
   * @returns {import('@kettuai/plugin-api').SlotItem}
   */
  function renderSlotItem(req) {
    const zh = isZhLocale(req?.locale)
    const slotEntryId = String(req?.id || '')
    if (slotEntryId === 'agency-status') {
      return buildCatalogStatusbarSlotItem({ zh })
    }
    const settings = getSettings() || {}
    if (isPassiveSpecialistBotSession(req?.session)) {
      botManager.rememberPassiveBotSession(req.session)
    }
    return buildRouteToggleSlotItem({
      session: req?.session || null,
      sessionId: req?.session?.id || null,
      settings,
      zh,
    })
  }

  /**
   * `slot.run` for `agency-route-toggle` (`statusbar.item`), `agency-status`, `match-specialist` (`composer.action`),
   * `dispatch-message` (`message.action`), and `agency-search`.
   * Only passes `params.role` when `text` contains an explicit `@handle`; otherwise passes only the draft
   * (`text` / `draft`) so `dispatch-form` runs `routeMessage` once and applies `settings.minConfidence`!
   * @param {import('@kettuai/plugin-api').SlotRunRequest} req
   * @returns {Promise<import('@kettuai/plugin-api').SlotRunResult | void>}
   */
  async function handleSlotRun(req) {
    const zh = isZhLocale(req?.locale)
    const slotEntryId = String(req?.id || '')
    const text = typeof req?.text === 'string' ? req.text.trim() : ''
    const roles = getRoles() || []

    if (slotEntryId === 'agency-route-toggle') {
      return handleToggleSessionRouting(req)
    }

    if (slotEntryId === 'agency-status') {
      return { open: { view: 'catalog-pane' } }
    }

    if (slotEntryId === 'match-specialist') {
      if (!text) {
        return { open: { view: 'catalog-pane' } }
      }
      const explicitRole = extractExplicitRoleFromText(text, roles, router)
      return {
        open: {
          view: 'dispatch-form',
          params: buildDispatchParams(text, explicitRole ? String(explicitRole.id) : null),
        },
      }
    }

    if (slotEntryId === 'dispatch-message') {
      if (!text) {
        return {
          error: zh ? '该消息没有可派发的文本内容。' : 'No message text available to dispatch.',
        }
      }
      const explicitRole = extractExplicitRoleFromText(text, roles, router)
      return {
        open: {
          view: 'dispatch-form',
          params: buildDispatchParams(text, explicitRole ? String(explicitRole.id) : null),
        },
      }
    }

    if (req?.slot === 'search.source' || slotEntryId === 'agency-search') {
      const itemRole = typeof req?.item === 'string' ? req.item.trim() : ''
      if (itemRole) {
        return { open: { view: 'role-detail', params: { role: itemRole } } }
      }
      return { open: { view: 'catalog-pane' } }
    }

    return { open: { view: 'catalog-pane' } }
  }

  /**
   * `slot.search` for `agency-search` (`search.source`, max 20 results)
   * @param {import('@kettuai/plugin-api').SlotSearchRequest & { limit?: number }} req
   * @returns {import('@kettuai/plugin-api').SlotSearchRow[]}
   */
  function handleSlotSearch(req) {
    const zh = isZhLocale(req?.locale)
    const roles = getRoles() || []
    const settings = getSettings() || {}
    const getBotStatus = createBotStatusMemo(botManager, settings)
    const query = typeof req?.query === 'string' ? req.query.trim() : ''
    const limit = Math.max(1, Math.min(20, Number(req?.limit) || 20))

    const matched = router.searchRoles(query, roles, {
      limit,
      locale: req?.locale || 'en',
    })

    return matched.slice(0, 20).map((role) => {
      const resolved = getBotStatus(role)
      const divLabel = zh
        ? role.divisionZh || role.divisionLabel || role.division
        : role.divisionLabel || role.division
      const badge = buildBotStatusBadge(resolved, role, zh)
      const prefix = joinParts([divLabel, badge.text])
      return {
        id: String(role.id),
        title: formatRoleTitle(role, zh, 180),
        subtitle: clipText(`[${prefix}] ${formatRoleSummary(role, zh, 210)}`, 290, true),
        icon: iconForDivision(role.division),
        open: { view: 'role-detail', params: { role: String(role.id) } },
      }
    })
  }

  /**
   * `mention.search` for `role` (`@` composer menu, max 20 `MentionItem`s)
   * @param {import('@kettuai/plugin-api').MentionSearchRequest} req
   * @returns {import('@kettuai/plugin-api').MentionSearchResult}
   */
  function handleMentionSearch(req) {
    const zh = isZhLocale(req?.locale)
    const roles = getRoles() || []
    const settings = getSettings() || {}
    const getBotStatus = createBotStatusMemo(botManager, settings)
    const rawQuery = typeof req?.query === 'string' ? req.query.trim().replace(/^@+/, '') : ''

    const matched = rawQuery
      ? router.searchRoles(rawQuery, roles, { limit: 20, locale: req?.locale || 'en' })
      : CORE_FALLBACK_HANDLES.map((h) => router.resolveRole(h, roles)).filter(Boolean)

    const list = matched.length > 0 ? matched : roles.slice(0, 20)

    return {
      items: list.slice(0, 20).map((role) => {
        const resolved = getBotStatus(role)
        const divLabel = zh
          ? role.divisionZh || role.divisionLabel || role.division
          : role.divisionLabel || role.division
        const badge = buildBotStatusBadge(resolved, role, zh)
        return {
          id: String(role.id),
          title: formatRoleTitle(role, zh, 180),
          subtitle: clipText(
            joinParts([formatAtHandle(role.handle), formatRoleSummary(role, zh, 210)]),
            290,
            true,
          ),
          end: clipText(resolved.botReady ? badge.text : divLabel, 38, true),
          icon: iconForDivision(role.division),
          word: clipText(String(role.handle), 40, true),
        }
      }),
    }
  }

  /**
   * `mention.content` for `role` (`<= 16,000` chars hard cap per mentioned item!)
   * @param {import('@kettuai/plugin-api').MentionContentRequest} req
   * @returns {import('@kettuai/plugin-api').MentionContent}
   */
  function handleMentionContent(req) {
    const zh = isZhLocale(req?.locale)
    const roles = getRoles() || []
    const settings = getSettings() || {}
    const itemRef = typeof req?.item === 'string' ? req.item.trim() : ''

    const role =
      (itemRef ? router.resolveRole(itemRef, roles) : null) ||
      roles.find((r) => r.id === itemRef || r.handle === itemRef) ||
      null

    if (!role) {
      return {
        title: zh ? '未找到专家角色' : 'Specialist Not Found',
        text: `[Agency Specialist "${itemRef}" was not found in the catalog.]`,
      }
    }

    const resolved = resolveRoleBotStatus(botManager, role, settings)
    const dispatchGuidance =
      settings.autoRouteMode === 'auto_persona'
        ? `Execution Hint: Adopt the following specialist persona directly in this session to complete the user's request.`
        : resolved.botReady
          ? `Target Kettu Bot Ready: \`${resolved.targetHandle}\` (id=\`${resolved.botId}\`). If delegating to a dedicated Bot session is appropriate (and \`handoff_to_bot\` is available), call \`handoff_to_bot(bot="${resolved.targetHandle}", ...)\`; otherwise execute directly following this specialist ROLE.md.`
          : settings.autoProvisionBots !== false
            ? `Target Specialist Bot \`@${role.handle}\` is not provisioned yet. To execute in an isolated Bot session, call \`agency_agents__provision_bot(role="${role.id}", grantProject=true)\` followed by \`handoff_to_bot(bot="@${role.handle}", ...)\`; otherwise execute inline using this specialist ROLE.md.`
            : `Execute the user's task directly following this specialist ROLE.md.`

    const roleTitlePair = joinParts([role.name, role.nameZh], ' / ')
    const roleScopePair = joinParts([formatAtHandle(role.handle), role.divisionLabel || role.division])
    const header = [
      `[Agency Specialist Mention: ${roleTitlePair} (${roleScopePair})]`,
      dispatchGuidance,
      '',
    ].join('\n')

    const maxBodyChars = Math.max(1000, 15850 - header.length)
    const roleMd = clipText(String(getRoleMarkdown(role.id) || ''), maxBodyChars, false)

    return {
      title: clipText(
        zh
          ? `${role.nameZh || role.name} (${formatAtHandle(role.handle)})`
          : `${role.name || role.nameZh} (${formatAtHandle(role.handle)})`,
        190,
        true,
      ),
      text: `${header}${roleMd}`.slice(0, 15950),
    }
  }

  /**
   * `action.run` for Search / Command Palette actions (`open-hub`, `open-pane`, `create-director-bot`, `sync-host-bots`)
   * @param {import('@kettuai/plugin-api').ActionRunRequest} req
   * @returns {Promise<import('@kettuai/plugin-api').ViewActionResult | void>}
   */
  async function handleSearchAction(req) {
    const zh = isZhLocale(req?.locale)
    const actionId = String(req?.action || '')
    try {
      if (actionId === 'open-hub') {
        const res = await kettu.call('ui.openView', 'hub').catch(() => ({ opened: false }))
        return res?.opened
          ? undefined
          : {
              notice: zh
                ? '已请求打开「Agency 专家调度中心」（导航栏「专家团队」入口）'
                : 'Requested to open "Agency Command Center" ("Agency" navigation entry)',
            }
      }
      if (actionId === 'open-pane') {
        return { open: { view: 'catalog-pane' } }
      }
      const shared = await runSharedOperation(actionId, req)
      if (shared) return shared
      return undefined
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { error: clipText(zh ? `执行失败：${msg}` : `Action failed: ${msg}`, 280, true) }
    }
  }

  return {
    renderView,
    handleViewAction,
    buildCatalogStatusbarSlotItem,
    buildRouteToggleSlotItem,
    renderSlotItem,
    handleSlotRun,
    handleSlotSearch,
    handleMentionSearch,
    handleMentionContent,
    handleSearchAction,
  }
}
