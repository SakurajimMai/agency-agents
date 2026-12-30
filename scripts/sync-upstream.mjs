#!/usr/bin/env node
/**
 * sync-upstream.mjs
 *
 * Repeatable catalog builder that parses an upstream checkout of
 * https://github.com/msitarzewski/agency-agents (plus `data/i18n-zh-supplement.json`),
 * validates every specialist role against Kettu Bot constraints, and rebuilds the
 * human-readable multi-line embedded catalog directly inside `sh.kettu/main.js`
 * (optionally writing a plain UTF-8 JSON snapshot outside the repository when `--out` is passed).
 *
 * Usage:
 *   node scripts/sync-upstream.mjs [--upstream /path/to/agency-agents] [--out /tmp/agency-catalog.json]
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildPluginBundle } from './build.mjs';
import { sanitizePromptExamplesForTier2Scanner } from './catalog-loader.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

export const HANDLE_REGEX = /^[a-z0-9][a-z0-9_-]{0,31}$/;
export const MAX_HANDLE_LEN = 32;
export const MAX_NAME_LEN = 60;
export const MAX_DESC_LEN = 240;
export const MAX_ROLE_MARKDOWN_LEN = 20000;
export const TARGET_ROLE_MARKDOWN_LEN = 13800;

export const VALID_AVATAR_PRESETS = [
  'whale', 'fox', 'elephant', 'penguin', 'rabbit', 'bear',
  'owl', 'lion', 'turtle', 'snail', 'bat', 'lamb',
];

export const VALID_AVATAR_PALETTES = [
  'fox', 'slate', 'sage', 'indigo', 'amber', 'rose', 'cyan', 'plum',
];

export const DIVISION_META = {
  academic: { label: 'Academic', zh: '学术研究', emoji: '📚' },
  design: { label: 'Design', zh: '设计创意', emoji: '🎨' },
  engineering: { label: 'Engineering', zh: '工程研发', emoji: '💻' },
  finance: { label: 'Finance', zh: '财务金融', emoji: '💵' },
  'game-development': { label: 'Game Development', zh: '游戏开发', emoji: '🎮' },
  gis: { label: 'GIS', zh: '地理信息', emoji: '🌍' },
  healthcare: { label: 'Healthcare', zh: '医疗健康', emoji: '🏥' },
  marketing: { label: 'Marketing', zh: '市场增长', emoji: '📢' },
  'paid-media': { label: 'Paid Media', zh: '付费投放', emoji: '💰' },
  product: { label: 'Product', zh: '产品管理', emoji: '📊' },
  'project-management': { label: 'Project Management', zh: '项目管理', emoji: '🎬' },
  research: { label: 'Research', zh: '情报研究', emoji: '🔍' },
  sales: { label: 'Sales', zh: '销售商务', emoji: '💼' },
  security: { label: 'Security', zh: '安全合规', emoji: '🔒' },
  'spatial-computing': { label: 'Spatial Computing', zh: '空间计算', emoji: '🥽' },
  specialized: { label: 'Specialized', zh: '专项专家', emoji: '🎯' },
  support: { label: 'Support', zh: '运营支持', emoji: '🛟' },
  testing: { label: 'Testing', zh: '测试质量', emoji: '🧪' },
};

const PACK_ZH_META = {
  'startup-mvp': {
    titleZh: '初创产品 MVP 敏捷构建',
    summaryZh: '从想法到真实用户可用的线上产品，快速迭代且不跳过质量门禁。',
    keywords: ['startup mvp', 'mvp', '从0到1', '初创产品', '全栈开发', '快速上线'],
  },
  'enterprise-feature': {
    titleZh: '企业级特性研发交付',
    summaryZh: '在既有企业级产品中交付重大特性，满足严苛合规、安全、性能与多方对齐门禁。',
    keywords: ['enterprise feature', '企业级项目', '大型特性交付', '合规上线', '企业软件'],
  },
  'marketing-campaign': {
    titleZh: '多渠道整合营销战役',
    summaryZh: '跨平台发起品牌一致的协同营销推广活动，驱动可度量的获客增长与社区互动。',
    keywords: ['marketing campaign', '营销战役', '多渠道推广', '品牌投放', '全网宣发'],
  },
  'incident-response': {
    titleZh: '线上故障应急响应与复盘',
    summaryZh: '从生产故障感知、快速止血恢复到证据验证与深度复盘的闭环应急团队。',
    keywords: ['incident response', '线上故障', '生产事故', '紧急止血', '宕机排查', 'sev1', 'p0'],
  },
};

const HOST_BOT_AFFINITY = {
  'Frontend Developer': 'frontend',
  'UI Designer': 'frontend',
  'UX Architect': 'frontend',
  'Backend Architect': 'backend',
  'API Platform Engineer': 'backend',
  'Senior Developer': 'backend',
  'Software Architect': 'leader',
  'Agents Orchestrator': 'leader',
  'Multi-Agent Systems Architect': 'leader',
  'Master Plan Architect': 'leader',
  'Senior Project Manager': 'leader',
  'Test Automation Engineer': 'qaengineer',
  'API Tester': 'qaengineer',
  'Reality Checker': 'qaengineer',
  'Evidence Collector': 'qaengineer',
  'Performance Benchmarker': 'qaengineer',
  'Test Results Analyzer': 'qaengineer',
  'Code Reviewer': 'codereviewe',
  'UI Finish-Gate Reviewer': 'codereviewe',
  'Minimal Change Engineer': 'codereviewe',
  'DevOps Automator': 'aiops',
  'SRE': 'aiops',
  'Infrastructure Maintainer': 'aiops',
  'Incident Response Commander': 'aiops',
  'Platform Engineer': 'aiops',
  'Product Manager': 'product-manager',
  'Sprint Prioritizer': 'product-manager',
  'Feedback Synthesizer': 'product-manager',
  'Application Security Engineer': 'security-engineer',
  'Security Architect': 'security-engineer',
  'Senior SecOps Engineer': 'security-engineer',
  'AI-Generated Code Security Auditor': 'security-engineer',
  'Penetration Tester': 'security-engineer',
  'Cloud Security Architect': 'security-engineer',
  'Database Optimizer': 'dba',
  'Database Reliability Engineer': 'dba',
  'GaussDB Expert Engineer': 'dba',
  'Data Engineer': 'dba',
};

const ROLE_KEYWORD_BOOSTS = {
  'Frontend Developer': ['react', 'nextjs', 'next.js', 'vue', 'angular', 'svelte', 'typescript', 'tailwind', 'css', 'html', 'core web vitals', 'lighthouse', 'pwa', 'virtualization', '前端', '前端开发', '网页开发', 'UI组件', '组件开发', '虚拟列表', '前端性能'],
  'Backend Architect': ['backend', 'rest api', 'graphql', 'microservices', 'postgresql', 'redis', 'kafka', 'distributed systems', '后端', '后端开发', '服务端架构', '微服务', '高并发', '接口设计'],
  'Mobile App Builder': ['ios', 'android', 'react native', 'flutter', 'swift', 'kotlin', '移动端', 'App开发', '手机应用', '跨端开发'],
  'AI Engineer': ['llm', 'machine learning', 'pytorch', 'openai', 'anthropic', 'inference', '人工智能', '大模型应用', '机器学习', 'AI开发'],
  'DevOps Automator': ['ci/cd', 'docker', 'kubernetes', 'k8s', 'github actions', 'gitlab ci', 'terraform', '自动化部署', '持续集成', '容器化', '流水线', '运维自动化'],
  'Rapid Prototyper': ['mvp', 'poc', 'hackathon', 'prototype', '快速原型', '概念验证', '敏捷验证', 'Demo开发'],
  'Senior Developer': ['laravel', 'livewire', 'php', 'clean architecture', '高级开发', '复杂业务实现', '全栈开发'],
  'Autonomous Optimization Architect': ['llm router', 'model routing', 'token cost', 'shadow testing', '模型路由', '大模型降本', '影子测试'],
  'Embedded Firmware Engineer': ['rtos', 'freertos', 'esp32', 'stm32', 'nordic', 'c/c++', 'uart', 'spi', 'i2c', '嵌入式', '单片机', '固件开发', '硬件驱动'],
  'Incident Response Commander': ['sev1', 'pagerduty', 'postmortem', 'on-call', 'outage', '线上故障', '故障应急', '事故复盘', '应急指挥'],
  'Solidity Smart Contract Engineer': ['solidity', 'evm', 'ethereum', 'foundry', 'hardhat', 'erc20', 'defi', 'web3', '智能合约', '以太坊', '链上合约', 'Gas优化'],
  'Technical Writer': ['api docs', 'readme', 'tutorial', 'openapi docs', 'markdown docs', '技术文档', '开发文档', '接口文档', '使用手册'],
  'WeChat Mini Program Developer': ['miniprogram', 'wxml', 'wxss', 'wechat pay', '微信小程序', '小程序开发', '微信支付', '微信云开发'],
  'Code Reviewer': ['code review', 'pr review', 'pull request', 'static analysis', '代码审查', '代码评审', 'Review代码', '查Bug'],
  'Database Optimizer': ['postgresql', 'mysql', 'explain analyze', 'indexing', 'slow query', '数据库调优', '慢查询优化', 'SQL优化', '索引设计'],
  'Git Workflow Master': ['git', 'rebase', 'trunk-based', 'gitflow', 'conventional commits', '分支管理', 'Git冲突', '提交规范'],
  'Software Architect': ['system design', 'ddd', 'domain-driven design', 'adr', 'event-driven', '系统架构', '领域驱动设计', '架构选型', '技术架构'],
  'SRE': ['sre', 'slo', 'sli', 'error budget', 'prometheus', 'grafana', 'opentelemetry', 'chaos engineering', '稳定性', '可观测性', '监控告警', '容量规划'],
  'Data Engineer': ['etl', 'elt', 'spark', 'dbt', 'airflow', 'snowflake', 'bigquery', 'lakehouse', '数据仓库', '数仓开发', '数据管道', '离线实时数仓'],
  'Feishu Integration Developer': ['feishu', 'lark', 'feishu bot', 'bitable', '飞书', '飞书机器人', '飞书卡片', '多维表格', '飞书审批'],
  'UI Designer': ['figma', 'design system', 'design tokens', 'visual hierarchy', 'UI设计', '界面设计', '设计规范', '视觉组件库'],
  'UX Researcher': ['user interview', 'usability test', 'survey', 'jtbd', '用研', '用户调研', '用户访谈', '可用性测试'],
  'UX Architect': ['information architecture', 'css architecture', 'wireframe', 'interaction flow', '交互架构', '信息架构', '前端样式体系'],
  'Brand Guardian': ['brand identity', 'tone of voice', 'brand guidelines', '品牌策略', '品牌视觉', '品牌调性', '品牌规范'],
  'Growth Hacker': ['viral loop', 'plg', 'product-led growth', 'activation', 'retention', 'funnel', '用户增长', '裂变增长', '转化漏斗', '获客实验'],
  'Content Creator': ['copywriting', 'editorial calendar', 'blog post', 'storytelling', '文案写作', '内容营销', '自媒体文案', '选题规划'],
  'Xiaohongshu Specialist': ['xiaohongshu', 'rednote', 'xhs', '小红书', '小红书种草', '爆款笔记', '图文笔记'],
  'WeChat Official Account Manager': ['wechat oa', '微信公众号', '公众号推文', '公众号排版', '公众号涨粉', '订阅号', '服务号'],
  'Zhihu Strategist': ['zhihu', '知乎', '知乎回答', '知乎文章', '知乎好物', '知识营销'],
  'Baidu SEO Specialist': ['baidu seo', 'icp', '百度SEO', '百度收录', '百度搜索排名', '站长平台'],
  'Bilibili Content Strategist': ['bilibili', 'b站', 'up主', '弹幕', 'B站运营', '中长视频脚本'],
  'Douyin Strategist': ['douyin', '抖音', '抖音运营', '短视频脚本', '黄金三秒', '直播引流'],
  'Kuaishou Strategist': ['kuaishou', '快手', '老铁经济', '下沉市场', '快手直播'],
  'Weibo Strategist': ['weibo', '微博', '热搜话题', '超话运营', '微博营销'],
  'Private Domain Operator': ['wecom', '企业微信', '私域流量', '社群运营', '企微SOP', '朋友圈运营'],
  'China E-Commerce Operator': ['taobao', 'tmall', 'pinduoduo', 'jd', '淘宝运营', '天猫', '拼多多', '国内电商', '大促活动'],
  'Cross-Border E-Commerce Specialist': ['amazon fba', 'shopee', 'lazada', 'tiktok shop', 'shopify', '跨境电商', '亚马逊运营', '出海电商', '海外仓'],
  'Livestream Commerce Coach': ['live commerce', '直播带货', '主播话术', '逼单留人', '直播间起号', '千川投流'],
  'SEO Specialist': ['seo', 'core web vitals', 'backlinks', 'schema.org', 'keyword research', '谷歌SEO', '自然搜索流量', '关键词排名', '技术SEO'],
  'Product Manager': ['prd', 'roadmap', 'product discovery', 'okr', 'kpi', 'gtm', '产品经理', '需求文档', '产品规划', '产品路线图', '需求评审'],
  'Sprint Prioritizer': ['agile', 'scrum', 'rice', 'moscow', 'backlog grooming', '迭代规划', '需求排期', '优先级评估'],
  'Trend Researcher': ['market research', 'competitor analysis', 'tam sam som', '市场调研', '竞品分析', '行业趋势'],
  'Senior Project Manager': ['wbs', 'scope management', 'milestone', 'risk register', '项目排期', '任务拆解', '范围控制', '交付管理'],
  'Jira Workflow Steward': ['jira', 'ticket hygiene', 'traceability', 'Jira管理', '工单流转', '研发流程规范'],
  'Evidence Collector': ['visual qa', 'screenshot verification', 'bug report', '截图验收', '视觉走查', '缺陷取证'],
  'Reality Checker': ['release gate', 'production readiness', 'go/no-go', '上线验收', '发版把关', '质量门禁'],
  'Performance Benchmarker': ['k6', 'locust', 'jmeter', 'load testing', 'latency', 'throughput', '压测', '性能测试', '并发压测', '基准测试'],
  'API Tester': ['postman', 'contract testing', 'rest testing', 'status codes', '接口测试', 'API自动化测试', '契约测试'],
  'Accessibility Auditor': ['wcag', 'axe-core', 'nvda', 'voiceover', 'a11y audit', '无障碍测试', '无障碍审计', '读屏测试'],
  'Agents Orchestrator': ['multi-agent workflow', 'swarm', 'pipeline coordinator', '多智能体协同', '任务编排', 'Agent调度'],
  'MCP Builder': ['model context protocol', 'mcp server', 'json-rpc', 'mcp tools', 'MCP开发', 'MCP服务器', '工具扩展'],
  'LSP/Index Engineer': ['language server protocol', 'lsp', 'tree-sitter', 'scip', 'lsif', '代码索引', '语法分析服务', '语言服务器'],
  'ZK Steward': ['zettelkasten', 'obsidian', 'second brain', 'atomic notes', '卡片盒笔记', '双链笔记', '知识库整理'],
  'Document Generator': ['docx', 'pptx', 'xlsx', 'pdf report', 'reportlab', 'python-docx', '自动生成文档', '生成PPT', '导出Excel报表'],
};

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
  'how', 'in', 'into', 'is', 'it', 'its', 'not', 'of', 'on', 'or', 'our', 'out',
  'so', 'that', 'the', 'their', 'them', 'then', 'this', 'through', 'to', 'up',
  'use', 'using', 'via', 'was', 'we', 'what', 'when', 'where', 'which', 'who',
  'will', 'with', 'without', 'you', 'your', 'across', 'all', 'any', 'both',
  'built', 'can', 'clear', 'complete', 'complex', 'comprehensive', 'core',
  'create', 'creates', 'creating', 'critical', 'data-driven', 'deep', 'deliver',
  'deliverables', 'delivering', 'delivers', 'drive', 'drives', 'driving',
  'end-to-end', 'ensure', 'ensures', 'ensuring', 'every', 'expert', 'first',
  'focused', 'focuses', 'full', 'global', 'grade', 'great', 'high', 'identity',
  'including', 'key', 'make', 'makes', 'making', 'masters', 'measurable',
  'memory', 'mission', 'modern', 'more', 'most', 'multi', 'need', 'new', 'no',
  'one', 'only', 'other', 'over', 'own', 'owns', 'patterns', 'process',
  'processes', 'production', 'production-grade', 'production-ready', 'proven',
  'quality', 'real', 'real-time', 'real-world', 'reliable', 'results', 'right',
  'role', 'rules', 'scale', 'scalable', 'senior', 'services', 'single', 'size',
  'sizes', 'specialist', 'specialists', 'specialized', 'specializes',
  'specializing', 'step', 'steps', 'strategic', 'strategy', 'strong',
  'structured', 'style', 'success', 'support', 'supports', 'system', 'systems',
  'team', 'teams', 'technical', 'template', 'time', 'tool', 'tools', 'turn',
  'turning', 'turns', 'work', 'workflow', 'workflows', 'world',
  'agent', 'agents', 'ai-powered', 'analysis', 'analyst', 'app', 'application', 'applications',
  'architect', 'architecture', 'architectures', 'artist', 'auditing', 'auditor', 'automated',
  'automation', 'based', 'best', 'build', 'builder', 'building', 'builds', 'business',
  'check', 'checker', 'clean', 'client', 'clients', 'cloud', 'coach', 'code', 'commander',
  'communication', 'communications', 'community', 'compliance', 'consultant', 'content',
  'control', 'controls', 'coordination', 'creator', 'cross-platform', 'curator', 'custom',
  'customer', 'customers', 'data', 'decision', 'decisions', 'delivery', 'design', 'designer',
  'designing', 'designs', 'developer', 'developers', 'development', 'digital', 'domain',
  'driven', 'efficiency', 'engine', 'engineer', 'engineering', 'enterprise', 'environment',
  'environments', 'evaluation', 'evaluator', 'evidence', 'execution', 'experience',
  'experiences', 'fast', 'feature', 'features', 'field', 'flow', 'flows', 'framework',
  'frameworks', 'full-stack', 'game', 'games', 'generation', 'generator', 'governance',
  'growth', 'guardian', 'guidance', 'guide', 'handling', 'health', 'high-performance',
  'high-traffic', 'human', 'implementation', 'implementations', 'implementing', 'implements',
  'improvement', 'infrastructure', 'insights', 'integration', 'integrations', 'intelligence',
  'interactive', 'interface', 'interfaces', 'internal', 'issues', 'language', 'large',
  'layer', 'lead', 'leadership', 'learning', 'level', 'levels', 'library', 'lifecycle',
  'live', 'local', 'logic', 'long-term', 'loop', 'loops', 'maintainer', 'maintenance',
  'management', 'manager', 'managing', 'mapping', 'market', 'marketing', 'master', 'media',
  'mentor', 'metrics', 'mode', 'model', 'modeling', 'models', 'module', 'modules',
  'monitoring', 'multi-channel', 'multi-platform', 'native', 'navigator', 'network',
  'object', 'online', 'operations', 'operator', 'optimization', 'optimizer', 'optimizing',
  'orchestrator', 'organization', 'organizations', 'page', 'pages', 'partner', 'partners',
  'performance', 'performant', 'personal', 'pipeline', 'pipelines', 'plan', 'planning',
  'plans', 'platform', 'platforms', 'policy', 'portal', 'practice', 'practices', 'precision',
  'prevention', 'principles', 'prioritizer', 'proactive', 'problem', 'problems', 'producer',
  'product', 'products', 'professional', 'program', 'programs', 'project', 'projects',
  'proof', 'public', 'publisher', 'publishing', 'readiness', 'ready', 'recovery',
  'reporting', 'reporter', 'reports', 'research', 'researcher', 'resolution', 'resource',
  'resources', 'responder', 'response', 'retention', 'review', 'reviewer', 'reviews', 'risk',
  'roadmap', 'roadmaps', 'runtime', 'safe', 'safety', 'sales', 'scripter', 'search',
  'secure', 'securing', 'security', 'selection', 'server', 'service', 'session', 'setup',
  'shepherd', 'site', 'sites', 'social', 'software', 'solution', 'solutions', 'source',
  'space', 'spatial', 'specs', 'stack', 'standard', 'standards', 'state', 'steward',
  'store', 'stories', 'story', 'strategist', 'studio', 'summary', 'synthesizer',
  'synthesist', 'tailor', 'target', 'targeting', 'task', 'tasks', 'tech', 'techniques',
  'technologies', 'technology', 'test', 'tester', 'testing', 'tests', 'theory', 'tooling',
  'tracker', 'tracking', 'training', 'transformation', 'tuning', 'type', 'types', 'uis',
  'user', 'users', 'validation', 'validator', 'value', 'verification', 'version', 'visual',
  'visuals', 'web', 'writer', 'writing',
]);

function parseArgs(argv) {
  let upstream = '/tmp/agency-agents-upstream';
  let out = null;
  let rebuildBundle = true;
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--upstream' && argv[i + 1]) upstream = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) out = argv[++i];
    else if (argv[i] === '--no-build') rebuildBundle = false;
  }
  return {
    upstream: path.resolve(upstream),
    out: out ? path.resolve(out) : null,
    rebuildBundle,
  };
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildHandle(upstreamSlug, usedHandles) {
  let candidate = `ag-${upstreamSlug}`;
  if (candidate.length > MAX_HANDLE_LEN) {
    const replacements = [
      [/^ag-healthcare-marketing-compliance-specialist$/, 'ag-health-mktg-compliance'],
      [/^ag-government-digital-presales-consultant$/, 'ag-gov-digital-presales'],
      [/^ag-china-market-localization-strategist$/, 'ag-china-market-l10n'],
      [/^ag-section-508-accessibility-specialist$/, 'ag-section-508-a11y'],
      [/^ag-secrets-credential-hygiene-engineer$/, 'ag-secrets-hygiene-eng'],
      [/^ag-ai-generated-code-security-auditor$/, 'ag-ai-code-sec-auditor'],
      [/^ag-french-consulting-market-navigator$/, 'ag-french-consulting-nav'],
      [/^ag-cross-border-e-commerce-specialist$/, 'ag-cross-border-ecom'],
      [/^ag-autonomous-optimization-architect$/, 'ag-auto-opt-architect'],
      [/^ag-xr-cockpit-interaction-specialist$/, 'ag-xr-cockpit-specialist'],
      [/^ag-medical-billing-coding-specialist$/, 'ag-medical-billing-coding'],
    ];
    for (const [pattern, target] of replacements) {
      if (pattern.test(candidate)) {
        candidate = target;
        break;
      }
    }
  }

  if (candidate.length > MAX_HANDLE_LEN) {
    const tokenShortMap = {
      specialist: 'spec',
      strategist: 'strat',
      architect: 'arch',
      engineer: 'eng',
      developer: 'dev',
      consultant: 'consult',
      navigator: 'nav',
      optimization: 'opt',
      accessibility: 'a11y',
      localization: 'l10n',
      collaboration: 'collab',
      intelligence: 'intel',
      healthcare: 'health',
      management: 'mgmt',
      integration: 'integ',
      measurement: 'measure',
    };
    candidate = candidate
      .split('-')
      .map((p) => tokenShortMap[p] || p)
      .join('-');
  }

  if (candidate.length > MAX_HANDLE_LEN) {
    candidate = candidate.slice(0, MAX_HANDLE_LEN).replace(/-+$/g, '');
  }

  if (usedHandles.has(candidate)) {
    let idx = 2;
    while (true) {
      const suffix = `-${idx}`;
      const base = candidate.slice(0, MAX_HANDLE_LEN - suffix.length).replace(/-+$/g, '');
      const next = `${base}${suffix}`;
      if (!usedHandles.has(next)) {
        candidate = next;
        break;
      }
      idx++;
    }
  }

  usedHandles.add(candidate);
  return candidate;
}

export function parseFrontmatterFile(rawText) {
  const text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!text.startsWith('---\n')) return null;
  const endIdx = text.indexOf('\n---\n', 4);
  if (endIdx === -1) return null;

  const fmBlock = text.slice(4, endIdx);
  const body = text.slice(endIdx + 5).replace(/^\n+/, '');
  const fields = {};
  let currentKey = null;

  for (const line of fmBlock.split('\n')) {
    if (/^[ \t]+/.test(line)) {
      if (currentKey && line.trim()) fields[currentKey] += ' ' + line.trim();
      continue;
    }
    currentKey = null;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const val = line.slice(colon + 1).trim();
    currentKey = key;
    fields[key] = val;
  }

  for (const [k, v] of Object.entries(fields)) {
    if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
      fields[k] = v.slice(1, -1).replace(/\\"/g, '"').replace(/''/g, "'");
    }
  }

  return { fields, body };
}

function parseReadmeRoster(readmeText) {
  const map = new Map();
  const rowRe = /^\|\s*[^|]*\[([^\]]+)\]\(([^)]+\.md)\)\s*\|\s*([^|]+)\|\s*([^|]+)\|/gm;
  let match;
  while ((match = rowRe.exec(readmeText)) !== null) {
    map.set(match[2].trim(), {
      readmeTitle: match[1].trim(),
      specialty: match[3].trim().replace(/`/g, ''),
      whenToUse: match[4].trim().replace(/`/g, ''),
    });
  }
  return map;
}

export function clampSummary(rawText, maxLen = MAX_DESC_LEN) {
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const strippedParens = clean.replace(/\s*\([^)]{35,}\)/g, '').replace(/\s+/g, ' ').trim();
  if (strippedParens.length <= maxLen && strippedParens.length >= 60) return strippedParens;

  const source = strippedParens.length >= 80 ? strippedParens : clean;
  if (source.length <= maxLen) return source;

  const sentenceEnd = source.search(/\.\s/);
  if (sentenceEnd >= 55 && sentenceEnd + 1 <= maxLen) return source.slice(0, sentenceEnd + 1);

  const slice = source.slice(0, maxLen - 1);
  for (const sep of ['; ', ' — ', ', ', ' ']) {
    const idx = slice.lastIndexOf(sep);
    if (idx >= Math.floor(maxLen * 0.55)) {
      return slice.slice(0, idx).replace(/[,;:\s-]+$/, '') + '…';
    }
  }
  return slice.trimEnd() + '…';
}

function sha256Int(input, offset = 0) {
  return crypto.createHash('sha256').update(input).digest().readUInt32BE(offset);
}

function hexToHsl(hex) {
  const normalized = hex.replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h, s, l };
}

export function resolveAvatarPalette(rawColor, divisionColor, handle) {
  const c = String(rawColor || '').trim().toLowerCase();
  const namedMap = {
    orange: 'fox', amber: 'amber', yellow: 'amber', gold: 'amber',
    green: 'sage', 'neon-green': 'sage', lime: 'sage',
    teal: 'cyan', cyan: 'cyan', 'neon-cyan': 'cyan',
    blue: 'indigo', 'metallic-blue': 'indigo', indigo: 'indigo', navy: 'indigo',
    purple: 'plum', violet: 'plum', fuchsia: 'plum',
    pink: 'rose', rose: 'rose', red: 'rose',
    slate: 'slate', gray: 'slate', grey: 'slate',
  };
  if (namedMap[c]) return namedMap[c];

  const hexSource = /^#?[0-9a-f]{6}$/i.test(c) ? c : divisionColor;
  const hsl = hexSource ? hexToHsl(hexSource) : null;
  if (hsl) {
    if (hsl.s < 0.16 || hsl.l < 0.12) return 'slate';
    const h = hsl.h;
    if (h >= 345 || h < 15) return 'rose';
    if (h >= 15 && h < 36) return 'fox';
    if (h >= 36 && h < 70) return 'amber';
    if (h >= 70 && h < 168) return 'sage';
    if (h >= 168 && h < 208) return 'cyan';
    if (h >= 208 && h < 262) return 'indigo';
    return 'plum';
  }
  return VALID_AVATAR_PALETTES[sha256Int(handle, 4) % VALID_AVATAR_PALETTES.length];
}

export function resolveAvatarPreset(handle) {
  return VALID_AVATAR_PRESETS[sha256Int(handle, 0) % VALID_AVATAR_PRESETS.length];
}

function buildBilingualKeywords({
  name, nameZh, handle, subdivision, description, descriptionZh,
  vibe, specialty, whenToUse, body, supplementKeywords = [],
}) {
  const keywords = [];
  const seen = new Set();

  const add = (raw) => {
    if (!raw) return;
    const cleaned = String(raw)
      .trim()
      .replace(/^[`"'“”‘’([{]+|[`"'“”‘’)\]}.,;:!?。，；：！？]+$/g, '')
      .replace(/\s+/g, ' ')
      .toLowerCase();
    if (!cleaned || cleaned.length < 2 || cleaned.length > 42) return;
    if (STOPWORDS.has(cleaned)) return;
    if (/^\d+$/.test(cleaned)) return;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      keywords.push(cleaned);
    }
  };

  add(name);
  add(nameZh);
  add(handle.replace(/^ag-/, '').replace(/-/g, ' '));
  add(handle);

  const zhStem = nameZh
    .replace(/\s*\([^)]*\)|（[^）]*）/g, '')
    .replace(/(开发工程师|自动化工程师|工程师|策略专家|运营策略师|内容策略师|策略师|运营专家|架构师|审计师|分析师|设计师|研究员|管理员|指挥官|专家|专员|顾问|经理|教练|导师|大师|开发者|Agent)$/i, '')
    .trim();
  if (zhStem && zhStem.length >= 2) add(zhStem);

  for (const kw of supplementKeywords) add(kw);
  for (const kw of ROLE_KEYWORD_BOOSTS[name] || []) add(kw);

  if (subdivision) add(subdivision.replace(/-/g, ' '));

  for (const chunk of `${specialty || ''}; ${whenToUse || ''}`.split(/[,;|•—–]+/)) {
    const trimmed = chunk.trim();
    if (trimmed.length >= 2 && trimmed.length <= 38) {
      if (trimmed.includes('/') && !/\s/.test(trimmed)) {
        for (const sub of trimmed.split('/')) add(sub);
      } else {
        add(trimmed);
      }
      const coreTerm = trimmed.replace(/\s+(optimization|implementation|strategy|compliance|management|integration|architecture|development|testing)$/i, '').trim();
      if (coreTerm !== trimmed && coreTerm.length >= 3) add(coreTerm);
    }
  }

  const zhSegments = String(descriptionZh || '')
    .replace(/(专家|构建者|负责人|助手|伙伴)$/g, '')
    .split(/[、，。；：（）()\/与及和—–]+/);
  for (const seg of zhSegments) {
    const s = seg
      .trim()
      .replace(/^(专注|负责|精通|擅长|涵盖|面向|基于|提供|实现|打造|构建|运用|进行|支持)/, '')
      .replace(/(专家|工程师|策略师|架构师|顾问|的前端|的后端)$/, '')
      .trim();
    if (s.length >= 2 && s.length <= 14) add(s);
  }

  const techText = [name, specialty, whenToUse, description, vibe].filter(Boolean).join(' ');
  const rawTokens = techText.match(/[A-Za-z0-9][A-Za-z0-9+.#/_-]{1,32}/g) || [];
  for (const rawTok of rawTokens) {
    const subTokens = rawTok.includes('/') ? rawTok.split('/') : [rawTok];
    for (const tok of subTokens) {
      const norm = tok.toLowerCase().replace(/^[._-]+|[.,;:._-]+$/g, '');
      if (norm.length >= 2 && !STOPWORDS.has(norm)) add(norm);
    }
  }

  let inFence = false;
  for (const line of body.split('\n')) {
    if (/^\s*(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^###\s+(.+)$/);
    if (m) {
      const heading = m[1]
        .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '')
        .replace(/^(Step|Phase|Rule|Deliverable)\s*\d+\s*[:.—-]\s*/i, '')
        .replace(/^\d+\.\s*/, '')
        .replace(/[`*_]/g, '')
        .trim();
      if (heading.length >= 3 && heading.length <= 36 && !/^(pattern recognition|what you scan|scan output)/i.test(heading)) {
        add(heading);
      }
    }
  }

  if (keywords.length <= 56) return keywords;
  const cjk = keywords.filter((k) => /[\u4e00-\u9fff]/.test(k));
  const nonCjk = keywords.filter((k) => !/[\u4e00-\u9fff]/.test(k));
  const selectedCjk = cjk.slice(0, 24);
  const selectedNonCjk = nonCjk.slice(0, 56 - selectedCjk.length);
  return [...selectedNonCjk.slice(0, 6), ...selectedCjk, ...selectedNonCjk.slice(6)];
}

export function hasBalancedCodeFences(markdown) {
  let openChar = '';
  let openLen = 0;
  for (const line of markdown.split('\n')) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!m) continue;
    if (!openChar) {
      openChar = m[1][0];
      openLen = m[1].length;
    } else if (m[1][0] === openChar && m[1].length >= openLen && m[2].trim() === '') {
      openChar = '';
      openLen = 0;
    }
  }
  return openChar === '';
}

function condenseCodeBlocks(markdown, maxCodeLines) {
  const lines = markdown.split('\n');
  const out = [];
  let openChar = '';
  let openLen = 0;
  let codeLines = [];

  for (const line of lines) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!openChar) {
      if (m) {
        openChar = m[1][0];
        openLen = m[1].length;
        codeLines = [];
      }
      out.push(line);
      continue;
    }
    if (m && m[1][0] === openChar && m[1].length >= openLen && m[2].trim() === '') {
      if (codeLines.length > maxCodeLines) {
        out.push(...codeLines.slice(0, maxCodeLines));
        out.push(`// ... [${codeLines.length - maxCodeLines} lines condensed for ROLE.md context budget]`);
      } else {
        out.push(...codeLines);
      }
      out.push(line);
      openChar = '';
      openLen = 0;
      codeLines = [];
    } else {
      codeLines.push(line);
    }
  }
  if (openChar) {
    out.push(...codeLines.slice(0, maxCodeLines));
    out.push(openChar.repeat(openLen));
  }
  return out.join('\n');
}

