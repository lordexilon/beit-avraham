const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

// Ejecuta los handlers reales con hooks y transporte aislados, sin acceder a Matrix.
function mount(name, token, fetchImpl, storageFailure = false) {
  const writes = [], messages = [], published = [], effects = [];
  let hook = 0;
  const source = fs.readFileSync(path.join(__dirname, '../beit-avraham-web/src/components', name + '.tsx'), 'utf8');
  const marker = name === 'ContentAdmin' ? '  async function saveLandingSettings()' : '  async function reload(';
  const handlers = name === 'ContentAdmin' ? '{ saveLandingSettings }' : '{ reload, rememberToken }';
  const instrumented = source.replace(marker, `  globalThis.handlers = ${handlers};\n${marker}`);
  assert.notEqual(instrumented, source);
  const react = {
    useState(initial) {
      const index = hook++;
      const value = index === 0 ? token : typeof initial === 'function' ? initial() : initial;
      return [value, next => messages.push({ index, next })];
    },
    useRef: value => ({ current: value }),
    useEffect: effect => effects.push(effect)
  };
  const context = {
    exports: {}, console,
    fetch: fetchImpl,
    localStorage: { getItem: () => null, setItem: (...args) => { if (storageFailure) throw Error('storage denied'); writes.push(args); } },
    sessionStorage: { getItem: () => token, setItem: () => {} },
    require(id) {
      if (id === 'react') return react;
      if (id === 'react/jsx-runtime') return { jsx: () => null, jsxs: () => null };
      if (id === './LandingPage') return { DEFAULT_LANDING_SETTINGS: { heroTitle: 'Portada' } };
      throw Error('Unexpected dependency: ' + id);
    }
  };
  vm.runInNewContext(ts.transpileModule(instrumented, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 } }).outputText, context);
  context.exports.default({ onSaveLandingSettings: settings => published.push(settings) });
  return { context, writes, messages, published, effects };
}

async function run() {
  let calls = 0;
  for (const failure of ['http', 'network']) {
    const app = mount('ContentAdmin', 'test-token', async (_url, options) => {
      calls++;
      assert.equal(options.headers['x-content-token'], 'test-token');
      if (failure === 'network') throw Error('offline');
      return { ok: false, json: async () => ({ error: 'Token inválido' }) };
    });
    await app.context.handlers.saveLandingSettings();
    assert.equal(app.published.length, 0);
    assert.equal(app.writes.length, 0);
    assert(app.messages.some(m => m.next?.tone === 'error'));
  }
  const missing = mount('ContentAdmin', '', async () => { throw Error('Must not fetch'); });
  await missing.context.handlers.saveLandingSettings();
  assert.equal(missing.published.length, 0);
  for (const storageFailure of [false, true]) {
    const app = mount('ContentAdmin', 'test-token', async () => ({ ok: true, json: async () => ({ item: {} }) }), storageFailure);
    await app.context.handlers.saveLandingSettings();
    assert.equal(app.published.length, 1);
    assert(app.messages.some(m => m.next?.tone === (storageFailure ? 'info' : 'ok')));
  }
  const users = mount('UserAdmin', 'remembered-token', async (_url, options) => {
    assert.equal(options.headers['x-content-token'], 'remembered-token');
    return { ok: true, json: async () => ({ items: [{ kind: 'usuario', payload: { id: 'student' } }, { kind: 'shiur' }] }) };
  });
  await users.context.handlers.reload();
  assert(users.messages.some(m => Array.isArray(m.next) && m.next.length === 1 && m.next[0].kind === 'usuario'));
  let resolve;
  const race = mount('UserAdmin', 'old-token', () => new Promise(done => { resolve = done; }));
  const pending = race.context.handlers.reload();
  race.context.handlers.rememberToken('new-token');
  resolve({ ok: true, json: async () => ({ items: [{ kind: 'usuario' }] }) });
  await pending;
  assert(!race.messages.some(m => Array.isArray(m.next) && m.next.length));
  assert.equal(calls, 2);
  console.log('PASS: portada (éxito, HTTP, red, token ausente, storage) y usuarios (header, filtro, respuesta obsoleta).');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
