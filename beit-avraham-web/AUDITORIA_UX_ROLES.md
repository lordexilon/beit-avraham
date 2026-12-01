# Auditoría de contenido y UX por rol

Fecha: 2026-12-01. Alcance: inspección estática de `src`, esquema SQL y contratos de API. No se consultó ni modificó Supabase; las políticas desplegadas y los flujos de navegador quedan por verificar.

## Seguimiento de correcciones locales aprobadas

- Portada: header de escritura corregido; solo actualiza la vista y su copia local después de confirmar la respuesta remota. Errores remotos y de almacenamiento local se distinguen.
- Usuarios: lectura con token, recarga explícita y descarte de respuestas obsoletas al cambiar credenciales.
- GET de contenido: valida y aplica `kind` tanto en consulta remota como en respaldo. Consultas filtradas vacías permanecen vacías.
- Reproductor: reemplaza episodios con la respuesta de la API en vez de mezclarlos con el seed; actualiza también la lista de clases para generar resúmenes. RSS respeta podcasts vacíos.
- Javrutá JSON/SSE: usa `listShiurim` y resuelve título, tema y fragmento activo en el servidor. El fallback de clases del store continúa vigente; no equivale a comprobar existencia remota cuando Matrix falla o está vacío.
- Verificación: pruebas locales con transporte simulado, TypeScript y build completo; este último requirió permisos ampliados tras errores EPERM en `.next`. Los hallazgos originales siguientes describen la auditoría inicial; este seguimiento indica cuáles se corrigieron. Identidad, RLS desplegada y aceptación en navegador siguen pendientes.

## Estado real

La aplicación no es 100 % hardcoded. `src/app/page.tsx` consulta `listShiurim`, `listFuentes`, `listUsers` y `getLandingSettings`. `src/lib/content/store.ts` lee `content_items` mediante PostgREST, primero en `fsca`, con alternativa `public` ante 404/406. Usa TypeScript como fallback ante error, ausencia de configuración o resultados sin elementos válidos.

Existen `ContentAdmin`, `UserAdmin`, `/contenido` y CRUD de contenido y corpus. No corresponde construirlos desde cero. La separación visual de roles existe; la autorización individual todavía no.

## Inventario de datos y dependencias

| Ubicación | Datos / comportamiento | Tratamiento propuesto |
| --- | --- | --- |
| `src/data/shiurim.ts` | Catálogo, fragmentos y metadatos de clases | Seed versionado y fallback editorial explícito |
| `src/data/sources.ts` | Fuentes halájicas | Seed versionado y fallback editorial |
| `src/data/podcast.ts` | Series, episodios y funciones de formato | Separar datos editoriales de funciones puras |
| `src/lib/content/store.ts` | Lectura Matrix y perfiles canónicos de ejemplo | Repositorio central; eliminar fallback de identidad |
| `src/components/LandingPage.tsx` | Configuración editorial por defecto | Mover contrato y defaults a módulo de datos independiente |
| `src/components/StudyWorkspace.tsx` | Menú, estado local, notas y selección de clase | Menú derivado de sesión; persistencia por usuario |
| `src/components/ListenSection.tsx` | Serie compilada y episodios mezclados con GET de contenido | Inyectar series/episodios desde repositorio y evitar mezclar tipos |
| `src/app/api/podcast/[serie]/route.ts` | Feed consulta episodios dinámicos, serie compilada | Unificar con el reproductor y filtrar por serie |
| `src/app/api/javruta/{route.ts,stream/route.ts}` | Busca clase en `SHIURIM_CATALOG` | Consultar la misma revisión publicada que el folio |
| `src/lib/aiUsageTelemetry.ts` | Tarifas de IA compiladas | Configuración técnica versionada; no confundir con catálogo educativo |
| Resto de `src/lib` | Recuperación, contexto, memoria, voz y generación | Servicios técnicos; no migrar reglas de ejecución al CMS por defecto |

