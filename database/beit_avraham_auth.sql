-- REVIEW ONLY: after secure_api, first in staging. No accounts are created.
-- Explicit stable mapping; existing profile rows and roles are preserved.
begin;
create table if not exists fsca.user_identities (
 auth_user_id uuid primary key references auth.users(id),
 content_item_id uuid not null unique references fsca.content_items(id),
 created_at timestamptz not null default now()
);
create table if not exists fsca.app_sessions (
 token_hash text primary key check(token_hash ~ '^[0-9a-f]{64}$'),
 auth_user_id uuid not null references fsca.user_identities(auth_user_id),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists beit_sessions_user_idx on fsca.app_sessions(auth_user_id);
alter table fsca.user_identities enable row level security;
alter table fsca.app_sessions enable row level security;
revoke all on fsca.user_identities,fsca.app_sessions from public,anon,authenticated;
grant select,insert,update,delete on fsca.user_identities,fsca.app_sessions to service_role;
-- La vista debe poder recrearse en cualquier orden de migracion: si la migracion de
-- primer acceso ya agrego must_change_password, la vista se redeclara con esa columna.
-- CREATE OR REPLACE VIEW no admite quitar columnas; por eso la forma se decide segun
-- el esquema realmente existente, nunca segun el orden de ejecucion.
do $$
 declare con_columna boolean;
 begin
  select exists(select 1 from information_schema.columns
                where table_schema='fsca' and table_name='user_identities' and column_name='must_change_password') into con_columna;
  if con_columna then
    execute $v$create or replace view public.private_user_profiles with(security_invoker=true) as
      select i.auth_user_id,c.id as content_item_id,c.payload,i.must_change_password
      from fsca.user_identities i join fsca.content_items c on c.id=i.content_item_id
      where c.project_name='beit-avraham' and c.kind='usuario'$v$;
  else
    execute $v$create or replace view public.private_user_profiles with(security_invoker=true) as
      select i.auth_user_id,c.id as content_item_id,c.payload
      from fsca.user_identities i join fsca.content_items c on c.id=i.content_item_id
      where c.project_name='beit-avraham' and c.kind='usuario'$v$;
  end if;
 end $$;
create or replace view public.app_sessions with(security_invoker=true) as select * from fsca.app_sessions;
revoke all on public.private_user_profiles,public.app_sessions from public,anon,authenticated;
grant select on public.private_user_profiles to service_role;
grant select,insert,update,delete on public.app_sessions to service_role;
-- An operator must later insert reviewed Auth UUID / existing profile UUID pairs.
-- Never automatically link by email. Do not delete or replace example profiles.
notify pgrst,'reload schema';
commit;
