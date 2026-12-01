const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

function load(file, dependencies, extra = {}) {
  const context = {
    exports: {}, Response, URL, URLSearchParams, AbortSignal, TextEncoder, ReadableStream,
    process: { env: {} }, setTimeout: callback => { callback(); },
    require(id) {
      if (id in dependencies) return dependencies[id];
      throw Error('Unexpected dependency: ' + id);
    }, ...extra
  };
  const source = fs.readFileSync(path.join(__dirname, '../beit-avraham-web/src', file), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText, context);
  return context.exports;
}

async function run() {
  const episode = { id: 'remote-ep', title: 'Remote', number: 1, chapters: [] };
  for (const rows of [[], [{ payload: episode }], null]) {
    const store = load('lib/content/store.ts', {
      '../../data/shiurim': { SHIURIM_CATALOG: [] },
      '../../data/sources': { HALAJIC_SOURCES_CATALOG: [] },
      '../../data/podcast': { PODCAST_SERIES: [{ episodes: [{ id: 'seed' }] }] },
      '../../components/LandingPage': { DEFAULT_LANDING_SETTINGS: {} }
    }, {
      process: { env: { SCA_SUPABASE_URL: 'https://matrix.test', SCA_SUPABASE_ANON_KEY: 'fake' } },
      fetch: async () => { if (rows === null) throw Error('offline'); return Response.json(rows); }
    });
    const episodes = await store.listPodcastEpisodes();
    assert.equal(episodes.length, rows === null ? 1 : rows.length);
    if (rows?.length) assert.equal(episodes[0].id, 'remote-ep');
    if (rows === null) assert.equal(episodes[0].id, 'seed');
  }
  for (const streaming of [false, true]) {
    let lessons = [{ id: 'remote-class', title: 'Actual title', topic: 'Actual topic', passages: [{ time: '00:20', seconds: 20, title: 'Actual passage', text: 'Actual text' }] }];
    let reads = 0;
    const prefix = streaming ? '../../../../' : '../../../';
    const dependencies = {
      [prefix + 'lib/content/store']: { listShiurim: async () => { reads++; return lessons; } },
      [prefix + 'lib/halajicRetrieval']: { matchHalajicSources: async query => { assert(query.includes('Actual topic Actual passage')); return []; } },
      [prefix + 'lib/temporalContext']: { getTemporalContextWindow: passages => ({ activePassage: passages[0], formattedText: 'Actual text', estimatedTokens: 3, allWindowPassages: passages }) },
      [prefix + 'lib/javrutaGrounding']: { evaluateGroundingGuardrails: (_question, topic) => { assert.equal(topic, 'Actual topic'); return { passed: true }; }, extractStructuredCitations: () => [] },
      [prefix + 'lib/sessionMemory']: { pruneSessionMemory: () => ({ tokensUsed: 0, budgetRemaining: 600, formattedPromptSnippet: '' }) },
      [prefix + 'lib/aiUsageTelemetry']: { trackAIUsage: async () => ({ costUSD: 0 }) },
      'next/server': { NextResponse: Response }
    };
    const route = load(streaming ? 'app/api/javruta/stream/route.ts' : 'app/api/javruta/route.ts', dependencies);
    const request = () => new Request('https://app.test/api/javruta', { method: 'POST', body: JSON.stringify({ question: 'Explain', shiurId: 'remote-class', topic: 'Stale topic', shiurTitle: 'Stale title', passageTitle: 'Stale passage', passageText: 'Stale text', passageTime: '00:00' }) });
    const response = await route.POST(request());
    assert.equal(response.status, 200);
    const text = await response.text();
    assert(text.includes('Actual passage'));
    assert(!text.includes('Stale passage'));
    assert.equal(reads, 1);
    lessons = [];
    assert.equal((await route.POST(request())).status, 404);
  }
  const series = { id: 'clases', title: 'Clases', description: 'Desc', author: 'Beit', language: 'es', category: 'Religion', episodes: [{ id: 'seed', feedReady: true }] };
  const rss = load('app/api/podcast/[serie]/route.ts', {
    '../../../../data/podcast': { findSeries: () => series, itunesDuration: () => null },
    '../../../../lib/content/store': { listPodcastEpisodes: async () => [] }
  });
  const feed = await rss.GET(new Request('https://app.test/api/podcast/clases'), { params: Promise.resolve({ serie: 'clases' }) });
  assert.equal(feed.status, 200);
  assert(!(await feed.text()).includes('<item>'));

  // Ejecutar el efecto real del reproductor con una lista remota y luego una vacía.
  for (const items of [[{ kind: 'podcast', payload: episode }], []]) {
    const states = [], effects = [];
    let index = 0;
    const react = {
      useState(initial) { const i = index++; states[i] = typeof initial === 'function' ? initial() : initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useRef: () => ({ current: null }), useEffect: effect => effects.push(effect)
    };
    const component = load('components/ListenSection.tsx', {
      react, 'react/jsx-runtime': { jsx: () => null, jsxs: () => null }, 'next/image': {},
      '../data/podcast': { PODCAST_SERIES: [series], feedEpisodes: () => [], formatSeconds: () => '' }
    }, { window: { location: { origin: 'https://app.test' } }, navigator: {}, fetch: async url => Response.json({ items: url.includes('kind=podcast') ? items : [] }) });
    component.default({ initialEpisodeId: 'remote-ep' });
    const cleanup = effects[0]();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(states[0].length, items.length);
    assert.equal(states[1]?.id ?? null, items.length ? 'remote-ep' : null);
    assert.equal(states[9], '');
    cleanup();
  }
  console.log('PASS: store podcast, RSS vacío, Javrutá JSON/SSE actualizados y 404, reproductor sin mezcla de seed.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
