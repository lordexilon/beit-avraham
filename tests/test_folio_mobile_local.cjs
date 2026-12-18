const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function run() {
  const workspace = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/StudyWorkspace.tsx'),
    'utf8'
  );
  const css = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/app/globals.css'),
    'utf8'
  );

  // 1. Selector de clase con clases semánticas y protección contra desborde
  for (const cls of ['study-selector-bar', 'study-selector-active', 'study-selector-control', 'study-selector-input']) {
    assert(workspace.includes(cls), `StudyWorkspace.tsx debe usar ${cls}`);
    assert(css.includes(`.${cls}`), `globals.css debe estilizar .${cls}`);
  }
  assert(css.includes('.study-selector-input') && css.includes('min-height: 44px'), 'Selector de clase móvil debe tener min-height >= 44px');

  // 2. Tarjeta de video 16:9 sin recorte (distingue iframe 16/9 de placeholder adaptable)
  assert(workspace.includes('is-placeholder'), 'video-wrapper debe diferenciar estado placeholder de iframe activo');
  assert(css.includes('.video-wrapper.is-placeholder') && css.includes('aspect-ratio: auto'), 'Placeholder no debe recortarse dentro de aspect-ratio fijo en móvil');
  assert(css.includes('.video-wrapper:not(.is-placeholder)') && css.includes('aspect-ratio: 16 / 9'), 'Video iframe activo debe mantener proporción 16/9');

  // 3. Estado de sincronización legible y targets táctiles >= 44px en pasajes, Aa y tabs
  assert(css.includes('.video-bar .current-stamp'), 'Estado de sincronización debe estilizar el sello de posición');
  assert(css.includes('.text-button') && css.includes('min-width: 44px'), 'Botón Aa debe cumplir >= 44x44px');
  assert(css.includes('.tabs button') && css.includes('min-height: 44px'), 'Pestañas del folio deben cumplir >= 44px');
  assert(css.includes('.passage') && css.includes('min-height: 48px'), 'Pasajes deben tener altura táctil cómoda');
  assert(css.includes('.term-chips') && css.includes('flex-wrap: wrap'), 'Etiquetas de pasaje deben hacer wrap sin desbordar');

  console.log('PASS: N59 Folio de estudio móvil (selector sin desborde, video 16:9 sin recorte, sync legible, pasajes y tabs táctiles).');
}

run();
