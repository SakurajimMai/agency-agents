/**
 * src/router.mjs
 *
 * Pure ES2022, QuickJS-safe bilingual (Chinese + English) specialist router,
 * multi-role team task decomposer, and role catalog search engine.
 *
 * Sandbox invariants:
 * - Pure standard ES2022 runtime primitives only (zero host or platform APIs).
 * - Uses a WeakMap-cached inverted token & CJK index keyed on the `roles`
 *   array reference so repeated routing calls finish in < 1 ms across 284 roles.
 */

let DEFAULT_ROLES = [];
let DEFAULT_PACKS = [];

const INDEX_CACHE = new WeakMap();
const STEM_CACHE = new Map();
const PAREN_STRIP_RE = /\s*\([^)]*\)|（[^）]*）/g;
const ZH_ROLE_SUFFIX_RE = /(开发工程师|自动化工程师|工程师|策略专家|运营策略师|内容策略师|策略师|运营专家|架构师|审计师|分析师|设计师|研究员|管理员|指挥官|专家|专员|顾问|经理|教练|导师|大师|开发者|agent)$/i;
const CJK_CHAR_RE = /[\u4e00-\u9fff]/;
const ASCII_ALNUM_RE = /[a-z0-9]/;

const CONVERSATIONAL_EXACT = new Set([
  'ok', 'okay', 'k', 'kk', 'yes', 'yep', 'yeah', 'yup', 'no', 'nope', 'nah',
  'sure', 'thanks', 'thank you', 'thx', 'ty', 'tysm', 'continue', 'go on',
  'go ahead', 'next', 'proceed', 'done', 'good', 'great', 'nice', 'cool',
  'awesome', 'perfect', 'lgtm', 'looks good', 'sounds good', 'got it',
  'understood', 'ack', 'roger', 'hi', 'hello', 'hey', 'yo', 'morning',
  'afternoon', 'evening', 'bye', 'goodbye', 'cancel', 'stop', 'wait',
  'retry', 'try again', 'again', 'yes please', 'no thanks', 'all good',
  '好', '好的', '好嘞', '好哒', '好呀', '好的呢', '行', '行的', '可以', '可以的',
  '没问题', '收到', '明白', '明白了', '知道了', '了解', '继续', '继续吧', '请继续',
  '往下', '下一步', '谢谢', '多谢', '感谢', '非常感谢', '辛苦了', '辛苦',
  '不用', '不用了', '算了', '取消', '停', '等一下', '是的', '是', '对', '对的',
  '没错', '嗯', '嗯嗯', '哦', '噢', '哈哈', '哈哈哈', '赞', '棒', '真棒', '太棒了',
  '完美', '不错', '挺好', '你好', '您好', '嗨', '哈喽', '早上好', '下午好',
  '晚上好', '在吗', '在不在', '再见', '拜拜', '重试', '再试一次', '再来一次',
]);

const EN_QUERY_STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'doing', 'for', 'from', 'get', 'give',
  'got', 'had', 'has', 'have', 'having', 'he', 'help', 'her', 'here', 'him',
  'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'let',
  'lets', 'like', 'make', 'may', 'me', 'might', 'more', 'most', 'must', 'my',
  'need', 'needs', 'now', 'of', 'on', 'one', 'only', 'or', 'other', 'our',
  'out', 'over', 'please', 'pls', 'should', 'so', 'some', 'such', 'take',
  'tell', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these',
  'they', 'thing', 'things', 'think', 'this', 'those', 'through', 'to', 'too',
  'up', 'us', 'use', 'using', 'very', 'want', 'wants', 'was', 'way', 'we',
  'well', 'were', 'what', 'when', 'where', 'which', 'who', 'why', 'will',
  'with', 'without', 'would', 'you', 'your', 'build', 'create', 'write',
  'implement', 'fix', 'check', 'look', 'task', 'project', 'system', 'work',
]);

const GENERIC_CJK_BIGRAMS = new Set([
  '帮我', '帮忙', '请帮', '我们', '你们', '他们', '这个', '那个', '一个', '一些',
  '一下', '怎么', '如何', '什么', '需要', '想要', '希望', '可以', '进行', '实现',
  '使用', '通过', '以及', '或者', '并且', '同时', '然后', '另外', '现在', '目前',
  '问题', '方案', '系统', '项目', '功能', '服务', '相关', '处理', '设计', '开发',
  '分析', '优化', '管理', '专家', '工程', '策略', '支持', '运营', '技术', '生成',
  '机器', '器人', '智能', '能体', '总调', '调度', '度官', '更新', '新记', '记录',
  '路由', '由器', '开关', '阈值', '派发', '入口', '按钮', '版本', '插件', '角色',
  '设置', '任务', '调优', '防误', '误触', '触发', '修复', '弱化', '创建', '独立',
]);

export const GENERIC_META_TOKENS = new Set([
  'bot', 'bots', 'agent', 'agents', 'ai', 'plugin', 'plugins', 'kettu',
  'role', 'roles', 'task', 'tasks', 'code', 'app', 'apps', 'system', 'systems',
  'tool', 'tools', 'feature', 'features', 'setting', 'settings', 'router',
  'routers', 'routing', 'dispatch', 'dispatches', 'handoff', 'handoffs',
  'mode', 'modes', 'threshold', 'thresholds', 'button', 'buttons',
  'version', 'versions', 'changelog', 'director', 'ag-director',
  '机器人', '智能体', '插件', '角色', '功能', '任务', '设置', '总调度官',
  '开关', '阈值', '路由', '派发', '入口', '按钮', '版本', '更新记录',
]);

function isGenericMetaToken(token) {
  const clean = String(token || '').trim().toLowerCase();
  if (!clean) return false;
  if (GENERIC_META_TOKENS.has(clean) || GENERIC_CJK_BIGRAMS.has(clean)) {
    return true;
  }
  if (!CJK_CHAR_RE.test(clean) && !clean.includes(' ')) {
    const stemmed = stemWord(clean);
    if (stemmed && GENERIC_META_TOKENS.has(stemmed)) return true;
  }
  return false;
}

