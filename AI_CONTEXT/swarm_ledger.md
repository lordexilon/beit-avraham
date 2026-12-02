# 🐝 Swarm Ledger (SCA Matrix Mirror)
> **Source of Truth:** PostgreSQL (SCA Matrix - FSCA)
> **Project:** Beit Avraham
> **Cycle:** 11111111-2222-3333-4444-555555555555
> **Last Synced:** 2026-12-02T00:30:37.677Z

## Sprint/Tarea: Frontend - Base implementada

| Nodo | Tarea | Estado |
|---|---|---|
| N1 | Frontend Beit Avraham: logo, folio responsive, navegacion y notas temporales. Registro retrospectivo; consumo y tiempo sin medicion. | ✅ Hecho |
| N2 | Integracion directa del Alefato propio mediante iframe; carga y navegacion a Vocales verificadas. Consumo y tiempo sin medicion. | ✅ Hecho |

## Sprint/Tarea: Medicion por tarea

| Nodo | Tarea | Estado |
|---|---|---|
| N3 | CLI de tareas con inicio pausa reanudacion y cierre; 5 pruebas aprobadas; registro real idempotente de tiempo de verificacion | ✅ Hecho |
| N4 | Capturas al abrir/cerrar tarea, referencias de eventos en evidencia PostgreSQL; atribucion de intervalo no exclusiva; cierre idempotente verificado | ✅ Hecho |
| N5 | Registro de costos con previsualizacion y evidencia; 3 pruebas aprobadas; valoracion real desconocida visible, importe pendiente de fuente | ✅ Hecho |
| N6 | CLI de referencias y evaluacion de ahorro implementada; 2 pruebas aprobadas; evaluacion real pendiente por falta de referencia comparable, sin ahorro inventado | ✅ Hecho |
| N7 | Workflow integrado: apertura/cierre captura tiempo evaluacion y DAG; referencia monetaria/ahorro pendiente | ✅ Hecho |
| N8 | Verificacion Matrix API espejo y navegador aprobada; 20 Node + 2 Python; instalador corregido localmente, instalacion operativa desde cero pendiente de ensayo | ✅ Hecho |

## Sprint/Tarea: Instalador - Validacion operativa

| Nodo | Tarea | Estado |
|---|---|---|
| N9 | Instalador original corregido; copia limpia npm ci TypeScript API navegador y captura sintetica aislada aprobados contra Matrix existente; ver n9_review.md | ✅ Hecho |

## Sprint/Tarea: Evaluacion comparativa

| Nodo | Tarea | Estado |
|---|---|---|
| N10 | Workflow ingles corregido y protocolo comparable preparado; piloto aun no ejecutado | ✅ Hecho |
| N11 | Fixtures aislados y recolector comparativo con validacion; piloto real pendiente | ✅ Hecho |
| N12 | Ejecuciones aisladas control SCA e informe; ahorro condicionado a evidencia y revision | ✅ Hecho |

## Sprint/Tarea: Auditoria de uso efectivo SCA

| Nodo | Tarea | Estado |
|---|---|---|
| N13 | Auditar capacidades efectivamente usadas y preservar pruebas reproducibles; no certifica ahorro ni framework completo | ✅ Hecho |

## Sprint/Tarea: Validacion humana y negocio

| Nodo | Tarea | Estado |
|---|---|---|
| N14 | Diseno de protocolo de validacion humana, rubrica de aceptacion y medicion de retrabajo/minutos humanos | ✅ Hecho |
| N15 | Correccion de discrepancias en instructions.md y memory_schema.md (eliminar metricas artificiales y alinear con realidad observada) | ✅ Hecho |

## Sprint/Tarea: Consolidacion Documental y Memoria

| Nodo | Tarea | Estado |
|---|---|---|
| N16 | Analisis de telemetria multi-entorno (Antigravity transcript, Codex rollout y OpenCode) y diseno de deteccion de modelos | ✅ Hecho |
| N17 | Implementacion de adaptador multi-entorno para captura de tokens y resolucion del modelo activo | ✅ Hecho |
| N18 | Verificacion con suite de pruebas y prueba real de cambio de modelo/entorno | ✅ Hecho |
| N19 | Centralizacion y limpieza de reportes dispersos en AI_CONTEXT/archive, preservando referencias en active_context.md | ✅ Hecho |
| N20 | Sincronizacion de espejos Matrix, active_context.md e indexacion con Codebase Memory | ✅ Hecho |
| N21 | Conectar environment_telemetry con cycle_capture y task_workflow para registrar Gemini en metrics_log de Supabase | ✅ Hecho |

