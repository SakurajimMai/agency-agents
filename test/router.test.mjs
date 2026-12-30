import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import { loadCatalog } from '../scripts/catalog-loader.mjs';
import {
  GENERIC_META_TOKENS,
  routeMessage,
  decomposeTeamTask,
  searchRoles,
  resolveRole,
  isConversationalNoise,
  setDefaultCatalog,
} from '../src/router.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const { meta, roles: fullRoles } = loadCatalog();

// Lightweight runtime index shape (without roleMarkdown), matching sh.kettu/main.js ROLE_HEADS + ROLE_EXTRAS
const lightweightRoles = fullRoles.map(({ roleMarkdown, ...rest }) => rest);

test('embedded multi-line catalog loads losslessly via catalog-loader without binary archives and satisfies all Kettu Bot constraints', () => {
  assert.equal(
    fs.existsSync(path.join(REPO_ROOT, 'data/catalog.json.gz')),
    false,
    'Binary data/catalog.json.gz archive must not exist in repository',
  );

  assert.equal(meta.totalRoles, 284);
  assert.equal(meta.totalDivisions, 18);
  assert.equal(meta.divisions.length, 18);
  assert.equal(meta.packs.length, 4);
  assert.equal(fullRoles.length, 284);

  const validPresets = new Set([
    'whale', 'fox', 'elephant', 'penguin', 'rabbit', 'bear',
    'owl', 'lion', 'turtle', 'snail', 'bat', 'lamb',
  ]);
  const validPalettes = new Set([
    'fox', 'slate', 'sage', 'indigo', 'amber', 'rose', 'cyan', 'plum',
  ]);
  const handleRe = /^[a-z0-9][a-z0-9_-]{0,31}$/;
  const seenHandles = new Set();

  for (const r of fullRoles) {
    assert.equal(r.id, r.handle);
    assert.match(r.handle, handleRe);
    assert.ok(!seenHandles.has(r.handle), `Duplicate handle ${r.handle}`);
    seenHandles.add(r.handle);
    assert.ok(r.name.length >= 2 && r.name.length <= 60);
    assert.ok(r.nameZh.length >= 2 && r.nameZh.length <= 60);
    assert.ok(r.description.length >= 10 && r.description.length <= 240);
    assert.ok(r.descriptionZh.length >= 6 && r.descriptionZh.length <= 240);
    assert.ok(validPresets.has(r.avatarPreset));
    assert.ok(validPalettes.has(r.avatarPalette));
    assert.ok(Array.isArray(r.keywords) && r.keywords.length >= 15);
    assert.ok(r.roleMarkdown.length >= 500 && r.roleMarkdown.length <= 20000);
    assert.ok(r.roleMarkdown.includes('## Kettu Bot Execution Conventions'));
  }
});

test('src/router.mjs is strictly QuickJS-safe with zero Node or Browser globals', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, 'src/router.mjs'), 'utf8');
  const forbiddenPatterns = [
    /\brequire\s*\(/,
    /\bimport\s+/,
    /\bprocess\./,
    /\bBuffer\b/,
    /\bfetch\s*\(/,
    /\bnew\s+URL\b/,
    /\bURLSearchParams\b/,
    /\bTextEncoder\b/,
    /\bTextDecoder\b/,
    /\bIntl\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\blocalStorage\b/,
    /\bwindow\./,
    /\bdocument\./,
  ];
  for (const re of forbiddenPatterns) {
    assert.equal(re.test(src), false, `Forbidden non-QuickJS construct matched ${re}`);
  }
});

test('conversational skip filter skips short acknowledgements and greetings in Chinese and English', () => {
  const noiseInputs = [
    '',
    '   ',
    '好',
    '好的！',
    '好的，谢谢',
    '继续',
    '继续吧。',
    '明白，下一步',
    '收到',
    '多谢！',
    '你好',
    '在吗？',
    'ok',
    'Okay!',
    'yes',
    'thanks!',
    'LGTM',
    'continue',
    'go ahead',
    '1',
    '2',
  ];

  for (const msg of noiseInputs) {
    assert.equal(isConversationalNoise(msg), true, `Expected conversational skip for "${msg}"`);
    const res = routeMessage(msg, lightweightRoles);
    assert.equal(res.shouldRoute, false, `Expected shouldRoute=false for "${msg}"`);
    assert.equal(res.isConversationalSkip, true, `Expected isConversationalSkip=true for "${msg}"`);
  }
});

