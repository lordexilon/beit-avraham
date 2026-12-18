# Activación de usuarios — estado preparado

La pantalla `/auth/activar` y el endpoint `/api/auth/activate` quedaron implementados y probados localmente. El usuario elige una contraseña personal, el token se valida con Supabase Auth y se requiere un perfil activo previamente vinculado. No se otorgan roles desde el navegador ni por coincidencia de correo.

La pantalla recibe el access token en el fragmento URL de la invitación implícita de Supabase, lo retira de la barra de direcciones y lo mantiene solo en memoria mientras se establece la contraseña. No lo persiste en storage ni lo retorna en JSON. El servidor reserva un hash revocado para impedir reutilización del token y revoca las sesiones de aplicación al cambiar la contraseña. La sesión de aplicación se inicia después mediante el login habitual. La activación limpia `must_change_password`: la contraseña elegida en la invitación es la definitiva y no queda un cambio pendiente adicional.

## Primer acceso con contraseña temporal (sin buzón)

Como `beitavraham.org` todavía no resuelve y las tres direcciones registradas no tienen buzón, el camino operativo es crear las cuentas directamente en Supabase Auth con `email_confirm=true` (no se envía ningún correo) y una contraseña temporal:

- `scripts/provisionar-primer-acceso.mjs` crea las tres cuentas, las vincula por UUID de perfil existente (nunca por coincidencia de correo) con `must_change_password = true`, y verifica que UUID, rol, nombre y slug de los perfiles quedan intactos. Es idempotente: si la cuenta ya existe no la recrea ni le cambia la contraseña.
- Modo por defecto `--plan`: solo lectura, no crea ni modifica nada. Requiere `SCA_SUPABASE_SERVICE_ROLE_KEY` porque los perfiles de usuario y la gestión de cuentas Auth son privados.
- Contraseña temporal por variable de entorno: `BEIT_TEMP_PASSWORD_ADMIN`, `BEIT_TEMP_PASSWORD_DOCENTE`, `BEIT_TEMP_PASSWORD_ESTUDIANTE` (o `BEIT_TEMP_PASSWORD_BASE` con sufijo por rol). El script no las imprime: solo indica una máscara. No se escriben en el repositorio ni en los logs.

Con `must_change_password = true`, `permits()` deniega toda función privada, el login redirige a `/cuenta` y el usuario cambia su contraseña allí; el cambio se reautentica con la contraseña actual, limpia la bandera, revoca las sesiones e invalida la contraseña anterior.

El cambio de correo desde `/cuenta` exige que el correo nuevo reciba la confirmación por SMTP, por lo que con el SMTP por defecto de Supabase no completa. El cambio administrativo del correo (`PUT /auth/v1/admin/users/{id}` con `email_confirm=true`) sí funciona sin SMTP y conserva la contraseña.

## Verificación

Pasaron `tests/test_activation_local.cjs`, `tests/test_auth_isolated.cjs` con GoTrue/PostgreSQL reales aislados, TypeScript, build completo y las regresiones de contenido, tutorial, Alefato, landing y logger. Las pruebas usan un adaptador SQL en lugar de PostgREST y no constituyen validación de correo real ni del navegador de producción. El par de migraciones `beit_avraham_auth.sql` y `beit_avraham_first_access.sql` es idempotente y aplicable en cualquier orden.

Los correos de ejemplo de `beitavraham.org` no pueden utilizarse para enviar activaciones todavía. No se enviaron invitaciones ni se crearon cuentas Auth reales durante esta etapa.

## Pendientes

1. Recibir tres correos reales y autorizados para administrador, docente y estudiante. Pueden utilizar proveedores existentes; no hace falta contratar el dominio para usar la web de Vercel.
2. Obtener `SCA_SUPABASE_SERVICE_ROLE_KEY` por canal autorizado y ejecutar `node scripts/provisionar-primer-acceso.mjs --plan` y luego `--apply`, previa revisión del plan.
3. Confirmar sesión administrativa del panel Supabase; el conector actual no expone administración de cuentas Auth. El panel abierto requiere login.
4. Configurar y verificar el redirect de invitación a `https://beit-avraham-web-five.vercel.app/auth/activar`, comprobar proveedor SMTP y destinatarios permitidos, y publicar la pantalla preparada antes de enviar enlaces.
5. Entregar las contraseñas temporales por canal privado y comprobar que cada usuario completa el cambio en `/cuenta`. No establecer ni compartir contraseñas de usuarios por chat.

No usar el instalador histórico completo ni inventar cuentas/correos para eludir la falta de destinatarios reales. Las modificaciones móviles previas siguen separadas.
