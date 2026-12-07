const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

// Handler real con transporte y catálogos aislados: no carga .env ni consulta Matrix.
function load(configured, fetchImpl) {
  const calls = [];
  const context = {
    exports: {}, Response, URL, URLSearchParams, AbortSignal,
    process: { env: configured ? {
      SCA_SUPABASE_URL: 'https://matrix.test',
      SCA_SUPABASE_ANON_KEY: 'public-key',
      SCA_SUPABASE_SERVICE_ROLE_KEY: 'private-key'
    } : {} },
    fetch: async (url, options) => { calls.push({ url, options }); return fetchImpl(url, options, calls.length); },
    require(id) {
      if (id.endsWith('/supabaseServer')) return {
        privateSupabaseEndpoint: () => configured ? { url: 'https://matrix.test', key: 'private-key' } : null
      };
      if (id.endsWith('/auth')) return {
        authorizeContentWrite: request => request.headers.get('cookie') === 'test-session=allowed'
          ? { ok: true }
          : { ok: false, status: 401, error: 'Token de administración inválido.' }
      };
      if (id.endsWith('/store')) return { CONTENT_PROJECT: 'beit-avraham', contentHeaders: (key, schema) => ({ apikey: key, schema }) };
      if (id.endsWith('/validate')) return { validatePayload: () => null };
      if (id.endsWith('/shiurim')) return { SHIURIM_CATALOG: [{ id: 'class' }] };
      if (id.endsWith('/sources')) return { HALAJIC_SOURCES_CATALOG: [{ id: 'source' }] };
      if (id.endsWith('/podcast')) return { PODCAST_SERIES: [{ episodes: [{ id: 'episode' }] }] };
      if (id.endsWith('/LandingPage')) return { DEFAULT_LANDING_SETTINGS: { heroTitle: 'Home' } };
      throw Error('Unexpected dependency: ' + id);
    }
  };
  const source = fs.readFileSync(path.join(__dirname, '../beit-avraham-web/src/app/api/contenido/route.ts'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, context);
  return {
    calls,
    async get(query = '', authorized = false) {
      const response = await context.exports.GET(new Request('https://app.test/api/contenido' + query, { headers: authorized ? { cookie: 'test-session=allowed' } : {} }));
      return { status: response.status, body: await response.json() };
    }
  };
}

async function run() {
  const kinds = ['shiur', 'fuente', 'podcast', 'usuario', 'landing'];
  const mixed = kinds.map(kind => ({ id: kind, kind, payload: { id: kind } }));
  const ok = data => Response.json(data);
  for (const configured of [false, true]) {
    const app = load(configured, () => ok(mixed));
    for (const kind of kinds) {
      const result = await app.get('?kind=' + kind);
      if (kind === 'usuario') {
        assert.equal(result.status, 401);
        continue;
      }
      assert.equal(result.status, 200);
      assert(result.body.items.every(item => item.kind === kind && item.kind !== 'usuario'));
      assert.equal(result.body.items.length, 1);
    }
    assert(!(await app.get()).body.items.some(item => item.kind === 'usuario'));
    if (configured) {
      const privateResult = await app.get('?kind=usuario', true);
      assert.equal(privateResult.body.items.length, 1);
      assert.equal(app.calls.at(-1).options.headers.apikey, 'private-key');
      assert.equal(app.calls[0].options.headers.apikey, 'public-key');
      assert.equal(new URL(app.calls[0].url).searchParams.get('kind'), 'eq.shiur');
      assert.equal(new URL(app.calls[0].url).searchParams.get('project_name'), 'eq.beit-avraham');
    }
    const before = app.calls.length;
    for (const query of ['?kind=bad', '?kind=', '?kind=podcast%26kind=usuario']) assert.equal((await app.get(query)).status, 400);
    assert.equal(app.calls.length, before);
  }
  for (const failure of [() => { throw Error('offline'); }, () => Response.json({ error: 'down' }, { status: 500 }), () => ok({ invalid: true })]) {
    const app = load(true, failure);
    const result = await app.get('?kind=podcast');
    assert.equal(result.body.fallback, true);
    assert.equal(result.body.items.length, 1);
    assert.equal(result.body.items[0].kind, 'podcast');
  }
  const schema = load(true, (_url, _options, call) => call === 1 ? new Response(null, { status: 406 }) : ok(mixed));
  assert.equal((await schema.get('?kind=fuente')).body.items.length, 1);
  assert.equal(schema.calls.length, 2);
  for (const call of schema.calls) assert.equal(new URL(call.url).searchParams.get('kind'), 'eq.fuente');
  const empty = load(true, () => ok([]));
  assert.deepEqual((await empty.get('?kind=podcast')).body.items, []);
  assert.equal((await empty.get()).body.unseeded, true);
  console.log('PASS: filtros, privacidad, validación, consulta remota, fallback, cambio de esquema y colección filtrada vacía.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
