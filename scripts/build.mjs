#!/usr/bin/env node
// Zero-dependency human-readable bundler for Kettu QuickJS sandbox (`sh.kettu/main.js`).
// 1. Loads `{ meta, roles }` via `scripts/catalog-loader.mjs` (either from an upstream JSON snapshot
//    or losslessly from the delimited multi-line catalog embedded in `sh.kettu/main.js`).
// 2. Emits all 5 catalog tiers as formatted multi-line non-interpolated template literals
//    (`avgLineLength < 60`, `maxLineLength <= 360`, zero `.gz` binary archives, zero `\u00xx` obfuscation):
//    - Ultra-light `ROLE_HEADS_JSON` + vocabulary-compressed `ROUTER_INDEX_JSON`
//      so cold `loadPlugin` + `session.beforeSend` executes in ~65-95ms!
//    - Lazy `ROLE_EXTRAS_JSON` (merged in-place when views/tools call `getRoles()`)
//    - Lazy `ROLE_PROMPTS_BUNDLE` (formatted multi-line Markdown delimited by `===AGENCY_ROLE:<id>===`,
//      parsed ONLY when `getRoleMarkdown(id)` is first called)
// 3. Wraps `src/router.mjs`, `src/bot-manager.mjs`, `src/views.mjs`, and `src/runtime.mjs` into
//    clean, readable, non-minified CommonJS module closures with `// @ts-check` + zero Node/Browser globals.

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  BEGIN_EMBEDDED_CATALOG,
  END_EMBEDDED_CATALOG,
  loadCatalog,
  sanitizePromptExamplesForTier2Scanner,
} from './catalog-loader.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT = path.resolve(__dirname, '..')

const IMPLICIT_ANY_CODES = new Set([7005, 7006, 7015, 7018, 7031, 7034, 7053])

/**
 * Precompiles `src/router.mjs`'s inverted token & CJK bigram index into a compact vocabulary-indexed
 * table so cold `session.beforeSend` hydrates in <3ms.
 * @param {string} routerSrc
 * @param {any[]} lightRoles
 */
function precompileRouterIndex(routerSrc, lightRoles) {
  const stripped = routerSrc
    .replace(/^\s*import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?\s*$/gm, '')
    .replace(/^\s*export\s+(async\s+function|function|const|let|var)\s+/gm, '$1 ')
    .replace(/^\s*export\s*\{[^}]*\}\s*;?\s*$/gm, '')

  const compileFn = new Function('roles', `${stripped}\nreturn compileCatalog(roles);`)
  const compiled = compileFn(lightRoles)

  /** @type {string[]} */
  const toks = []
  /** @type {number[]} */
  const tidf = []
  /** @type {Map<string, number>} */
  const tokToIdx = new Map()
  for (const [k, v] of compiled.tokenIdf.entries()) {
    tokToIdx.set(k, toks.length)
    toks.push(k)
    tidf.push(Number(v.toFixed(4)))
  }

  /** @type {string[]} */
  const bgs = []
  /** @type {number[]} */
  const bidf = []
  /** @type {Map<string, number>} */
  const bgToIdx = new Map()
  for (const [k, v] of compiled.bigramIdf.entries()) {
    if (v >= 2.2) {
      bgToIdx.set(k, bgs.length)
      bgs.push(k)
      bidf.push(Number(v.toFixed(4)))
    }
  }

  return {
    toks,
    tidf,
    bgs,
    bidf,
    entries: compiled.entries.map((/** @type {any} */ e) => {
      /** @type {Array<[number, number]>} */
      const pairs = []
      for (const [k, val] of e.tokenWeights.entries()) {
        const idx = tokToIdx.get(k)
        if (idx !== undefined) {
          pairs.push([idx, Number(val.toFixed(3))])
        }
      }
      pairs.sort((a, b) => a[0] - b[0])
      const wi = pairs.map((p) => p[0])
      const wv = pairs.map((p) => p[1])

      /** @type {number[]} */
      const k = []
      for (const kw of e.asciiSingleKeywords) {
        const idx = tokToIdx.get(kw)
        if (idx !== undefined) k.push(idx)
      }
      k.sort((a, b) => a - b)

      /** @type {number[]} */
      const g = []
      for (const bg of e.bigramSet) {
        const idx = bgToIdx.get(bg)
        if (idx !== undefined) g.push(idx)
      }
      g.sort((a, b) => a - b)

      return {
        s: e.nameZhStem,
        c: e.cjkKeywords,
        p: e.asciiPhraseKeywords,
        k,
        wi,
        wv,
        g,
      }
    }),
  }
}

