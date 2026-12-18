const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function run() {
  const chat = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/JavrutaChat.tsx'),
    'utf8'
  );
  const css = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/app/globals.css'),
    'utf8'
  );

  // 1. Clases semánticas y protección frente al teclado virtual en JavrutaChat.tsx
  for (const token of [
    'javruta-panel',
    'javruta-messages',
    'javruta-bubble-user',
    'javruta-bubble-assistant',
    'javruta-suggestions',
    'javruta-chip',
    'javruta-input-bar',
    'javruta-textarea',
    'javruta-send-btn',
    'window.visualViewport',
    'inputBarRef'
  ]) {
    assert(chat.includes(token), `JavrutaChat.tsx debe incluir ${token}`);
  }

  // 2. Compatibilidad con checks de N51
  for (const legacy of ['FormattedMarkdown', 'messagesEndRef', 'handleClearChat', 'sendMessage', 'Fuentes clásicas']) {
    assert(chat.includes(legacy), `JavrutaChat.tsx debe conservar ${legacy}`);
  }

  // 3. CSS móvil N60: input sticky + safe-area, chips deslizables >=44px, burbujas full-width, textarea 16px
  assert(css.includes('.javruta-input-bar') && css.includes('position: sticky') && css.includes('env(safe-area-inset-bottom'), 'Input de Javrutá debe ser sticky con safe-area-inset-bottom');
  assert(css.includes('.javruta-suggestions') && css.includes('scroll-snap-type: x proximity'), 'Chips de sugerencias deben ser deslizables horizontalmente');
  assert(css.includes('.javruta-chip') && css.includes('min-height: 44px'), 'Chips en móvil deben cumplir >= 44px');
  assert(css.includes('.javruta-bubble-assistant') && css.includes('max-width: 100% !important'), 'Burbujas de respuesta deben expandirse a ancho completo en móvil');
  assert(css.includes('.javruta-textarea') && css.includes('font-size: 16px'), 'Textarea móvil debe usar 16px para evitar auto-zoom iOS y solape del teclado');

  console.log('PASS: N60 Javrutá chat móvil (input fijo con safe-area, chips deslizables, burbujas full-width y protección teclado virtual).');
}

run();
