-- First-access flag only. Preserve the identities, profiles and roles already present.
begin;
alter table fsca.user_identities add column if not exists must_change_password boolean not null default true;
-- La vista debe ser recreable en cualquier orden: si la migracion de autenticacion ya
-- habia declarado la vista sin la columna, CREATE OR REPLACE VIEW no puede quitarla,
-- por eso se decide la forma segun el esquema realmente existente.
do $$
 begin
  if exists(select 1 from information_schema.columns
            where table_schema='public' and table_name='private_user_profiles' and column_name='must_change_password') then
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
create or replace view public.user_identities with(security_invoker=true) as select auth_user_id,content_item_id,must_change_password from fsca.user_identities;
revoke all on public.user_identities from public,anon,authenticated;
grant select,update on public.user_identities to service_role;
notify pgrst,'reload schema';
commit;