test('routeMessage accurately routes 30+ Chinese, English, and mixed specialist prompts', () => {
  const cases = [
    // Chinese & mixed prompts
    {
      query: '帮我优化这个 React + Tailwind 组件的渲染性能',
      expected: ['ag-frontend-developer'],
      hostBot: 'frontend',
    },
    {
      query: '排查 PostgreSQL 慢查询和索引',
      expected: ['ag-database-optimizer'],
      hostBot: 'dba',
    },
    {
      query: '做一次 WCAG 2.1 AA 无障碍审计',
      expected: ['ag-section-508-a11y', 'ag-accessibility-auditor'],
    },
    {
      query: '帮我写一个 React 虚拟列表组件并优化 Core Web Vitals 页面性能',
      expected: ['ag-frontend-developer'],
      hostBot: 'frontend',
    },
    {
      query: '设计一套高并发微服务后端 REST API 架构，结合 Redis 缓存与 Kafka 消息队列',
      expected: ['ag-backend-architect'],
      hostBot: 'backend',
    },
    {
      query: '开发微信小程序，接入微信支付和微信云开发登录',
      expected: ['ag-wechat-mini-program-developer'],
    },
    {
      query: '帮我开发一个飞书机器人，支持推送飞书交互卡片和写入飞书多维表格',
      expected: ['ag-feishu-integration-developer'],
    },
    {
      query: '给我写一篇小红书护肤品种草爆款图文笔记文案',
      expected: ['ag-xiaohongshu-specialist'],
    },
    {
      query: '策划一套抖音短视频黄金三秒脚本和直播间引流方案',
      expected: ['ag-douyin-strategist'],
    },
    {
      query: '帮我做企业微信私域流量社群运营 SOP 和朋友圈转化',
      expected: ['ag-private-domain-operator'],
    },
    {
      query: '优化这条 PostgreSQL 慢查询 SQL，看看 EXPLAIN ANALYZE 为什么没走索引',
      expected: ['ag-database-optimizer'],
      hostBot: 'dba',
    },
    {
      query: '华为 GaussDB OLTP 分布式表设计和 Ustore 存储引擎调优',
      expected: ['ag-gaussdb-expert-engineer'],
      hostBot: 'dba',
    },
    {
      query: '配置华为 VRP 与华三 Comware 防火墙策略，满足等保2.0边界安全与割接回滚',
      expected: ['ag-china-network-engineer'],
    },
    {
      query: '使用 Playwright 编写端到端自动化测试并消除 CI 里的 flaky tests',
      expected: ['ag-test-automation-engineer'],
      hostBot: 'qaengineer',
    },
    {
      query: '帮我对这组支付接口做 k6 并发压测和吞吐量性能基准测试',
      expected: ['ag-performance-benchmarker'],
      hostBot: 'qaengineer',
    },
    {
      query: '帮我做一次 Code Review，仔细查一下这个 PR 的逻辑 Bug 和可维护性问题',
      expected: ['ag-code-reviewer'],
      hostBot: 'codereviewe',
    },
    {
      query: '审计一下我们用 Cursor Vibe Coding 生成的应用是否存在硬编码密钥和 RLS 越权漏洞',
      expected: ['ag-ai-code-sec-auditor'],
      hostBot: 'security-engineer',
    },
    {
      query: '编写 GitHub Actions CI/CD 流水线，打包 Docker 镜像并自动化部署到 Kubernetes 集群',
      expected: ['ag-devops-automator'],
      hostBot: 'aiops',
    },
    {
      query: '线上生产服务突然 P0 故障宕机了，需要紧急应急指挥止血并写事故复盘报告',
      expected: ['ag-incident-response-commander'],
      hostBot: 'aiops',
    },
    {
      query: '帮我撰写新功能的 PRD 产品需求文档并规划下季度产品路线图',
      expected: ['ag-product-manager'],
      hostBot: 'product-manager',
    },
    {
      query: '帮我整理这份会议录音转写稿，提取关键决议和带截止日期的待办行动项会议纪要',
      expected: ['ag-meeting-notes-specialist'],
    },
    {
      query: '我们需要搭建常规三表财务建模、DCF估值和自由现金流测算',
      expected: ['ag-financial-analyst'],
    },
    {
      query: '请法务帮我审查这份采购合同，排查不对等风险条款并对比修订版本',
      expected: ['ag-legal-document-review'],
    },
    {
      query: '针对这个后端岗位 JD 帮我精修求职简历，提升 ATS 关键词匹配度',
      expected: ['ag-resume-tailor'],
    },
    {
      query: '设计手游虚拟货币产出与消耗循环，防止游戏内经济系统通胀',
      expected: ['ag-economy-designer'],
    },
    // English prompts
    {
      query: 'Architect a decoupled Unity inventory system using ScriptableObjects and event channels',
      expected: ['ag-unity-architect'],
    },
    {
      query: 'Build an Unreal Engine 5 open-world terrain with World Partition, Landscape, and HLOD streaming',
      expected: ['ag-unreal-world-builder'],
    },
    {
      query: 'Write GDScript 2.0 type-safe signals and node composition for our Godot 4 character controller',
      expected: ['ag-godot-gameplay-scripter'],
    },
    {
      query: 'Audit and optimize our Solidity EVM DeFi smart contract for gas savings and Foundry tests',
      expected: ['ag-solidity-smart-contract-eng', 'ag-blockchain-security-auditor'],
    },
    {
      query: 'Build a Cesium 3D Tiles interactive city terrain visualization web application',
      expected: ['ag-3d-scene-developer'],
    },
    {
      query: 'Process drone photogrammetry imagery into orthomosaics, DSM/DTM, and classified point clouds',
      expected: ['ag-drone-reality-mapping-spec'],
    },
    {
      query: 'Design an Electron and Tauri cross-platform desktop app with secure IPC, code signing, and auto-update',
      expected: ['ag-desktop-app-engineer'],
    },
    {
      query: 'Build a visionOS spatial computing app with Swift and RealityKit for Apple Vision Pro',
      expected: ['ag-visionos-spatial-engineer'],
    },
    {
      query: 'Improve our RAG pipeline chunking strategy, hybrid lexical+vector retrieval, and cross-encoder reranking',
      expected: ['ag-rag-pipeline-engineer'],
    },
    {
      query: 'Conduct an authorized web application penetration test and red team OWASP Top 10 exploit assessment',
      expected: ['ag-penetration-tester'],
      hostBot: 'security-engineer',
    },
    {
      query: 'Develop a custom Model Context Protocol (MCP) server exposing JSON-RPC tools for AI agents',
      expected: ['ag-mcp-builder'],
    },
  ];

  for (const tc of cases) {
    const res = routeMessage(tc.query, lightweightRoles);
    assert.equal(res.shouldRoute, true, `Expected shouldRoute=true for "${tc.query}"`);
    assert.equal(res.isConversationalSkip, false);
    assert.ok(res.primary, `Missing primary match for "${tc.query}"`);
    assert.ok(
      tc.expected.includes(res.primary.role.handle),
      `For "${tc.query}", expected ${tc.expected.join('/')} but got ${res.primary.role.handle} (conf=${res.confidence}, kws=${res.primary.matchedKeywords.join(',')})`,
    );
    assert.ok(res.confidence >= 60 && res.confidence <= 100, `Unexpected confidence ${res.confidence} for "${tc.query}"`);
    if (tc.hostBot) {
      assert.equal(res.primary.suggestedHostBot, tc.hostBot, `Expected hostBotAffinity '${tc.hostBot}' for ${res.primary.role.handle}`);
    }
  }
});

