# Implementación autorizada — 8 de diciembre de 2026

## Base de datos

Se aplicaron correctamente en `jghjdrhyuqxlymvuuisl` las migraciones `beit_avraham_secure_api` y `beit_avraham_auth`, autorizadas por el usuario después de revisar `ALCANCE_PRODUCCION.md`.

Antes y después se compararon los tres perfiles completos con el respaldo local: permanecen idénticos, incluidos sus UUID y roles. No se crearon cuentas Auth ni vínculos. Las tablas de identidades y sesiones quedaron vacías.

Verificación remota posterior:

- RLS activo en contenido, corpus, telemetría, identidades y sesiones.
- `anon` puede consultar el catálogo público, pero no insertar.
- `anon` no puede leer corpus, perfiles, sesiones ni telemetría, ni ejecutar la RPC de telemetría.
- `service_role` conserva ejecución de la RPC privada.
- Consulta real con rol `anon`: cero filas y cero perfiles públicos, coherente con que la base solo contiene tres perfiles y ningún contenido editorial.

El asesor de seguridad no reportó errores de search_path ni vistas que omitan RLS. Mantiene un aviso previo por la extensión vectorial en `public`: https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public . Las tablas privadas con RLS sin políticas para usuarios públicos son intencionales; solo accede el servidor.

## Configuración y aplicación

El candidato aprobado sigue siendo el commit `85847aa`. Los cambios móviles sin commit no se incluyen.

El commit completo `85847aaa4a8a7a0c0f9b2ba1c843071048310f8c` se subió a `codex/beit-avraham-auth` en `lordexilon/beit-avraham`. La operación push finalizó correctamente. No se modificó main y no se incluyeron cambios del checkout sucio. La rama remota permite continuar desde la nube.

El usuario configuró `SCA_SUPABASE_SERVICE_ROLE_KEY`. Se confirmó por metadatos que existe como Sensitive exclusivamente en Production, sin descifrar ni leer su valor. No se guardó la clave en código ni logs. Su uso privado completo queda pendiente de probar con una cuenta Auth activa.

La creación/activación de las tres cuentas permanece pendiente de confirmar el mecanismo seguro de acceso y el control de los correos registrados. No se enviaron invitaciones ni mensajes.

Este documento registra progreso; no certifica que el login de producción esté implementado de extremo a extremo. Completar despliegue, configuración privada y comprobaciones del dominio real antes de declarar el servicio listo.

## Despliegue y comprobación final

Se creó un despliegue nuevo de Production desde el commit aprobado `85847aaa4a8a7a0c0f9b2ba1c843071048310f8c`, para incorporar la variable recién guardada; no se promovió el Preview que carecía de esa variable. Despliegue: `dpl_47XJWft2SGat5B3eAJWwcFnxZemC`, estado READY, sin aliasError. El alias `beit-avraham-web-five.vercel.app` apunta a esa versión. main y las modificaciones móviles locales permanecen sin alterar.

Pruebas HTTP reales del dominio público:

| Comprobación | Resultado |
|---|---|
| Página principal | 200 |
| Sesión ausente | 401, user null, no-store |
| Lectura de perfiles sin sesión | 401 |
| Lectura del corpus sin sesión | 401 |
| Generar podcast sin sesión | 401 |
| Login desde Origin ajeno | 403 |
| Credenciales sintéticas incorrectas, sin crear cuenta | 401 |
| Catálogo shiur consultado desde Supabase | 200, cero items, sin fallback |

La consulta Auth posterior al despliegue confirmó cero cuentas, tres perfiles y cero vínculos. No se crearon cuentas ni se enviaron invitaciones. No aparecieron logs error/fatal para este despliegue en la ventana consultada; esto no sustituye la prueba autenticada. La comprobación visual del navegador no se completó por un fallo de acople del navegador de pruebas; no se afirma aceptación UX.

Queda pendiente acordar el mecanismo seguro de activación, crear las tres cuentas y vincular sus UUID a los perfiles existentes. Recién entonces se podrán verificar en producción login exitoso, permisos por cada rol y logout con sesión real. Catálogo editorial, corpus y calidad semántica RAG continúan como etapas separadas.
