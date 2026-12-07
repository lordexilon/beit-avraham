-- REVIEW ONLY: run in staging first. No production execution has been authorized.
-- Beit Avraham: public catalog, private administration. Existing rows preserved.
-- Deliberately does not change swarm_ledger, metrics, sequences or unrelated functions.
begin;
revoke all on fsca.content_items, fsca.knowledge_base, fsca.ai_usage from public, anon, authenticated;
grant usage on schema fsca to anon, authenticated, service_role;
grant select on fsca.content_items to anon, authenticated;
grant all on fsca.content_items, fsca.knowledge_base, fsca.ai_usage to service_role;
-- Only these two application sequences; do not modify shared Matrix sequences.
grant usage, select on sequence fsca.knowledge_base_id_seq, fsca.ai_usage_id_seq to service_role;
alter table fsca.content_items enable row level security;
alter table fsca.knowledge_base enable row level security;
alter table fsca.ai_usage enable row level security;
drop policy if exists "Escritura de contenidos" on fsca.content_items;
drop policy if exists "Lectura publica de contenidos" on fsca.content_items;
drop policy if exists "Lectura publica del corpus" on fsca.knowledge_base;
drop policy if exists "Lectura y registro de uso de IA" on fsca.ai_usage;
drop policy if exists beit_public_catalog on fsca.content_items;
drop policy if exists beit_public_corpus on fsca.knowledge_base;
create policy beit_public_catalog on fsca.content_items for select to anon, authenticated
 using (project_name = 'beit-avraham' and kind in ('shiur','fuente','podcast','landing'));
alter table fsca.content_items alter column project_name set default 'beit-avraham';
alter table fsca.knowledge_base alter column project_name set default 'beit-avraham';
alter table fsca.ai_usage alter column project_name set default 'beit-avraham';
create or replace view public.content_items with (security_invoker=true) as select * from fsca.content_items;
create or replace view public.knowledge_base with (security_invoker=true) as select * from fsca.knowledge_base;
revoke all on public.content_items, public.knowledge_base from public, anon, authenticated;
grant select on public.content_items to anon, authenticated;
grant all on public.content_items, public.knowledge_base to service_role;
-- A previous full installer may have exposed telemetry via a definer view.
do $$ begin
 if to_regclass('public.ai_usage') is not null then
  alter view public.ai_usage set (security_invoker=true);
  revoke all on public.ai_usage from public, anon, authenticated;
  grant select, insert on public.ai_usage to service_role;
 end if;
end $$;
-- Pin resolution for vector operators currently installed in public.
alter function fsca.content_items_touch() set search_path = pg_catalog;
alter function fsca.match_knowledge(public.vector,double precision,integer,text) set search_path = pg_catalog, public, fsca;
alter function fsca.match_knowledge_hybrid(public.vector,text,integer,integer,text) set search_path = pg_catalog, public, fsca;
alter function fsca.match_knowledge_hybrid(text,public.vector,integer,integer,double precision,text) set search_path = pg_catalog, public, fsca;
alter function public.match_knowledge(public.vector,double precision,integer,text) set search_path = pg_catalog, public, fsca;
alter function public.match_knowledge_hybrid(text,public.vector,integer,integer,double precision,text) set search_path = pg_catalog, public, fsca;
revoke execute on function public.match_knowledge(public.vector,double precision,integer,text), public.match_knowledge_hybrid(text,public.vector,integer,integer,double precision,text) from public, anon, authenticated;
revoke execute on function fsca.match_knowledge(public.vector,double precision,integer,text),
 fsca.match_knowledge_hybrid(public.vector,text,integer,integer,text),
 fsca.match_knowledge_hybrid(text,public.vector,integer,integer,double precision,text) from public, anon, authenticated;
grant execute on function public.match_knowledge(public.vector,double precision,integer,text), public.match_knowledge_hybrid(text,public.vector,integer,integer,double precision,text),
 fsca.match_knowledge(public.vector,double precision,integer,text), fsca.match_knowledge_hybrid(text,public.vector,integer,integer,double precision,text) to service_role;
create or replace function fsca.record_ai_usage(
 p_project_name text default 'beit-avraham', p_shiur_id text default 'global', p_model_id text default 'xai-grok',
 p_prompt_tokens int default 0, p_completion_tokens int default 0, p_input_rate numeric default 0,
 p_output_rate numeric default 0, p_cost_usd numeric default 0, p_metadata jsonb default '{}'::jsonb)
returns bigint language plpgsql security invoker set search_path = pg_catalog as $$
declare v_id bigint;
begin
 if p_project_name <> 'beit-avraham' or p_prompt_tokens < 0 or p_completion_tokens < 0 or p_cost_usd < 0 then
 raise exception 'Invalid usage event';
 end if;
 insert into fsca.ai_usage(project_name,session_id,feature,model,prompt_tokens,completion_tokens,total_tokens,cost_usd,meta)
 values(p_project_name,p_shiur_id,'javruta-ai',p_model_id,p_prompt_tokens,p_completion_tokens,p_prompt_tokens+p_completion_tokens,p_cost_usd,
 p_metadata || jsonb_build_object('input_rate_per_million',p_input_rate,'output_rate_per_million',p_output_rate)) returning id into v_id;
 return v_id;
end; $$;
create or replace function public.record_ai_usage(
 p_project_name text default 'beit-avraham', p_shiur_id text default 'global', p_model_id text default 'xai-grok',
 p_prompt_tokens int default 0, p_completion_tokens int default 0, p_input_rate numeric default 0,
 p_output_rate numeric default 0, p_cost_usd numeric default 0, p_metadata jsonb default '{}'::jsonb)
returns bigint language sql security invoker set search_path = pg_catalog as $$
 select fsca.record_ai_usage(p_project_name,p_shiur_id,p_model_id,p_prompt_tokens,p_completion_tokens,p_input_rate,p_output_rate,p_cost_usd,p_metadata);
$$;
revoke execute on function fsca.record_ai_usage(text,text,text,int,int,numeric,numeric,numeric,jsonb), public.record_ai_usage(text,text,text,int,int,numeric,numeric,numeric,jsonb) from public, anon, authenticated;
grant execute on function fsca.record_ai_usage(text,text,text,int,int,numeric,numeric,numeric,jsonb), public.record_ai_usage(text,text,text,int,int,numeric,numeric,numeric,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
