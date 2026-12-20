# 🔄 CONTEXTO ACTIVO (v3.0 - Swarm Edition)

## Sprint 20: RAG Híbrido, Chat Minimalista, Tutoriales y Progreso Real (N80–N86) — 2026-12-20

- **Estado:** Todo desplegado y verificado funcionando en Producción (`https://beit-avraham-web-five.vercel.app`, commit `9ff744f`).
- **N80 (`6716ab0`):** Extracción de PDF en cliente con `pdfjs-dist` (hasta 20 MB, sin error `DOMMatrix` en Vercel), chunking automático (~900 caracteres, overlap 150, `[Pág. N]`) y alta por lotes en `/api/knowledge`.
- **N81 (`7f34b0e`):** Embeddings semánticos reales con `gemini-embedding-2-preview` (768d Matryoshka + L2, `RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`) y degradación segura al vector determinista.
- **N82 (`2e87564`):** Cadena gratuita en `/api/javruta`: **Google Gemini Flash** (principal) → **Groq** (respaldo gratuito) → **xAI Grok** (opcional) → motor local RAG.
- **N83 (`b4a0b49`):** Rediseño minimalista de mensajes móviles en `JavrutaChat.tsx` (bienvenida de 1 línea, fuentes RAG plegables, sugerencias solo al inicio) y `maxOutputTokens: 1500` / `max_tokens: 1400` para evitar respuestas cortadas.
- **N84 (`0b10200`):** Tutoriales y FAQs en `src/data/tutorial.ts` actualizados con auth real, `/cuenta`, PDF RAG 20 MB y Gemini/Groq.
- **N85 (`40e547d`):** Exportación de notas y conversaciones a **Word (`.doc`)** y **PDF** (`src/lib/exportDoc.ts`) y activación real de **Mis conversaciones (`#history`)**.
- **N86 (`9ff744f`):** Activación real de **Mi progreso (`#progress`)** con KPIs y barra de avance por clase.
- **Pendiente de cierre opcional:** Rotar `SCA_SUPABASE_SERVICE_ROLE_KEY` en Supabase/Vercel y conciliar manifiestos en `SCA_Matrix` cuando el servidor local esté encendido.

## Sprint 19: Puesta en Producción (N75–N79) — 2026-12-19

- **Estado:** Plataforma operativa en Producción (`https://beit-avraham-web-five.vercel.app`, Supabase `jghjdrhyuqxlymvuuisl`).
- **N75 (Higiene y verificación local):** Eliminados residuales (`route.ts.backup`, `apply.err`); corregido `beit-avraham-web/src/app/api/knowledge/route.ts` (imports y API v2 de `pdf-parse`); 10/10 suites locales PASS, `npm run typecheck` y `npm run build` (23 rutas) PASS.
- **N76 (Release y despliegue):** Commit limpio `f1da654` pusheado a `origin/main` y desplegado en Vercel Production.
- **N77 (Migración y provisión de cuentas):** `database/beit_avraham_first_access.sql` aplicada sin errores en Supabase Producción; `scripts/provisionar-primer-acceso.mjs --plan` y `--apply` confirmaron las 3 cuentas Auth (`admin-beit`, `docente-daniel`, `estudiante-demo`) confirmadas y vinculadas a sus UUID de perfil existentes.
- **N78 / N79 (QA Auth + Sembrado de catálogo):** Login real con `admin` verificado en Producción. Detectado y corregido bug de Next.js App Router en `/api/contenido/seed` (`DEFAULT_LANDING_SETTINGS` importado desde Client Component `LandingPage.tsx`): extraído a `src/data/landing.ts` (`6d19148`, typecheck + build PASS, desplegado). Catálogo compilado sembrado correctamente en Supabase Producción.
- **Pendientes menores / post-lanzamiento:** Rotar `SCA_SUPABASE_SERVICE_ROLE_KEY` en Supabase y actualizarla en Vercel Production; subir documentos/PDFs reales al Corpus RAG y configurar el enlace real de Google Meet en Portada; conciliar manifiestos `n57`–`n60`, `n73`–`n76` en `SCA_Matrix` cuando el servidor local esté encendido.

## Verificación SCA del bloque de activación y primer acceso — 2026-12-08

- Alcance revisado (sin modificar código de producto): activación por invitación (`/api/auth/activate`, `/auth/activar`), cambio de contraseña y correo desde el frontend (`/api/auth/account`, `/cuenta`, `/auth/correo`), bandera `must_change_password` en `fsca.user_identities` (`database/beit_avraham_first_access.sql`), `verifiedIdentity` en `src/lib/auth/session.ts` y el bloqueo por `permits()` en `src/lib/content/auth.ts`.
- Verificación empírica local aprobada: `tests/test_activation_local.cjs` PASS; `npm run typecheck` sin errores; `npm run build` correcto (rutas `/auth/activar`, `/auth/correo`, `/cuenta` generadas); `git diff --check` sin problemas; regresiones `test_landing_and_deployment`, `test_log_sca`, `test_admin_content_local`, `test_content_kind_local`, `test_tutorial_local` y `test_alefato_local` PASS.
- Laboratorio aislado reconstruido (PostgreSQL 17 + GoTrue v2.196 en Docker, red `beit-auth-validation-20261207`, sin `.env`, sin producción, sin envío de correo). Secuencia de preparación reproducible en `.install-verification/recreate_activation_lab.cmd`; contiene solo un secreto JWT sintético del laboratorio local descartable, no credenciales reales.
- Diagnóstico del endpoint nuevo `/api/auth/account` contra GoTrue real (`.install-verification/test_account_first_access_diagnostic.cjs`): PASS. Reautentica con la contraseña actual, rechaza contraseña actual incorrecta (401), bloquea el cambio de correo mientras la contraseña temporal está pendiente (403), limpia `must_change_password`, revoca la sesión, invalida la contraseña antigua y acepta la nueva.
- Diagnóstico del flujo de invitación (`.install-verification/test_activation_flag_diagnostic.cjs`): la activación deja `must_change_password = true` y el perfil login reporta `mustChangePassword: true`; el usuario invitado queda con un cambio de contraseña pendiente adicional. Hallazgo abierto, no corregido.
- `tests/test_auth_isolated.cjs` FALLA en el estado actual del árbol (`admin content`): el adaptador de laboratorio no transporta `must_change_password` y, al faltar la columna, `linkedProfile` la interpreta como pendiente, por lo que `permits()` deniega todo permiso privado a los roles sintéticos. La prueba no fue actualizada para el nuevo contrato y no ejecuta `database/beit_avraham_first_access.sql`.
- Orden de migraciones: reejecutar `database/beit_avraham_auth.sql` después de `database/beit_avraham_first_access.sql` falla con `ERROR: cannot drop columns from view` (la vista `public.private_user_profiles` gana una columna y `CREATE OR REPLACE VIEW` no admite quitarla). Verificado en laboratorio.
- Requisito del usuario todavía sin implementar en el repositorio: no existe provisionador que cree las tres cuentas Auth con contraseña genérica y las vincule a los UUID de perfil existentes; el único camino implementado es la invitación por correo.
- Comprobación de solo lectura del proyecto Supabase real (`jghjdrhyuqxlymvuuisl`): `GET /auth/v1/health` 200 y `GET /auth/v1/settings` 200 con `mailer_autoconfirm=false` y `disable_signup=false`; `GET /auth/v1/admin/users` con la clave anon devuelve 403, por lo que la gestión de cuentas requiere `SCA_SUPABASE_SERVICE_ROLE_KEY`. La clave anon local estaba entrecomillada en `.env`/`.env.local` y se normalizó solo en el script de lectura, sin modificar los archivos de entorno. Ninguna escritura, alta ni correo.
- Correo ficticio verificado en laboratorio (`.install-verification/test_fictitious_email_lab.cjs`): alta con `email_confirm=true` en `admin/users` sin buzón ni envío de correo (200), login con el correo ficticio y la contraseña temporal (200), cambio de correo posterior por `PUT /auth/v1/admin/users/{id}` (200), login con el correo nuevo (200) y rechazo del correo anterior (400). El cambio por API de administración no requiere SMTP; el cambio voluntario desde `/cuenta` sí exige que el correo nuevo reciba la confirmación.
- Git verificado en solo lectura: remoto `https://github.com/lordexilon/beit-avraham.git` accesible (`git ls-remote` y `fetch --dry-run` correctos), `origin/main` en `2c30c88` y `origin/codex/beit-avraham-auth` en `85847aa`; la rama local `main` está 3 commits por delante. No hay `gh` CLI instalado ni token de Vercel CLI en el equipo, por lo que no se puede leer la variable sensible de Vercel ni el panel de Supabase desde esta sesión.
- Sin escrituras en Supabase remoto, sin invitaciones enviadas, sin despliegue y sin modificación manual del ledger; `AI_CONTEXT/swarm_ledger.md` solo refleja la regeneración por `scripts/log_sca.js --sync_only true` (72 registros, ciclo 11111111-2222-3333-4444-555555555555). No se fabricaron métricas, consumos ni ahorros.
- Hallazgos de la verificación previa que N74 corrige: la suite aislada que fallaba, el orden de migraciones y el flag pendiente en la activación.