// Colloquial intent synonyms bridging everyday Chinese/English phrasing to canonical role handles
const INTENT_SYNONYM_BRIDGES = [
  {
    patterns: ['写页面', '前端页面', '调样式', '网页样式', '组件封装', 'landing page ui', 'react component', 'vue component'],
    handles: ['ag-frontend-developer'],
    boost: 16,
    tag: 'frontend-ui',
  },
  {
    patterns: ['后端接口', '服务端开发', '微服务拆分', '设计api接口', 'backend service', 'microservice architecture'],
    handles: ['ag-backend-architect'],
    boost: 16,
    tag: 'backend-api',
  },
  {
    patterns: ['查bug', '看看这段代码', '代码有什么问题', 'review pr', 'review this pr', 'code review', '代码走查'],
    handles: ['ag-code-reviewer'],
    boost: 18,
    tag: 'code-review',
  },
  {
    patterns: ['慢sql', '慢查询', 'sql执行慢', '索引失效', 'explain analyze', 'slow query'],
    handles: ['ag-database-optimizer'],
    boost: 20,
    tag: 'sql-tuning',
  },
  {
    patterns: ['数据库主从', '高可用容灾', '主备切换', '时间点恢复', 'zero-downtime migration'],
    handles: ['ag-database-reliability-engineer'],
    boost: 18,
    tag: 'dbre',
  },
  {
    patterns: ['自动化部署', '写dockerfile', 'k8s部署', 'github actions流水线', 'ci/cd pipeline'],
    handles: ['ag-devops-automator'],
    boost: 17,
    tag: 'devops-cicd',
  },
  {
    patterns: ['线上挂了', '生产故障', '服务宕机', '线上事故', 'production outage', 'sev1 incident'],
    handles: ['ag-incident-response-commander'],
    boost: 20,
    tag: 'incident',
  },
  {
    patterns: ['写prd', '产品需求文档', '需求评审', '产品路线图', 'product requirements'],
    handles: ['ag-product-manager'],
    boost: 18,
    tag: 'prd',
  },
  {
    patterns: ['端到端测试', 'e2e测试', '浏览器自动化测试', 'playwright', 'cypress'],
    handles: ['ag-test-automation-engineer'],
    boost: 18,
    tag: 'e2e-test',
  },
  {
    patterns: ['压测', '并发压测', '吞吐量测试', 'load test', 'stress test', 'k6 benchmark'],
    handles: ['ag-performance-benchmarker'],
    boost: 18,
    tag: 'perf-test',
  },
  {
    patterns: ['渗透测试', '挖漏洞', '红队测试', 'sql注入测试', 'pentest', 'penetration test'],
    handles: ['ag-penetration-tester'],
    boost: 19,
    tag: 'pentest',
  },
  {
    patterns: ['vibe coding', 'vibe-coded', 'ai生成代码安全', 'rls越权', '硬编码密钥'],
    handles: ['ag-ai-code-sec-auditor'],
    boost: 22,
    tag: 'ai-code-audit',
  },
  {
    patterns: ['会议纪要', '整理会议录音', '提取行动项', 'meeting transcript', 'meeting minutes'],
    handles: ['ag-meeting-notes-specialist'],
    boost: 20,
    tag: 'meeting-notes',
  },
  {
    patterns: ['改简历', '简历优化', '求职简历', '匹配jd', 'tailor my resume', 'optimize my cv'],
    handles: ['ag-resume-tailor'],
    boost: 20,
    tag: 'resume',
  },
  {
    patterns: ['审合同', '法务审核', '风险条款', '合同审查', 'review this contract', 'redline nda'],
    handles: ['ag-legal-document-review'],
    boost: 20,
    tag: 'contract-review',
  },
  {
    patterns: ['小红书', '种草笔记', '小红书文案', 'rednote', 'xiaohongshu'],
    handles: ['ag-xiaohongshu-specialist'],
    boost: 22,
    tag: 'xiaohongshu',
  },
  {
    patterns: ['微信小程序', '小程序支付', '微信云开发', 'wxml', 'wechat mini program'],
    handles: ['ag-wechat-mini-program-developer'],
    boost: 22,
    tag: 'wechat-miniprogram',
  },
  {
    patterns: ['飞书机器人', '飞书卡片', '飞书多维表格', 'feishu', 'lark bot'],
    handles: ['ag-feishu-integration-developer'],
    boost: 22,
    tag: 'feishu',
  },
];

const TEAM_PACK_SIGNALS = [
  {
    packSlug: 'startup-mvp',
    patterns: ['startup mvp', 'build an mvp', 'from scratch mvp', '从0到1', '从零开发', '初创mvp', '做个mvp产品'],
  },
  {
    packSlug: 'enterprise-feature',
    patterns: ['enterprise feature', 'enterprise compliance', '企业级特性', '企业级系统改造', '大型企业功能'],
  },
  {
    packSlug: 'marketing-campaign',
    patterns: ['marketing campaign', 'multi-channel campaign', '营销战役', '全渠道推广', '整合营销方案', '多平台宣发'],
  },
  {
    packSlug: 'incident-response',
    patterns: ['incident response', 'production outage', '线上故障应急', '生产事故排查', '紧急宕机止血'],
  },
];

/**
 * Optionally registers default `roles` and `packs` so callers omitting `roles`
 * still work seamlessly.
 */
export function setDefaultCatalog(roles, packs = []) {
  if (Array.isArray(roles)) DEFAULT_ROLES = roles;
  if (Array.isArray(packs)) DEFAULT_PACKS = packs;
}

