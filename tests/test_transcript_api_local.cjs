const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

function transpile(relPath) {
  const fullPath = path.join(__dirname, '../beit-avraham-web/src', relPath);
  return ts.transpileModule(fs.readFileSync(fullPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
}

function loadRoute(env, fetchImpl) {
  const parserCtx = { exports: {}, URL, console };
  vm.runInNewContext(transpile('lib/content/transcriptParser.ts'), parserCtx);

  const authCtx = { exports: {}, process: { env } };
  vm.runInNewContext(transpile('lib/content/auth.ts'), authCtx);

  const calls = [];
  const routeCtx = {
    exports: {}, Response, URL, AbortSignal, console,
    process: { env },
    fetch: async (url, options) => {
      calls.push({ url, options });
      if (!fetchImpl) throw new Error('Unexpected fetch call');
      return fetchImpl(url, options);
    },
    require(id) {
      if (id.endsWith('/auth')) return authCtx.exports;
      if (id.endsWith('/transcriptParser')) return parserCtx.exports;
      throw new Error('Unexpected dependency: ' + id);
    }
  };
  vm.runInNewContext(transpile('app/api/contenido/transcript/route.ts'), routeCtx);

  return {
    calls,
    async post(body, token = 'secret-token') {
      const headers = { 'Content-Type': 'application/json' };
      if (token !== null) headers['x-content-token'] = token;
      const req = new Request('https://app.test/api/contenido/transcript', {
        method: 'POST',
        headers,
        body: typeof body === 'string' ? body : JSON.stringify(body)
      });
      const res = await routeCtx.exports.POST(req);
      return { status: res.status, body: await res.json() };
    }
  };
}

async function run() {
  // 1. Autorización obligatoria (401 sin token o inválido, 503 sin CONTENT_ADMIN_TOKEN)
  const unconfigured = loadRoute({});
  assert.equal((await unconfigured.post({ youtubeUrl: 'https://youtu.be/MvF15g_3Fek' })).status, 503);

  const base = loadRoute({ CONTENT_ADMIN_TOKEN: 'secret-token' });
  assert.equal((await base.post({ youtubeUrl: 'https://youtu.be/MvF15g_3Fek' }, null)).status, 401);
  assert.equal((await base.post({ youtubeUrl: 'https://youtu.be/MvF15g_3Fek' }, 'wrong')).status, 401);

  // 2. Validación de entradas (400 vacío/inválido, 413 excedido)
  assert.equal((await base.post('not-json')).status, 400);
  assert.equal((await base.post({})).status, 400);
  assert.equal((await base.post({ rawTranscript: 'a'.repeat(500_001) })).status, 413);

  // 3. Parseo gratuito determinista (sin llamadas externas) + normalización YouTube
  const sampleSrt = '1\n00:00:05,000 --> 00:00:18,000\nBienvenidos al estudio de Shabat.\n\n2\n00:04:10,000 --> 00:04:30,000\nAnalizamos la Mishná y la Halajá.';
  const free = await base.post({
    rawTranscript: sampleSrt,
    youtubeUrl: 'https://youtu.be/MvF15g_3Fek?si=xyz',
    targetBlockSeconds: 180,
    enhanceWithAI: false
  });
  assert.equal(free.status, 200);
  assert.equal(free.body.ok, true);
  assert.equal(free.body.format, 'srt');
  assert.equal(free.body.aiEnhanced, false);
  assert.equal(free.body.passages.length, 2);
  assert.equal(free.body.passages[0].seconds, 5);
  assert.equal(free.body.passages[1].seconds, 250);
  assert.equal(free.body.youtube.embedUrl, 'https://www.youtube-nocookie.com/embed/MvF15g_3Fek?enablejsapi=1');
  assert.equal(base.calls.length, 0);

  // 4. Solo normalización de URL y aviso ante URL no-YouTube
  const nonYt = await base.post({ youtubeUrl: 'https://vimeo.com/99999' });
  assert.equal(nonYt.status, 200);
  assert.equal(nonYt.body.format, 'none');
  assert.equal(nonYt.body.youtube, null);
  assert.equal(nonYt.body.warnings.length, 1);

  // 5. enhanceWithAI=true sin XAI_API_KEY conserva resultado gratuito con advertencia
  const noAiKey = await base.post({ rawTranscript: sampleSrt, enhanceWithAI: true });
  assert.equal(noAiKey.status, 200);
  assert.equal(noAiKey.body.aiEnhanced, false);
  assert.equal(noAiKey.body.passages.length, 2);
  assert(noAiKey.body.warnings.some(w => w.includes('XAI_API_KEY')));

  // 6. enhanceWithAI=true con XAI_API_KEY refina título/texto/tags SIN alterar seconds ni time
  const withAi = loadRoute({ CONTENT_ADMIN_TOKEN: 'secret-token', XAI_API_KEY: 'xai-test' }, async () =>
    Response.json({
      choices: [{
        message: {
          content: '```json\n' + JSON.stringify({
            passages: [
              { index: 0, seconds: 9999, time: '99:99', title: 'Introducción al estudio del Shabat', text: 'Bienvenidos al estudio del Shabat.', tags: ['Shabat', 'Introducción'] },
              { index: 1, seconds: 8888, time: '88:88', title: 'Fuentes en la Mishná y Halajá', text: 'Analizamos la Mishná y la Halajá.', tags: ['Mishná', 'Halajá'] }
            ]
          }) + '\n```'
        }
      }]
    })
  );
  const refined = await withAi.post({ rawTranscript: sampleSrt, enhanceWithAI: true, topic: 'HALAJÁ & SHABAT' });
  assert.equal(refined.status, 200);
  assert.equal(refined.body.aiEnhanced, true);
  assert.equal(refined.body.passages[0].seconds, 5, 'seconds debe conservarse inmutable');
  assert.equal(refined.body.passages[0].time, '00:05', 'time debe conservarse inmutable');
  assert.equal(refined.body.passages[0].title, 'Introducción al estudio del Shabat');
  assert.equal(refined.body.passages[1].seconds, 250);
  assert.equal(refined.body.passages[1].time, '04:10');
  assert.equal(withAi.calls.length, 1);

  // 7. Fallo del proveedor IA (HTTP 500 o JSON incompatible) degrada limpiamente al resultado gratuito
  for (const badResponse of [
    () => Response.json({ error: 'upstream down' }, { status: 500 }),
    () => Response.json({ choices: [{ message: { content: '{"passages":[]}' } }] })
  ]) {
    const failingAi = loadRoute({ CONTENT_ADMIN_TOKEN: 'secret-token', XAI_API_KEY: 'xai-test' }, badResponse);
    const degraded = await failingAi.post({ rawTranscript: sampleSrt, enhanceWithAI: true });
    assert.equal(degraded.status, 200);
    assert.equal(degraded.body.aiEnhanced, false);
    assert.equal(degraded.body.passages.length, 2);
    assert(degraded.body.warnings.length > 0);
  }

  console.log('PASS: auth, validación, parseo gratuito, normalización YouTube y refinamiento IA con fallback seguro.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