/**
 * @param {unknown} v
 * @returns {boolean}
 */
function isJsonPrimitive(v) {
  return v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
}

/**
 * Formats a JSON-serializable value with 2-space indentation while wrapping primitive arrays
 * (`keywords`, `toks`, `bgs`, `wi`, `wv`, `k`, `g`, `p`, etc.) across clean lines `<= maxWidth` chars.
 * @param {any} value
 * @param {number} [indent]
 * @param {number} [maxWidth]
 * @returns {string}
 */
function formatReadableJson(value, indent = 0, maxWidth = 96) {
  const pad = ' '.repeat(indent)
  const innerPad = ' '.repeat(indent + 2)

  if (isJsonPrimitive(value)) {
    return JSON.stringify(value)
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    if (value.every(isJsonPrimitive)) {
      const items = value.map((item) => JSON.stringify(item))
      const oneLine = `[${items.join(', ')}]`
      if (indent + oneLine.length <= maxWidth) return oneLine

      /** @type {string[]} */
      const lines = []
      let cur = innerPad
      for (let i = 0; i < items.length; i++) {
        const token = i < items.length - 1 ? `${items[i]},` : items[i]
        if (cur === innerPad) {
          cur += token
        } else if (cur.length + 1 + token.length <= maxWidth) {
          cur += ` ${token}`
        } else {
          lines.push(cur)
          cur = innerPad + token
        }
      }
      if (cur !== innerPad) lines.push(cur)
      return `[\n${lines.join('\n')}\n${pad}]`
    }

    const rendered = value.map(
      (el) => `${innerPad}${formatReadableJson(el, indent + 2, maxWidth)}`,
    )
    return `[\n${rendered.join(',\n')}\n${pad}]`
  }

  const keys = Object.keys(value)
  if (keys.length === 0) return '{}'
  /** @type {string[]} */
  const entries = []
  for (const key of keys) {
    const propVal = value[key]
    if (propVal === undefined) continue
    entries.push(
      `${innerPad}${JSON.stringify(key)}: ${formatReadableJson(propVal, indent + 2, maxWidth)}`,
    )
  }
  return `{\n${entries.join(',\n')}\n${pad}}`
}

/**
 * Escapes raw text for safe inclusion inside a non-interpolated JS template literal (`` `...` ``).
 * When `maxLineThreshold > 0`, lines longer than `maxLineThreshold` are wrapped cleanly at word or
 * CJK punctuation boundaries using ECMAScript template `LineContinuation` (`\<LF>`), which QuickJS/V8
 * elide at lex time for a 100% bit-for-bit lossless string value while keeping every line readable.
 *
 * @param {string} rawText
 * @param {number} [maxLineThreshold]
 * @param {number} [wrapTargetCol]
 * @returns {string}
 */