test('routeMessage supports explicit @ag-handle mentions, /agency commands, division filters, and default catalog', () => {
  const explicit = routeMessage('请 @ag-historian 帮我核查这段中世纪欧洲骑士制度的历史细节', lightweightRoles);
  assert.equal(explicit.shouldRoute, true);
  assert.equal(explicit.reason, 'explicit_handle');
  assert.equal(explicit.explicitHandle, 'ag-historian');
  assert.equal(explicit.primary.role.handle, 'ag-historian');
  assert.equal(explicit.confidence, 99);

  const slash = routeMessage('/agency design Figma component tokens', lightweightRoles);
  assert.equal(slash.shouldRoute, true);
  assert.equal(slash.reason, 'command_trigger');
  assert.equal(slash.primary.role.handle, 'ag-ui-designer');

  const divFiltered = routeMessage('performance optimization and caching', lightweightRoles, { division: 'testing' });
  assert.equal(divFiltered.primary.role.division, 'testing');

  // Default catalog fallback when roles parameter is omitted
  setDefaultCatalog(lightweightRoles, meta.packs);
  const viaDefault = routeMessage('帮我写一篇小红书种草爆款笔记');
  assert.equal(viaDefault.primary.role.handle, 'ag-xiaohongshu-specialist');
});

test('v0.1.3 anti-false-positive: default minConfidence 55%, GENERIC_META_TOKENS suppression, and @ag-director meta-question immunity', () => {
  const requiredMetaTokens = [
    'bot', 'bots', 'agent', 'agents', 'ai', 'plugin', 'plugins', 'kettu',
    'role', 'roles', 'task', 'tasks', 'code', 'app', 'system', 'tool', 'tools',
    'feature', 'features', 'setting', 'settings', 'router', 'routing',
    'dispatch', 'handoff', 'mode', 'threshold', 'button',
    '机器人', '智能体', '插件', '角色', '功能', '任务', '设置', '总调度官',
    '开关', '阈值', '路由', '派发', '入口', '按钮', '版本', '更新记录',
  ];
  for (const tok of requiredMetaTokens) {
    assert.ok(GENERIC_META_TOKENS.has(tok), `Missing required GENERIC_META_TOKENS entry: "${tok}"`);
  }

  for (const genericWord of requiredMetaTokens) {
    const res = routeMessage(genericWord, lightweightRoles);
    assert.equal(
      res.shouldRoute,
      false,
      `Generic meta-word "${genericWord}" must not route (got ${res.primary?.role?.handle} at ${res.confidence}%)`,
    );
    assert.ok(
      res.confidence <= 20,
      `Generic meta-word "${genericWord}" confidence ${res.confidence}% exceeded 20% cap`,
    );
    assert.ok(
      res.reason === 'generic_only' || res.reason === 'no_match',
      `Unexpected reason "${res.reason}" for generic meta-word "${genericWord}"`,
    );
  }

  const falsePositiveSentences = [
    '你刚刚说的创建一个独立的 @ag-director 总调度官 Bot 还需要这个功能吗',
    '帮我做这两项减法与防误触优化（弱化 @ag-director 入口 + 修复单泛词 Bot 误触发并调优阈值）',
    '更新一下插件的更新记录和版本号',
    '帮我看看这个 bot 的设置和开关',
    'what does this kettu plugin bot button do?',
  ];
  for (const sentence of falsePositiveSentences) {
    const resDefault = routeMessage(sentence, lightweightRoles);
    assert.equal(
      resDefault.shouldRoute,
      false,
      `Expected shouldRoute=false for meta-sentence "${sentence}" (got ${resDefault.primary?.role?.handle} at ${resDefault.confidence}%)`,
    );
    assert.ok(
      resDefault.confidence < 25,
      `Expected confidence < 25 for "${sentence}", got ${resDefault.confidence}`,
    );
    // Even if minConfidence is lowered to 10, generic_only candidates must never auto-route
    const resLowMin = routeMessage(sentence, lightweightRoles, { minConfidence: 10 });
    assert.equal(resLowMin.shouldRoute, false, `Expected generic_only immunity at minConfidence=10 for "${sentence}"`);
  }

  // Mentioning @ag-director alongside a real 284-specialist @ag-* handle still resolves the real specialist
  const mixedExplicit = routeMessage(
    '不用创建 @ag-director，直接让 @ag-frontend-developer 帮我优化这个组件',
    lightweightRoles,
  );
  assert.equal(mixedExplicit.shouldRoute, true);
  assert.equal(mixedExplicit.reason, 'explicit_handle');
  assert.equal(mixedExplicit.explicitHandle, 'ag-frontend-developer');
  assert.equal(mixedExplicit.primary.role.handle, 'ag-frontend-developer');
});

