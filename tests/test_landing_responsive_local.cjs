const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function run() {
  const landing = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/LandingPage.tsx'),
    'utf8'
  );
  const css = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/app/globals.css'),
    'utf8'
  );

  // 1. Tipografía fluida clamp en hero y títulos principales
  const clampCount = (landing.match(/clamp\(/g) || []).length;
  assert(clampCount >= 7, `LandingPage debe usar tipografía fluida clamp en hero y secciones (encontrados: ${clampCount})`);

  // 2. Clases semánticas para CTAs apilados full-width y grids en 1 columna
  for (const cls of [
    'landing-hero',
    'landing-cta-group',
    'landing-cta-btn',
    'landing-meet-card',
    'landing-meet-actions',
    'landing-pillars-grid',
    'landing-pillar-card',
    'landing-classes-grid',
    'landing-class-card',
    'landing-card-action',
    'landing-final-cta-group'
  ]) {
    assert(landing.includes(cls), `LandingPage.tsx debe incluir la clase ${cls}`);
  }

  // 3. Reglas responsive móvil en globals.css
  assert(css.includes('.landing-card-action') && css.includes('min-height: 44px'), 'Acciones de tarjeta deben tener min-height >= 44px');
  assert(css.includes('flex-direction: column !important'), 'CTAs deben apilarse en columna en móvil');
  assert(css.includes('width: 100% !important'), 'CTAs deben ocupar ancho completo en móvil');
  assert(css.includes('grid-template-columns: 1fr !important'), 'Pilares y clases deben pasar a 1 columna en móvil');

  console.log('PASS: N58 Landing responsive (tipografía fluida clamp, CTAs full-width, pilares y clases en 1 columna con targets >=44px).');
}

run();