function slugifyAscii(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Lightweight deterministic English stemmer (QuickJS-safe, zero regex backtracking).
 */
export function stemWord(word) {
  if (!word || word.length <= 3) return word;
  const cached = STEM_CACHE.get(word);
  if (cached !== undefined) return cached;

  let w = word;
  if (w.endsWith('ies') && w.length > 4) {
    w = w.slice(0, -3) + 'y';
  } else if (w.endsWith('ing') && w.length > 5) {
    w = w.slice(0, -3);
    if (w.length > 3 && w[w.length - 1] === w[w.length - 2]) w = w.slice(0, -1);
  } else if (w.endsWith('tion') && w.length > 6) {
    w = w.slice(0, -4) + 't';
  } else if (w.endsWith('ment') && w.length > 6) {
    w = w.slice(0, -4);
  } else if (w.endsWith('ness') && w.length > 6) {
    w = w.slice(0, -4);
  } else if (w.endsWith('able') && w.length > 6) {
    w = w.slice(0, -4);
  } else if (w.endsWith('ed') && w.length > 4) {
    w = w.slice(0, -2);
  } else if (
    w.endsWith('es') &&
    w.length > 4 &&
    (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('zes') || w.endsWith('ses'))
  ) {
    w = w.slice(0, -2);
  } else if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
    w = w.slice(0, -1);
  }

  if (STEM_CACHE.size < 8192) {
    STEM_CACHE.set(word, w);
  }
  return w;
}

function addTokenWeight(tokenWeights, tok, weight) {
  if (!tok || tok.length < 2 || EN_QUERY_STOPWORDS.has(tok)) return;
  const prev = tokenWeights.get(tok) || 0;
  if (weight > prev) tokenWeights.set(tok, weight);
  const stemmed = stemWord(tok);
  if (stemmed !== tok && stemmed.length >= 3) {
    const prevS = tokenWeights.get(stemmed) || 0;
    const sw = weight * 0.85;
    if (sw > prevS) tokenWeights.set(stemmed, sw);
  }
}

function isAsciiAlnumCode(code) {
  return (code >= 97 && code <= 122) || (code >= 48 && code <= 57) || (code >= 65 && code <= 90);
}

function isAsciiTokenContCode(code) {
  return (
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 45 || // -
    code === 95 || // _
    code === 46 || // .
    code === 43 || // +
    code === 35    // #
  );
}

function extractAsciiTokens(lowerText) {
  const len = lowerText ? lowerText.length : 0;
  if (len < 2) return [];
  const out = [];
  let i = 0;
  while (i < len) {
    const startCode = lowerText.charCodeAt(i);
    if (!((startCode >= 97 && startCode <= 122) || (startCode >= 48 && startCode <= 57))) {
      i++;
      continue;
    }
    const start = i;
    i++;
    const limit = Math.min(len, start + 32);
    while (i < limit && isAsciiTokenContCode(lowerText.charCodeAt(i))) {
      i++;
    }
    let end = i;
    while (end > start) {
      const c = lowerText.charCodeAt(end - 1);
      if (c === 46 || c === 95 || c === 45) end--;
      else break;
    }
    if (end - start >= 2) {
      out.push(lowerText.slice(start, end));
    }
  }
  return out;
}

function extractCjkBigrams(text) {
  const len = text ? text.length : 0;
  if (len < 2) return [];
  const bigrams = [];
  const seen = new Set();
  let runStart = -1;
  for (let i = 0; i <= len; i++) {
    const code = i < len ? text.charCodeAt(i) : 0;
    const isCjk = code >= 0x4e00 && code <= 0x9fff;
    if (isCjk) {
      if (runStart === -1) runStart = i;
    } else if (runStart !== -1) {
      if (i - runStart >= 2) {
        for (let j = runStart; j < i - 1; j++) {
          const bg = text.slice(j, j + 2);
          if (!GENERIC_CJK_BIGRAMS.has(bg) && !seen.has(bg)) {
            seen.add(bg);
            bigrams.push(bg);
          }
        }
      }
      runStart = -1;
    }
  }
  return bigrams;
}

function hasAsciiBoundaryMatch(haystack, needle) {
  let pos = haystack.indexOf(needle);
  while (pos !== -1) {
    const beforeOk = pos === 0 || !isAsciiAlnumCode(haystack.charCodeAt(pos - 1));
    const afterPos = pos + needle.length;
    const afterOk = afterPos >= haystack.length || !isAsciiAlnumCode(haystack.charCodeAt(afterPos));
    if (beforeOk && afterOk) return true;
    pos = haystack.indexOf(needle, pos + 1);
  }
  return false;
}

