const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../beit-avraham-web/node_modules/typescript');

function loadData() {
  const fullPath = path.join(__dirname, '../beit-avraham-web/src/data/alefato.ts');
  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const ctx = { exports: {} };
  vm.runInNewContext(transpiled, ctx);
  return ctx.exports;
}

function run() {
  const { ALEFATO_CONSONANTS, ALEFATO_VOWELS, getCircularIndex } = loadData();

  // 1. Integridad de las 22 consonantes + 5 Sofit
  assert.equal(ALEFATO_CONSONANTS.length, 22);
  assert.equal(new Set(ALEFATO_CONSONANTS.map(c => c.id)).size, 22);
  assert.equal(ALEFATO_CONSONANTS[0].letter, 'א');
  assert.equal(ALEFATO_CONSONANTS[21].letter, 'ת');
  const sofit = ALEFATO_CONSONANTS.filter(c => c.final !== null);
  assert.equal(sofit.length, 5);
  assert.deepEqual(Array.from(sofit.map(c => c.final)), ['ך', 'ם', 'ן', 'ף', 'ץ']);
  assert.deepEqual(Array.from(sofit.map(c => c.gematriaFinal)), ['500', '600', '700', '800', '900']);

  // 2. Integridad de las 13 vocales (Niqqud)
  assert.equal(ALEFATO_VOWELS.length, 13);
  assert.equal(new Set(ALEFATO_VOWELS.map(v => v.id)).size, 13);
  for (const v of ALEFATO_VOWELS) {
    assert(v.letter.length > 0 && v.name.length > 0 && v.pron.length > 0 && v.desc.length > 0);
  }

  // 3. Navegación circular de flashcards
  assert.equal(getCircularIndex(0, 22, -1), 21);
  assert.equal(getCircularIndex(21, 22, 1), 0);
  assert.equal(getCircularIndex(5, 13, 1), 6);
  assert.equal(getCircularIndex(0, 0, 1), 0);

  // 4. Componente nativo sin dependencias externas ni CDN
  const compSource = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/AlefatoSection.tsx'),
    'utf8'
  );
  for (const forbidden of ['hostybee.com', 'tailwindcss.com', 'unpkg.com', 'fbcdn.net', '<iframe']) {
    assert(!compSource.includes(forbidden), `AlefatoSection.tsx no debe contener ${forbidden}`);
  }
  const transpiledComp = ts.transpileModule(compSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 }
  });
  assert.equal((transpiledComp.diagnostics ?? []).length, 0);

  // 5. Integración en StudyWorkspace.tsx y ausencia total de hostybee.com en src/
  const workspaceSource = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/StudyWorkspace.tsx'),
    'utf8'
  );
  assert(workspaceSource.includes('import AlefatoSection from "./AlefatoSection"'));
  assert(workspaceSource.includes('<AlefatoSection />'));

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|css|js)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        assert(!text.includes('hostybee.com'), `No debe quedar referencia externa a hostybee.com en ${full}`);
      }
    }
  }
  walk(path.join(__dirname, '../beit-avraham-web/src'));

  console.log('PASS: datos del Alefato (22 consonantes, 5 sofit, 13 vocales), integración nativa en StudyWorkspace y 0 referencias externas.');
}

run();