## N74 — Primer acceso con contraseña temporal — 2026-12-08

- Objetivo: habilitar el ingreso de los tres perfiles existentes con una contraseña temporal, sin buzón ni envío de correo, y corregir los tres hallazgos de la verificación previa.
- `database/beit_avraham_auth.sql` y `database/beit_avraham_first_access.sql`: las vistas `public.private_user_profiles` y `public.user_identities` se reconstruyen según el esquema realmente existente, de modo que el par de migraciones es idempotente y aplicable en cualquier orden. Verificado en laboratorio: `auth → first_access → auth → first_access → auth` termina con exit 0 y la vista conserva `must_change_password`.
- `beit-avraham-web/src/app/api/auth/activate/route.ts`: la activación limpia `must_change_password`, porque la contraseña elegida en la invitación es la definitiva. Verificado contra GoTrue real: `flagAfterActivation=false` y el perfil ya no reporta cambio pendiente.
- `tests/test_auth_isolated.cjs`: el adaptador transporta `must_change_password`, aplica y reejecuta la migración de primer acceso, y marca `must_change_password=false` en las cuentas sintéticas de laboratorio, que ya tienen clave definitiva. La suite vuelve a pasar completa (antes fallaba con `admin content`).
- `tests/test_activation_local.cjs`: cubre la limpieza de la bandera en la activación.
- `scripts/provisionar-primer-acceso.mjs` (nuevo): crea las tres cuentas Auth con `email_confirm=true` (sin correo), las vincula por UUID de perfil existente con `must_change_password=true`, es idempotente y verifica al final que UUID, rol, nombre y slug de los perfiles siguen intactos. Modo `--plan` de solo lectura por defecto; requiere `SCA_SUPABASE_SERVICE_ROLE_KEY`; las contraseñas temporales llegan por variable de entorno y el script solo muestra una máscara, nunca el valor.
- Verificación local: `test_activation_local` PASS, `test_auth_isolated` PASS con GoTrue/PostgreSQL reales, diagnósticos de `/api/auth/account`, del orden de migraciones y de correo ficticio PASS, `npm run typecheck` sin errores, `npm run build` correcto (23 rutas), `git diff --check` limpio, regresiones de contenido, tutorial, Alefato, landing y logger PASS.
- Sin escrituras en Supabase remoto, sin cuentas creadas en producción, sin invitaciones enviadas y sin despliegue. El provisionador queda preparado pero sin aplicar: requiere la clave de servicio, que en esta sesión no está disponible (solo existe como variable sensible en Vercel Production).
- Manifiesto SCA: `AI_CONTEXT/task_workflows/n74_workflow.json` (Sprint 18: Activacion y primer acceso).



## Sprint 12 (continuación): N60 Javrutá chat móvil — 2026-12-02

- Implementado **N60** en `beit-avraham-web/src/components/JavrutaChat.tsx` y `src/app/globals.css`:
  - Input fijo inferior (`.javruta-input-bar` con `position: sticky; bottom: 0`) con `env(safe-area-inset-bottom)` y corrección del `margin-top` en `.javruta-send-btn`.
  - Protección frente al teclado virtual: escucha `window.visualViewport` al enfocar el `<textarea>` (`scrollIntoView`), usa `dvh` en lugar de `100vh`, y fija `font-size: 16px` en móvil (`<= 640px`) para evitar el auto-zoom de iOS Safari.
  - Chips de sugerencias (`.javruta-suggestions` / `.javruta-chip`) deslizables horizontalmente con `scroll-snap-type: x proximity` y `min-height: 44px` en móvil.
  - Burbujas a ancho completo en móvil (`.javruta-bubble-assistant` al `100%`, `.javruta-bubble-user` al `94%`, con `overflow-wrap: anywhere`).
- Verificación local: `tests/test_javruta_mobile_local.cjs`, regresiones (`test_folio_mobile_local`, `test_landing_responsive_local`, `test_mobile_drawer_local`), `git diff --check`, `npm run typecheck` y `npm run build`. Manifiesto SCA en `AI_CONTEXT/task_workflows/n60_workflow.json`.

## Sprint 12 (continuación): N59 Folio de estudio móvil — 2026-12-02

- Implementado **N59** en `beit-avraham-web/src/components/StudyWorkspace.tsx` y `src/app/globals.css`:
  - Selector de clase (`.study-selector-bar` / `.study-selector-input`) con `min-width: 0`, `max-width: 100%`, apilado en móvil y target táctil `min-height: 44px` para evitar desbordamiento por títulos largos.
  - Tarjeta de video corregida: `.video-wrapper.is-placeholder` evita el recorte que provocaba `min-height: 300px` dentro de `aspect-ratio: 16/9`, mientras el `<iframe>` activo mantiene estrictamente `16/9`.
  - Estado de sincronización (`.video-bar` + `.current-stamp`) legible con wrap y fuente `12px`; botón `Aa`, pestañas de Transcripción/Notas, pasajes, botón exportar y botones del muro con targets táctiles `>= 44px` y `flex-wrap: wrap` en chips.
- Verificación local: `tests/test_folio_mobile_local.cjs`, regresiones (`test_landing_responsive_local`, `test_mobile_drawer_local`), `git diff --check`, `npm run typecheck` y `npm run build`. Manifiesto SCA en `AI_CONTEXT/task_workflows/n59_workflow.json`.

## Sprint 12 (continuación): N58 Landing responsive — 2026-12-02

- Implementado **N58** en `beit-avraham-web/src/components/LandingPage.tsx` y `src/app/globals.css`:
  - Tipografía fluida `clamp(...)` en hero (`heroTitle`, `heroHebrew`, `heroSubtitle`, eyebrow, marca de agua) y encabezados de sección (Meet, Pilares, Catálogo y Llamado final).
  - CTAs apilados full-width (`width: 100%`, `min-height: 48px`) en móvil (`<= 640px`) en Hero, bloque Meet, Catálogo y Llamado final; corregido el `margin-top` heredado de `.primary-button`.
  - Pilares y tarjetas de clases en 1 columna (`grid-template-columns: 1fr`) con espaciado táctil y acciones `.landing-card-action` con `min-height: 44px`; separadores `·` ocultos en móvil.