function compileCatalog(roles) {
  const cached = INDEX_CACHE.get(roles);
  if (cached) return cached;

  const total = roles.length || 1;
  const byId = new Map();
  const byHandle = new Map();
  const byUpstreamSlug = new Map();
  const byFileSlug = new Map();
  const byNameLower = new Map();
  const byNameZhLower = new Map();

  const tokenDf = new Map();
  const bigramDf = new Map();

  const entries = new Array(roles.length);

  for (let i = 0; i < roles.length; i++) {
    const r = roles[i];
    const idLower = String(r.id || r.handle || '').toLowerCase();
    const handleLower = String(r.handle || r.id || '').toLowerCase();
    const bareSlug = handleLower.replace(/^ag-/, '');
    const upstreamSlug = String(r.upstreamSlug || bareSlug).toLowerCase();
    const fileSlug = String(r.fileSlug || '').toLowerCase();
    const nameLower = String(r.name || '').toLowerCase();
    const nameZhLower = String(r.nameZh || '').toLowerCase();
    const nameZhStem = nameZhLower
      .replace(PAREN_STRIP_RE, '')
      .replace(ZH_ROLE_SUFFIX_RE, '')
      .trim();

    if (idLower) byId.set(idLower, r);
    if (handleLower) byHandle.set(handleLower, r);
    if (bareSlug && !byUpstreamSlug.has(bareSlug)) byUpstreamSlug.set(bareSlug, r);
    if (upstreamSlug) byUpstreamSlug.set(upstreamSlug, r);
    if (fileSlug) byFileSlug.set(fileSlug, r);
    if (nameLower) byNameLower.set(nameLower, r);
    if (nameZhLower) byNameZhLower.set(nameZhLower, r);

    const kws = Array.isArray(r.keywords) ? r.keywords : [];
    const cjkKeywords = [];
    const asciiPhraseKeywords = [];
    const asciiSingleKeywords = new Set();
    const tokenWeights = new Map();

    const nameToks = extractAsciiTokens(nameLower);
    for (let t = 0; t < nameToks.length; t++) addTokenWeight(tokenWeights, nameToks[t], 4.2);
    const specToks = extractAsciiTokens(String(r.specialty || '').toLowerCase());
    for (let t = 0; t < specToks.length; t++) addTokenWeight(tokenWeights, specToks[t], 2.8);
    const whenToks = extractAsciiTokens(String(r.whenToUse || '').toLowerCase());
    for (let t = 0; t < whenToks.length; t++) addTokenWeight(tokenWeights, whenToks[t], 2.0);
    const descToks = extractAsciiTokens(String(r.description || '').toLowerCase());
    for (let t = 0; t < descToks.length; t++) addTokenWeight(tokenWeights, descToks[t], 1.3);

    for (let k = 0; k < kws.length; k++) {
      const kw = String(kws[k] || '').toLowerCase().trim();
      if (!kw || kw === handleLower) continue;
      if (CJK_CHAR_RE.test(kw)) {
        cjkKeywords.push(kw);
        if (ASCII_ALNUM_RE.test(kw)) {
          const kwToks = extractAsciiTokens(kw);
          for (let t = 0; t < kwToks.length; t++) addTokenWeight(tokenWeights, kwToks[t], 3.2);
        }
      } else if (kw.includes(' ')) {
        if (kw !== nameLower) asciiPhraseKeywords.push(kw);
        const kwToks = extractAsciiTokens(kw);
        for (let t = 0; t < kwToks.length; t++) addTokenWeight(tokenWeights, kwToks[t], 2.4);
      } else {
        asciiSingleKeywords.add(kw);
        addTokenWeight(tokenWeights, kw, 3.4);
      }
    }

    for (const tok of tokenWeights.keys()) {
      tokenDf.set(tok, (tokenDf.get(tok) || 0) + 1);
    }

    const zhCorpus = `${nameZhLower} ${r.descriptionZh || ''} ${cjkKeywords.join(' ')}`;
    const roleBigrams = extractCjkBigrams(zhCorpus);
    for (let b = 0; b < roleBigrams.length; b++) {
      const bg = roleBigrams[b];
      bigramDf.set(bg, (bigramDf.get(bg) || 0) + 1);
    }

    let cachedSearchBlob = null;

    entries[i] = {
      role: r,
      index: i,
      handleLower,
      bareSlug,
      nameLower,
      nameZhLower,
      nameZhStem: nameZhStem.length >= 2 ? nameZhStem : '',
      divisionLower: String(r.division || '').toLowerCase(),
      cjkKeywords,
      asciiPhraseKeywords,
      asciiSingleKeywords,
      tokenWeights,
      bigramSet: new Set(roleBigrams),
      get searchBlob() {
        if (cachedSearchBlob === null) {
          cachedSearchBlob = [
            handleLower,
            bareSlug.replace(/-/g, ' '),
            nameLower,
            nameZhLower,
            r.division || '',
            r.divisionLabel || '',
            r.divisionZh || '',
            r.subdivision || '',
            r.specialty || '',
            r.whenToUse || '',
            r.description || '',
            r.descriptionZh || '',
            kws.join(' '),
          ]
            .join(' ')
            .toLowerCase();
        }
        return cachedSearchBlob;
      },
    };
  }

  const tokenIdf = new Map();
  for (const [tok, df] of tokenDf.entries()) {
    tokenIdf.set(tok, Math.log(1 + total / df));
  }

  const bigramIdf = new Map();
  for (const [bg, df] of bigramDf.entries()) {
    bigramIdf.set(bg, Math.log(1 + total / df));
  }

  const compiled = {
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
  };

  INDEX_CACHE.set(roles, compiled);
  return compiled;
}

/**
 * Checks whether a user message is short conversational acknowledgement/filler
 * with no specialist routing signal.
 */
