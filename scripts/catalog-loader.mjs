// @ts-check
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

export const BEGIN_EMBEDDED_CATALOG = '// === BEGIN_EMBEDDED_CATALOG ==='
export const END_EMBEDDED_CATALOG = '// === END_EMBEDDED_CATALOG ==='
export const ROLE_PROMPT_MARKER_PREFIX = '\n===AGENCY_ROLE:'
export const ROLE_PROMPT_MARKER_SUFFIX = '===\n'

export const CANONICAL_ROLE_KEYS = [
  'id',
  'handle',
  'name',
  'nameZh',
  'division',
  'divisionLabel',
  'divisionZh',
  'subdivision',
  'description',
  'descriptionZh',
  'avatarPreset',
  'avatarPalette',
  'emoji',
  'vibe',
  'specialty',
  'whenToUse',
  'upstreamSlug',
  'fileSlug',
  'sourcePath',
  'hostBotAffinity',
  'keywords',
  'roleMarkdown',
]

/**
 * Parses `ROLE_PROMPTS_BUNDLE` (`\n===AGENCY_ROLE:<id>===\n<markdown>...`) into an `{ [id]: roleMarkdown }` map.
 * @param {string} bundle
 * @returns {Record<string, string>}
 */
export function parseRolePromptsBundle(bundle) {
  /** @type {Record<string, string>} */
  const map = Object.create(null)
  let pos = bundle.indexOf(ROLE_PROMPT_MARKER_PREFIX)
  while (pos !== -1) {
    const idStart = pos + ROLE_PROMPT_MARKER_PREFIX.length
    const idEnd = bundle.indexOf(ROLE_PROMPT_MARKER_SUFFIX, idStart)
    if (idEnd === -1) break
    const id = bundle.slice(idStart, idEnd)
    const bodyStart = idEnd + ROLE_PROMPT_MARKER_SUFFIX.length
    const nextPos = bundle.indexOf(ROLE_PROMPT_MARKER_PREFIX, bodyStart)
    map[id] = nextPos === -1 ? bundle.slice(bodyStart) : bundle.slice(bodyStart, nextPos)
    pos = nextPos
  }
  return map
}

/**
 * Reconstructs `{ meta, roles }` from an in-memory catalog, an explicit JSON file path,
 * or directly from the human-readable multi-line catalog embedded in `sh.kettu/main.js`.
 *
 * @param {{
 *   catalog?: { meta: any, roles: any[] } | null,
 *   catalogJsonPath?: string | null,
 *   mainJsPath?: string | null,
 * }} [options]
 * @returns {{ meta: any, roles: any[] }}
 */
export function loadCatalog(options = {}) {
  if (options.catalog && Array.isArray(options.catalog.roles)) {
    return {
      meta: options.catalog.meta,
      roles: options.catalog.roles,
    }
  }

  if (options.catalogJsonPath) {
    const resolvedJson = path.resolve(options.catalogJsonPath)
    const parsed = JSON.parse(fs.readFileSync(resolvedJson, 'utf8'))
    if (Array.isArray(parsed)) {
      return {
        meta: { totalRoles: parsed.length, totalDivisions: 18, divisions: [], packs: [] },
        roles: parsed,
      }
    }
    return { meta: parsed.meta, roles: parsed.roles }
  }

  const mainPath = options.mainJsPath
    ? path.resolve(options.mainJsPath)
    : path.join(ROOT, 'sh.kettu', 'main.js')

  if (!fs.existsSync(mainPath)) {
    throw new Error(`Embedded catalog bundle not found at ${mainPath}`)
  }

  const src = fs.readFileSync(mainPath, 'utf8')
  const startIdx = src.indexOf(BEGIN_EMBEDDED_CATALOG)
  const endIdx = startIdx === -1 ? -1 : src.indexOf(END_EMBEDDED_CATALOG, startIdx)
  if (startIdx === -1 || endIdx === -1) {
    throw new Error(
      `Missing ${BEGIN_EMBEDDED_CATALOG} / ${END_EMBEDDED_CATALOG} markers in ${mainPath}`,
    )
  }

  const embeddedBlock = src.slice(startIdx + BEGIN_EMBEDDED_CATALOG.length, endIdx)
  const extracted = vm.runInNewContext(
    `(() => {\n${embeddedBlock}\nreturn { CATALOG_META_JSON, ROLE_HEADS_JSON, ROLE_EXTRAS_JSON, ROLE_PROMPTS_BUNDLE };\n})()`,
    Object.create(null),
    { timeout: 5000 },
  )

  const meta = JSON.parse(extracted.CATALOG_META_JSON)
  const heads = /** @type {any[]} */ (JSON.parse(extracted.ROLE_HEADS_JSON))
  const extras = /** @type {any[]} */ (JSON.parse(extracted.ROLE_EXTRAS_JSON))
  const prompts = parseRolePromptsBundle(extracted.ROLE_PROMPTS_BUNDLE)

  assert.equal(
    heads.length,
    extras.length,
    `ROLE_HEADS_JSON length (${heads.length}) !== ROLE_EXTRAS_JSON length (${extras.length})`,
  )

  const roles = new Array(heads.length)
  for (let i = 0; i < heads.length; i++) {
    const head = heads[i]
    const extra = extras[i]
    const combined = {
      ...head,
      ...extra,
      roleMarkdown: Object.prototype.hasOwnProperty.call(prompts, head.id) ? prompts[head.id] : '',
    }
    /** @type {Record<string, any>} */
    const ordered = {}
    for (const key of CANONICAL_ROLE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(combined, key)) {
        ordered[key] = combined[key]
      }
    }
    for (const key of Object.keys(combined)) {
      if (!Object.prototype.hasOwnProperty.call(ordered, key)) {
        ordered[key] = combined[key]
      }
    }
    roles[i] = ordered
  }

  return { meta, roles }
}