- Verificación local: `tests/test_landing_responsive_local.cjs`, regresiones (`test_mobile_drawer_local`, `test_tutorial_local`, `test_alefato_local`), `git diff --check`, `npm run typecheck` y `npm run build`. Manifiesto SCA en `AI_CONTEXT/task_workflows/n58_workflow.json`.

## Sprint 12 (continuación): N57 Drawer de navegación móvil — 2026-12-02

- Implementado **N57** en `beit-avraham-web/src/app/layout.tsx`, `src/components/StudyWorkspace.tsx` y `src/app/globals.css`:
  - `viewportFit: "cover"` habilitado en `layout.tsx` para soporte real de `env(safe-area-inset-*)` en iOS.
  - En móvil (`<= 850px`): oculto el toggle de colapso desktop (`.sidebar-collapse-btn`), anulado el estado `.is-collapsed` para que el drawer siempre abra con ancho legible y etiquetas visibles, botón táctil `.drawer-close-btn` (`44×44px`) e ítems de navegación `min-height: 44px`.
  - Bloqueo coordinado de scroll de fondo (`body.scroll-locked` + `overflow: hidden`) compartido con Alefato fullscreen; cierre automático al navegar, abrir Meet, pulsar `Escape` o redimensionar a escritorio.
  - Safe-area iOS aplicada a `.topbar`, `.navigation` (top/bottom/left) y `.menu-backdrop`.
- Verificación local: `tests/test_mobile_drawer_local.cjs`, regresiones (`test_tutorial_local`, `test_alefato_local`), `git diff --check`, `npm run typecheck` y `npm run build`. Manifiesto SCA listo en `AI_CONTEXT/task_workflows/n57_workflow.json` (pendiente conciliar en Matrix si `SCA_Matrix` está apagado).

## Sprint 17: Visibilidad del Tutorial por Rol (N73) — 2026-12-01

- Restringida la visibilidad de recorridos, simulador de carga de YouTube y FAQs en `InteractiveTutorial.tsx` y `src/data/tutorial.ts` según el rol activo (`userRole`):
  - **Visitante / Estudiante:** solo ve la guía **Estudiante** y sus FAQs (sin pestañas de Docente/Admin ni simulador de carga).
  - **Docente (Moré):** ve **Moré / Docente** (con simulador) + **Estudiante**.
  - **Administrador:** ve los **3 recorridos** completos + simulador + todas las FAQs.
- En `/tutorial` independiente se muestra Estudiante por defecto, y se habilitan Docente/Admin si existe sesión de ese rol en el navegador (`beit_avraham_active_user`). En `StudyWorkspace.tsx` recibe `userRole={currentUser?.role ?? null}` reactivamente.
- Nota SCA: al momento de ejecutar N73, `SCA_Matrix` local estaba apagado por límite de RAM; quedó el manifiesto `AI_CONTEXT/task_workflows/n73_workflow.json` listo para registrar/conciliar en Matrix cuando se encienda (sin editar `swarm_ledger.md` a mano ni fabricar métricas).

## Sprint 16: Tutorial Interactivo Integrado y Ruta /tutorial — 2026-12-01

- Creado tutorial interactivo por roles (**Moré / Docente**, **Administrador**, **Estudiante**) accesible tanto integrado dentro de `StudyWorkspace` (`#tutorial` + enlace desde `ContentAdmin`) como de forma independiente en `/tutorial` (ejecutado en modo STRICT con `scripts/task_workflow.cjs`, nodos `N71` y `N72`).
- **N71 (`beit-avraham-web/src/data/tutorial.ts`, `beit-avraham-web/src/components/InteractiveTutorial.tsx`):** recorridos paso a paso con barra de progreso, checklist persistido en `localStorage`, preguntas frecuentes en acordeón, botón copiar enlace `/tutorial` y simulador interactivo en vivo de URL + transcripción YouTube usando `transcriptParser.ts` en el navegador (sin tocar Matrix).
- **N72 (`beit-avraham-web/src/app/tutorial/page.tsx`, `StudyWorkspace.tsx`, `ContentAdmin.tsx`, `globals.css`):** ruta estática independiente `/tutorial`, integración en navegación por roles, acceso rápido en nueva pestaña desde Gestión de Contenidos y estilos responsive nativos.
- **Verificación local:** `tests/test_tutorial_local.cjs`, regresiones (`test_admin_content_local`, `test_content_admin_transcript_local`, `test_alefato_local`), `npm run typecheck`, `npm run build` y `git diff --check`. Sin escrituras a Supabase ni deploy en este paso.

## Sprint 15: Alefato Hebreo Interactivo Nativo — 2026-12-01

- Replicado e integrado nativamente el Alefato Hebreo en `beit-avraham-web` eliminando el `<iframe>` y toda referencia externa a `alefato.auto.hostybee.com` (ejecutado en modo STRICT con `scripts/task_workflow.cjs`, nodos `N69` y `N70`).
- **N69 (`beit-avraham-web/src/data/alefato.ts`, `beit-avraham-web/src/components/AlefatoSection.tsx`):** catálogo tipado con 22 consonantes (5 formas finales *Sofit* y Guematría) + 13 vocales *Niqqud* sobre `א`; componente integrado sin encabezado/footer duplicados con 4 pestañas (**Consonantes**, **Vocales**, **Flashcards 3D** y **Taller de Caligrafía** `<canvas>` con Pointer Events, primer trazo y escalado móvil corregidos, selector Normal/Final para letras Sofit y pronunciación `he-IL` vía `speechSynthesis`).
- **N70 (`beit-avraham-web/src/app/globals.css`, `beit-avraham-web/src/components/StudyWorkspace.tsx`):** estilos nativos responsive sin Tailwind CDN conservando el Modo Inmersivo (Pantalla Completa) y reemplazo del `<iframe>` por `<AlefatoSection />`.
- **Verificación local:** `tests/test_alefato_local.cjs` (verifica datos, componente sin CDN y 0 referencias a `hostybee.com` en `src/`), `test_landing_and_deployment.cjs`, `npm run typecheck`, `npm run build` y `git diff --check`. Sin escrituras a Supabase ni deploy.

## Sprint 14: Importador gratuito de transcripciones YouTube — 2026-12-01

- Flujo 100 % gratuito para clases grabadas (teléfono/PC + Google Meet gratuito → YouTube No listado/Público → transcripción sincronizada en Beit Avraham), ejecutado en modo STRICT con `scripts/task_workflow.cjs` (`N66`, `N67`, `N68`).
- **N66 (`beit-avraham-web/src/lib/content/transcriptParser.ts`):** normalizador de URLs de YouTube (`watch?v=`, `youtu.be/`, `live/`, `shorts/`, `embed/`) a `youtube-nocookie.com/embed/<ID>?enablejsapi=1`; parser determinista gratuito para `.srt`, `.vtt` (incluyendo deduplicación rodante y timestamps inline), texto copiado de YouTube/Meet con tiempos y texto plano con advertencia; agrupación en `ShiurPassage[]`, cálculo de `durationLabel` y detección de etiquetas hebreo-halájicas.
- **N67 (`beit-avraham-web/src/app/api/contenido/transcript/route.ts`):** endpoint `POST /api/contenido/transcript` protegido por `x-content-token`, límite 500 KB, parseo gratuito determinista por defecto y refinamiento editorial opcional con xAI Grok (`enhanceWithAI`) preservando `seconds`/`time` inmutables y degradación segura ante ausencia de clave o fallo remoto.
- **N68 (`beit-avraham-web/src/components/ContentAdmin.tsx`):** botón *Normalizar YouTube* en URL de video e importador plegable en la pestaña Shiurim (carga `.srt`/`.vtt`/`.txt` o texto pegado, duración por bloque 2/3/5 min, modo reemplazar/agregar, pulido IA opcional y precarga editable en el formulario antes de guardar en Matrix).
- **Verificación local:** `test_transcript_parser_local.cjs`, `test_transcript_api_local.cjs`, `test_content_admin_transcript_local.cjs`, regresiones (`test_admin_content_local.cjs`, `test_content_kind_local.cjs`, `test_content_coherence_local.cjs`, `test_log_sca.cjs`, `test_landing_and_deployment.cjs`), `npm run typecheck`, `npm run build` y `git diff --check`. Sin escrituras a Supabase ni deploy; captura `task_workflow` registrada con `interval_tokens: 0` (fuente de captura apunta a conversación anterior, sin ahorro atribuido).

