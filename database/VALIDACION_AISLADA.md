# Validación aislada de SQL, catálogo y RAG

## Resultado

Pasó `node tests/test_supabase_isolated.cjs` contra PostgreSQL 17.11 con pgvector, en un contenedor independiente sin red ni volúmenes del usuario. Se reconstruyó el esquema de aplicación desde el instalador histórico; no es una copia completa de Supabase ni un staging conectado a Vercel. Cada ejecución crea una base de prueba nueva. No se aplicó SQL ni se insertaron documentos en producción.

El transporte HTTP está sustituido por un adaptador de prueba que ejecuta SQL real con el rol correspondiente. Se ejecutan el código TypeScript real de recuperación, el store editorial y el handler GET. Esto comprueba consultas y permisos en PostgreSQL; no prueba PostgREST, navegador, secretos de Vercel, autenticación ni generación con un LLM.

## SQL y permisos comprobados

- Aplicación del SQL dos veces, sin error.
- `anon` y `authenticated` pueden leer únicamente el catálogo del proyecto `beit-avraham`; quedan excluidos perfiles y filas de otro proyecto.
- Lectura de corpus y telemetría denegada, tanto por tablas como por vistas públicas.
- Inserción pública de contenido y ejecución pública de RPC privadas denegadas.
- Ingesta de documento y registro de telemetría permitidos con `service_role`.
- Vistas editoriales con `security_invoker`; vista antigua de telemetría protegida si existe.
- Concesiones de secuencias limitadas a las dos usadas por la aplicación; sin cambios al ledger ni a todas las funciones/secuencias de Matrix.

## Catálogo: prueba que distingue DB de fallback

Se insertó exclusivamente en la base aislada una lección con título **LECCION SINTETICA SOLO POSTGRES 20261207**, ausente del catálogo incorporado. `listShiurim()` y `GET /api/contenido?kind=shiur` devolvieron esa lección. El handler no devolvió `fallback`. `listUsers()` devolvió una lista vacía y la consulta pública de perfiles fue rechazada.

El código, los valores por defecto del SQL y los datos de prueba usan `beit-avraham`, que es el identificador observado en las tres filas reales existentes. No se renombraron ni actualizaron esas filas.

## RAG: comprobado y pendiente

Se insertó un documento ficticio no doctrinal con un vector producido por `generateEmbedding()` real. La recuperación TypeScript real encontró el mismo documento mediante RPC ejecutada en PostgreSQL. Una consulta sin coincidencia textual y con umbral vectorial excluyente devolvió vacío, sin documentos de respaldo suministrados.

Esto confirma mecánica de ingesta y recuperación con vectores compatibles. No mide calidad semántica: el generador actual usa hashes de palabras, no embeddings de un modelo. El script histórico `scripts/reindex_knowledge_base.js` usa otro generador, recorta vectores a 768 dimensiones, borra previamente el corpus del proyecto y conserva el identificador histórico con espacio. **No ejecutarlo para cargar producción** sin revisar y unificar el contrato de proyecto, modelo, dimensión e ingesta. No se ejecutó en esta revisión.

La interfaz de chat actual llama a `/api/javruta`, que puede usar xAI si está configurado. La ruta alternativa `/api/javruta/stream` produce texto de plantilla con citas y registra un modelo estimado sin una llamada real a ese modelo. No se validó generación sustentada con un proveedor real ni su costo.

## Compilación y regresiones

- `node tests/test_supabase_server_local.cjs`: pasó.
- `node tests/test_content_kind_local.cjs`: pasó con `beit-avraham`.
- `npm run typecheck --prefix beit-avraham-web`: pasó.
- `npm run build --prefix beit-avraham-web`: pasó al permitir escritura local de `.next`, resolviendo el EPERM anterior.

## Pendientes para producción

1. Autenticación real y autorización por roles: el login sigue sin verificar contraseña y no tiene perfiles públicos que utilizar. Un rol guardado en localStorage no autoriza al servidor. El token administrativo compartido sigue siendo una barrera independiente, no una sesión de usuario.
2. Completar el llamador de generación de podcasts: ahora la ruta exige token y `ListenSection` no lo envía.
3. Verificar/configurar credencial privada solo en servidor; no se modificaron secretos.
4. Validar el mismo flujo por HTTP real en staging y luego autorizar SQL y despliegue por separado.
5. Elegir un único generador de embeddings para ingesta y consultas, revisar corpus y sembrar contenido editorial con autorización. Producción se observó sin catálogo editorial y sin documentos RAG; las lecciones de la aplicación pueden seguir procediendo del catálogo compilado.

Los cambios continúan locales. No hubo push ni redespliegue de Vercel.