export function isConversationalNoise(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return true;

  // Never treat explicit @ag- handle or /agency slash command as noise
  if (/@ag-[a-z0-9_-]+/i.test(trimmed) || /^\/agency\b/i.test(trimmed)) {
    return false;
  }

  const stripped = trimmed
    .toLowerCase()
    .replace(/^[.,!?;:~`"'“”‘’()[\]{}<>、，。！？；：…\s-]+|[.,!?;:~`"'“”‘’()[\]{}<>、，。！？；：…\s-]+$/g, '')
    .replace(/\s+/g, ' ');

  if (!stripped) return true;
  if (/^\d{1,3}$/.test(stripped)) return true;
  if (CONVERSATIONAL_EXACT.has(stripped)) return true;

  // Short polite compound acknowledgements like "好的，谢谢" / "ok, thanks!" / "明白，继续吧"
  if (stripped.length <= 16) {
    const parts = stripped.split(/[,，。!！?？;；\s]+/).filter(Boolean);
    if (parts.length > 0 && parts.length <= 3 && parts.every((p) => CONVERSATIONAL_EXACT.has(p))) {
      return true;
    }
  }

  return false;
}

/**
 * Resolves a role by id, handle, @handle, upstreamSlug, fileSlug, exact name, or exact nameZh.
 */
export function resolveRole(identifier, roles = DEFAULT_ROLES) {
  if (!identifier || typeof identifier !== 'string') return null;
  const list = Array.isArray(roles) ? roles : DEFAULT_ROLES;
  if (list.length === 0) return null;

  const catalog = compileCatalog(list);
  const clean = identifier.trim().replace(/^@+/, '');
  if (!clean) return null;
  const lower = clean.toLowerCase();

  return (
    catalog.byId.get(lower) ||
    catalog.byHandle.get(lower) ||
    catalog.byHandle.get(`ag-${lower}`) ||
    catalog.byUpstreamSlug.get(lower) ||
    catalog.byFileSlug.get(lower) ||
    catalog.byNameLower.get(lower) ||
    catalog.byNameZhLower.get(lower) ||
    catalog.byUpstreamSlug.get(slugifyAscii(lower)) ||
    catalog.byHandle.get(`ag-${slugifyAscii(lower)}`) ||
    null
  );
}

function calibrateConfidence(rawScore, secondScore) {
  if (rawScore <= 0) return 0;
  // Smooth saturating curve calibrated across 284 roles:
  // rawScore ~ 6  -> ~28% (weak single hit, well below default 55% threshold)
  // rawScore ~ 14 -> ~58% (clear domain keyword hit)
  // rawScore ~ 18 -> ~68% (strong multi-keyword match)
  // rawScore ~ 30 -> ~84% (high-specificity match)
  // rawScore >= 45 -> ~92-97%
  const base = 100 * (1 - Math.exp(-rawScore / 17.5));
  const marginBonus = secondScore > 0
    ? Math.min(7, Math.max(0, (rawScore - secondScore) * 0.45))
    : Math.min(6, rawScore * 0.25);
  return Math.max(1, Math.min(98, Math.round(base + marginBonus)));
}

function scoreEntriesForText(rawText, catalog, divisionFilter = '') {
  const lower = rawText.toLowerCase();
  const rawTokens = extractAsciiTokens(lower);
  const queryTokens = [];
  const queryTokenSet = new Set();
  for (let i = 0; i < rawTokens.length; i++) {
    const t = rawTokens[i];
    if (!EN_QUERY_STOPWORDS.has(t) && !queryTokenSet.has(t)) {
      queryTokenSet.add(t);
      queryTokens.push(t);
    }
  }

  const queryBigrams = extractCjkBigrams(lower);
  let queryHasGenericMeta = queryTokens.some(isGenericMetaToken);
  if (!queryHasGenericMeta && CJK_CHAR_RE.test(lower)) {
    for (const metaTok of GENERIC_META_TOKENS) {
      if (CJK_CHAR_RE.test(metaTok) && lower.includes(metaTok)) {
        queryHasGenericMeta = true;
        break;
      }
    }
  }

  // Pre-evaluate colloquial intent synonym bridges
  const handleBoosts = new Map();
  for (let b = 0; b < INTENT_SYNONYM_BRIDGES.length; b++) {
    const bridge = INTENT_SYNONYM_BRIDGES[b];
    for (let p = 0; p < bridge.patterns.length; p++) {
      const pat = bridge.patterns[p];
      const matched = /[\u4e00-\u9fff]/.test(pat)
        ? lower.includes(pat)
        : hasAsciiBoundaryMatch(lower, pat);
      if (matched) {
        for (let h = 0; h < bridge.handles.length; h++) {
          const hKey = bridge.handles[h];
          const cur = handleBoosts.get(hKey);
          if (!cur || bridge.boost > cur.boost) {
            handleBoosts.set(hKey, { boost: bridge.boost, pat });
          }
        }
        break;
      }
    }
  }

  const scored = [];
  const entries = catalog.entries;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (divisionFilter && e.divisionLower !== divisionFilter) continue;

    let score = 0;
    let hasDomainSignal = false;
    const matched = [];
    const pushMatch = (kw) => {
      if (kw && matched.length < 8 && !matched.includes(kw)) matched.push(kw);
    };

    // 1. Bridge boost
    const bridgeHit = handleBoosts.get(e.handleLower);
    if (bridgeHit) {
      score += bridgeHit.boost;
      hasDomainSignal = true;
      pushMatch(bridgeHit.pat);
    }

    // 2. Exact role title / stem matches
    if (e.nameLower.length >= 3 && hasAsciiBoundaryMatch(lower, e.nameLower)) {
      score += 26;
      hasDomainSignal = true;
      pushMatch(e.nameLower);
    }
    if (e.nameZhLower && lower.includes(e.nameZhLower)) {
      score += 28;
      hasDomainSignal = true;
      pushMatch(e.nameZhLower);
    } else if (e.nameZhStem && e.nameZhStem.length >= 3 && lower.includes(e.nameZhStem)) {
      score += 18;
      hasDomainSignal = true;
      pushMatch(e.nameZhStem);
    }

    // 3. Multi-word English phrase matches
    for (let p = 0; p < e.asciiPhraseKeywords.length; p++) {
      const phrase = e.asciiPhraseKeywords[p];
      if (lower.includes(phrase) && hasAsciiBoundaryMatch(lower, phrase)) {
        const wordCount = phrase.split(' ').length;
        score += 7.5 + Math.min(wordCount * 2.2, 8);
        hasDomainSignal = true;
        pushMatch(phrase);
      }
    }

    // 4. Chinese domain keyword matches (dampening generic meta-words)
    for (let c = 0; c < e.cjkKeywords.length; c++) {
      const ckw = e.cjkKeywords[c];
      if (ckw !== e.nameZhLower && ckw !== e.nameZhStem && lower.includes(ckw)) {
        if (isGenericMetaToken(ckw)) {
          score += 1.2;
        } else {
          score += 5.0 + Math.min(ckw.length * 1.6, 9.5);
          hasDomainSignal = true;
        }
        pushMatch(ckw);
      }
    }

    // 5. IDF-weighted English token & stemmed matches (dampening generic meta-tokens)
    for (let t = 0; t < queryTokens.length; t++) {
      const qTok = queryTokens[t];
      const isGenericTok = isGenericMetaToken(qTok);
      const directWeight = e.tokenWeights.get(qTok);
      if (directWeight) {
        const idf = catalog.tokenIdf.get(qTok) || 1.5;
        if (isGenericTok) {
          score += directWeight * (0.65 + idf * 0.45) * 0.2;
        } else {
          const isExactKw = e.asciiSingleKeywords.has(qTok);
          score += directWeight * (0.65 + idf * 0.45) + (isExactKw ? 2.2 : 0);
          hasDomainSignal = true;
        }
        pushMatch(qTok);
      } else {
        const qStem = stemWord(qTok);
        if (qStem !== qTok && qStem.length >= 3) {
          const stemWeight = e.tokenWeights.get(qStem);
          if (stemWeight) {
            const idf = catalog.tokenIdf.get(qStem) || 1.3;
            const rawContribution = stemWeight * 0.75 * (0.6 + idf * 0.4);
            if (isGenericTok || isGenericMetaToken(qStem)) {
              score += rawContribution * 0.2;
            } else {
              score += rawContribution;
              hasDomainSignal = true;
            }
            pushMatch(qTok);
          }
        }
      }
    }

    // 6. High-IDF CJK bigram recall for natural Chinese phrasing variations
    let bigramScore = 0;
    for (let b = 0; b < queryBigrams.length; b++) {
      const bg = queryBigrams[b];
      if (e.bigramSet.has(bg)) {
        const idf = catalog.bigramIdf.get(bg) || 0;
        if (idf >= 2.2) {
          bigramScore += idf * 0.75;
        }
      }
    }
    if (bigramScore > 0) {
      score += Math.min(bigramScore, 14);
    }

    if (score > 0) {
      const genericOnly =
        !hasDomainSignal &&
        ((matched.length > 0 && matched.every(isGenericMetaToken)) ||
          (matched.length === 0 && bigramScore < 6 && queryHasGenericMeta));
      scored.push({
        role: e.role,
        rawScore: score,
        matchedKeywords: matched,
        genericOnly,
        suggestedHostBot: e.role.hostBotAffinity || null,
      });
    }
  }

  scored.sort((a, b) => {
    if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
    return a.role.handle.localeCompare(b.role.handle);
  });

  return scored;
}

/**
 * Scores and routes an incoming user message (Chinese, English, or mixed)
 * against the 284-role catalog in < 2 ms.
 */
export function routeMessage(text, rolesOrOptions = DEFAULT_ROLES, maybeOptions = {}) {
  const roles = Array.isArray(rolesOrOptions) ? rolesOrOptions : DEFAULT_ROLES;
  const options = Array.isArray(rolesOrOptions) ? (maybeOptions || {}) : (rolesOrOptions || {});

  const minConfidence = typeof options.minConfidence === 'number' ? options.minConfidence : 55;
  const topK = typeof options.topK === 'number' ? Math.max(1, options.topK) : 5;
  const divisionFilter = String(options.division || '').trim().toLowerCase();

  const rawText = String(text || '').trim();
  if (!rawText) {
    return {
      shouldRoute: false,
      reason: 'empty_message',
      isConversationalSkip: true,
      isMultiRole: false,
      confidence: 0,
      primary: null,
      candidates: [],
      explicitHandle: null,
    };
  }

  if (roles.length === 0) {
    return {
      shouldRoute: false,
      reason: 'no_match',
      isConversationalSkip: false,
      isMultiRole: false,
      confidence: 0,
      primary: null,
      candidates: [],
      explicitHandle: null,
    };
  }

  const catalog = compileCatalog(roles);

  // 1. Check explicit @ag-<slug> handle mention (resolving only genuine 284-specialist handles)
  const explicitMentionRe = /@(ag-[a-z0-9][a-z0-9_-]{0,31})\b/gi;
  let explicitRole = null;
  for (const match of rawText.matchAll(explicitMentionRe)) {
    const resolved = resolveRole(match[1], roles);
    if (resolved) {
      explicitRole = resolved;
      break;
    }
  }

  // 2. Fast conversational / acknowledgement skip filter
  if (!explicitRole && isConversationalNoise(rawText)) {
    return {
      shouldRoute: false,
      reason: 'conversational_skip',
      isConversationalSkip: true,
      isMultiRole: false,
      confidence: 0,
      primary: null,
      candidates: [],
      explicitHandle: null,
    };
  }

  const isSlashCommand = /^\/agency(?:-team|-hire)?\b/i.test(rawText);
  const cleanQuery = isSlashCommand
    ? rawText.replace(/^\/agency(?:-team|-hire)?\s*/i, '').trim() || rawText
    : rawText;

  const scored = scoreEntriesForText(cleanQuery, catalog, divisionFilter);

  if (explicitRole) {
    const rest = scored.filter((s) => s.role.handle !== explicitRole.handle);
    const secondRaw = rest[0]?.rawScore || 0;
    const primaryCandidate = {
      role: explicitRole,
      score: 100,
      confidence: 99,
      matchedKeywords: [`@${explicitRole.handle}`],
      suggestedHostBot: explicitRole.hostBotAffinity || null,
    };
    const otherCandidates = rest.slice(0, topK - 1).map((item, idx) => {
      const rawConf = calibrateConfidence(item.rawScore, rest[idx + 1]?.rawScore || secondRaw * 0.7);
      return {
        role: item.role,
        score: Math.round(item.rawScore * 100) / 100,
        confidence: item.genericOnly ? Math.min(rawConf, 20) : rawConf,
        matchedKeywords: item.matchedKeywords,
        suggestedHostBot: item.suggestedHostBot,
      };
    });
    return {
      shouldRoute: true,
      reason: 'explicit_handle',
      isConversationalSkip: false,
      isMultiRole: otherCandidates.length > 0 && otherCandidates[0].confidence >= 60 && otherCandidates[0].role.division !== explicitRole.division,
      confidence: 99,
      primary: primaryCandidate,
      candidates: [primaryCandidate, ...otherCandidates],
      explicitHandle: explicitRole.handle,
    };
  }

  if (scored.length === 0) {
    return {
      shouldRoute: false,
      reason: 'no_match',
      isConversationalSkip: false,
      isMultiRole: false,
      confidence: 0,
      primary: null,
      candidates: [],
      explicitHandle: null,
    };
  }

  const candidates = scored.slice(0, topK).map((item, idx) => {
    const nextScore = idx === 0 ? (scored[1]?.rawScore || 0) : (scored[idx + 1]?.rawScore || 0);
    const rawConf = calibrateConfidence(item.rawScore, nextScore);
    return {
      role: item.role,
      score: Math.round(item.rawScore * 100) / 100,
      confidence: item.genericOnly ? Math.min(rawConf, 20) : rawConf,
      matchedKeywords: item.matchedKeywords,
      genericOnly: Boolean(item.genericOnly),
      suggestedHostBot: item.suggestedHostBot,
    };
  });

  const primary = candidates[0];

  if (primary.genericOnly) {
    return {
      shouldRoute: false,
      reason: 'generic_only',
      isConversationalSkip: false,
      isMultiRole: false,
      confidence: primary.confidence,
      primary,
      candidates,
      explicitHandle: null,
    };
  }

  // Detect multi-role signal across complementary divisions/specialties
  let distinctHighCount = 1;
  const seenDivs = new Set([primary.role.division]);
  const primaryKwSet = new Set(primary.matchedKeywords);
  for (let i = 1; i < candidates.length; i++) {
    const c = candidates[i];
    if (c.confidence < Math.max(45, minConfidence)) break;
    const novelHits = c.matchedKeywords.filter((k) => !primaryKwSet.has(k));
    if (novelHits.length >= 1 && (!seenDivs.has(c.role.division) || novelHits.length >= 2)) {
      distinctHighCount++;
      seenDivs.add(c.role.division);
    }
  }
  const hasMultiConjunction = /(?:同时|并且|另外|再加上|以及|全栈|端到端从0到1|and also|plus|end-to-end full-stack|;\s*)/i.test(cleanQuery);
  const isMultiRole = distinctHighCount >= 2 && (hasMultiConjunction || seenDivs.size >= 2 && candidates[1]?.confidence >= 56);

  const effectiveMin = isSlashCommand ? Math.min(minConfidence, 20) : minConfidence;
  const shouldRoute = primary.confidence >= effectiveMin;

  return {
    shouldRoute,
    reason: !shouldRoute
      ? 'below_confidence'
      : isSlashCommand
        ? 'command_trigger'
        : isMultiRole
          ? 'multi_role_match'
          : 'matched_specialist',
    isConversationalSkip: false,
    isMultiRole,
    confidence: primary.confidence,
    primary,
    candidates,
    explicitHandle: null,
  };
}

function splitTaskClauses(rawText) {
  const parts = rawText
    .replace(/\r\n/g, '\n')
    .split(/(?:\n+|；|;|。|！|!|\b(?:and then|also|plus)\b|，(?:同时|并且|另外|再|然后)|,(?:\s*and\s+|\s*then\s+))/i)
    .map((s) => s.replace(/^\s*(?:\d+[.)、]|[-*•])\s*/, '').trim())
    .filter((s) => s.length >= 4);
  return parts.length > 1 ? parts : [rawText];
}