test('decomposeTeamTask identifies multi-role cross-division tasks and matches NEXUS packs', () => {
  const fullStackMvp = decomposeTeamTask(
    '我们要从0到1做个 Startup MVP：1. 前端用 React 开发响应式界面；2. 后端设计 PostgreSQL 与 REST API 架构；3. 配置 Docker + Kubernetes CI/CD 自动化部署；4. 制定小红书与用户增长裂变获客方案',
    lightweightRoles,
    meta.packs,
  );

  assert.equal(fullStackMvp.isMultiRole, true);
  assert.ok(fullStackMvp.members.length >= 3 && fullStackMvp.members.length <= 5);
  assert.equal(fullStackMvp.matchedPack?.slug, 'startup-mvp');

  const memberHandles = fullStackMvp.members.map((m) => m.role.handle);
  assert.ok(memberHandles.includes('ag-frontend-developer'), `Missing frontend in ${memberHandles}`);
  assert.ok(memberHandles.includes('ag-backend-architect') || memberHandles.includes('ag-database-optimizer'), `Missing backend/db in ${memberHandles}`);
  assert.ok(memberHandles.includes('ag-devops-automator'), `Missing devops in ${memberHandles}`);

  const incident = decomposeTeamTask(
    'Production outage incident response: Kubernetes pods are crashing with 502 errors, database replication lagged, and we need customer support comms plus executive summary.',
    lightweightRoles,
    meta.packs,
  );
  assert.equal(incident.isMultiRole, true);
  assert.equal(incident.matchedPack?.slug, 'incident-response');
  assert.ok(incident.members.length >= 2);
});