## Sprint/Tarea: Adaptador Multi-IDE y Modelos

| Nodo | Tarea | Estado |
|---|---|---|
| N22 | Implementacion de universal_telemetry.js: adaptador agnostico para Antigravity, Cursor, OpenCode y Codex | ✅ Hecho |
| N23 | Conectar extractor agnostico en cycle_capture e inicializar T0 de Antigravity en Matrix | ✅ Hecho |
| N24 | Ejecutar captura incremental real y verificar coexistencia de fuentes Codex y Antigravity en el Dashboard | ✅ Hecho |

## Sprint/Tarea: Sprint 2: Interactividad del Folio y Shiurim Reales

| Nodo | Tarea | Estado |
|---|---|---|
| N25 | Motor de Reproductor y Sincronizacion de Timestamps: integracion de reproductor de video con sincronizacion bidireccional a la transcripcion | ✅ Hecho |
| N26 | Modelo de Datos y Catalogo de Shiurim: estructura para cargar clases con video, transcripcion completa y metadatos | ✅ Hecho |
| N27 | Persistencia Local de Notas del Alumno: almacenamiento persistente en localStorage por clase y exportacion | ✅ Hecho |
| N28 | Backend / API Javruta: endpoint pedagogo para responder dudas sobre el fragmento seleccionado citando fuentes | ✅ Hecho |

## Sprint/Tarea: Sprint 3: Motor RAG Real y Fuentes

| Nodo | Tarea | Estado |
|---|---|---|
| N29 | Semillero e Indexacion de Corpus Halajico: poblacion de fuentes de estudio en fsca.knowledge_base de Matrix | ✅ Hecho |
| N30 | Integracion de Retrieval en la API Javruta: consulta vectorial via match_knowledge e inyeccion de citas en el prompt | ✅ Hecho |
| N31 | Indice de fuentes halajicas y visualizacion de citas recuperadas por Javruta en la UI de Beit Avraham | ✅ Hecho |

## Sprint/Tarea: Sprint 4: Mística y Cábala

| Nodo | Tarea | Estado |
|---|---|---|
| N32 | Clase de Cábala y Árbol de la Vida: Nuevo Shiur con video público y fragmentos estructurados con timestamps | ✅ Hecho |
| N33 | Indexacion Vectorial de Fuentes de Cábala (Zóhar y Séfer Yetzirá) en fsca.knowledge_base sin costo extra | ✅ Hecho |
| N34 | Conexion de Javruta con el Corpus de Cábala: respuestas contextuales sobre las Sefirot y el Ein Sof | ✅ Hecho |

## Sprint/Tarea: Sprint 5: Motor RAG y Bedrock

| Nodo | Tarea | Estado |
|---|---|---|
| N35 | Banco de evaluacion de recuperacion: fixtures ES/HE y metricas hit@1, hit@3 y MRR contra Matrix | ✅ Hecho |
| N36 | Bake-off de embeddings en Bedrock (Titan V2 vs Cohere Multilingual) con reindexacion idempotente e indice HNSW | ✅ Hecho |
| N37 | match_knowledge_hybrid con RRF, tsvector espanol/simple hebreo y umbral calibrado | ✅ Hecho |
| N38 | Contexto por tramo temporal del shiur: deteccion de minuto y recuperacion de fragmentos vecinos | ✅ Hecho |
| N39 | Javruta v2 sobre ConverseStream: streaming, citas estructuradas y guardrails de grounding | ✅ Hecho |
| N40 | Memoria de sesion por shiur con presupuesto de tokens inyectada en el prompt | ✅ Hecho |
| N41 | Telemetria de uso IA en fsca.ai_usage con tarifa declarada y fecha | ✅ Hecho |

## Sprint/Tarea: Sprint 6: Audio y Podcast

| Nodo | Tarea | Estado |
|---|---|---|
| N42 | Seccion Escuchar con reproductor, capitulos y paso al folio. Registro retrospectivo; captura de tiempo y costo no inicializada | ✅ Hecho |
| N43 | Feed RSS 2.0 con etiquetas iTunes en api/podcast/serie; XML validado, 0 episodios publicados por falta de audio. Registro retrospectivo; captura no inicializada | ✅ Hecho |
| N44 | Episodio generado por IA con guion de dos voces y TTS, cacheado y etiquetado como resumen | ✅ Hecho |
| N45 | Voz en vivo con Nova Sonic 2.5 bajo feature flag, solo si N39 es estable | ✅ Hecho |