function condenseSubsections(markdown, maxSubsectionChars) {
  const lines = markdown.split('\n');
  const sections = [];
  let current = { heading: null, lines: [] };
  let openChar = '';
  let openLen = 0;

  for (const line of lines) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!openChar && m) {
      openChar = m[1][0];
      openLen = m[1].length;
      current.lines.push(line);
      continue;
    }
    if (openChar) {
      if (m && m[1][0] === openChar && m[1].length >= openLen && m[2].trim() === '') {
        openChar = '';
        openLen = 0;
      }
      current.lines.push(line);
      continue;
    }
    if (/^#{1,3}\s/.test(line)) {
      sections.push(current);
      current = { heading: line, lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  sections.push(current);

  const out = [];
  for (const sec of sections) {
    if (sec.heading) out.push(sec.heading);
    const bodyText = sec.lines.join('\n');
    const isSubheading = sec.heading && sec.heading.startsWith('### ');
    if (!isSubheading || bodyText.length <= maxSubsectionChars) {
      out.push(...sec.lines);
      continue;
    }
    const kept = [];
    let used = 0;
    let fChar = '';
    let fLen = 0;
    for (const l of sec.lines) {
      const fm = l.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (!fChar && fm) {
        if (used + l.length + 80 > maxSubsectionChars) break;
        fChar = fm[1][0];
        fLen = fm[1].length;
        kept.push(l);
        used += l.length + 1;
        continue;
      }
      if (fChar) {
        kept.push(l);
        used += l.length + 1;
        if (fm && fm[1][0] === fChar && fm[1].length >= fLen && fm[2].trim() === '') {
          fChar = '';
          fLen = 0;
          if (used >= maxSubsectionChars) break;
        }
        continue;
      }
      if (used + l.length + 1 > maxSubsectionChars && kept.length > 2) break;
      kept.push(l);
      used += l.length + 1;
    }
    if (fChar) kept.push(fChar.repeat(fLen));
    kept.push('');
    out.push(...kept);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

export function buildRoleMarkdown({
  handle, name, nameZh, divisionLabel, divisionZh, description, descriptionZh, sourcePath, body,
}) {
  const headerBlock = [
    `# ${name} (${nameZh})`,
    '',
    `- **Bot Handle**: \`@${handle}\``,
    `- **Division**: ${divisionLabel} / ${divisionZh}`,
    `- **Summary**: ${description}`,
    `- **中文简介**: ${descriptionZh}`,
    `- **Upstream Source**: \`${sourcePath}\` (The Agency)`,
    '',
    '## Kettu Bot Execution Conventions',
    '- **Language Mirroring**: Respond in the same language as the user (Simplified Chinese when addressed in Chinese, English when addressed in English), keeping code identifiers, CLI flags, and API names exact.',
    '- **Workspace Grounding**: Inspect real repository files, configs, and runtime context before proposing edits; produce concrete implementations, diffs, or verified audits rather than generic placeholders.',
    '- **Specialist Discipline**: Apply the persona, critical rules, workflow steps, quality gates, and deliverable structure below directly to the assigned task.',
    '- **Focused Scope**: Solve the user\'s concrete request end-to-end; explicitly call out assumptions, verification steps, and any cross-domain risks requiring follow-up.',
    '',
    '---',
    '',
  ].join('\n');

  let cleanBody = body.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const budget = TARGET_ROLE_MARKDOWN_LEN - headerBlock.length;

  if (cleanBody.length <= budget && hasBalancedCodeFences(headerBlock + cleanBody)) {
    return sanitizePromptExamplesForTier2Scanner(headerBlock + cleanBody + '\n');
  }

  cleanBody = condenseCodeBlocks(cleanBody, 36);
  if (cleanBody.length <= budget) {
    return sanitizePromptExamplesForTier2Scanner(headerBlock + cleanBody + '\n');
  }

  cleanBody = condenseSubsections(condenseCodeBlocks(cleanBody, 20), 1200);
  if (cleanBody.length <= budget) {
    return sanitizePromptExamplesForTier2Scanner(headerBlock + cleanBody + '\n');
  }

  for (const cap of [750, 520, 360]) {
    const attempt = condenseSubsections(condenseCodeBlocks(cleanBody, 14), cap);
    if (attempt.length <= budget) {
      return sanitizePromptExamplesForTier2Scanner(headerBlock + attempt + '\n');
    }
    cleanBody = attempt;
  }

  const hardBudget = 15400 - headerBlock.length;
  const trimmedLines = [];
  let acc = 0;
  let openChar = '';
  let openLen = 0;
  for (const l of cleanBody.split('\n')) {
    if (acc + l.length + 1 > hardBudget) break;
    const m = l.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!openChar && m) {
      openChar = m[1][0];
      openLen = m[1].length;
    } else if (openChar && m && m[1][0] === openChar && m[1].length >= openLen && m[2].trim() === '') {
      openChar = '';
      openLen = 0;
    }
    trimmedLines.push(l);
    acc += l.length + 1;
  }
  if (openChar) trimmedLines.push(openChar.repeat(openLen));
  return sanitizePromptExamplesForTier2Scanner(
    headerBlock + trimmedLines.join('\n').trimEnd() + '\n',
  );
}

function walkMarkdownFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkMarkdownFiles(fullPath));
    else if (entry.isFile() && entry.name.endsWith('.md')) results.push(fullPath);
  }
  return results.sort();
}