## Seguimiento UX por roles — 2026-12-01

- Registro retrospectivo consolidado: `AI_CONTEXT/registro_ux_roles_2026-12-01.md`. Tras autorización expresa para registrarlos, N62–N65 se inscribieron mediante logger en Matrix, ciclo activo verificado, Sprint 13, inicialmente en estado ⏳ En revisión. El 2026-12-01 se completó la verificación técnica (5 suites locales incluyendo regresiones de logger y landing, `tsc --noEmit`, `next build --webpack` y sincronización en vivo con Matrix) y, con aprobación del usuario, N62–N65 se cerraron vía `scripts/log_sca.js` como ✅ Hecho conservando su carácter retrospectivo. Espejo regenerado automáticamente; 65 registros confirmados. Manifiesto original: `AI_CONTEXT/registro_sca_ux_2026-12-01.json`. No se fabricaron capturas ni métricas originales.

- Aprobado en chat el bloque local de portada y lectura de usuarios; implementado en `ContentAdmin.tsx` y `UserAdmin.tsx`.
- Portada: header `x-content-token`, error visible ante fallo remoto y actualización local/callback solo después de respuesta exitosa. Fallo de almacenamiento local se diferencia de fallo remoto.
- Usuarios: lectura con token restaurado o ingresado, botón Cargar usuarios y descarte de respuestas anteriores tras cambiar token o desmontar el componente.
- Verificación local: `node tests/test_admin_content_local.cjs`, `npm run typecheck`, `npm run build` y `git diff --check` pasaron. No se probó el flujo autenticado en navegador contra Supabase.
- Sin escrituras externas, deploy ni cambios de autenticación/RLS. Ledger y métricas Matrix no actualizados en este bloque local; no hay medición de ahorro ni captura SCA atribuible.
- Segundo bloque aprobado e implementado: GET de contenido valida `kind`, filtra en PostgREST y en todas las respuestas de respaldo, mantiene ocultos los usuarios sin token y respeta resultados vacíos en consultas filtradas. Sin filtro conserva el comportamiento anterior de seed para una base vacía.
- Verificación del segundo bloque: `node tests/test_content_kind_local.cjs`, regresión `node tests/test_admin_content_local.cjs`, `npm run typecheck` y `git diff --check` pasaron. Transporte simulado: no se consultó Matrix ni se repitió el build del bloque anterior.
- Tercer bloque aprobado e implementado: Javrutá JSON/SSE consulta `listShiurim` y usa título, tema y fragmento activo del catálogo resuelto por servidor; devuelve 404 si no encuentra la clase. El reproductor sustituye su lista con la respuesta de la API, sin mezclar episodios compilados, y limpia listas vacías. RSS y store de podcasts respetan una colección vacía válida.
- Pruebas locales del tercer bloque: `test_content_coherence_local.cjs`, regresiones de `test_content_kind_local.cjs` y `test_admin_content_local.cjs`, TypeScript y revisión del diff aprobados. Build completo aprobado con permisos ampliados después de dos fallos EPERM al crear carpetas generadas en `.next`; no se modificó configuración para sortearlos. Los tests usan transporte simulado, sin proveedores IA ni escrituras remotas.
- Límite conservado: `listShiurim` sigue usando seed ante catálogo remoto vacío/no válido o indisponible, igual que el folio; el 404 se refiere al catálogo resuelto, no certifica ausencia en Supabase. Metadatos de la única serie de podcast siguen compilados; no hay modelo de series múltiples implementado.
- Pendientes: identidad real, revisión de permisos desplegados y comprobación en navegador con contenido remoto. El login demo y las políticas SQL permisivas detectados en la auditoría siguen pendientes; las afirmaciones históricas de completitud que siguen abajo no certifican esos flujos actuales.

> **⚠️ DOCUMENTO DINÁMICO**: Actualizar al inicio y fin de cada sesión de desarrollo.

**Última actualización:** 2026-10-29
**Fase Actual:** 100% de la Matriz Completada (N1 a N50) · Todos los Sprints en Estado ✅ Hecho

---

## 📍 Estado del Proyecto
*   **Enfoque Actual**: Matriz SCA al 100% completada y verificada contra PostgreSQL Matrix y navegador local.
*   **Hitos Alcanzados**:
    *   Telemetría agnóstica multi-IDE funcionando (Antigravity/Gemini y Codex en Matrix).
    *   **N25 a N41 Completados**: Folio interactivo, persistencia de notas, catálogo de shiurim reales con video verificado, Javrutá RAG v2 con streaming SSE, citas estructuradas, presupuesto de memoria (Unit Economics) y telemetría financiera en `fsca.ai_usage`.
    *   **Sprint 7 Completado (N46, N47, N48, N50)**: ABM integral de contenido (shiurim, fuentes, podcast con capítulos y feed RSS, corpus RAG 768d, y sistema de login/gestión de usuarios con roles y perfiles en Matrix Supabase).
    *   **Sprint 6 Completado (N42, N43, N44, N45)**: Reproductor de audio, feed RSS 2.0 iTunes con validación de enclosures y pubDate, generador de resúmenes IA a dos voces (Javrutá) con síntesis de audio dual-tone cacheados en disco y Matrix, y voz en vivo con Amazon Nova Sonic 2.5 bajo Feature Flag.
    *   **20/20 Suites de Pruebas Unitarias y de Integración Aprobadas al 100%**.
    *   **Next.js Production Build exitoso (código 0, sin errores de hidratación ni de compilación)**.

---

