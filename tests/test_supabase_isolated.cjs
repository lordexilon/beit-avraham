// Real PostgreSQL/pgvector test in an explicitly named disposable container.
// Never reads .env or connects to an application database.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const ts = require('../beit-avraham-web/node_modules/typescript');
const container = 'beit-avraham-validation-20261207c';
let database = 'postgres';
function sql(query, success = true) {
 const result = spawnSync('docker', ['exec', '-i', container, 'psql', '-h', '/tmp', '-U', 'postgres', '-d', database, '-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], { input: query, encoding: 'utf8', timeout: 60000 });
 if (success) assert.equal(result.status, 0, result.stderr || result.error?.message);
 else { assert.notEqual(result.status, 0, 'Operation unexpectedly permitted'); assert.match(result.stderr, /permission denied|row-level security/); }
 return result.stdout.trim();
}
function asRole(role, query, success = true) { return sql(`set role ${role};\n${query}`, success).replace(/^SET\s*/, '').trim(); }
const source = fs.readFileSync('supabase_cloud_schema.sql', 'utf8');
const testDatabase = 'beit_validation_' + Date.now();
sql(`create database ${testDatabase};`); database = testDatabase;
// Refuse reuse: bootstrap only a fresh disposable DB (no DROP).
assert.equal(sql("select count(*) from pg_namespace where nspname='fsca';"), '0', 'Use a fresh validation container');
sql(`do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if;
end $$;\n` +
 source.slice(0, source.indexOf('-- 9.')) +
 source.slice(source.indexOf('ALTER TABLE fsca.content_items ENABLE'), source.indexOf('-- 10.')) +
 source.slice(source.indexOf('CREATE OR REPLACE VIEW public.content_items'), source.indexOf('-- 12.')) +
 `create function fsca.match_knowledge_hybrid(query_embedding vector, query_text text, match_count int default 4, rrf_k int default 60, p_project_name text default 'beit-avraham') returns setof fsca.knowledge_base language sql as $$select * from fsca.knowledge_base limit 0$$;`);
const migration = fs.readFileSync('database/beit_avraham_secure_api.sql', 'utf8');
sql(migration); sql(migration); // Repeatability.
sql(`insert into fsca.content_items(project_name,kind,slug,payload) values
 ('beit-avraham','shiur','validation-public','{}'),
 ('beit-avraham','usuario','validation-private','{"email":"fictional@example.invalid"}'),
 ('other-project','shiur','validation-other','{}');`);
for (const role of ['anon', 'authenticated']) {
 assert.equal(asRole(role, 'select count(*) from public.content_items;'), '1');
 for (const table of ['fsca.knowledge_base', 'public.knowledge_base', 'fsca.ai_usage', 'public.ai_usage']) asRole(role, `select * from ${table};`, false);
 asRole(role, "insert into public.content_items(project_name,kind,slug,payload) values('beit-avraham','shiur','forbidden','{}');", false);
 for (const schema of ['public', 'fsca']) assert.equal(sql(`select has_function_privilege('${role}','${schema}.match_knowledge(vector,double precision,integer,text)','execute');`), 'f');
 assert.equal(sql(`select has_function_privilege('${role}','fsca.match_knowledge_hybrid(vector,text,integer,integer,text)','execute');`), 'f');
 asRole(role, 'select public.record_ai_usage();', false);
}
asRole('service_role', "select public.record_ai_usage(p_model_id=>'validation-only');");
assert.equal(asRole('service_role', 'select count(*) from fsca.ai_usage;'), '1');
let networkCalls = 0;
const context = { exports: {}, console, AbortSignal, require(id) {
 if (id === 'node:crypto') return crypto;
 if (id === './supabaseServer') return { privateSupabaseEndpoint: () => ({url:'https://isolated.invalid',key:'test-server-key'}) };
 throw Error(id);
}, fetch: async (_url, options) => {
 networkCalls++;
 assert.equal(options.headers.apikey, 'test-server-key');
 const p = JSON.parse(options.body);
 const literal = value => "'" + String(value).replaceAll("'", "''") + "'";
 const query = _url.endsWith('match_knowledge_hybrid')
  ? `select * from fsca.match_knowledge_hybrid(${literal(p.query_text)},${literal(JSON.stringify(p.query_embedding))}::vector,${p.match_count},${p.rrf_k},${p.threshold},${literal(p.p_project_name)})`
  : `select * from fsca.match_knowledge(${literal(JSON.stringify(p.query_embedding))}::vector,${p.match_threshold},${p.match_count},${literal(p.p_project_name)})`;
 const data = JSON.parse(asRole('service_role', `select coalesce(json_agg(r),'[]'::json) from (${query}) r;`));
 return {ok:true,status:200,json:async()=>data};
}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('beit-avraham-web/src/lib/halajicRetrieval.ts','utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText, context);
const fixture = 'VALIDACION_UNICA_SHABAT encendido velas shabat';
const embedding = context.exports.generateEmbedding(fixture);
asRole('service_role', `insert into public.knowledge_base(project_name,source_file,content,embedding) values('beit-avraham','fixture-no-doctrinal.txt','${fixture}','${JSON.stringify(embedding)}'::vector);`);
(async()=>{
 const results = await context.exports.matchHalajicSources(fixture, 2, 0.05);
 assert.equal(results.length,1); assert.equal(results[0].source_file,'fixture-no-doctrinal.txt');
 assert.equal(results[0].content,fixture); assert(networkCalls>0);
 // Exclude both channels: threshold > 1 excludes vectors, absent tokens exclude FTS.
 const noMatch = await context.exports.matchHalajicSourcesHybrid('ZZZ_NO_EXISTE_987654321',2,60,1.1);
 assert.equal(noMatch.length,0,'Empty retrieval must remain empty without a supplied fallback');
 // Read a lesson absent from the compiled catalog through the actual store and API.
 const lesson = {id:'validation-only-remote',title:'LECCION SINTETICA SOLO POSTGRES 20261207',topic:'Prueba',subtitle:'Prueba aislada',teacher:'Ficticio',duration:'1 min',sourceType:'text-only',description:'Fixture no doctrinal',tags:[],passages:[{seconds:0,time:'00:00',title:'Prueba',text:fixture}]};
 sql(`update fsca.content_items set payload='${JSON.stringify(lesson)}'::jsonb where slug='validation-public';`);
 function loadTs(file, imports, fetchImpl) {
  const c = {exports:{},Response,URL,URLSearchParams,AbortSignal,process:{env:{SCA_SUPABASE_URL:'https://isolated.invalid',SCA_SUPABASE_ANON_KEY:'test-anon-key'}},fetch:fetchImpl,require(id){if(id in imports)return imports[id];throw Error('Unexpected '+id);}};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,c);
  return c.exports;
 }
 const data = name => loadTs('beit-avraham-web/src/data/'+name+'.ts',name==='shiurim' ? {} : {'./shiurim':data('shiurim')},()=>{throw Error('Unexpected fetch')});
 const catalogs = {shiurim:data('shiurim'),sources:data('sources'),podcast:data('podcast')};
 assert(!catalogs.shiurim.SHIURIM_CATALOG.some(s=>s.title===lesson.title));
 const dbFetch = async(url,options)=>{
  assert.equal(options.headers.apikey,'test-anon-key');
  const params = new URL(url).searchParams;
  assert.equal(params.get('project_name'),'eq.beit-avraham');
  const kind = params.get('kind');
  assert(kind===null || kind==='eq.shiur');
  const rows = JSON.parse(asRole('anon', `select coalesce(json_agg(r),'[]'::json) from (select * from public.content_items where project_name='beit-avraham' ${kind ? "and kind='shiur'" : ''}) r;`));
  return Response.json(rows);
 };
 const store = loadTs('beit-avraham-web/src/lib/content/store.ts',{'../../data/shiurim':catalogs.shiurim,'../../data/sources':catalogs.sources,'../../data/podcast':catalogs.podcast,'../../components/LandingPage':{DEFAULT_LANDING_SETTINGS:{}}},dbFetch);
 const lessons = await store.listShiurim();
 assert.equal(lessons.length,1);assert.equal(lessons[0].title,lesson.title);
 assert.equal((await store.listUsers()).length,0);
 const api=loadTs('beit-avraham-web/src/app/api/contenido/route.ts',{
  '../../../lib/supabaseServer':{privateSupabaseEndpoint:()=>null},
  '../../../lib/content/auth':{authorizeContentWrite:()=>({ok:false,status:401,error:'Denied'})},
  '../../../lib/content/store':store,'../../../lib/content/validate':{validatePayload:()=>null},
  '../../../data/shiurim':catalogs.shiurim,'../../../data/sources':catalogs.sources,'../../../data/podcast':catalogs.podcast,
  '../../../components/LandingPage':{DEFAULT_LANDING_SETTINGS:{}}
 },dbFetch);
 const response=await api.GET(new Request('https://app.invalid/api/contenido?kind=shiur'));
 assert.equal(response.status,200);const body=await response.json();
 assert.equal(body.fallback,undefined);assert.equal(body.items[0].payload.title,lesson.title);
 assert.equal((await api.GET(new Request('https://app.invalid/api/contenido?kind=usuario'))).status,401);
 console.log('PASS: real PostgreSQL/pgvector, migration twice, catalog RLS, private corpus/profiles/telemetry, denied public writes/RPCs, server ingestion/telemetry and actual TS retrieval of known fixture. HTTP transport is simulated; no cloud or LLM validation.');
 console.log('PASS: actual content store and GET handler return the unique database lesson absent from compiled catalog; no fallback and no public profiles.');
})().catch(error=>{console.error(error);process.exitCode=1;});
