# Activación de usuarios — estado preparado

La pantalla `/auth/activar` y el endpoint `/api/auth/activate` quedaron implementados y probados localmente. El usuario elige una contraseña personal, el token se valida con Supabase Auth y se requiere un perfil activo previamente vinculado. No se otorgan roles desde el navegador ni por coincidencia de correo.

La pantalla recibe el access token en el fragmento URL de la invitación implícita de Supabase, lo retira de la barra de direcciones y lo mantiene solo en memoria mientras se establece la contraseña. No lo persiste en storage ni lo retorna en JSON. El servidor reserva un hash revocado para impedir reutilización del token y revoca las sesiones de aplicación al cambiar la contraseña. La sesión de aplicación se inicia después mediante el login habitual.

Pasaron `tests/test_activation_local.cjs`, TypeScript, build completo y la prueba extendida `tests/test_auth_isolated.cjs` con GoTrue/PostgreSQL reales aislados: verificación de invitación sintética sin envío de correo, elección de contraseña, rechazo de reutilización y login con la contraseña elegida. Las pruebas usan un adaptador SQL en lugar de PostgREST y no constituyen validación de correo real ni del navegador de producción.

El 8 de diciembre el usuario confirmó que el dominio `beitavraham.org` todavía no existe, después de que la consulta DNS local devolviera NXDOMAIN. Los tres correos de ejemplo de ese dominio no pueden utilizarse para enviar activaciones todavía. No se enviaron invitaciones y no se crearon cuentas Auth reales durante esta etapa.

## Pendientes

1. Recibir tres correos reales y autorizados para administrador, docente y estudiante. Pueden utilizar proveedores existentes; no hace falta contratar el dominio para usar la web de Vercel.
2. Actualizar únicamente los correos de los perfiles, previa confirmación, conservando UUID, slug, nombres y roles. Crear las cuentas mediante el API/panel oficial de Auth y vincular sus UUID a las filas conservadas.
3. Confirmar sesión administrativa del panel Supabase; el conector actual no expone administración de cuentas Auth. El panel abierto requiere login.
4. Configurar y verificar el redirect de invitación a `https://beit-avraham-web-five.vercel.app/auth/activar`, comprobar proveedor SMTP y destinatarios permitidos, y publicar la pantalla preparada antes de enviar enlaces.
5. Enviar invitaciones únicamente a los correos reales confirmados y comprobar su aceptación. No establecer ni compartir contraseñas de usuarios por chat.

No usar el instalador histórico completo ni inventar cuentas/correos para eludir la falta de destinatarios reales. Las modificaciones móviles previas siguen separadas.