## 🎯 Trabajo en Progreso (WIP)
| Tarea | Estado | Responsable | Notas |
|-------|--------|-------------|-------|
| 🎥 N25: Sincronización Reproductor-Transcripción | ✅ Hecho | Swarm Engine | Reproductor incrustable con control de salto por fragmento y estado de sincronización visual. |
| 📚 N26: Catálogo de Shiurim | ✅ Hecho | Swarm Engine | Modelo de datos tipado en `src/data/shiurim.ts` y vista completa de Biblioteca de Shiurim interactiva con videos de YouTube reales y activos. |
| 📝 N27: Persistencia de Notas | ✅ Hecho | Swarm Engine | Almacenamiento aislado en localStorage por `shiur.id`, indicador visual de autoguardado y botón de exportación en Markdown (.md). |
| 🤖 N28: Conexión Javrutá | ✅ Hecho | Swarm Engine | API `/api/javruta` y panel interactivo de preguntas y respuestas formativas citando el contexto de la clase. |
| 📜 N29: Corpus Halájico Vectorizado | ✅ Hecho | Swarm Engine | Corpus sembrado e indexado en `fsca.knowledge_base` con embeddings 768-dim (Mishná Shabat, Talmud, Shulján Aruj, Rambam). |
| 🔍 N30: Retrieval Real en Javrutá | ✅ Hecho | Swarm Engine | Conexión vectorial RAG real mediante `fsca.match_knowledge` e inyección de fragmentos citados en API Javrutá. |
| 📖 N31: Índice de Fuentes en UI | ✅ Hecho | Swarm Engine | Vista completa de Fuentes Halájicas (Hebreo, época, citas y resumen) e insignias dinámicas de fuentes consultadas en la Javrutá. |
| 🌌 N32: Clase de Cábala en Catálogo | ✅ Hecho | Swarm Engine | Shiur "Las 10 Sefirot y el Árbol de la Vida" incorporado a la biblioteca con marcas de tiempo (00:00, 00:50, 01:40). |
| 📜 N33: Indexación de Fuentes de Cábala | ✅ Hecho | Swarm Engine | Séfer Yetzirá y Zóhar vectorizados e indexados en `fsca.knowledge_base` con $0 costo adicional. |
| 🕊️ N34: Conexión Javrutá con Mística | ✅ Hecho | Swarm Engine | Respuestas especializadas en Cábala, Árbol de la Vida y Tikún Olam con citas directas del Zóhar y Séfer Yetzirá. |
| 📊 N35: Banco de Evaluación RAG | ✅ Hecho | Swarm Engine | Fixtures ES/HE, runner de métricas Hit@1, Hit@3 y MRR contra Matrix persistido en `retrieval_benchmark_report.json`. |
| 🔬 N36: Bake-Off Bedrock & HNSW | ✅ Hecho | Swarm Engine | Comparativa Titan V2 vs Cohere Multilingual V3 (MRR 1.0 vs 0.6173 baseline), reindexación idempotente y DDL HNSW pgvector. |
| 🔀 N37: Recuperación Híbrida RRF | ✅ Hecho | Swarm Engine | RPC `match_knowledge_hybrid` con Reciprocal Rank Fusion ($k=60$), índices GIN full-text y soporte en `halajicRetrieval.ts`. |
| ⏱️ N38: Contexto Temporal por Tramo | ✅ Hecho | Swarm Engine | Detección de minuto y resolución de ventana vecina ($[-1, 0, +1]$) en `temporalContext.ts`, reduciendo tokens a $\approx 100$ por turno. |
| 🌊 N39: Javrutá v2 Streaming & Grounding | ✅ Hecho | Swarm Engine | Endpoint SSE `/api/javruta/stream`, citas estructuradas verificadas y guardrails de salvaguarda halájica en `javrutaGrounding.ts`. |
| 🛡️ N40: Memoria de Sesión y Presupuesto | ✅ Hecho | Swarm Engine | Presupuesto configurable de tokens por sesión (default 600t) con poda estricta en `sessionMemory.ts` para blindar el OPEX. |
| 💰 N41: Telemetría Financiera fsca.ai_usage | ✅ Hecho | Swarm Engine | Esquema `fsca.ai_usage`, tarifas oficiales declaradas y auditoría de costos en USD por invocación en `aiUsageTelemetry.ts`. |
| 📻 N42: Sección Escuchar y Reproductor | ✅ Hecho | Swarm Engine | Vista `/listen` con reproductor nativo, saltos de 15s, control de velocidad, lista de momentos/capítulos y paso fluido al folio. |
| 📡 N43: Feed RSS 2.0 con Metadatos iTunes | ✅ Hecho | Swarm Engine | Endpoint `/api/podcast/[serie]` con especificación RSS 2.0 + iTunes compliant, enclosure auditado con tamaño en bytes y pubDate. |
| 🎙️ N44: Resumen IA a Dos Voces con TTS | ✅ Hecho | Swarm Engine | Generador de episodios de podcast con diálogo de dos voces (Moré Rabino + Javrutá), síntesis de audio dual-tone cacheados en disco y sincronizados en Matrix Supabase y feed RSS. |
| ⚡ N45: Voz en Vivo Nova Sonic 2.5 | ✅ Hecho | Swarm Engine | Motor de voz bidireccional bajo Feature Flag con grounding halájico, telemetría financiera en `fsca.ai_usage` e interacción de audio en vivo en `StudyWorkspace.tsx`. |
| 📝 N46: ABM de Shiurim y Fuentes | ✅ Hecho | Swarm Engine | Sembrado idempotente de 12 registros en `fsca.content_items`, operaciones CRUD con trigger `content_items_touch` y UI administrativa. |
| 🎙️ N47: ABM de Podcast y Capítulos | ✅ Hecho | Swarm Engine | Soporte de podcast en `fsca.content_items`, editor de capítulos, metadatos iTunes y feed RSS dinámico. |
| 🧬 N48: ABM del Corpus RAG y Vectores | ✅ Hecho | Swarm Engine | API `/api/knowledge` y pestaña Corpus RAG en `ContentAdmin.tsx`: alta, edición, baja, reindexación y búsqueda vectorial 768d en `fsca.knowledge_base`. |
| 🛠️ N49: Frontmatter project_health_check | ✅ Hecho | Swarm Engine | Corrección del encabezado YAML frontmatter en `.agent/skills/project_health_check/SKILL.md` para compatibilidad con el parser de skills. |
| 👥 N50: Login y Gestión de Usuarios | ✅ Hecho | Swarm Engine | Sistema de autenticación con modal de acceso demo/credenciales, administración de usuarios (estudiantes, docentes, administradores) y perfiles en Matrix Supabase. |
| 💬 N51: Chat Javrutá Conversacional Reactivo | ✅ Hecho | Swarm Engine | Rediseño integral del chat en `JavrutaChat.tsx`: hilo conversacional multi-turno con scroll automático, renderizado Markdown formateado, input fijo inferior y telemetría visual de Grok. |
| 🔇 N52: Javrutá Text-First (Voz Retirada) | ✅ Hecho | Swarm Engine | Retiro completo de controles y síntesis de audio en el chat de estudio para enfocarse 100% en diálogo socrático de texto con xAI Grok y citas RAG. |
| 🏠 N53: Landing Page y Preparación Vercel | ✅ Hecho | Swarm Engine | Creación de Landing Page institucional configurable con identidad hebrea y 4 pilares pedagógicos, editor en ContentAdmin, root package.json/vercel.json, .gitignore estricto y DEPLOYMENT.md. |
| 📹 N54: Enfoque Pedagógico del Moré y Google Meet | ✅ Hecho | Swarm Engine | Rediseño completo de la Landing sin tecnicismos, centrada en las enseñanzas de Torá del Moré, con integración de videollamadas Google Meet en Hero, tarjeta destacada, header y panel de administración. |

---

## 🔧 Decisiones Arquitectónicas
> **Propósito**: Registrar el "por qué" de decisiones clave para no repetirlas o revertirlas por error.

*   2026-10-09: **Logger CLI unificado (`scripts/log_sca.js`)** - Implementado para interactuar directamente con Supabase (`fsca.swarm_ledger` y `fsca.metrics_log`) resolviendo la dependencia de `@supabase/supabase-js` desde `sca-studio/node_modules`.
*   2026-10-09: **Enlace de Workspace estricto** - `AI_CONTEXT/project_binding.json` creado para satisfacer la validación de `sca-studio`.
*   2026-10-29: **Gobernanza de Costos Financieros por Token (Unit Economics)** - El consumo de tokens se formaliza como restricción crítica para viabilidad de negocio y margen operativo en la enseñanza digital. Conecta directamente con el diseño de N38 (tramo contextual acotado), N40 (presupuesto duro de tokens por sesión) y N41 (telemetría financiera de costos en `fsca.ai_usage`).

---

## 🔴 Technical Debt (Deuda Técnica)
> **Regla**: Si encuentras inconsistencias o puntos ciegos, regístralos aquí.