## Sprint/Tarea: Sprint 7: ABM de contenido

| Nodo | Tarea | Estado |
|---|---|---|
| N46 | ABM de shiurim, fragmentos y fuentes halajicas: modelo editable y pantalla de alta, edicion y baja | ✅ Hecho |
| N47 | ABM de podcast: episodios, audio y capitulos sobre el mismo modelo editable | ✅ Hecho |
| N48 | Carga y ABM del corpus RAG: alta de documentos, reindexado y baja contra knowledge_base | ✅ Hecho |
| N50 | Sistema de autenticacion, modal de ingreso y ABM de usuarios/alumnos con roles y perfiles en Matrix | ✅ Hecho |

## Sprint/Tarea: Sprint 8: Infraestructura y Skills

| Nodo | Tarea | Estado |
|---|---|---|
| N49 | Corregir formato de frontmatter en project_health_check/SKILL.md | ✅ Hecho |

## Sprint/Tarea: Sprint 9: Experiencia de Usuario y Chat Moderno

| Nodo | Tarea | Estado |
|---|---|---|
| N51 | Rediseño integral del chat de Javrutá: hilo conversacional multi-turno con scroll automático, renderizado Markdown formateado, input fijo inferior y telemetría visual de Grok | ✅ Hecho |
| N52 | Simplificación del chat de Javrutá: remover controles y dependencias de audio en la conversación para enfocar en diálogo textual puro con xAI Grok | ✅ Hecho |

## Sprint/Tarea: Sprint 10: Landing Page Institucional y Despliegue Vercel

| Nodo | Tarea | Estado |
|---|---|---|
| N53 | Creación de Landing Page institucional configurable (Bienvenida, Qué hacemos, Pilares, Testimonios y Acceso directo) y optimización para repositorio Git y despliegue en Vercel | ✅ Hecho |
| N54 | Rediseño de la Landing Page con enfoque 100% pedagógico en la enseñanza del Moreh (sin tecnicismos) e integración de videollamada Google Meet para clases en vivo | ✅ Hecho |

## Sprint/Tarea: Sprint 11: Experiencia Freemium, Sidebar Plegable y Supabase Cloud

| Nodo | Tarea | Estado |
|---|---|---|
| N55 | Implementación de sidebar colapsable en desktop, control de acceso freemium (3 preguntas cortesía en Javrutá y clases comunitarias protegidas) y script consolidado para Supabase Cloud | ✅ Hecho |

## Sprint/Tarea: Sprint 12: UX Responsive Mobile-First

| Nodo | Tarea | Estado |
|---|---|---|
| N56 | Header móvil compacto: ocultar badge de catálogo, colapsar chip de usuario a avatar + menú, botón Meet como ícono, targets táctiles ≥44px | ✅ Hecho |
| N57 | Drawer de navegación móvil: ocultar toggle de colapso desktop, cierre al navegar, bloqueo de scroll de fondo, safe-area iOS | ⏳ Pendiente |
| N58 | Landing responsive: hero con tipografía fluida (clamp), CTAs apilados full-width, tarjetas de pilares y clases en 1 columna con espaciado táctil | ⏳ Pendiente |
| N59 | Folio de estudio móvil: selector de clase sin desborde, tarjeta de video 16:9 sin recorte, estado de sincronización legible, pasajes y tabs táctiles | ⏳ Pendiente |
| N60 | Javrutá chat móvil: input fijo con safe-area, chips de sugerencias deslizables, burbujas a ancho completo, teclado virtual sin tapar el input | ⏳ Pendiente |
| N61 | QA responsive: auditoría automatizada (overflow, targets <44px) en 360/390/768px, build de producción y push a GitHub/Vercel | ⏳ Pendiente |

## Sprint/Tarea: Sprint 13: Auditoria UX por roles y coherencia editorial

