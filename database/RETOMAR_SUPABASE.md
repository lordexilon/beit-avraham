# Punto de continuidad — 7 de diciembre de 2026

## Actualización tras retomar

8 de diciembre: los dos SQL fueron aplicados en producción, conservando los tres perfiles. El usuario cargó la credencial privada en Vercel; la versión `85847aa` se desplegó y el dominio real superó las pruebas HTTP de acceso anónimo denegado y credenciales incorrectas. No hay cuentas Auth ni vínculos todavía. Ver `IMPLEMENTACION_PRODUCCION.md` para evidencias y pendiente de activación.

Se implementaron localmente login real, sesiones verificadas y permisos por rol, incluida generación de podcasts. Las pruebas con Supabase Auth real aislado pasaron para los tres roles conservando perfiles sintéticos al vincularlos por UUID. Véase `AUTH_Y_ROLES.md` y el borrador `beit_avraham_auth.sql`. Producción no fue modificada; falta aplicar y vincular las tres cuentas reales con autorización.

La validación aislada de PostgreSQL/pgvector, el catálogo sintético sin fallback, la recuperación RAG controlada, TypeScript y el build ya pasaron. Se alineó la aplicación con el identificador existente `beit-avraham`, sin modificar datos reales. Véase `VALIDACION_AISLADA.md` para resultados y límites. Las observaciones iniciales de abajo se conservan como historial; producción, login y despliegue siguen pendientes.

## Alcance guardado

Preparación local para catálogo editorial público y corpus, perfiles y telemetría privados. No se aplicó SQL ni se desplegó Vercel en esta revisión. El SQL es un borrador para validar en staging; no constituye una migración de producción verificada.

Las rutas administrativas usan `SCA_SUPABASE_SERVICE_ROLE_KEY` solo en servidor y requieren `CONTENT_ADMIN_TOKEN`. La clave anónima sirve únicamente para lectura pública. No se incluyeron secretos en este documento.

## Evidencia RAG y límites

La consulta remota realizada previamente en este chat encontró cuatro tablas en `fsca`, tres perfiles de demostración y cero documentos en `knowledge_base`. Ese resultado es una fotografía de esa consulta, no una medición posterior.

Existe código de recuperación vectorial e híbrida y respaldo local. `generateEmbedding` genera vectores deterministas mediante hash de palabras; no es un modelo de embeddings semánticos. Una respuesta del chat o del catálogo compilado no prueba recuperación desde Supabase. Falta validar ingesta real, resultados recuperados y uso de esas fuentes en la respuesta.

## Comprobaciones de esta revisión

- Pasó `node tests/test_supabase_server_local.cjs`: conexión privada sin fallback a anon y alcance estático del SQL.
- Pasó `node tests/test_content_kind_local.cjs`: filtros y privacidad del endpoint de contenido con transporte simulado.
- Typecheck pasó. Build interrumpido por EPERM al crear .next/static/chunks/app/api/contenido; no se pudo verificar compilación completa. No tratar estas pruebas como validación del SQL ni de producción.

## Pendientes antes de publicar

1. Resolver autenticación: `LoginModal` continúa buscando por correo sin verificar contraseña. `listUsers()` ya no entrega perfiles en la página pública; por ello ese flujo de login no queda funcional. No usar roles de localStorage como autorización.
2. Coordinar la UI de generación de podcasts: el endpoint ahora exige autorización administrativa; revisar el llamador en `ListenSection` que no envía token.
3. Configurar la credencial privada exclusivamente en servidor, con autorización, y validar el proyecto de destino. No se configuraron secretos en esta etapa.
4. Validar el SQL en una copia/staging con esquema equivalente: catálogo legible, perfiles/corpus/telemetría inaccesibles para anon y escritura administrativa operativa. Revisar también permisos de RPC `fsca`, secuencias y cualquier vista preexistente; el borrador simplificado no revoca funciones compartidas en bloque.
5. Ingerir un documento RAG conocido y verificar recuperación con consultas controladas y respuesta sustentada, sin usar fallback como prueba.
6. Revisar y autorizar por separado la aplicación SQL y el despliegue de aplicación. Un push a main puede activar Vercel; no se ha autorizado en esta etapa.

## Continuar desde otra computadora o en la nube

El commit local conserva la preparación en esta notebook, pero no la transfiere a GitHub. Transferir la rama o un bundle y verificar su recepción antes de asumir que el agente remoto tiene estos cambios. La carpeta temporal local tampoco queda disponible al cerrar la notebook.

Los cambios móviles y de interfaz que ya estaban sin commit se preservaron aparte del commit de seguridad. No eliminar el checkout ni descartar modificaciones al retomar.