| ID | Fecha | Área | Descripción | Estado |
|----|-------|------|-------------|--------|
| TD-001 | | | | 🟡 Pendiente |
| TD-002 | 2026-10-09 | Logger CQRS | Corregido en N6: valida proyecto/ciclo remoto y regenera espejos; sync_only no inserta registros | ✅ Resuelto |

## Verificación del 2026-10-09

- Confirmados en lectura: proyecto Beit Avraham y ciclo activo 11111111-2222-3333-4444-555555555555 en Matrix local.
- Endpoints project, cycle-dashboard y dag: HTTP 200. Navegador muestra Beit Avraham y su ciclo activo.
- N2-N5 registrados como pendientes y N1 como hecho mediante scripts/log_sca.js, en Sprint 1 - Inicializacion. No se modificaron manualmente swarm_ledger.md ni metricas_sca.md.
- Hay registros legacy de N0/N1 y una métrica inicial sin cycle_id; se conservaron. La sincronización de espejos continúa pendiente.
- N1: TypeScript y build Webpack aprobados. Revisadas selección de fragmentos, notas temporales, navegación y vista móvil. CSS móvil final comprobado en navegador a 320 y 390 píxeles sin desbordamiento horizontal.
- Advertencia bis_skin_checked persiste en navegador; origen de inyección pendiente de verificación en perfil limpio.
- Aplicación local: http://127.0.0.1:3001. Video, corpus real, RAG y streaming todavía no implementados. No se desplegó.
- Próximo nodo sujeto a aprobación STRICT: N2, reproductor y transcripción sincronizada.

## Cierre de N6 (2026-10-09)

- scripts/log_sca.js y scripts/sca_records.js regeneran espejos solo desde registros del proyecto y ciclo verificados. Escritura atómica por archivo. Recuperación mediante --sync_only true sin insertar métricas.
- Eliminados los fallbacks constantes de proyecto/ciclo/modelo del logger. Registros legacy conservados en Matrix, excluidos del ciclo activo.
- 9 pruebas pasaron. Validación real: Matrix, API y navegador concuerdan en N1/N6 hechos y N2-N5 pendientes.
- La entrada API de Matrix devolvía respuestas vacías aunque PostgreSQL estaba saludable. Reiniciar únicamente supabase_kong_SCA_Matrix recuperó el puerto 44321. No se reiniciaron otros proyectos ni se ejecutó DDL.
- Ledger regenerado: 6 nodos; métricas regeneradas: 2 resultados del ciclo, sin estadísticas de plantilla.
- Dashboard responde y actualiza hora de lectura. Mantiene Sin medición: 0 fuentes, 0 capturas y 0 tareas con tiempo/referencia. La captura automática de consumo/tiempo sigue sin configurar; no se sustituyó por cifras inventadas.
- N6 implementado y verificado; pendiente de revisión humana. N2 sigue sin ejecutar.

## Reinicio documental solicitado por el usuario (2026-10-09)

Estado vigente: frontend base implementado; captura de mediciones todavía sin configurar.

El usuario ordenó retirar los sprints existentes y comenzar desde el frontend recién implementado. Se respaldaron los 8 registros del ledger en evidence/ledger-before-frontend-reset.json; se eliminaron los 7 registros anteriores N0, N1 legacy, N2-N5 y N6 de este proyecto. Se conservó id 679 / N1 hecho, con grupo Frontend - Base implementada y descripción explícita de registro retrospectivo sin medición de consumo/tiempo. El ledger se regeneró mediante log_sca.js --sync_only true y contiene 1 nodo.

Los apartados anteriores son historial de trabajo, no el DAG vigente. Las métricas históricas no se eliminaron ni se trasladaron entre ciclos. El código del frontend y la reparación del logger siguen implementados. Antes de registrar trabajo nuevo con métricas se debe inicializar una fuente de captura con T0 fresco; no se debe reconstruir consumo pasado como delta nuevo. El registro 2148 sigue siendo histórico declarado sin verificar.

## Integración directa de Alefato (2026-10-09)
Por solicitud del usuario se agregó Alefato interactivo al menú, con iframe del sitio propio https://www.alefato.auto.hostybee.com/ y enlace alternativo. Cabeceras HTTP sin bloqueo de frame; carga real y navegación a Vocales verificadas en localhost:3001. TypeScript aprobado. Evidencia: evidence/alefato-integrado.png. Progreso, audio y trazado no verificados/conectados. Sin nuevo sprint ni cifras de medición; captura sigue pendiente. Sefaria queda fuera de la propuesta por decisión del usuario.

Corrección de registro Alefato: N2 hecho registrado vía log_sca.js dentro del grupo existente Frontend - Base implementada. Matrix, espejo y /api/dag concuerdan en N1 y N2 hechos. /api/cycle-dashboard sigue Sin medición (0 fuentes/capturas); el registro documental no sustituye captura de consumo.

## Scripts de captura instalados (2026-10-09)
Copiados del framework de origen codex_telemetry.js, cycle_capture.js y model_cost_cli.js. sca_runtime.js adapta la resolución de Supabase a sca-studio/node_modules y carga las mismas variables locales que el logger sin dotenv adicional. 4 pruebas canónicas de captura aprobadas. No se inicializó T0 ni se ejecutó un watcher; instalar scripts no activa captura por sí solo. Pendiente revisar el instalador: por qué excluye scripts y dependencias y comunica instalación completa.

## Captura inicializada y comprobada
T0 2026-10-09T23:10:23.784Z. initialize_capture.cjs conserva línea base existente y valida proyecto/ciclo. Captura manual --once insertó evento 0bee1e89-e3ab-418b-9812-5c0118e1cc32, métrica 2183: 119789 tokens del intervalo de conversación (117120 caché, 1923 entrada sin caché, 746 salida). API confirmó 1 fuente, 1 captura, estado activity. No atribuido exclusivamente a nodo ni a ahorro/costo. No watcher permanente. Para futuras actualizaciones: node scripts/cycle_capture.js --once AI_CONTEXT/capture_source.json. Tiempo/costos/referencias pendientes.

## Verificación de captura incremental
13/13 pruebas pasaron. Dos capturas consecutivas en el mismo proceso: primera inserta delta nuevo; repetición inserted=false, Sin muestra nueva. Durante la verificación hubo nuevas muestras reales entre llamadas del agente; no son duplicados. Dashboard confirmado: activity, 1 fuente, 4 capturas, 974062 tokens al momento del chequeo. Navegador automatizado de Studio devuelve documento vacío sin errores registrados; verificación visual pendiente, no afirmar concordancia visual. No watcher permanente.

N3: scripts/task_time.cjs implementa start/pause/resume/finish/status con clave de tarea, UUID de ejecución, validación proyecto/ciclo y diario local recuperable. Tiempo humano declarado separado de ventana del agente medida por reloj; no representa inferencia continua. 5 pruebas aprobadas. Intervalo real N3-verificacion: 152.118 segundos activos, 167.925 transcurridos; repetir finish devuelve inserted=false. Próximo N4 sujeto a revisión STRICT.

N4 completado: scripts/task_capture.cjs start|finish clave captura fronteras del contador y persiste IDs de eventos en evidence del registro de tiempo. N4-verificacion asociado al evento 833a79ae-7559-4075-b2d0-13e7e18a1319, 156483 tokens de intervalo de conversación. No exclusividad, ahorro ni costo atribuibles. Repetir finish inserted=false. 5 pruebas existentes pasaron; integración real del wrapper comprobada. Próximo N5 costos requiere fuentes verificadas.

