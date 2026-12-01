# Registro retrospectivo: UX por roles y coherencia editorial

Fecha: 2026-12-01. Proyecto: Beit Avraham / `beit-avraham-web`.

## Estado del registro SCA

El proyecto contiene instrucciones y workflows SCA, `scripts/log_sca.js`, `scripts/task_workflow.cjs`, `AI_CONTEXT/project_binding.json` y espejos Markdown de ledger y métricas. Esto verifica presencia local del framework; no certifica disponibilidad de Matrix ni salud de toda su instalación.

Los bloques de este registro fueron autorizados en el chat e implementados localmente. Durante su ejecución no se registraron mediante el logger ni se abrieron/cerraron capturas mediante `task_workflow.cjs`. Por tanto, no corresponde afirmar cumplimiento completo del flujo SCA original. Esta omisión se conserva como antecedente, sin fabricar capturas posteriores.

Tras la solicitud expresa del usuario de registrarlos, el 2026-12-01 se conciliaron mediante `scripts/log_sca.js` cuatro nodos en Matrix, proyecto `Beit Avraham`, ciclo `11111111-2222-3333-4444-555555555555`, sprint `Sprint 13: Auditoria UX por roles y coherencia editorial`. El espejo `AI_CONTEXT/swarm_ledger.md` fue regenerado automáticamente por el logger, sin edición manual.

| Nodo | Alcance | Estado registrado |
| --- | --- | --- |
| N62 | Auditoría y propuesta UX de los tres roles | ⏳ En revisión |
| N63 | Guardado de portada y lectura administrativa de usuarios | ⏳ En revisión |
| N64 | Filtro de contenido por `kind` | ⏳ En revisión |
| N65 | Coherencia de podcast y Javrutá | ⏳ En revisión |

El manifiesto exacto de inscripción está en `AI_CONTEXT/registro_sca_ux_2026-12-01.json`. El logger confirmó 65 registros tras la inscripción. Este registro es retrospectivo: no se inventan tiempos, costos, tokens ahorrados ni aceptación humana de cada resultado. No se insertaron métricas ni capturas sintéticas.

## Alcance y autorizaciones

El usuario solicitó continuar la auditoría para administrador, instructor y estudiante. Después aprobó sucesivamente tres bloques de corrección local. No se ejecutaron migraciones, escrituras de datos en Supabase, deploy, push ni cambios de permisos de producción como parte de esos bloques.

## Bloques implementados

| Bloque | Archivos principales | Resultado |
| --- | --- | --- |
| Portada y usuarios | `src/components/ContentAdmin.tsx`, `src/components/UserAdmin.tsx` | Header `x-content-token`; portada actualizada solo tras éxito remoto; errores visibles; consulta de usuarios autenticada con el token compartido; botón Cargar usuarios; descarte de respuestas obsoletas |
| Filtro editorial | `src/app/api/contenido/route.ts` | Validación de `kind`, HTTP 400 para tipo inválido, filtro remoto y de respaldo, usuarios ocultos sin token, vacío válido en consulta filtrada |
| Podcast y Javrutá | `src/components/ListenSection.tsx`, `src/lib/content/store.ts`, `src/app/api/podcast/[serie]/route.ts`, `src/app/api/javruta/route.ts`, `src/app/api/javruta/stream/route.ts` | Reproductor sin mezcla con episodios iniciales; RSS y podcasts respetan colecciones vacías; Javrutá resuelve título, tema y fragmento activo desde el repositorio del servidor; 404 si la clase no está en el catálogo resuelto |

Las rutas `src/...` de la tabla son relativas a `beit-avraham-web`.

## Evidencia de verificación

| Comprobación | Resultado | Límite |
| --- | --- | --- |
| `node tests/test_admin_content_local.cjs` | Aprobada | Hooks y transporte aislados; no demuestra guardado real en Supabase |
| `node tests/test_content_kind_local.cjs` | Aprobada | Handler real con dependencias simuladas |
| `node tests/test_content_coherence_local.cjs` | Aprobada | Store, RSS, Javrutá JSON/SSE y efecto del reproductor con datos simulados |
| `npm run typecheck` en la aplicación | Aprobada | Validación estática |
| `npm run build` en la aplicación | Aprobada | Hubo dos fallos EPERM en carpetas generadas de `.next`; el reintento con permisos ampliados terminó con código 0 |
| `git diff --check` | Aprobada | Revisión de formato del diff |
| Navegador local, `http://localhost:3001/#listen` | Vista abierta y carga observada | Se mostraron 7 episodios, 0 con audio disponible y selector de clases cargado; no se verificó si esos datos provenían de Matrix o del fallback |

El intento de iniciar otro servidor en 3001 devolvió EADDRINUSE; la revisión visual utilizó el servidor que ya estaba activo. No se comprobó su PID/checkout ni el origen de datos de esa respuesta. La solicitud HTTP desde el shell encontró una restricción de socket; el navegador sí abrió la aplicación. La captura de imagen no estuvo disponible, por lo que la observación se basó en el árbol de accesibilidad del navegador.

## Límites y pendientes

- `listShiurim` conserva fallback al catálogo compilado cuando el remoto está vacío, es inválido o no está disponible. El 404 de Javrutá no certifica ausencia remota en esos casos.
- Los metadatos de la única serie de podcast siguen compilados. No se implementó administración de múltiples series.
- El login sigue siendo demostrativo; no se implementó autenticación individual ni permisos reales por rol.
- Las políticas SQL locales permisivas siguen pendientes de revisión y contraste con las desplegadas.
- Progreso e historial del estudiante, notas privadas sincronizadas, estructura de cursos y carga de archivos siguen pendientes.
- Falta prueba funcional de guardado y lectura contra Supabase y aceptación de usuario de los flujos completos.
- Los cambios permanecen locales, sin commit ni deploy dentro de este trabajo.
- La conciliación retrospectiva del ledger ya se realizó. Tras la verificación técnica adicional (5 suites locales, `npm run typecheck`, `npm run build` y comprobación en vivo de Matrix) y la aprobación expresa del usuario el 2026-12-01, N62–N65 pasaron de `⏳ En revisión` a `✅ Hecho` vía `scripts/log_sca.js` manteniendo explícitamente su carácter retrospectivo sin capturas ni métricas originales fabricadas.

## Documentos relacionados

- `AI_CONTEXT/active_context.md`: seguimiento incremental de los tres bloques.
- `beit-avraham-web/AUDITORIA_UX_ROLES.md`: auditoría inicial, modelo propuesto, flujos y ruta de migración, con seguimiento de las correcciones.

Las afirmaciones históricas de completitud que aparecen en otros documentos SCA no sustituyen las verificaciones y límites registrados aquí.
