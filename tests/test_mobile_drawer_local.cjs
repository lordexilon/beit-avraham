const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function run() {
  const layout = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/app/layout.tsx'),
    'utf8'
  );
  const css = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/app/globals.css'),
    'utf8'
  );
  const workspace = fs.readFileSync(
    path.join(__dirname, '../beit-avraham-web/src/components/StudyWorkspace.tsx'),
    'utf8'
  );

  // 1. Safe-area iOS habilitado en viewport
  assert(layout.includes('viewportFit: "cover"'), 'layout.tsx debe activar viewportFit: "cover" para safe-area iOS');

  // 2. CSS móvil del drawer (N57): ocultar colapso desktop, mostrar etiquetas si estaba colapsado, safe-area y targets >=44px
  assert(css.includes('.sidebar-collapse-btn{display:none!important}'), 'Debe ocultar el toggle de colapso desktop en móvil');
  assert(css.includes('.drawer-close-btn{display:inline-flex!important}'), 'Debe mostrar el botón de cierre táctil en móvil');
  assert(css.includes('env(safe-area-inset-top'), 'Debe respetar safe-area-inset-top en móvil');
  assert(css.includes('env(safe-area-inset-bottom'), 'Debe respetar safe-area-inset-bottom en el drawer móvil');
  assert(css.includes('env(safe-area-inset-left'), 'Debe respetar safe-area-inset-left en móvil');
  assert(css.includes('.navigation .nav-item{min-height:44px'), 'Los ítems del drawer deben tener target táctil >= 44px');
  assert(css.includes('body.scroll-locked{overflow:hidden!important'), 'Debe definir clase de bloqueo de scroll de fondo');

  // 3. StudyWorkspace: bloqueo de scroll coordinado, cierre en navegación, Escape, Meet y resize
  assert(workspace.includes('document.body.classList.add("scroll-locked")'), 'Debe bloquear scroll del body al abrir drawer móvil');
  assert(workspace.includes('document.body.classList.remove("scroll-locked")'), 'Debe restaurar scroll del body al cerrar/desmontar');
  assert(workspace.includes('setMenuOpen(false)'), 'Debe cerrar el drawer al navegar, pulsar Escape o Meet');
  assert(workspace.includes('className="drawer-close-btn"'), 'Debe renderizar botón de cierre dentro del drawer');
  assert(workspace.includes('window.addEventListener("resize", handleResize)'), 'Debe cerrar y liberar scroll al pasar a desktop');

  console.log('PASS: N57 drawer móvil (ocultar colapso desktop, cierre al navegar/Esc/Meet, scroll lock y safe-area iOS).');
}

run();
