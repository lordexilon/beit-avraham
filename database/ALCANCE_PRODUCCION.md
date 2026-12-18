# Alcance propuesto para implementar login y roles

Estado: preparado para aprobación, 8 de diciembre de 2026. Sin cambios remotos.

## Evidencia actual

- Supabase: beit-avraham, jghjdrhyuqxlymvuuisl, ACTIVE_HEALTHY.
- Tres perfiles activos; cero cuentas Auth; tres filas editoriales totales, todas perfiles; cero documentos RAG.
- Vercel: beit-avraham-web, dominio beit-avraham-web-five.vercel.app, equipo applicandola-projects.
- Código candidato: commit local 85847aa, con los tres commits de preparación desde origin/main. Las modificaciones móviles sin commit quedan fuera de este candidato.
- Último deployment observado: dpl_DhPHzmyZwPNgHP2F8YuN1YZr5DFc, estado READY. Identificador guardado como referencia, no como prueba de funcionalidad.

## Respaldo local

Archivo: .local-backups/2026-12-08-beit-avraham-before-auth.json, excluido de Git. Contiene perfiles completos y metadatos de políticas, concesiones y funciones actuales. SHA256: 94C2F5BEA4A78F74FEE78FF5D0C266A31C9C7394FF7AD55DB723F1D83BD19B2D.

Es un respaldo de alcance limitado para este cambio; no es un backup completo de Supabase ni de Auth, Storage o Vercel. Antes de ejecutar, verificar que las filas y permisos no hayan cambiado desde la captura.

## Perfiles a conservar

| Perfil | UUID de fila existente | Rol | Correo registrado |
|---|---|---|---|
| admin-beit | 8f6a5f4a-9877-4d56-b6c4-23a45d52384d | admin | admin@beitavraham.org |
| docente-daniel | b4553992-0165-4d99-b132-7257fa052d1a | docente | daniel.rojkin@beitavraham.org |
| estudiante-demo | d05a2e29-72fe-4a78-9759-e5d9db5cf12a | estudiante | estudiante@beitavraham.org |

Estos correos están en perfiles de ejemplo. Su presencia no comprueba control ni recepción de correo. Antes de invitar o entregar acceso, confirmar el canal seguro y el destinatario autorizado. Ninguna cuenta se creará ni vinculará por coincidencia automática de correo.

## Configuración comprobada en Vercel

Se consultaron nombres, tipos y destinos, sin descifrar valores. En producción constan SCA_SUPABASE_URL y SCA_SUPABASE_ANON_KEY. Falta SCA_SUPABASE_SERVICE_ROLE_KEY. No se detectaron variables SCA para Preview; los NEXT_PUBLIC anteriores sí están en Production/Preview, pero sus valores no se validaron. No usar credenciales privadas de producción en Preview sin aprobar expresamente ese acceso.

## Cambios concretos propuestos

1. Revisar/aprobar database/beit_avraham_secure_api.sql: retirar escritura pública en tablas de aplicación; catálogo público filtrado por proyecto/tipo; corpus, perfiles y telemetría privados; vistas invoker; RPC privadas sin ejecución anónima; completar telemetría y permisos específicos de secuencias. Mantener ledger y datos existentes.
2. Revisar/aprobar database/beit_avraham_auth.sql: agregar fsca.user_identities y fsca.app_sessions con FK, índices y RLS, y vistas privadas solo para servidor. Sin borrar ni sobrescribir perfiles.
3. Configurar SCA_SUPABASE_SERVICE_ROLE_KEY como variable privada sensible de Production, obtenida por canal autorizado desde el mismo proyecto Supabase. Nunca pegarla en chat, código o logs. No alterar las variables existentes salvo incompatibilidad verificada.
4. Crear exactamente tres cuentas Auth mediante un mecanismo seguro de activación/contraseña acordado. Vincular explícitamente cada UUID Auth al UUID de perfil anterior y conservar el rol. No usar contraseñas compartidas ni inventadas para usuarios reales.
5. Desplegar el código del candidato limpio 85847aa, sin incluir cambios móviles pendientes. Evitar un push automático a main antes de completar los requisitos; acordar el mecanismo de publicación y promoción.
6. Verificar en el dominio real: contraseña incorrecta denegada; tres roles correctos; usuarios/portada solo admin; contenido/corpus/podcast para admin/docente; estudiante sin operaciones privadas; logout revoca acceso; ninguna exposición de tokens/perfiles al público.

No incluye sembrar catálogo, cargar corpus RAG, cambiar embeddings, notas/historial por usuario, registro SCA ni otros proyectos. Esas etapas siguen separadas.

## Límites y recuperación

Las pruebas previas pasaron con Auth/PostgreSQL reales de laboratorio; PostgREST y síntesis se probaron con adaptadores. Falta verificación HTTP/navegador real y del canal de activación de cuentas. No se afirma funcionamiento en producción.

Ante un fallo, detener promoción y mantener denegadas las operaciones privadas. No restablecer permisos anónimos amplios ni el login que aceptaba cualquier contraseña. Conservar perfiles, vínculos y evidencia; preparar una corrección acotada o una versión que falle cerrada antes de restaurar servicio privado.

## Aprobaciones pendientes

- Autorizar de forma explícita los dos SQL, la configuración privada, creación/vinculación de las tres cuentas y el despliegue del candidato.
- Acordar el destinatario y mecanismo seguro para que los usuarios establezcan sus contraseñas. No se enviará ningún correo sin autorización expresa.