Corrección del DAG: cargados anticipadamente N5-N8 pendientes en Medicion por tarea mediante CLI. Plan aprobado completo N3-N8; N3/N4 hechos. N1/N2 permanecen en Frontend - Base implementada. Las dependencias todavía no tienen almacenamiento estructurado en el ledger; no se presentan aristas inferidas como dependencias registradas.

Corrección de estado DAG: ⏳ Pendiente se interpretaba como progreso por comprobación del emoji. API ahora clasifica por texto explícito y expone data.status; indicador global consulta progreso en todos los grupos. Pendientes no animados. No se cambiaron estados de Matrix.

N5: cycle_cost.cjs archivo.json previsualiza; --record persiste via prepareEvaluation con scope validado. Costos separados por dimension; sin evidencia importe null. 3 pruebas pasaron. Valoracion d5519f85-2672-43e1-92e4-2f5fbc5bcd03 del evento N4 real, unknown, sin modelo/atribucion. No se cargaron tarifas ni importes ficticios. Pendiente respuesta del usuario sobre plan/API y fuente de cuota. N5 implementacion completada; costos monetarios sin valorar.

Claridad visual SWARM DAG: pestaña seleccionada usa indigo si no hay nodos en progreso; ambar reservado para swarmIsActive. Indicador STRICT deja de parpadear permanentemente. API confirma N1-N5 hechos y N6-N8 pendientes, sin nodos activos. No se inició N6.

N6 implementado: task_evaluation.cjs previsualiza/persiste reference y task con validacion scope. Uso documentado en task_evaluation_usage.md. 2 pruebas: ausencia de referencia/aceptacion, alcance distinto, perdidas negativas y duplicados. Evaluacion real N6-verificacion registrada pendiente sin referencia ni ahorro; dashboard conserva valores pendientes. No se registraron referencias sinteticas ni atribucion exclusiva del consumo. N7 sigue pendiente de revision STRICT.

N7 completado: task_workflow.cjs start|finish config.json integra captura tiempo evaluacion y DAG. Workflow y skill actualizados para mediciones respaldadas, estados explicitos y plan completo. 6 pruebas aprobadas. Integracion real N7-verificacion: primera escritura aceptada; repetir cierre tiempo/evaluacion inserted=false. Referencia/ahorro sin evidencia quedan pendientes. N8 pendiente de aprobacion.

N8: 20 pruebas Node, 2 Python y TypeScript aprobados. Verificacion visual lograda en pestaña existente localhost:3000 (metricas y DAG), evidencia n8-metrics.png. Instalador corregido localmente scripts/install_framework.py; detalles/limites n8_review.md. No aplicado a Downloads ni probado despliegue operativo desde cero. Captura manual y ausencia de evidencia monetaria/referencia humana permanecen explicitas.

N9: aplicado instalador original con respaldo. Ensayo limpio n9b: npm ci raiz/Studio, TypeScript, Matrix proyecto de prueba independiente T0/delta sintetico sin duplicado, API y navegador puerto3002 aprobados. Server de prueba detenido. Detalle y limites n9_review.md. Matrix existente, no base vacia ni nueva conversacion real; no sumar fixture a consumo Beit Avraham. Costos/ahorro pendientes de evidencia.
`nN10: workflow ingles alineado con medicion respaldada. Protocolo comparative_pilot.md define cinco categorias, pares aislados, calidad/aceptacion, tiempos separados, tokens y costos por modalidad; sin experimento ejecutado. N11 fixtures/recolector y N12 ejecucion/informe registrados pendientes.
`nN11: preparados 15 pares/30 workspaces y recolector local pilot_results.cjs; 8 pruebas aprobadas, starters coinciden, fallos iniciales previstos comprobados. Reporte 0 ejecuciones reales, ahorro/costo pendientes. Ver n11_review.md y pilot_usage.md. N12 pendiente de aprobacion STRICT; control requiere conversacion limpia independiente.

## N13 — auditoria documentada (2026-10-10)
Auditoria de uso efectivo: ver n13_review.md y evidence/N13/2026-10-10T22-52-02-008Z. 14 pruebas aprobadas; APIs project/dashboard/DAG HTTP 200; evidencia de 30 resultados con hashes validos. No acredita RAG/tree-sitter ni ahorro integral. Pendientes: contradicciones instructions.md/workflow, conexion vectorial documentada vs implementada, trazas de uso MCP, revision humana/tiempo/referencias/costos y etiqueta de declaraciones vacias. Correcciones y nuevo estudio aun no ejecutados.

## N14 — protocolo de validación humana y métricas de negocio (2026-10-10)
Diseñado e instrumentado protocolo en `AI_CONTEXT/protocolo_validacion_humana.md`. Criterios de aceptación humana: paridad de requisitos, calidad en navegador/UI, mantenibilidad y build limpio. Medición formal de minutos humanos separada de inferencia del agente. Métrica económica central: Costo Total por Tarea Aceptada ($CT = C_{\text{inferencia}} + T_{\text{humano}} \times \text{Tarifa}$). Demuestra que el valor de negocio de SCA no radica en ahorro bruto de tokens, sino en reducción de retrabajo, prevención de defectos y gobernanza verificable. N14 registrado e indexado como hecho vía task_workflow.cjs.

## N15 — corrección de discrepancias y verificación de telemetría (2026-10-10)
- `AI_CONTEXT/instructions.md` actualizado: eliminada la directiva ficticia de ahorro basada en archivos no leídos (`codebase_map.md`); prohibición estricta de editar espejos manualmente reforzada.
- `AI_CONTEXT/memory_schema.md` actualizado: delimitada la integración de ChromaDB como especificación de diseño pendiente, evitando asumir recuperación vectorial automática sin trazas.
- Verificación de telemetría en Metrics: confirmado que el sistema de captura lee de los rollouts de Codex (`codex:01a121b1...`) y mantiene `LLM Model: N/D` en todas las entradas del ciclo. No se registra ni se atribuye el modelo de Gemini en las métricas persistidas.
- Tarea N15 cerrada como `✅ Hecho` vía `task_workflow.cjs`.

## N16-N21 — Consolidación Documental, Adaptador Multi-IDE y Memoria (2026-10-10)
- `scripts/environment_telemetry.js` implementado y probado (3/3 tests unitarios pasados): resuelve dinámicamente modelos de Antigravity (Gemini), Codex y OpenCode.
- `AI_CONTEXT/` depurado: reportes anteriores archivados en `AI_CONTEXT/archive/` y flujos en `AI_CONTEXT/task_workflows/`. Raíz limpia con 8 documentos canónicos vivos.
- Repositorio reindexado con **Codebase Memory MCP**: 10.863 nodos y 15.163 aristas.
- Registrado de forma explícita `LLM Model: Gemini 3.8 Flash` en `metrics_log` y reflejado en `AI_CONTEXT/metricas_sca.md`.
- `sca-studio/src/lib/SCAContext.tsx` protegido con try/catch seguro en `fetchMCP` para inmunizar el dashboard ante extensiones de navegador que bloqueen llamadas a `/api/mcp`.
- Sprints consolidados en Supabase bajo el sprint activo vigente: **«Consolidacion Documental y Memoria»** (nodos N16, N17, N18, N19, N20 y N21 visibles en el SWARM DAG principal).
- Sincronización inmutable verificada: 21 nodos en `swarm_ledger.md` y 24 métricas en `metricas_sca.md`.

## Análisis de reutilización de EduSpark (2026-10-28)
Analizado `github.com/lordexilon/EduSpark` (main, commit 1fad5b9) para evaluar qué reutilizar en Beit Avraham. Informe completo en `AI_CONTEXT/propuesta_adopcion_eduspark.md`. No se modificó código de `beit-avraham-web` ni se escribió en Matrix.