/**
 * Decomposes a complex multi-discipline user request into 2–5 complementary
 * specialist roles (plus a matched NEXUS team pack when applicable).
 */
export function decomposeTeamTask(text, rolesOrOptions = DEFAULT_ROLES, packsOrOptions = DEFAULT_PACKS, maybeOptions = {}) {
  const roles = Array.isArray(rolesOrOptions) ? rolesOrOptions : DEFAULT_ROLES;
  const packs = Array.isArray(packsOrOptions) ? packsOrOptions : DEFAULT_PACKS;
  const options = !Array.isArray(rolesOrOptions)
    ? (rolesOrOptions || {})
    : !Array.isArray(packsOrOptions)
      ? (packsOrOptions || {})
      : (maybeOptions || {});

  const maxMembers = typeof options.maxMembers === 'number' ? Math.min(Math.max(options.maxMembers, 2), 6) : 4;
  const rawText = String(text || '').trim();

  if (!rawText || roles.length === 0 || isConversationalNoise(rawText)) {
    return { isMultiRole: false, confidence: 0, members: [], matchedPack: null };
  }

  const catalog = compileCatalog(roles);
  const lower = rawText.toLowerCase();
  const isZh = /[\u4e00-\u9fff]/.test(rawText);

  // 1. Match NEXUS scenario pack if applicable
  let matchedPack = null;
  for (let i = 0; i < TEAM_PACK_SIGNALS.length; i++) {
    const sig = TEAM_PACK_SIGNALS[i];
    if (sig.patterns.some((p) => lower.includes(p))) {
      matchedPack = packs.find((pk) => pk.slug === sig.packSlug) || { slug: sig.packSlug };
      break;
    }
  }
  if (!matchedPack && packs.length > 0) {
    for (let i = 0; i < packs.length; i++) {
      const pk = packs[i];
      const pkKws = Array.isArray(pk.keywords) ? pk.keywords : [];
      if (pkKws.some((kw) => kw.length >= 3 && lower.includes(kw.toLowerCase()))) {
        matchedPack = pk;
        break;
      }
    }
  }

  // 2. Clause-by-clause specialist assignment
  const clauses = splitTaskClauses(rawText);
  const selectedByHandle = new Map();

  for (let c = 0; c < clauses.length; c++) {
    const clause = clauses[c];
    const clauseScored = scoreEntriesForText(clause, catalog);
    if (clauseScored.length === 0) continue;
    const top = clauseScored[0];
    const conf = calibrateConfidence(top.rawScore, clauseScored[1]?.rawScore || 0);
    if (conf >= 38) {
      const existing = selectedByHandle.get(top.role.handle);
      if (!existing || conf > existing.confidence) {
        selectedByHandle.set(top.role.handle, {
          role: top.role,
          confidence: conf,
          matchedKeywords: top.matchedKeywords,
          subTaskHint: clause.length <= 90 ? clause : clause.slice(0, 87) + '…',
          suggestedHostBot: top.suggestedHostBot,
        });
      }
    }
  }

  // 3. Complementary set-cover over full-text candidates
  const fullRoute = routeMessage(rawText, roles, { topK: 12, minConfidence: 30 });
  const coveredKeywords = new Set();
  for (const m of selectedByHandle.values()) {
    for (const kw of m.matchedKeywords) coveredKeywords.add(kw);
  }

  for (let i = 0; i < fullRoute.candidates.length; i++) {
    if (selectedByHandle.size >= maxMembers) break;
    const cand = fullRoute.candidates[i];
    if (selectedByHandle.has(cand.role.handle)) continue;
    if (selectedByHandle.size === 0 && cand.confidence >= 35) {
      selectedByHandle.set(cand.role.handle, {
        role: cand.role,
        confidence: cand.confidence,
        matchedKeywords: cand.matchedKeywords,
        subTaskHint: isZh
          ? `负责 ${cand.role.nameZh}（${cand.matchedKeywords.slice(0, 3).join(' / ') || cand.role.divisionZh}）`
          : `Owns ${cand.role.name} (${cand.matchedKeywords.slice(0, 3).join(', ') || cand.role.specialty})`,
        suggestedHostBot: cand.suggestedHostBot,
      });
      for (const kw of cand.matchedKeywords) coveredKeywords.add(kw);
      continue;
    }

    const novelKeywords = cand.matchedKeywords.filter((kw) => !coveredKeywords.has(kw));
    if (cand.confidence >= 44 && novelKeywords.length >= 1) {
      // Avoid stacking two nearly identical roles in the same narrow sub-specialty unless novelKeywords >= 2
      const sameDivisionCount = [...selectedByHandle.values()].filter((m) => m.role.division === cand.role.division).length;
      if (sameDivisionCount === 0 || novelKeywords.length >= 2 || cand.role.hostBotAffinity !== [...selectedByHandle.values()][0]?.role.hostBotAffinity) {
        selectedByHandle.set(cand.role.handle, {
          role: cand.role,
          confidence: cand.confidence,
          matchedKeywords: cand.matchedKeywords,
          subTaskHint: isZh
            ? `负责 ${cand.role.nameZh}：${novelKeywords.slice(0, 3).join('、')}`
            : `Focus on ${cand.role.name}: ${novelKeywords.slice(0, 3).join(', ')}`,
          suggestedHostBot: cand.suggestedHostBot,
        });
        for (const kw of novelKeywords) coveredKeywords.add(kw);
      }
    }
  }

  // 4. If a NEXUS pack matched and fewer than 3 specialists were selected, seed core pack leads
  if (matchedPack && Array.isArray(matchedPack.groups) && selectedByHandle.size < 3) {
    const coreHandles = matchedPack.groups[0]?.handles || [];
    for (let i = 0; i < coreHandles.length && selectedByHandle.size < maxMembers; i++) {
      const r = resolveRole(coreHandles[i], roles);
      if (r && !selectedByHandle.has(r.handle) && r.handle !== 'ag-agents-orchestrator') {
        selectedByHandle.set(r.handle, {
          role: r,
          confidence: Math.max(60, fullRoute.confidence),
          matchedKeywords: [matchedPack.slug],
          subTaskHint: isZh
            ? `${matchedPack.titleZh || matchedPack.title} 核心角色：${r.nameZh}`
            : `${matchedPack.title} core specialist: ${r.specialty || r.name}`,
          suggestedHostBot: r.hostBotAffinity || null,
        });
      }
    }
  }

  const members = [...selectedByHandle.values()]
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, maxMembers);

  const isMultiRole = members.length >= 2 && (clauses.length >= 2 || matchedPack !== null || members[1].confidence >= 48);
  const avgConfidence = members.length > 0
    ? Math.round(members.reduce((sum, m) => sum + m.confidence, 0) / members.length)
    : 0;

  return {
    isMultiRole,
    confidence: members[0] ? Math.max(members[0].confidence, avgConfidence) : 0,
    members: isMultiRole ? members : members.slice(0, 1),
    matchedPack,
  };
}