function validateCatalog(meta, roles) {
  const seenHandles = new Set();
  for (const r of roles) {
    if (!r.id || r.id !== r.handle || !HANDLE_REGEX.test(r.handle) || r.handle.length > MAX_HANDLE_LEN) {
      throw new Error(`Invalid handle '${r.handle}'`);
    }
    if (seenHandles.has(r.handle)) throw new Error(`Duplicate handle '${r.handle}'`);
    seenHandles.add(r.handle);
    if (!r.name || r.name.length > MAX_NAME_LEN) throw new Error(`Invalid name on '${r.handle}'`);
    if (!r.nameZh || r.nameZh.length > MAX_NAME_LEN) throw new Error(`Invalid nameZh on '${r.handle}'`);
    if (!r.description || r.description.length > MAX_DESC_LEN) throw new Error(`Invalid description on '${r.handle}'`);
    if (!r.descriptionZh || r.descriptionZh.length > MAX_DESC_LEN) throw new Error(`Invalid descriptionZh on '${r.handle}'`);
    if (!VALID_AVATAR_PRESETS.includes(r.avatarPreset)) throw new Error(`Invalid avatarPreset on '${r.handle}'`);
    if (!VALID_AVATAR_PALETTES.includes(r.avatarPalette)) throw new Error(`Invalid avatarPalette on '${r.handle}'`);
    if (!r.roleMarkdown || r.roleMarkdown.length > MAX_ROLE_MARKDOWN_LEN || !hasBalancedCodeFences(r.roleMarkdown)) {
      throw new Error(`Invalid roleMarkdown on '${r.handle}'`);
    }
  }
  if (meta.divisions.some((d) => d.count === 0)) {
    throw new Error('One or more upstream divisions have 0 roles');
  }
}