No aparece un directorio `src/constants` en el inventario actual. Los alias `SHIURIM_CATALOG` y `HALAJIC_SOURCES_CATALOG` del workspace son props renombradas: sus nombres no prueban lectura hardcoded. Sí hay consumos directos en podcast y Javrutá. El reproductor pide `?kind=podcast` y `?kind=shiur`, pero el GET de contenido no procesa ese filtro; puede mezclar fuentes, portada y clases como episodios y ofrecer otros tipos como clases. Además conserva episodios compilados al mezclar, aunque hayan sido eliminados de Matrix.

## Hallazgos prioritarios

1. **Identidad sin verificar.** `LoginModal.handleSubmit` busca un correo en `availableUsers`; el password capturado no participa en la comprobación. El perfil activo vive en localStorage. Ocultar menús no impide solicitudes directas.
2. **Datos de perfiles entregados a la página pública.** `page.tsx` pasa `listUsers()` al componente cliente para el login. Deben consultarse solamente desde un flujo administrativo autorizado, no servir como directorio público de autenticación.
3. **Permisos SQL permisivos en el archivo local.** `supabase_cloud_schema.sql` combina `FOR ALL USING (true) WITH CHECK (true)` con `GRANT ALL` a `anon`. Si está aplicado y el esquema expuesto, permite eludir el token de Next mediante PostgREST. No se verificó su despliegue.
4. **Lectura de usuarios rota en el panel.** `UserAdmin.reload()` no envía `x-content-token`, mientras el GET de contenido excluye `usuario` sin autorización. El token recordado tampoco cambia ese fetch.
5. **Guardado de portada inconsistente.** `saveLandingSettings()` envía `Authorization: Bearer`, pero el servidor exige `x-content-token`. Además informa éxito local tras fallar la persistencia remota; el cambio puede parecer compartido sin serlo.
6. **Identificador de proyecto divergente.** El store usa `Beit Avraham`; defaults y usuarios del SQL usan `beit-avraham`. Pueden coexistir particiones distintas y activarse fallbacks que oculten datos existentes.
7. **Mutaciones sin aislamiento completo.** PUT/DELETE de contenido filtran por UUID, sin `project_name`; PUT valida el `kind` recibido pero no lo contrasta con la fila. Deben exigir proyecto, tipo y permiso sobre la fila.
8. **Fallback ambiguo.** Una colección vacía vuelve a mostrar el seed. Borrar el último contenido puede hacer reaparecer ejemplos. El store no entrega al estudiante un estado de origen/degradación.
9. **Seed potencialmente sobrescribe.** `/api/contenido/seed` usa merge-duplicates. No ejecutarlo como migración inocua: preparar comparación, respaldo y política de inserción sin reemplazar ediciones.
10. **Progreso e historial pendientes.** Sus secciones son placeholders. Las notas usan una clave por shiur sin usuario; dos cuentas del mismo navegador comparten esas notas. La posición de lectura también depende del dispositivo.
11. **Docente comparte editor general.** La navegación distingue docente/admin, pero el editor no recibe una política de capacidades por rol. No se encontró una gestión de archivos binarios con upload, almacenamiento y permisos en el flujo editorial inspeccionado: se cargan URLs y texto.

## Modelo de datos propuesto

Conservar Supabase/PostgreSQL y el adaptador actual como transición; introducir contratos explícitos sin trasladar todo el sistema a un CMS nuevo.