| Nodo | Tarea | Estado |
|---|---|---|
| N62 | Registro retrospectivo 2026-12-01: auditoria de arquitectura y UX de administrador, instructor y estudiante; inventario de datos, modelo propuesto y ruta de migracion en beit-avraham-web/AUDITORIA_UX_ROLES.md. Evidencia consolidada: AI_CONTEXT/registro_ux_roles_2026-12-01.md. Sin captura original ni medicion de tiempo, costo o ahorro; no acredita cumplimiento completo del flujo SCA. Sin cambios de esquema ni despliegue. Revisado y aprobado el 2026-12-01. | ✅ Hecho |
| N63 | Registro retrospectivo 2026-12-01: portada usa x-content-token y confirma exito remoto antes de actualizar vista/copia local; UserAdmin consulta con token y descarta respuestas obsoletas. Archivos: ContentAdmin.tsx y UserAdmin.tsx. test_admin_content_local.cjs, typecheck y build aprobados. Transporte de pruebas simulado; sin verificacion de escritura real en Supabase. Evidencia: AI_CONTEXT/registro_ux_roles_2026-12-01.md. Sin captura original ni medicion de tiempo, costo o ahorro; revisado y aprobado el 2026-12-01. | ✅ Hecho |
| N64 | Registro retrospectivo 2026-12-01: GET /api/contenido valida y filtra kind en PostgREST y respaldo; mantiene restriccion de usuarios sin token y respeta vacio filtrado. test_content_kind_local.cjs, regresion y typecheck aprobados; transporte simulado. Evidencia: AI_CONTEXT/registro_ux_roles_2026-12-01.md. Sin captura original ni medicion de tiempo, costo o ahorro; sin cambios externos; revisado y aprobado el 2026-12-01. | ✅ Hecho |
| N65 | Registro retrospectivo 2026-12-01: Javruta JSON/SSE resuelve clase y fragmento desde store; reproductor sustituye lista sin mezclar seed; store podcast y RSS respetan vacio valido. test_content_coherence_local.cjs, regresiones, typecheck y build aprobados. Navegador mostro 7 episodios y 0 audios; origen Matrix/fallback no verificado. Fallback de clases permanece. Evidencia: AI_CONTEXT/registro_ux_roles_2026-12-01.md. Sin captura original ni medicion de tiempo, costo o ahorro; revisado y aprobado el 2026-12-01. | ✅ Hecho |

## Sprint/Tarea: Sprint 14: Importador gratuito de transcripciones YouTube

| Nodo | Tarea | Estado |
|---|---|---|
| N66 | Motor determinista de parseo de transcripciones (SRT, VTT y texto con timestamps de YouTube/Meet), agrupacion en ShiurPassage[] y normalizacion de URLs de YouTube a embed con enablejsapi=1, con suite de pruebas unitarias | ✅ Hecho |
| N67 | Endpoint POST /api/contenido/transcript protegido por token con parseo gratuito determinista y refinamiento editorial opcional con IA (titulos y terminos hebreos sin alterar timestamps), con pruebas locales | ✅ Hecho |
| N68 | UI de importacion rapida en ContentAdmin.tsx (archivo .srt/.vtt/.txt o texto pegado, conversion automatica de URL YouTube, selector de duracion de bloque y vista previa editable antes de guardar), typecheck y build | ✅ Hecho |

## Sprint/Tarea: Sprint 15: Alefato Hebreo Interactivo Nativo

| Nodo | Tarea | Estado |
|---|---|---|
| N69 | Datos tipados del Alefato (src/data/alefato.ts: 22 consonantes con Sofit y Guematria + 13 vocales Niqqud) y componente nativo AlefatoSection.tsx con 4 pestanas (Consonantes, Vocales, Flashcards 3D y Taller de Caligrafia Canvas tactil + audio he-IL) | ✅ Hecho |
| N70 | Estilos nativos responsive en globals.css, reemplazo del iframe externo en StudyWorkspace.tsx eliminando la dependencia a alefato.auto.hostybee.com, pruebas locales, typecheck y build | ✅ Hecho |

## Sprint/Tarea: Sprint 16: Tutorial Interactivo Integrado y Ruta /tutorial

| Nodo | Tarea | Estado |
|---|---|---|
| N71 | Datos del tutorial por roles (src/data/tutorial.ts: recorridos Docente, Admin y Estudiante, checklists y FAQ) y componente InteractiveTutorial.tsx con paso a paso interactivo y simulador real de URL/transcripcion YouTube (sin tocar Matrix) + pruebas unitarias | ✅ Hecho |
| N72 | Ruta independiente /tutorial (src/app/tutorial/page.tsx), integracion en StudyWorkspace.tsx (#tutorial), acceso directo desde ContentAdmin.tsx, estilos responsive en globals.css, pruebas, typecheck y build | ✅ Hecho |

