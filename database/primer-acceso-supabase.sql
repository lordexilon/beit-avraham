-- ============================================================================
-- Beit Avraham — primer acceso en Supabase (SQL para el SQL Editor del panel)
-- Fecha: 2026-12-08. Ejecutar en el proyecto jghjdrhyuqxlymvuuisl.
--
-- Orden: 1) este archivo (esquema), 2) crear las tres cuentas Auth desde el
-- panel (Authentication > Users > Add user, marcar "Auto Confirm User"), y
-- 3) el bloque de vinculacion del final, sustituyendo los tres UUID de Auth.
--
-- Las variables de entorno viven en Vercel (Production) y no en GitHub: este
-- archivo solo contiene esquema y vinculaciones, nunca contrasenas ni claves.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Bandera de primer acceso. Idempotente y aplicable en cualquier orden.
-- ---------------------------------------------------------------------------
begin;

alter table fsca.user_identities add column if not exists must_change_password boolean not null default true;

-- La vista debe ser recreable en cualquier orden: si la migracion de
-- autenticacion ya habia declarado la vista sin la columna, CREATE OR REPLACE
-- VIEW no puede quitarla, por eso se decide la forma segun el esquema real.
do $$
 begin
  if exists(select 1 from information_schema.columns
            where table_schema='fsca' and table_name='user_identities' and column_name='must_change_password') then
    execute $v$create or replace view public.private_user_profiles with(security_invoker=true) as
      select i.auth_user_id,c.id as content_item_id,c.payload,i.must_change_password
      from fsca.user_identities i join fsca.content_items c on c.id=i.content_item_id
      where c.project_name='beit-avraham' and c.kind='usuario'$v$;
  else
    execute $v$drop view if exists public.private_user_profiles$v$;
    execute $v$create view public.private_user_profiles with(security_invoker=true) as
      select i.auth_user_id,c.id as content_item_id,c.payload,i.must_change_password
      from fsca.user_identities i join fsca.content_items c on c.id=i.content_item_id
      where c.project_name='beit-avraham' and c.kind='usuario'$v$;
  end if;
 end $$;

revoke all on public.private_user_profiles from public,anon,authenticated;
grant select on public.private_user_profiles to service_role;

-- Vista de escritura del flag: solo service_role puede cambiarlo.
create or replace view public.user_identities with(security_invoker=true) as
  select auth_user_id,content_item_id,must_change_password from fsca.user_identities;
revoke all on public.user_identities from public,anon,authenticated;
grant select,update on public.user_identities to service_role;

notify pgrst,'reload schema';
commit;

-- ---------------------------------------------------------------------------
-- 2) Verificacion del esquema (debe devolver 1 fila con la columna presente).
-- ---------------------------------------------------------------------------
select
  (select count(*) from information_schema.columns
    where table_schema='fsca' and table_name='user_identities' and column_name='must_change_password') as columna_must_change_password,
  (select count(*) from information_schema.columns
    where table_schema='public' and table_name='private_user_profiles' and column_name='must_change_password') as vista_expone_bandera,
  (select has_table_privilege('anon','public.private_user_profiles','select')) as anon_ve_perfiles,
  (select has_table_privilege('authenticated','public.user_identities','update')) as autenticado_puede_escribir_bandera;

-- ---------------------------------------------------------------------------
-- 3) Los tres perfiles que se conservan: UUID, rol y correo. No se modifican.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 4) Crear las tres cuentas Auth desde el panel (Authentication > Users >
--    Add user): confirmar el correo automaticamente y asignar la contrasena
--    temporal. No usar "invite user": ese flujo exige buzon y envia correo.
--    Correos: admin@beitavraham.org / daniel.rojkin@beitavraham.org /
--    estudiante@beitavraham.org
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 5) Vinculacion explicita Auth UUID -> perfil existente.
--    Sustituir los tres UUID por los de las cuentas creadas en el paso 4.
--    No se vincula por coincidencia automatica de correo: cada par se declara
--    de forma explicita y se valida el rol antes de insertar.
-- ---------------------------------------------------------------------------
begin;

insert into fsca.user_identities(auth_user_id,content_item_id,must_change_password)
select 'UUID-REAL-DE-LA-CUENTA-ADMIN'::uuid, id, true
  from fsca.content_items
 where project_name='beit-avraham' and kind='usuario' and id='8f6a5f4a-9877-4d56-b6c4-23a45d52384d'
   and payload->>'role'='admin' and payload->>'status'='activo'
on conflict (auth_user_id) do nothing;

insert into fsca.user_identities(auth_user_id,content_item_id,must_change_password)
select 'UUID-REAL-DE-LA-CUENTA-DOCENTE'::uuid, id, true
  from fsca.content_items
 where project_name='beit-avraham' and kind='usuario' and id='b4553992-0165-4d99-b132-7257fa052d1a'
   and payload->>'role'='docente' and payload->>'status'='activo'
on conflict (auth_user_id) do nothing;

insert into fsca.user_identities(auth_user_id,content_item_id,must_change_password)
select 'UUID-REAL-DE-LA-CUENTA-ESTUDIANTE'::uuid, id, true
  from fsca.content_items
 where project_name='beit-avraham' and kind='usuario' and id='d05a2e29-72fe-4a78-9759-e5d9db5cf12a'
   and payload->>'role'='estudiante' and payload->>'status'='activo'
on conflict (auth_user_id) do nothing;

commit;

-- ---------------------------------------------------------------------------
-- 6) Verificacion final: tres vinculos y perfiles intactos.
-- ---------------------------------------------------------------------------
select i.auth_user_id, i.content_item_id, i.must_change_password,
       c.payload->>'name' as nombre, c.payload->>'role' as rol, c.payload->>'email' as correo
  from fsca.user_identities i
  join fsca.content_items c on c.id=i.content_item_id
 order by c.payload->>'role';

select id, payload->>'name' as nombre, payload->>'role' as rol, payload->>'email' as correo, payload->>'status' as estado
  from fsca.content_items
 where project_name='beit-avraham' and kind='usuario'
 order by payload->>'role';