test('searchRoles and resolveRole handle English, Chinese, handles, slugs, and division filters', () => {
  assert.equal(resolveRole('ag-frontend-developer', lightweightRoles)?.handle, 'ag-frontend-developer');
  assert.equal(resolveRole('@ag-frontend-developer', lightweightRoles)?.handle, 'ag-frontend-developer');
  assert.equal(resolveRole('frontend-developer', lightweightRoles)?.handle, 'ag-frontend-developer');
  assert.equal(resolveRole('engineering-frontend-developer', lightweightRoles)?.handle, 'ag-frontend-developer');
  assert.equal(resolveRole('Frontend Developer', lightweightRoles)?.handle, 'ag-frontend-developer');
  assert.equal(resolveRole('前端开发工程师', lightweightRoles)?.handle, 'ag-frontend-developer');
  assert.equal(resolveRole('non-existent-role-xyz', lightweightRoles), null);

  const zhSearch = searchRoles('小红书', lightweightRoles, { limit: 5 });
  assert.ok(zhSearch.length >= 1);
  assert.equal(zhSearch[0].handle, 'ag-xiaohongshu-specialist');

  const enSearch = searchRoles('unity', lightweightRoles, { division: 'game-development', limit: 10 });
  assert.ok(enSearch.length >= 4);
  assert.ok(enSearch.slice(0, 4).every((r) => r.subdivision === 'unity'));
  assert.ok(enSearch.every((r) => r.division === 'game-development'));
});

test('routeMessage executes in well under 10 ms per call across all 284 roles', () => {
  // Measure 3 fresh cold compile + route passes using both wall-clock and process CPU time
  // so single-thread CPU budget (< 100 ms) is strictly enforced even under host runqueue preemption.
  const coldWallSamples = [];
  const coldCpuSamples = [];
  let freshCopy = null;
  for (let pass = 0; pass < 3; pass++) {
    freshCopy = lightweightRoles.map((r) => ({ ...r }));
    const cpu0 = process.cpuUsage();
    const tCold0 = performance.now();
    const coldRes = routeMessage('帮我写一个 React 组件并优化 Core Web Vitals 性能', freshCopy);
    const wallMs = performance.now() - tCold0;
    const cpuDelta = process.cpuUsage(cpu0);
    const cpuMs = (cpuDelta.user + cpuDelta.system) / 1000;
    assert.equal(coldRes.primary.role.handle, 'ag-frontend-developer');
    assert.ok(wallMs < 400, `Cold index + route run ${pass + 1} wall time ${wallMs.toFixed(2)} ms (expected < 400 ms)`);
    coldWallSamples.push(wallMs);
    coldCpuSamples.push(cpuMs);
  }
  const bestWallMs = Math.min(...coldWallSamples);
  const bestCpuMs = Math.min(...coldCpuSamples);
  assert.ok(
    Math.min(bestWallMs, bestCpuMs) < 100,
    `Best cold index + route took wall=${bestWallMs.toFixed(2)} ms / cpu=${bestCpuMs.toFixed(2)} ms (expected < 100 ms)`,
  );

  const sampleQueries = [
    '帮我写一个 React 虚拟列表组件并优化 Core Web Vitals',
    'Audit our Solidity smart contract for reentrancy vulnerabilities',
    '优化 PostgreSQL 慢查询 SQL 与索引',
    '给我写一篇小红书种草笔记文案',
    'Build a Cesium 3D Tiles terrain viewer',
    '好的，谢谢！',
  ];

  const iterations = 60;
  const warmCpu0 = process.cpuUsage();
  const t0 = performance.now();
  for (let i = 0; i < iterations; i++) {
    routeMessage(sampleQueries[i % sampleQueries.length], freshCopy);
  }
  const avgWallMs = (performance.now() - t0) / iterations;
  const warmCpuDelta = process.cpuUsage(warmCpu0);
  const avgCpuMs = (warmCpuDelta.user + warmCpuDelta.system) / 1000 / iterations;
  assert.ok(
    Math.min(avgWallMs, avgCpuMs) < 10,
    `Average routeMessage latency wall=${avgWallMs.toFixed(3)} ms / cpu=${avgCpuMs.toFixed(3)} ms exceeded 10 ms budget`,
  );
});