| Entidad | Campos y relaciones esenciales |
| --- | --- |
| `profiles` | `user_id` de Auth, nombre y estado; datos privados |
| `project_memberships` | proyecto, usuario, rol; único por proyecto/usuario |
| `courses` | proyecto, slug, título, descripción, estado, orden |
| `course_instructors` | curso y docente asignado |
| `modules` | curso, título y orden |
| `lessons` | módulo, slug, título, autor, estado editorial y revisión publicada |
| `lesson_revisions` | lección, versión, contenido, autor y fecha; permite revisar y recuperar |
| `passages` | revisión, orden, segundos, texto y referencias |
| `sources` / `lesson_sources` | fuente editorial y vínculo con lección |
| `media_assets` | proyecto, dueño, storage path, MIME, tamaño, estado de carga |
| `podcast_series` / `podcast_episodes` | serie, lección, audio, capítulos y estado de publicación |
| `enrollments` | estudiante, curso y estado |
| `lesson_progress` | estudiante, lección, posición, completado y fecha; clave única compuesta |
| `notes` | dueño, lección/fragmento, texto y fecha |
| `site_settings` | proyecto, versión y configuración pública de portada |
| `audit_events` | actor, acción, entidad, revisión y fecha |

Usar UUID y claves foráneas; slug único dentro del ámbito correspondiente, restricciones de orden y tiempos no negativos. Separar identidad, contenido público y datos personales. `content_items` permanece como adaptador legado hasta completar el backfill y comparar lecturas. No usar perfiles de ejemplo como cuentas reales.

## Flujos y permisos por rol

| Rol | Inicio y acciones | Restricción del servidor |
| --- | --- | --- |
| Administrador | Estructura → cursos → módulos → asignar docentes → revisar/publicar; gestión de miembros y portada | Proyecto autorizado; cambios de rol exclusivos de administración |
| Instructor | Mis cursos → crear borrador → cargar medio → fragmentos/fuentes → vista previa → enviar a revisión | Solo cursos asignados; sin gestionar usuarios, roles ni portada |
| Estudiante | Mis cursos → continuar clase → leer/escuchar → notas → completar → progreso | Solo contenido publicado permitido por matrícula/visibilidad; notas e historial propios |

Transiciones editoriales: borrador → en revisión → publicado → archivado. El docente puede recuperar un borrador rechazado; una edición posterior a publicación crea una revisión sin alterar la versión visible hasta aprobación. El navegador muestra permisos; API y RLS los aplican independientemente.

## Ruta de migración y aceptación

1. **Base verificable:** inventariar configuración sin exponer claves; comprobar en lectura proyecto, esquema, conteos, políticas y respaldo. Confirmar `Beit Avraham` frente a `beit-avraham` antes de unificar; no cambiar el identificador a ciegas.
2. **Coherencia local:** corregir header de portada y lectura administrativa, comunicar errores remotos, unificar repositorio de podcast/Javrutá y diferenciar vacío de indisponibilidad. Aceptación: la misma clase/revisión aparece en catálogo, folio y contexto IA; la portada solo declara guardado compartido con respuesta remota exitosa.
3. **Identidad y permisos:** Auth individual, sesión verificada en servidor, membresías, RLS restrictiva, eliminar perfiles del payload público. Aceptación: solicitudes directas de estudiante no editan; docente no administra usuarios ni otros cursos; anon no escribe directamente en PostgREST.
4. **Estructura editorial:** migración aditiva, dry-run de backfill por IDs, comparación de conteos y relaciones; adaptar paneles existentes. Aceptación: crear curso/módulo, asignar docente y publicar revisión sin editar TypeScript.
5. **Contenido del docente:** carga firmada y límites de archivo, progreso/reintento de upload, previsualización y revisión. Aceptación: borrar o cambiar una URL en el cliente no habilita acceso a archivos de otro proyecto.
6. **Estudiante:** matrículas, notas privadas y progreso sincronizado. Importar notas locales solo con elección del usuario, porque sus claves actuales no identifican al autor. Aceptación: continuar en otro dispositivo y comprobar aislamiento entre dos cuentas.
7. **Retirada gradual del legado:** mantener snapshot editorial versionado, no identidades. Mostrar estado degradado; no reinsertar ejemplos ante un vacío legítimo. Probar rollback del adaptador antes de retirar `content_items`.

La auditoría no acredita funcionamiento productivo ni aplicación del SQL. La implementación de autenticación, migraciones y UI queda como trabajo posterior; este documento concreta el alcance sin ejecutar escrituras externas.
