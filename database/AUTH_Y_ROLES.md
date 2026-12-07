# Login y permisos por rol — preparación local

## Comportamiento implementado

El login llama a Supabase Auth con correo y contraseña. Solo se habilita la sesión si el UUID validado por Auth tiene un vínculo explícito a un perfil activo del proyecto `beit-avraham`. No se autoriza por coincidencia de correo, por `user_metadata`, por rol del navegador ni por el antiguo token compartido.

El navegador recibe una cookie HttpOnly y SameSite=Strict, Secure en producción, con prefijo `__Host-`. No recibe tokens en JSON ni los guarda en localStorage/sessionStorage. El perfil mostrado se consulta en `/api/auth/session`; la identidad antigua de localStorage se descarta. La sesión dura como máximo una hora; al vencer se debe iniciar sesión de nuevo, sin renovación automática en esta primera versión.

Cada operación privada consulta Auth, comprueba una sesión registrada por hash, valida vencimiento/revocación y vuelve a consultar el perfil y rol en el servidor. El logout revoca primero ese registro, por lo que una cookie antigua deja de autorizar aunque su JWT todavía no haya vencido. Si no se puede verificar una dependencia, la operación privada queda denegada.

Las mutaciones exigen Origin del mismo sitio. No se aceptan roles ni identidad enviados por el cliente. PUT y DELETE verifican el tipo real de la fila y filtran por proyecto para evitar que un docente modifique perfiles haciéndolos pasar por clases.

## Matriz de permisos

| Operación | Administrador | Docente / Moré | Estudiante | Visitante |
|---|---|---|---|---|
| Catálogo publicado | Sí | Sí | Sí | Sí |
| Clases, fuentes y podcasts: edición | Sí | Sí | No | No |
| Corpus RAG: administración | Sí | Sí | No | No |
| Generar podcast | Sí | Sí | No | No |
| Portada / configuración | Sí | No | No | No |
| Usuarios y roles | Sí | No | No | No |
| Sembrar catálogo compilado | Sí | No | No | No |

Las restricciones del navegador solo mejoran la interfaz; la decisión de seguridad se aplica en las rutas del servidor. Los perfiles `pendiente`, `inactivo`, sin vínculo o con rol desconocido no obtienen sesión.

## Conservar y vincular los usuarios de ejemplo

`beit_avraham_auth.sql` es un borrador separado, posterior a `beit_avraham_secure_api.sql`. Crea dos tablas privadas (`user_identities`, `app_sessions`) y vistas accesibles únicamente al servidor. No crea cuentas Auth ni modifica los perfiles o sus roles existentes.

En la futura implementación autorizada:

1. Respaldar los tres perfiles existentes y registrar sus UUID de fila, slug y rol. No sustituirlos por `CANONICAL_USERS` ni ejecutar el instalador histórico completo.
2. Aplicar y verificar primero en staging ambos SQL. Revisar que las vistas y tablas privadas no sean accesibles con anon/authenticated.
3. Crear/invitar cada cuenta en Auth por un procedimiento seguro aprobado, sin contraseñas de ejemplo compartidas ni contraseñas en scripts o logs.
4. Revisar manualmente cada pareja de identificadores: UUID de Auth y UUID de la fila **existente** de `content_items`. Insertar la pareja en `fsca.user_identities`. El FK y las restricciones únicas impiden vincular una cuenta a varias filas o reutilizar un perfil para varias cuentas.
5. Probar contraseña correcta/incorrecta, perfil activo/pendiente, cada permiso y logout. Comparar los perfiles antes/después para confirmar que IDs y roles originales permanecen.

El panel de usuarios administra perfiles; no aprovisiona automáticamente cuentas Auth ni crea vínculos. Agregar un perfil desde el panel no basta para iniciar sesión. La primera vinculación del administrador necesita un operador autorizado de base/Auth; no existe una puerta de entrada con token compartido.

## Evidencia aislada

`node tests/test_auth_isolated.cjs` pasó con GoTrue v2.196.0 y PostgreSQL/pgvector reales en contenedores exclusivos de laboratorio. Las contraseñas y la clave de firma sintéticas se generan en memoria; no se guardan en el código ni se imprimen. Las llamadas Auth son HTTP real dentro de una red Docker interna. Las consultas de aplicación usan SQL real con un adaptador que sustituye PostgREST; la síntesis de audio está sustituida para evitar llamadas/costos de proveedor.

Se verificaron tres sesiones, contraseña incorrecta, conservación de perfiles al vincular, matriz de permisos, bloqueo de metadatos de rol falsos, perfiles pendientes, cookie falsificada, Origin ajeno, rechazo del token antiguo, perfil disfrazado como clase, y rechazo de la cookie revocada tras logout. El administrador y docente alcanzaron la síntesis de prueba; el estudiante fue bloqueado antes.

Pasaron también TypeScript, build completo, filtros del API, conexión privada y regresiones del panel. No se probaron el navegador completo, invitaciones/correos, recuperación de contraseña ni sesión/roles contra producción. El almacenamiento de notas e historial por usuario sigue siendo un trabajo separado.

## Producción

No se aplicaron migraciones, no se crearon cuentas reales, no se cambiaron secretos y no se hizo push ni deploy. Producción seguirá con su comportamiento anterior hasta que se autorice y ejecute una implementación coordinada de SQL, cuentas/vínculos, configuración privada y aplicación. El RAG semántico y el sembrado editorial siguen siendo pendientes separados.
