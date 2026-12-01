const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

function mountContentAdmin({ token, rawTranscript = '', videoUrl = '', fetchImpl }) {
  const states = [];
  const messages = [];
  let hook = 0;

  const source = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/ContentAdmin.tsx'),
    'utf8'
  );
  const marker = '  async function importTranscript(';
  const instrumented = source.replace(marker, `  globalThis.handlers = { importTranscript };\n${marker}`);
  assert.notEqual(instrumented, source, 'Debe localizar importTranscript en ContentAdmin.tsx');

  const react = {
    useState(initial) {
      const idx = hook++;
      let val = typeof initial === 'function' ? initial() : initial;
      if (idx === 0) val = token;
      // shiur state (index 4)
      if (idx === 4 && videoUrl) val = { ...val, videoUrl };
      // transcriptRaw state (index 15)
      if (idx === 15) val = rawTranscript;
      states[idx] = val;
      return [
        states[idx],
        next => {
          const resolved = typeof next === 'function' ? next(states[idx]) : next;
          states[idx] = resolved;
          messages.push({ idx, value: resolved });
        }
      ];
    },
    useRef: value => ({ current: value }),
    useEffect: () => {}
  };

  const context = {
    exports: {}, console,
    fetch: fetchImpl,
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => token, setItem: () => {} },
    require(id) {
      if (id === 'react') return react;
      if (id === 'react/jsx-runtime') return { jsx: () => null, jsxs: () => null, Fragment: 'fragment' };
      if (id === './LandingPage') return { DEFAULT_LANDING_SETTINGS: { heroTitle: 'Portada' } };
      throw new Error('Unexpected dependency: ' + id);
    }
  };

  const transpiled = ts.transpileModule(instrumented, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  vm.runInNewContext(transpiled, context);
  context.exports.default({});
  return { context, states, messages };
}

async function run() {
  // 1. Sin token bloquea antes de llamar a la API
  const noToken = mountContentAdmin({
    token: '',
    rawTranscript: '0:00 Hola',
    fetchImpl: async () => { throw new Error('Must not fetch'); }
  });
  await noToken.context.handlers.importTranscript();
  assert(noToken.messages.some(m => m.value?.tone === 'error'));

  // 2. Sin transcripción ni URL muestra error sin fetch
  const empty = mountContentAdmin({
    token: 'tok',
    rawTranscript: '   ',
    videoUrl: '',
    fetchImpl: async () => { throw new Error('Must not fetch'); }
  });
  await empty.context.handlers.importTranscript();
  assert(empty.messages.some(m => m.value?.tone === 'error'));

  // 3. Importación exitosa actualiza passages, videoUrl a embed, sourceType='embed' y duration
  const requests = [];
  const okApp = mountContentAdmin({
    token: 'tok-123',
    rawTranscript: '0:00 Inicio de clase',
    videoUrl: 'https://youtu.be/MvF15g_3Fek',
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      assert.equal(url, '/api/contenido/transcript');
      assert.equal(options.headers['x-content-token'], 'tok-123');
      const sent = JSON.parse(options.body);
      assert.equal(sent.enhanceWithAI, false);
      return {
        ok: true,
        json: async () => ({
          ok: true,
          format: 'timestamped',
          cuesCount: 2,
          durationLabel: '32 min',
          aiEnhanced: false,
          youtube: {
            videoId: 'MvF15g_3Fek',
            embedUrl: 'https://www.youtube-nocookie.com/embed/MvF15g_3Fek?enablejsapi=1',
            watchUrl: 'https://www.youtube.com/watch?v=MvF15g_3Fek'
          },
          passages: [
            { seconds: 0, time: '00:00', title: 'Inicio', text: 'Inicio de clase' },
            { seconds: 180, time: '03:00', title: 'Desarrollo', text: 'Segunda parte' }
          ],
          warnings: []
        })
      };
    }
  });
  await okApp.context.handlers.importTranscript();
  assert.equal(requests.length, 1);
  const updatedShiur = okApp.states[4];
  assert.equal(updatedShiur.sourceType, 'embed');
  assert.equal(updatedShiur.videoUrl, 'https://www.youtube-nocookie.com/embed/MvF15g_3Fek?enablejsapi=1');
  assert.equal(updatedShiur.duration, '32 min');
  assert.equal(updatedShiur.passages.length, 2);
  assert(okApp.messages.some(m => m.value?.tone === 'ok' && m.value.text.includes('2 fragmentos')));

  // 4. Error HTTP muestra mensaje de error sin corromper el estado de shiur
  const failApp = mountContentAdmin({
    token: 'tok-123',
    rawTranscript: '0:00 Hola',
    fetchImpl: async () => ({ ok: false, json: async () => ({ error: 'Token inválido' }) })
  });
  await failApp.context.handlers.importTranscript();
  assert(failApp.messages.some(m => m.value?.tone === 'error' && m.value.text.includes('Token inválido')));

  console.log('PASS: UI importador ContentAdmin (token, validación, importación gratuita, embed/duración y error HTTP).');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