- Diagnóstico medido contra la Matrix local con el mismo embedding de la app: la consulta "receta de pizza" obtiene más similitud (0,3976) que la consulta pertinente sobre melajot (0,1899). El embedding de `src/lib/halajicRetrieval.ts` es hash SHA-256 por palabra, no semántico; con umbral 0,05 pasa todo y con 0,45 no pasa nada.
- `beit-avraham-web/.env.local` no define `GEMINI_API_KEY` (tampoco el entorno del sistema): la Javrutá responde hoy con el generador determinista de `route.ts:105-146`, no con IA.
- Propuesta: 7 nodos (N35 banco de evaluación de retrieval, N36 embeddings reales e índice HNSW, N37 `match_knowledge_hybrid` con RRF y tsvector ES/HE, N38 contexto por tramo temporal, N39 Javrutá v2 con streaming y citas estructuradas, N40 memoria de sesión, N41 telemetría de uso IA). Ninguno ejecutado; pendiente de aprobación STRICT.
- Deuda y riesgo registrados: el corpus son ocho resúmenes redactados a mano citados como si fueran texto fuente (requiere campo `source_kind`); la política RLS de `fsca.knowledge_base` es `FOR ALL USING (true)` con `anon`.

## Capa de modelos (Amazon Bedrock) y capa de audio/podcast (2026-10-28)
El usuario definió dos requisitos nuevos: el formato de experiencia UX es prioritario y hay que agregar podcast; el servicio de IA pasa a Amazon Bedrock. Ambas capas quedaron especificadas en los anexos A y B de `AI_CONTEXT/propuesta_adopcion_eduspark.md`.

- Verificado en documentación oficial de Bedrock (2026-10-28): Cohere Embed Multilingual (`cohere.embed-multilingual-v3`, 100+ idiomas, límite 512 tokens), Titan Text Embeddings V2 (`amazon.titan-embed-text-v2:0`), Claude Haiku 4.5 (`us.anthropic.claude-haiku-4-5-20251001-v1:0`, Converse + streaming + Guardrails, exige perfil de inferencia), Nova 2.5 Sonic (`amazon.nova-2-5-sonic`, speech-to-speech bidireccional, sin Converse ni Guardrails).
- Guardrails con verificación de grounding: el tier Classic cubre inglés, francés y español, **no hebreo**; el chequeo se resuelve al final del stream, lo que obliga a decidir entre streaming con verificación diferida o respuesta en buffer.
- DAG ampliado a once nodos en tres fases: N35-N37/N39 (motor), N38/N40/N42/N43 (audio y contexto), N41/N44/N45 (escala). Ninguno ejecutado; pendiente de aprobación STRICT.
- Pendiente de verificación antes de prometer podcast: voces hebreas en Amazon Polly, validación real del feed RSS, derechos sobre audio y voz del docente, y costo por episodio generado con tarifa declarada.
- Maqueta UX entregada para revisión: `beit-avraham-web/public/ux/audio-ux.html` (estática, con los tokens reales de `globals.css`) y captura `preview-full.png`. Cuatro pantallas: sección Escuchar, episodio con capítulos, móvil con barra y móvil con hoja. Sin código de producto modificado; el alcance elegido por el usuario es podcast con feed RSS público.

## N42 + N43 — Sección Escuchar y feed del podcast (2026-10-28)
Maqueta aprobada por el usuario ("Aprobado"). Implementado el alcance de audio dentro de la app y el feed público. Verificación con evidencia en `AI_CONTEXT/evidence/n42/`.

- Nuevos archivos: `src/data/podcast.ts` (modelo derivado del catálogo, sin datos inventados), `src/components/ListenSection.tsx` (lista, detalle de episodio, reproductor y capítulos), `src/app/api/podcast/[serie]/route.ts` (RSS 2.0 + iTunes).
- Modificados: `src/components/StudyWorkspace.tsx` (sección `listen` en la navegación, handler `openShiurInFolio`, enlaces directos `#escuchar` y `#ep-<shiurId>`, exclusión de `listen` del placeholder genérico), `src/app/globals.css` (bloque de audio y ajuste de `align-items` en móvil).
- El feed responde `application/rss+xml` y XML válido, con **0 episodios publicados de 4**: `AUDIO_PUBLICADO` está vacío porque no existe ningún archivo de audio en el proyecto. Un episodio solo entra al feed con `audioUrl` y `audioBytes`; no se publican enlaces sin tamaño real.
- El reproductor (progreso, ±15 s, velocidad, capítulos, MediaSession) está implementado pero **no ejercitado**: no hay audio que reproducir. Se activa completando `AUDIO_PUBLICADO`.
- Verificado: `tsc --noEmit` sin errores, `next build` correcto con `/api/podcast/[serie]` como ruta dinámica, feed 200 con XML parseable, capturas de escritorio (1440) y móvil (390).
- Corrección de diagnóstico: el supuesto desborde horizontal en móvil era un artefacto de la captura headless (el viewport no era de 390 px), no un defecto del layout; medido dentro de un iframe de 390 px el documento mide exactamente 390 px.

## Ledger operativo: DAG persistido (2026-10-28)
El usuario pidió que `swarm_ledger.md` fuera operativo antes de cargar contenido y hacer ABM. Se verificó la documentación del framework antes de actuar y se corrigió un incumplimiento propio: `swarm_router.md` Fase 1.3 exige persistir el DAG propuesto **antes** de pedir aprobación, y en las sesiones anteriores sólo se documentó en Markdown.

- Verificado que el logger funciona: `node scripts/log_sca.js --type ledger --project_name "Beit Avraham" --sync_only true` devolvió 34 registros del ciclo activo `11111111-2222-3333-4444-555555555555`.
- Registrados 14 nodos por CLI (nunca editando el espejo): N35-N41 en "Sprint 5: Motor RAG y Bedrock", N42-N45 en "Sprint 6: Audio y Podcast", N46-N48 en "Sprint 7: ABM de contenido". Espejo regenerado con `Last Synced: 2026-10-28T19:06:11.984Z`.
- N42 y N43 quedaron en ✅ Hecho con la nota explícita de registro retrospectivo: el trabajo se hizo antes de inicializar captura, así que **no hay medición de tiempo ni costo** asociada. El camino correcto para los próximos nodos es `task_workflow.cjs start` antes y `finish` después, y recién entonces la reconciliación en el ledger.
- Estado canónico del ledger (definido en `engine.py`): ⏳ Pendiente, ⏳ En progreso, ⏳ En revisión, 📝 Propuesta generada, ✅ Hecho, ✅ QA aprobado (código actual), ✅ Resultado revisado, ❌ Fallido, 🚫 Bloqueado por dependencia.

### Deuda técnica documental del framework
| ID | Fecha | Área | Descripción | Estado |
|----|-------|------|-------------|--------|
| TD-003 | 2026-10-28 | Ledger | El CLI sólo soporta alta y edición por upsert; **no existe baja de nodos**. Es coherente con un ledger de auditoría, pero conviene declararlo explícito en el workflow para que nadie busque una opción que no existe. | 🟡 Pendiente |
| TD-004 | 2026-10-28 | Documentación | `sca_compliance/SKILL.md` ordena editar `metricas_sca.md` a mano; `instructions.md` lo prohíbe por ser espejo generado. La contradicción ya había aparecido en las auditorías N13/N15 y sigue vigente. | 🟡 Pendiente |
| TD-005 | 2026-10-28 | Motor | `swarm_engine` identifica nodos con slugs (`frontend_worker`) mientras el ledger y `swarm_router` usan `N##`. Si el motor persiste un nodo, entra al mismo sprint con otro `node_id` y duplica el trabajo registrado. | 🟡 Pendiente |