/**
 * Fast bilingual search/filter over the role catalog for search bars, `@` mentions,
 * and catalog views.
 */
export function searchRoles(query, rolesOrOptions = DEFAULT_ROLES, maybeOptions = {}) {
  const roles = Array.isArray(rolesOrOptions) ? rolesOrOptions : DEFAULT_ROLES;
  const options = Array.isArray(rolesOrOptions) ? (maybeOptions || {}) : (rolesOrOptions || {});

  const divisionFilter = String(options.division || '').trim().toLowerCase();
  const limit = typeof options.limit === 'number' && options.limit > 0 ? options.limit : 20;

  if (roles.length === 0) return [];
  const catalog = compileCatalog(roles);

  const q = String(query || '').trim().toLowerCase().replace(/^@+/, '');
  if (!q) {
    const filtered = divisionFilter
      ? roles.filter((r) => String(r.division || '').toLowerCase() === divisionFilter)
      : roles;
    return filtered.slice(0, limit);
  }

  const qTokens = q.split(/\s+/).filter(Boolean);
  const results = [];

  for (let i = 0; i < catalog.entries.length; i++) {
    const e = catalog.entries[i];
    if (divisionFilter && e.divisionLower !== divisionFilter) continue;

    let rank = 0;
    if (e.handleLower === q || e.bareSlug === q || e.nameLower === q || e.nameZhLower === q) {
      rank += 120;
    } else if (e.handleLower.startsWith(q) || e.bareSlug.startsWith(q) || e.nameLower.startsWith(q) || e.nameZhLower.startsWith(q)) {
      rank += 80;
    } else if (e.handleLower.includes(q) || e.nameLower.includes(q) || e.nameZhLower.includes(q)) {
      rank += 55;
    }

    if (e.searchBlob.includes(q)) {
      rank += 25;
    }

    let allTokensHit = qTokens.length > 1;
    for (let t = 0; t < qTokens.length; t++) {
      const tok = qTokens[t];
      if (e.nameLower.includes(tok) || e.nameZhLower.includes(tok) || e.handleLower.includes(tok)) {
        rank += 18;
      } else if (e.searchBlob.includes(tok)) {
        rank += 8;
      } else {
        allTokensHit = false;
      }
    }
    if (allTokensHit) rank += 22;

    if (rank > 0) {
      results.push({ role: e.role, rank });
    }
  }

  if (results.length === 0) {
    // Fallback to semantic router scoring when user types a natural-language sentence into search
    const routed = routeMessage(q, roles, { topK: limit, minConfidence: 10, division: divisionFilter });
    return routed.candidates.map((c) => c.role);
  }

  results.sort((a, b) => {
    if (b.rank !== a.rank) return b.rank - a.rank;
    return a.role.handle.localeCompare(b.role.handle);
  });

  return results.slice(0, limit).map((r) => r.role);
}