export async function syncUpstreamCatalog({ upstreamDir, outJsonFile = null, rebuildBundle = true }) {
  const divisionsPath = path.join(upstreamDir, 'divisions.json');
  if (!fs.existsSync(divisionsPath)) {
    throw new Error(`Upstream checkout missing divisions.json at ${divisionsPath}`);
  }
  const upstreamDivisions = JSON.parse(fs.readFileSync(divisionsPath, 'utf8')).divisions;
  const divisionKeys = Object.keys(upstreamDivisions).sort();

  const upstreamZhPath = path.join(upstreamDir, 'scripts/i18n/agent-names-zh.json');
  const upstreamZh = fs.existsSync(upstreamZhPath)
    ? JSON.parse(fs.readFileSync(upstreamZhPath, 'utf8'))
    : {};

  const supplementZhPath = path.join(REPO_ROOT, 'data/i18n-zh-supplement.json');
  const supplementZh = fs.existsSync(supplementZhPath)
    ? JSON.parse(fs.readFileSync(supplementZhPath, 'utf8'))
    : {};

  const readmePath = path.join(upstreamDir, 'README.md');
  const readmeRoster = fs.existsSync(readmePath)
    ? parseReadmeRoster(fs.readFileSync(readmePath, 'utf8'))
    : new Map();

  const rawAgents = [];
  for (const div of divisionKeys) {
    if (!DIVISION_META[div]) throw new Error(`Missing DIVISION_META for '${div}'`);
    const divDir = path.join(upstreamDir, div);
    if (!fs.existsSync(divDir)) continue;
    for (const filePath of walkMarkdownFiles(divDir)) {
      const relPath = path.relative(upstreamDir, filePath).split(path.sep).join('/');
      const parsed = parseFrontmatterFile(fs.readFileSync(filePath, 'utf8'));
      if (!parsed || !parsed.fields.name) continue;
      rawAgents.push({
        div,
        relPath,
        fileSlug: path.basename(filePath, '.md'),
        fields: parsed.fields,
        body: parsed.body,
      });
    }
  }

  rawAgents.sort((a, b) => {
    if (a.div !== b.div) return a.div.localeCompare(b.div);
    return slugify(a.fields.name).localeCompare(slugify(b.fields.name));
  });

  const usedHandles = new Set();
  const roles = [];
  const fileSlugToHandle = new Map();

  for (const item of rawAgents) {
    const name = item.fields.name.trim();
    const upstreamSlug = slugify(name);
    const handle = buildHandle(upstreamSlug, usedHandles);
    const divInfo = DIVISION_META[item.div];
    const upstreamDivInfo = upstreamDivisions[item.div];
    const relParts = item.relPath.split('/');
    const subdivision = relParts.length > 2 ? relParts.slice(1, -1).join('/') : null;

    const zhEntry = supplementZh[name] || upstreamZh[name];
    if (!zhEntry || !zhEntry.name || !zhEntry.description) {
      throw new Error(`Missing Chinese localization for '${name}' (${item.relPath})`);
    }

    const nameZh = clampSummary(zhEntry.name, MAX_NAME_LEN);
    const rosterInfo = readmeRoster.get(item.relPath) || {};
    const description = clampSummary(item.fields.description || rosterInfo.specialty || name, MAX_DESC_LEN);
    const descriptionZh = clampSummary(zhEntry.description, MAX_DESC_LEN);

    const keywords = buildBilingualKeywords({
      name,
      nameZh,
      handle,
      subdivision,
      description: item.fields.description || description,
      descriptionZh,
      vibe: item.fields.vibe || '',
      specialty: rosterInfo.specialty || '',
      whenToUse: rosterInfo.whenToUse || '',
      body: item.body,
      supplementKeywords: zhEntry.keywords || [],
    });

    const roleMarkdown = buildRoleMarkdown({
      handle,
      name,
      nameZh,
      divisionLabel: divInfo.label,
      divisionZh: divInfo.zh,
      description,
      descriptionZh,
      sourcePath: item.relPath,
      body: item.body,
    });

    fileSlugToHandle.set(item.fileSlug, handle);

    roles.push({
      id: handle,
      handle,
      name: clampSummary(name, MAX_NAME_LEN),
      nameZh,
      division: item.div,
      divisionLabel: divInfo.label,
      divisionZh: divInfo.zh,
      subdivision,
      description,
      descriptionZh,
      avatarPreset: resolveAvatarPreset(handle),
      avatarPalette: resolveAvatarPalette(item.fields.color, upstreamDivInfo.color, handle),
      emoji: (item.fields.emoji || divInfo.emoji).trim(),
      vibe: clampSummary(item.fields.vibe || description, MAX_DESC_LEN),
      specialty: rosterInfo.specialty || '',
      whenToUse: rosterInfo.whenToUse || '',
      upstreamSlug,
      fileSlug: item.fileSlug,
      sourcePath: item.relPath,
      hostBotAffinity: HOST_BOT_AFFINITY[name] || null,
      keywords,
      roleMarkdown,
    });
  }

  const runbooksPath = path.join(upstreamDir, 'strategy/runbooks.json');
  const rawRunbooks = fs.existsSync(runbooksPath)
    ? JSON.parse(fs.readFileSync(runbooksPath, 'utf8')).runbooks || []
    : [];

  const packs = rawRunbooks.map((rb) => {
    const zhMeta = PACK_ZH_META[rb.slug] || {};
    return {
      slug: rb.slug,
      title: rb.title,
      titleZh: zhMeta.titleZh || rb.title,
      mode: rb.mode,
      duration: rb.duration,
      summary: rb.summary,
      summaryZh: zhMeta.summaryZh || rb.summary,
      keywords: zhMeta.keywords || [rb.slug],
      groups: (rb.roster || []).map((g) => ({
        group: g.group,
        activation: g.activation,
        handles: (g.agents || []).map((fsSlug) => fileSlugToHandle.get(fsSlug)).filter(Boolean),
      })),
    };
  });

  const divisions = divisionKeys.map((div) => ({
    slug: div,
    label: DIVISION_META[div].label,
    labelZh: DIVISION_META[div].zh,
    emoji: DIVISION_META[div].emoji,
    color: upstreamDivisions[div].color,
    icon: upstreamDivisions[div].icon,
    count: roles.filter((r) => r.division === div).length,
  }));

  const meta = {
    sourceRepo: 'https://github.com/msitarzewski/agency-agents',
    totalRoles: roles.length,
    totalDivisions: divisions.length,
    divisions,
    packs,
  };

  validateCatalog(meta, roles);

  const jsonText = JSON.stringify({ meta, roles }, null, 2) + '\n';
  const rawBytes = Buffer.byteLength(jsonText, 'utf8');

  if (outJsonFile) {
    if (outJsonFile.endsWith('.gz')) {
      throw new Error('Refusing to write binary .gz archive; use a plain .json path outside the repo or omit --out');
    }
    fs.mkdirSync(path.dirname(outJsonFile), { recursive: true });
    fs.writeFileSync(outJsonFile, jsonText, 'utf8');
  }

  let bundleResult = null;
  if (rebuildBundle) {
    bundleResult = await buildPluginBundle({ catalog: { meta, roles } });
  }

  return { meta, roles, rawBytes, bundleBytes: bundleResult ? bundleResult.bytes : 0 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv);
  const { meta, roles, rawBytes, bundleBytes } = await syncUpstreamCatalog({
    upstreamDir: args.upstream,
    outJsonFile: args.out,
    rebuildBundle: args.rebuildBundle,
  });
  console.log(
    `Synced ${roles.length} roles across ${meta.totalDivisions} divisions (${meta.packs.length} NEXUS packs): ` +
    `catalog JSON ${(rawBytes / 1024 / 1024).toFixed(2)} MB` +
    (bundleBytes ? ` -> sh.kettu/main.js ${(bundleBytes / 1024 / 1024).toFixed(2)} MB` : '') +
    (args.out ? ` (snapshot: ${args.out})` : ''),
  );
}
