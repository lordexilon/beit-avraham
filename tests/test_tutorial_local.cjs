const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

function loadTs(relPath) {
  const fullPath = path.join(__dirname, '../beit-avraham-web/src', relPath);
  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const ctx = { exports: {}, URL, console };
  vm.runInNewContext(transpiled, ctx);
  return ctx.exports;
}

function run() {
  const tutorial = loadTs('data/tutorial.ts');
  const parser = loadTs('lib/content/transcriptParser.ts');
  const validator = loadTs('lib/content/validate.ts');

  // 1. Verificar 3 recorridos por rol
  assert.equal(tutorial.TUTORIAL_TRACKS.length, 3);
  assert.deepEqual(Array.from(tutorial.TUTORIAL_TRACKS.map(t => t.id)), ['docente', 'admin', 'estudiante']);

  const stepIds = new Set();
  for (const track of tutorial.TUTORIAL_TRACKS) {
    assert(track.steps.length >= 4, `El recorrido ${track.id} debe tener al menos 4 pasos`);
    for (const step of track.steps) {
      assert(!stepIds.has(step.id), `ID duplicado: ${step.id}`);
      stepIds.add(step.id);
      assert(step.title.trim().length > 0);
      assert(step.summary.trim().length > 0);
      assert(step.tip.trim().length > 0);
      assert(step.checklist.length >= 3, `El paso ${step.id} debe tener checklist práctico`);
    }
  }

  // 2. Verificar visibilidad estricta por rol (visitante/estudiante NO ven docente/admin ni simulador)
  assert.deepEqual(Array.from(tutorial.getAllowedTutorialRoles(null)), ['estudiante']);
  assert.deepEqual(Array.from(tutorial.getAllowedTutorialRoles('estudiante')), ['estudiante']);
  assert.deepEqual(Array.from(tutorial.getAllowedTutorialRoles('docente')), ['docente', 'estudiante']);
  assert.deepEqual(Array.from(tutorial.getAllowedTutorialRoles('admin')), ['admin', 'docente', 'estudiante']);

  assert.equal(tutorial.canSeeTutorialSimulator(null), false);
  assert.equal(tutorial.canSeeTutorialSimulator('estudiante'), false);
  assert.equal(tutorial.canSeeTutorialSimulator('docente'), true);
  assert.equal(tutorial.canSeeTutorialSimulator('admin'), true);

  const studentTracks = tutorial.getVisibleTutorialTracks('estudiante');
  assert.equal(studentTracks.length, 1);
  assert.equal(studentTracks[0].id, 'estudiante');

  const studentFaqs = tutorial.getVisibleTutorialFaqs(null);
  assert(studentFaqs.length >= 3);
  assert(!studentFaqs.some(f => f.answer.includes('CONTENT_ADMIN_TOKEN')), 'Estudiante no debe ver FAQs de token admin');

  const adminFaqs = tutorial.getVisibleTutorialFaqs('admin');
  assert.equal(adminFaqs.length, tutorial.TUTORIAL_FAQS.length);

  // 3. Verificar FAQs completas
  assert(tutorial.TUTORIAL_FAQS.length >= 6);
  assert.equal(new Set(tutorial.TUTORIAL_FAQS.map(f => f.id)).size, tutorial.TUTORIAL_FAQS.length);

  // 3. Verificar que los ejemplos del simulador son 100 % funcionales con el parser y validador real
  const normalized = parser.normalizeYouTubeUrl(tutorial.SAMPLE_YOUTUBE_URL);
  assert.ok(normalized, 'SAMPLE_YOUTUBE_URL debe normalizarse');
  assert(normalized.embedUrl.includes('enablejsapi=1'));

  for (const [label, sample, expectedFormat] of [
    ['YouTube', tutorial.SAMPLE_TRANSCRIPT_YOUTUBE, 'timestamped'],
    ['SRT', tutorial.SAMPLE_TRANSCRIPT_SRT, 'srt']
  ]) {
    const parsed = parser.buildPassagesFromTranscript(sample, { targetBlockSeconds: 180 });
    assert.equal(parsed.format, expectedFormat, `Formato esperado para ${label}`);
    assert(parsed.passages.length >= 2, `El ejemplo ${label} debe generar al menos 2 fragmentos`);
    const err = validator.validatePayload('shiur', {
      id: 'ejemplo-tutorial-01',
      title: 'Clase de prueba del tutorial',
      topic: 'HALAJÁ & SHABAT',
      subtitle: 'Ejemplo interactivo',
      teacher: 'Moré Beit Avraham',
      duration: parsed.durationLabel,
      sourceType: 'embed',
      videoUrl: normalized.embedUrl,
      description: 'Validación automática del simulador.',
      tags: ['Shabat'],
      passages: parsed.passages
    });
    assert.equal(err, null, `El ejemplo ${label} debe producir un Shiur válido: ${err}`);
  }

  // 4. Compilación limpia del componente InteractiveTutorial.tsx
  const compSource = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/InteractiveTutorial.tsx'),
    'utf8'
  );
  const transpiled = ts.transpileModule(compSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 }
  });
  assert.equal((transpiled.diagnostics ?? []).length, 0);

  // 5. Verificar ruta independiente /tutorial e integración en StudyWorkspace y ContentAdmin
  const pageSource = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/app/tutorial/page.tsx'),
    'utf8'
  );
  assert(pageSource.includes('<InteractiveTutorial standalone'));

  const workspaceSource = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/StudyWorkspace.tsx'),
    'utf8'
  );
  assert(workspaceSource.includes('import InteractiveTutorial from "./InteractiveTutorial"'));
  assert(workspaceSource.includes('id: "tutorial"'));
  assert(workspaceSource.includes('section === "tutorial"'));

  const adminSource = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/ContentAdmin.tsx'),
    'utf8'
  );
  assert(adminSource.includes('href="/tutorial"'));

  console.log('PASS: tutorial por roles, simulador real, ruta independiente /tutorial e integración en Workspace y Admin.');
}

run();