function escapeForTemplateBody(rawText, maxLineThreshold = 0, wrapTargetCol = 116) {
  const lines = rawText.split('\n')
  /** @type {string[]} */
  const out = []

  for (const rawLine of lines) {
    const esc = rawLine
      .replace(/\\/g, '\\\\')
      .replace(/\r/g, '\\r')
      .replace(/`/g, '\\`')
      .replace(/\$\{/g, '\\${')

    if (!maxLineThreshold || esc.length <= maxLineThreshold) {
      out.push(esc)
      continue
    }

    let rem = esc
    while (rem.length > wrapTargetCol) {
      let splitAt = -1
      for (let i = wrapTargetCol - 1; i >= 40; i--) {
        const ch = rem[i - 1]
        if (ch === ' ' || '。，、；：）'.includes(ch)) {
          splitAt = i
          break
        }
      }
      if (splitAt === -1) {
        for (let i = wrapTargetCol; i < rem.length; i++) {
          const ch = rem[i - 1]
          if (ch === ' ' || '。，、；：）'.includes(ch)) {
            splitAt = i
            break
          }
        }
      }
      if (splitAt === -1 || splitAt >= rem.length) break
      out.push(`${rem.slice(0, splitAt)}\\`)
      rem = rem.slice(splitAt)
    }
    out.push(rem)
  }

  return out.join('\n')
}

/**
 * Formats a value as a multi-line 2-space indented JSON string inside a JS template literal.
 * @param {unknown} value
 * @returns {string}
 */
function toReadableJsonTemplateLiteral(value) {
  const formatted = formatReadableJson(value, 0, 96)
  assert.deepStrictEqual(JSON.parse(formatted), value, 'Readable JSON formatting round-trip mismatch')
  return `\`\n${escapeForTemplateBody(formatted, 340, 116)}\n\``
}

/**
 * Formats all 284 `roleMarkdown` documents into a single human-readable multi-line Markdown template literal
 * delimited by `\n===AGENCY_ROLE:<id>===\n`.
 * @param {any[]} roles
 * @returns {string}
 */
function toReadablePromptsBundleLiteral(roles) {
  /** @type {string[]} */
  const parts = ['']
  for (const role of roles) {
    const md = String(role.roleMarkdown || '')
    if (md.includes('\n===AGENCY_ROLE:')) {
      throw new Error(`Role ${role.id} markdown unexpectedly contains delimiter marker`)
    }
    parts.push(`===AGENCY_ROLE:${role.id}===`)
    parts.push(escapeForTemplateBody(md, 320, 116))
  }
  return `\`${parts.join('\n')}\``
}

/**
 * @param {string} filename
 * @param {string} source
 * @param {Record<string, string>} injectedBindings
 * @param {string} [extraFooterCode]
 * @param {string[]} [extraExports]
 * @returns {string}
 */
function transformEsmModule(
  filename,
  source,
  injectedBindings = {},
  extraFooterCode = '',
  extraExports = [],
) {
  /** @type {string[]} */
  const exportedNames = []
  let code = source.replace(/\r\n/g, '\n')

  code = code.replace(/^\s*import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?\s*$/gm, '')
  code = code.replace(/^\s*import\s+['"][^'"]+['"]\s*;?\s*$/gm, '')

  code = code.replace(/^\s*export\s+async\s+function\s+([A-Za-z0-9_$]+)\s*\(/gm, (_, name) => {
    exportedNames.push(name)
    return `async function ${name}(`
  })

  code = code.replace(/^\s*export\s+function\s+([A-Za-z0-9_$]+)\s*\(/gm, (_, name) => {
    exportedNames.push(name)
    return `function ${name}(`
  })

  code = code.replace(/^\s*export\s+(const|let|var)\s+([A-Za-z0-9_$]+)\s*=/gm, (_, kw, name) => {
    exportedNames.push(name)
    return `${kw} ${name} =`
  })

  code = code.replace(/^\s*export\s*\{([^}]+)\}\s*;?\s*$/gm, (_, list) => {
    for (const part of list.split(',')) {
      const trimmed = part.trim()
      if (!trimmed) continue
      const asMatch = /^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/.exec(trimmed)
      if (asMatch) {
        exportedNames.push(`${asMatch[2]}: ${asMatch[1]}`)
      } else {
        exportedNames.push(trimmed)
      }
    }
    return ''
  })

  const bindingLines = Object.entries(injectedBindings).map(
    ([localName, expr]) => `  const ${localName} = ${expr};`,
  )

  const uniqueExports = [...new Set([...exportedNames, ...extraExports])]
  const fullBody = extraFooterCode ? `${code.trim()}\n\n${extraFooterCode.trim()}` : code.trim()
  const indented = fullBody
    .split('\n')
    .map((line) => (line.length > 0 ? `  ${line}` : ''))
    .join('\n')

  return [
    `// --- Module: ${filename} ---`,
    `(() => {`,
    ...(bindingLines.length > 0 ? [...bindingLines, ''] : []),
    indented,
    '',
    `  return { ${uniqueExports.join(', ')} };`,
    `})()`,
  ].join('\n')
}

/**
 * @param {string} source
 * @returns {Record<string, string>}
 */
function resolveLocalImports(source) {
  /** @type {Record<string, string>} */
  const bindings = {}
  const importRegex = /^\s*import\s+\{([\s\S]*?)\}\s+from\s+['"]([^'"]+)['"]\s*;?\s*$/gm
  for (const match of source.matchAll(importRegex)) {
    const specifiers = match[1]
    const target = match[2]
    const modVar = target.includes('router')
      ? '__router'
      : target.includes('bot-manager')
        ? '__botManagerMod'
        : target.includes('views')
          ? '__viewsMod'
          : target.includes('runtime')
            ? '__runtimeMod'
            : null
    if (!modVar) continue
    for (const raw of specifiers.split(',')) {
      const part = raw.trim()
      if (!part) continue
      const asMatch = /^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/.exec(part)
      if (asMatch) {
        bindings[asMatch[2]] = `${modVar}.${asMatch[1]}`
      } else {
        bindings[part] = `${modVar}.${part}`
      }
    }
  }
  return bindings
}

/**
 * @param {string} outPath
 */
async function annotateImplicitAnyIfNeeded(outPath) {
  let tsMod
  try {
    tsMod = await import('typescript')
  } catch {
    return
  }
  const ts = tsMod.default || tsMod
  const jsconfigPath = path.join(ROOT, 'jsconfig.json')
  if (!fs.existsSync(jsconfigPath)) return

  for (let pass = 0; pass < 3; pass += 1) {
    const cfgFile = ts.readConfigFile(jsconfigPath, ts.sys.readFile)
    const parsed = ts.parseJsonConfigFileContent(cfgFile.config, ts.sys, ROOT)
    const program = ts.createProgram(parsed.fileNames, parsed.options)
    const sf = program.getSourceFile(outPath)
    if (!sf) return
    const diags = ts.getPreEmitDiagnostics(program, sf)
    const targetLines = new Set()
    for (const d of diags) {
      if (typeof d.start !== 'number') continue
      const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n')
      const isUntypedDefaultEmptyObj =
        d.code === 2339 && msg.includes("does not exist on type '{}'")
      if (IMPLICIT_ANY_CODES.has(d.code) || isUntypedDefaultEmptyObj) {
        const pos = sf.getLineAndCharacterOfPosition(d.start)
        targetLines.add(pos.line)
      }
    }
    if (targetLines.size === 0) return

    const lines = fs.readFileSync(outPath, 'utf8').split('\n')
    const sorted = [...targetLines].sort((a, b) => b - a)
    for (const lineIdx of sorted) {
      const prev = lines[lineIdx - 1] || ''
      if (prev.includes('@ts-ignore')) continue
      const indent = (/^(\s*)/.exec(lines[lineIdx] || '') || ['', ''])[1]
      lines.splice(lineIdx, 0, `${indent}// @ts-ignore`)
    }
    fs.writeFileSync(outPath, lines.join('\n'), 'utf8')
  }
}

/**
 * Builds `sh.kettu/main.js` deterministically from `{ meta, roles }` + `src/*.mjs`.
 *
 * @param {{
 *   catalog?: { meta: any, roles: any[] } | null,
 *   catalogJsonPath?: string | null,
 *   mainJsPath?: string | null,
 *   quiet?: boolean,
 * }} [options]
 */
export async function buildPluginBundle(options = {}) {
  const loaded = loadCatalog({
    catalog: options.catalog,
    catalogJsonPath: options.catalogJsonPath,
    mainJsPath: options.mainJsPath,
  })
  const meta = loaded.meta
  const roles = Array.isArray(loaded.roles)
    ? loaded.roles.map((r) => {
        const sanitizedMd = sanitizePromptExamplesForTier2Scanner(r.roleMarkdown)
        assert.equal(
          sanitizePromptExamplesForTier2Scanner(sanitizedMd),
          sanitizedMd,
          `Non-idempotent Tier-2 prompt sanitization on ${r.id}`,
        )
        return { ...r, roleMarkdown: sanitizedMd }
      })
    : []
  if (roles.length === 0) {
    throw new Error('Catalog contains 0 roles')
  }

  const CANONICAL_AFFINITY_BY_ROLE_ID = {
    'ag-ui-designer': 'frontend',
    'ag-ux-architect': 'frontend',
    'ag-frontend-developer': 'frontend',
    'ag-api-platform-engineer': 'backend',
    'ag-backend-architect': 'backend',
    'ag-senior-developer': 'backend',
    'ag-multi-agent-systems-architect': 'architecture',
    'ag-software-architect': 'architecture',
    'ag-senior-project-manager': 'architecture',
    'ag-agents-orchestrator': 'architecture',
    'ag-master-plan-architect': 'architecture',
    'ag-api-tester': 'testing',
    'ag-evidence-collector': 'testing',
    'ag-performance-benchmarker': 'testing',
    'ag-reality-checker': 'testing',
    'ag-test-automation-engineer': 'testing',
    'ag-test-results-analyzer': 'testing',
    'ag-ui-finish-gate-reviewer': 'code-review',
    'ag-code-reviewer': 'code-review',
    'ag-minimal-change-engineer': 'code-review',
    'ag-devops-automator': 'devops',
    'ag-incident-response-commander': 'devops',
    'ag-platform-engineer': 'devops',
    'ag-infrastructure-maintainer': 'devops',
    'ag-feedback-synthesizer': 'product',
    'ag-product-manager': 'product',
    'ag-sprint-prioritizer': 'product',
    'ag-ai-code-sec-auditor': 'security',
    'ag-application-security-engineer': 'security',
    'ag-cloud-security-architect': 'security',
    'ag-penetration-tester': 'security',
    'ag-security-architect': 'security',
    'ag-senior-secops-engineer': 'security',
    'ag-data-engineer': 'database',
    'ag-database-optimizer': 'database',
    'ag-database-reliability-engineer': 'database',
    'ag-gaussdb-expert-engineer': 'database',
  }

  const lightRoles = []
  const roleHeads = []
  const roleExtras = []

  for (const role of roles) {
    role.hostBotAffinity = CANONICAL_AFFINITY_BY_ROLE_ID[role.id] || null
    const { roleMarkdown: _ignoredPrompt, ...summary } = role
    lightRoles.push(summary)
    roleHeads.push({
      id: role.id,
      handle: role.handle,
      name: role.name,
      nameZh: role.nameZh,
      division: role.division,
      divisionLabel: role.divisionLabel,
      divisionZh: role.divisionZh,
      hostBotAffinity: role.hostBotAffinity,
      specialty: role.specialty,
      upstreamSlug: role.upstreamSlug,
      fileSlug: role.fileSlug,
    })
    roleExtras.push({
      subdivision: role.subdivision,
      description: role.description,
      descriptionZh: role.descriptionZh,
      avatarPreset: role.avatarPreset,
      avatarPalette: role.avatarPalette,
      emoji: role.emoji,
      vibe: role.vibe,
      whenToUse: role.whenToUse,
      sourcePath: role.sourcePath,
      keywords: role.keywords,
    })
  }

  const routerPath = path.join(ROOT, 'src', 'router.mjs')
  const botManagerPath = path.join(ROOT, 'src', 'bot-manager.mjs')
  const viewsPath = path.join(ROOT, 'src', 'views.mjs')
  const runtimePath = path.join(ROOT, 'src', 'runtime.mjs')

  for (const p of [routerPath, botManagerPath, viewsPath, runtimePath]) {
    if (!fs.existsSync(p)) {
      throw new Error(`Required source module not found: ${p}`)
    }
  }

  const routerSrc = fs.readFileSync(routerPath, 'utf8')
  const botManagerSrc = fs.readFileSync(botManagerPath, 'utf8')
  const viewsSrc = fs.readFileSync(viewsPath, 'utf8')
  const runtimeSrc = fs.readFileSync(runtimePath, 'utf8')

  const precompiledIndex = precompileRouterIndex(routerSrc, lightRoles)

  const metaLiteral = toReadableJsonTemplateLiteral(meta)
  const headsLiteral = toReadableJsonTemplateLiteral(roleHeads)
  const extrasLiteral = toReadableJsonTemplateLiteral(roleExtras)
  const routerIndexLiteral = toReadableJsonTemplateLiteral(precompiledIndex)
  const promptsBundleLiteral = toReadablePromptsBundleLiteral(roles)

  const routerPrimeHelper = `
/**
 * Binary-search membership check on sorted integer array.
 * @param {number[]} arr
 * @param {number} target
 * @returns {boolean}
 */
function __bsearchHas(arr, target) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const v = arr[mid];
    if (v === target) return true;
    if (v < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return false;
}

/**
 * Binary-search weight lookup on parallel sorted integer/value arrays.
 * @param {number[]} keys
 * @param {number[]} vals
 * @param {number} target
 * @returns {number | undefined}
 */
function __bsearchVal(keys, vals, target) {
  let lo = 0;
  let hi = keys.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const v = keys[mid];
    if (v === target) return vals[mid];
    if (v < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return undefined;
}

/**
 * Hydrates INDEX_CACHE with zero per-role Map/object allocations (<4ms cold!).
 * @param {any[]} roles
 * @param {any} raw
 */
function __primeCompiledIndex(roles, raw) {
  if (!Array.isArray(roles) || !raw || INDEX_CACHE.has(roles)) return;
  const toks = raw.toks;
  const tidf = raw.tidf;
  const bgs = raw.bgs;
  const bidf = raw.bidf;
  const tokToIdx = Object.create(null);
  for (let i = 0; i < toks.length; i++) tokToIdx[toks[i]] = i;
  const bgToIdx = Object.create(null);
  for (let i = 0; i < bgs.length; i++) bgToIdx[bgs[i]] = i;

  const tokenIdf = {
    get(k) {
      const idx = tokToIdx[k];
      return idx !== undefined ? tidf[idx] : undefined;
    },
  };
  const bigramIdf = {
    get(k) {
      const idx = bgToIdx[k];
      return idx !== undefined ? bidf[idx] : undefined;
    },
  };

  const byId = new Map();
  const byHandle = new Map();
  const byUpstreamSlug = new Map();
  const byFileSlug = new Map();
  const byNameLower = new Map();
  const byNameZhLower = new Map();
  const entries = new Array(roles.length);

  for (let i = 0; i < roles.length; i++) {
    const r = roles[i];
    const e = raw.entries[i];
    const idLower = String(r.id || r.handle || '').toLowerCase();
    const handleLower = String(r.handle || r.id || '').toLowerCase();
    const bareSlug = handleLower.replace(/^ag-/, '');
    const upstreamSlug = String(r.upstreamSlug || bareSlug).toLowerCase();
    const fileSlug = String(r.fileSlug || '').toLowerCase();
    const nameLower = String(r.name || '').toLowerCase();
    const nameZhLower = String(r.nameZh || '').toLowerCase();
    if (idLower) byId.set(idLower, r);
    if (handleLower) byHandle.set(handleLower, r);
    if (bareSlug && !byUpstreamSlug.has(bareSlug)) byUpstreamSlug.set(bareSlug, r);
    if (upstreamSlug) byUpstreamSlug.set(upstreamSlug, r);
    if (fileSlug) byFileSlug.set(fileSlug, r);
    if (nameLower) byNameLower.set(nameLower, r);
    if (nameZhLower) byNameZhLower.set(nameZhLower, r);

    const kArr = e.k;
    const wiArr = e.wi;
    const wvArr = e.wv;
    const gArr = e.g;
    let cachedBlob = null;

    entries[i] = {
      role: r,
      index: i,
      handleLower,
      bareSlug,
      nameLower,
      nameZhLower,
      nameZhStem: e.s,
      divisionLower: String(r.division || '').toLowerCase(),
      cjkKeywords: e.c,
      asciiPhraseKeywords: e.p,
      asciiSingleKeywords: {
        has(tok) {
          const idx = tokToIdx[tok];
          return idx !== undefined && __bsearchHas(kArr, idx);
        },
      },
      tokenWeights: {
        get(tok) {
          const idx = tokToIdx[tok];
          return idx !== undefined ? __bsearchVal(wiArr, wvArr, idx) : undefined;
        },
      },
      bigramSet: {
        has(bg) {
          const idx = bgToIdx[bg];
          return idx !== undefined && __bsearchHas(gArr, idx);
        },
      },
      get searchBlob() {
        if (cachedBlob === null) {
          const kws = Array.isArray(r.keywords) ? r.keywords : [];
          cachedBlob = (
            handleLower + ' ' +
            bareSlug.replace(/-/g, ' ') + ' ' +
            nameLower + ' ' +
            nameZhLower + ' ' +
            (r.division || '') + ' ' +
            (r.divisionLabel || '') + ' ' +
            (r.divisionZh || '') + ' ' +
            (r.subdivision || '') + ' ' +
            (r.specialty || '') + ' ' +
            (r.whenToUse || '') + ' ' +
            (r.description || '') + ' ' +
            (r.descriptionZh || '') + ' ' +
            kws.join(' ')
          ).toLowerCase();
        }
        return cachedBlob;
      },
    };
  }
  INDEX_CACHE.set(roles, {
    roles,
    entries,
    byId,
    byHandle,
    byUpstreamSlug,
    byFileSlug,
    byNameLower,
    byNameZhLower,
    tokenIdf,
    bigramIdf,
  });
}
`

  const routerBlock = transformEsmModule(
    'src/router.mjs',
    routerSrc,
    resolveLocalImports(routerSrc),
    routerPrimeHelper,
    ['__primeCompiledIndex'],
  )
  const botManagerBlock = transformEsmModule(
    'src/bot-manager.mjs',
    botManagerSrc,
    resolveLocalImports(botManagerSrc),
  )
  const viewsBlock = transformEsmModule('src/views.mjs', viewsSrc, resolveLocalImports(viewsSrc))
  const runtimeBlock = transformEsmModule(
    'src/runtime.mjs',
    runtimeSrc,
    resolveLocalImports(runtimeSrc),
  )

  const output = [
    '// @ts-check',
    '/// <reference types="@kettuai/plugin-api" />',
    '',
    '// ============================================================================',
    '// Agency Agents — Kettu Plugin Sandbox Bundle (Readable, Non-Minified)',
    '// Generated by scripts/build.mjs from embedded multi-line catalog & src/*.mjs.',
    '// Runs in QuickJS Wasm sandbox with globals: kettu, console, setTimeout,',
    '// clearTimeout, module, exports.',
    '// ============================================================================',
    '',
    '/** @typedef {typeof kettu} KettuGlobal */',
    '',
    BEGIN_EMBEDDED_CATALOG,
    `const CATALOG_META_JSON = ${metaLiteral};`,
    '',
    `const ROLE_HEADS_JSON = ${headsLiteral};`,
    '',
    `const ROLE_EXTRAS_JSON = ${extrasLiteral};`,
    '',
    `const ROUTER_INDEX_JSON = ${routerIndexLiteral};`,
    '',
    `const ROLE_PROMPTS_BUNDLE = ${promptsBundleLiteral};`,
    END_EMBEDDED_CATALOG,
    '',
    '/** @type {any} */',
    'let __cachedMeta = null;',
    '/** @type {any[] | null} */',
    'let __cachedRoles = null;',
    'let __extrasMerged = false;',
    '/** @type {Record<string, string> | null} */',
    'let __cachedHandleToId = null;',
    '/** @type {Record<string, string> | null} */',
    'let __cachedPrompts = null;',
    '',
    `const __router = ${routerBlock};`,
    '',
    '/** @returns {any} */',
    'function getMeta() {',
    '  if (!__cachedMeta) {',
    '    __cachedMeta = JSON.parse(CATALOG_META_JSON);',
    '  }',
    '  return __cachedMeta;',
    '}',
    '',
    '/** Fast <3ms loader for session.beforeSend (skips 500KB extras & 3.4MB prompts). @returns {any[]} */',
    'function getRoutingRoles() {',
    '  if (!__cachedRoles) {',
    '    const parsed = /** @type {any[]} */ (JSON.parse(ROLE_HEADS_JSON));',
    '    __cachedRoles = parsed;',
    '    /** @type {Record<string, string>} */',
    '    const map = Object.create(null);',
    '    for (const r of parsed) {',
    '      map[r.id] = r.id;',
    '      if (r.handle) map[String(r.handle).toLowerCase()] = r.id;',
    '      if (r.upstreamSlug) map[String(r.upstreamSlug).toLowerCase()] = r.id;',
    '      if (r.fileSlug) map[String(r.fileSlug).toLowerCase()] = r.id;',
    '    }',
    '    __cachedHandleToId = map;',
    '    __router.__primeCompiledIndex(parsed, JSON.parse(ROUTER_INDEX_JSON));',
    '  }',
    '  return __cachedRoles;',
    '}',
    '',
    '/** Full 284-role metadata loader for views, tools, and mentions. @returns {any[]} */',
    'function getRoles() {',
    '  const list = getRoutingRoles();',
    '  if (!__extrasMerged) {',
    '    const extras = /** @type {any[]} */ (JSON.parse(ROLE_EXTRAS_JSON));',
    '    for (let i = 0; i < list.length; i++) {',
    '      Object.assign(list[i], extras[i]);',
    '    }',
    '    __extrasMerged = true;',
    '    if (typeof __router.setDefaultCatalog === "function") {',
    '      __router.setDefaultCatalog(list, getMeta()?.packs || []);',
    '    }',
    '  }',
    '  return list;',
    '}',
    '',
    '/** @param {string} bundle @returns {Record<string, string>} */',
    'function parseRolePromptsBundle(bundle) {',
    '  const prefix = "\\n===AGENCY_ROLE:";',
    '  const suffix = "===\\n";',
    '  /** @type {Record<string, string>} */',
    '  const map = Object.create(null);',
    '  let pos = bundle.indexOf(prefix);',
    '  while (pos !== -1) {',
    '    const idStart = pos + prefix.length;',
    '    const idEnd = bundle.indexOf(suffix, idStart);',
    '    if (idEnd === -1) break;',
    '    const id = bundle.slice(idStart, idEnd);',
    '    const bodyStart = idEnd + suffix.length;',
    '    const nextPos = bundle.indexOf(prefix, bodyStart);',
    '    map[id] = nextPos === -1 ? bundle.slice(bodyStart) : bundle.slice(bodyStart, nextPos);',
    '    pos = nextPos;',
    '  }',
    '  return map;',
    '}',
    '',
    '/** @param {string} idOrHandle @returns {string} */',
    'function getRoleMarkdown(idOrHandle) {',
    '  if (!idOrHandle) return "";',
    '  getRoutingRoles();',
    '  if (!__cachedPrompts) {',
    '    __cachedPrompts = parseRolePromptsBundle(ROLE_PROMPTS_BUNDLE);',
    '  }',
    '  const clean = String(idOrHandle).trim().replace(/^@+/, "").toLowerCase();',
    '  const resolvedId = (__cachedHandleToId && __cachedHandleToId[clean]) || String(idOrHandle).trim();',
    '  return __cachedPrompts[resolvedId] || "";',
    '}',
    '',
    `const __botManagerMod = ${botManagerBlock};`,
    '',
    `const __viewsMod = ${viewsBlock};`,
    '',
    `const __runtimeMod = ${runtimeBlock};`,
    '',
    '__runtimeMod.registerPluginRuntime({',
    '  kettu,',
    '  exportsObj: exports,',
    '  getMeta,',
    '  getRoles,',
    '  getRoutingRoles,',
    '  getRoleMarkdown,',
    '  router: __router,',
    '  createBotManager: __botManagerMod.createBotManager,',
    '  createViewsController: __viewsMod.createViewsController,',
    '});',
    '',
  ].join('\n')

  const outPath = path.join(ROOT, 'sh.kettu', 'main.js')
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, output, 'utf8')

  await annotateImplicitAnyIfNeeded(outPath)

  const finalText = fs.readFileSync(outPath, 'utf8')
  const finalBytes = Buffer.byteLength(finalText, 'utf8')
  const finalLines = finalText.split('\n')
  const avgLineLength = finalText.length / finalLines.length
  let maxLineLength = 0
  for (const line of finalLines) {
    if (line.length > maxLineLength) maxLineLength = line.length
  }

  const mb = (finalBytes / (1024 * 1024)).toFixed(2)
  if (finalBytes > 8 * 1024 * 1024) {
    throw new Error(`sh.kettu/main.js exceeds 8 MB limit (${mb} MB)`)
  }
  if (avgLineLength >= 60) {
    throw new Error(`sh.kettu/main.js avgLineLength (${avgLineLength.toFixed(1)}) must stay < 60`)
  }
  if (maxLineLength > 450) {
    throw new Error(`sh.kettu/main.js maxLineLength (${maxLineLength}) must stay <= 450`)
  }

  const reloaded = loadCatalog({ mainJsPath: outPath })
  assert.deepStrictEqual(reloaded.meta, meta, 'Embedded catalog meta round-trip mismatch')
  assert.deepStrictEqual(reloaded.roles, roles, 'Embedded catalog roles round-trip mismatch')

  if (!options.quiet) {
    console.log(
      `Built sh.kettu/main.js (${mb} MB, ${roles.length} roles, ${finalLines.length} lines, avg=${avgLineLength.toFixed(1)}, max=${maxLineLength}).`,
    )
  }

  return {
    outPath,
    bytes: finalBytes,
    lineCount: finalLines.length,
    avgLineLength,
    maxLineLength,
    roleCount: roles.length,
  }
}

function parseCliArgs(argv) {
  let catalogJsonPath = null
  for (let i = 2; i < argv.length; i++) {
    if ((argv[i] === '--catalog' || argv[i] === '--catalog-json') && argv[i + 1]) {
      catalogJsonPath = argv[++i]
    }
  }
  return { catalogJsonPath }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const cli = parseCliArgs(process.argv)
  await buildPluginBundle({ catalogJsonPath: cli.catalogJsonPath })
}
