// Real GoTrue + PostgreSQL in the explicitly named local Auth laboratory.
// No .env, production URLs, actual users, credentials or cloud writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const ts=require('../beit-avraham-web/node_modules/typescript');
const dbContainer=process.env.BEIT_AUTH_TEST_DB||'beit-auth-db-20261207',authContainer=process.env.BEIT_AUTH_TEST_SERVICE||'beit-auth-service-20261207';
assert(['beit-auth-db-20261207','beit-activation-db-20261208'].includes(dbContainer));
assert(['beit-auth-service-20261207','beit-activation-auth-20261208'].includes(authContainer));
function sql(query) {
 const r=spawnSync('docker',['exec','-i',dbContainer,'psql','-h','/tmp','-U','postgres','-d','postgres','-X','-A','-t','-v','ON_ERROR_STOP=1'],{input:'set search_path=public;\n'+query,encoding:'utf8',timeout:60000});
 assert.equal(r.status,0,r.stderr || r.error?.message);return r.stdout.trim().replace(/^SET\s*/,'');
}
const inspect=spawnSync('docker',['inspect',authContainer],{encoding:'utf8'});assert.equal(inspect.status,0);
const secret=JSON.parse(inspect.stdout)[0].Config.Env.find(s=>s.startsWith('GOTRUE_JWT_SECRET=')).split('=').slice(1).join('=');
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const payload=b64({role:'service_role',iss:'supabase',aud:'authenticated',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600});
const unsigned=b64({alg:'HS256',typ:'JWT'})+'.'+payload;
const serviceKey=unsigned+'.'+crypto.createHmac('sha256',secret).update(unsigned).digest('base64url');
const literal=x=>"'"+String(x).replaceAll("'","''")+"'";
const jsonQuery=q=>JSON.parse(sql(/^\s*(insert|update|delete)\b/i.test(q) ? `with r as (${q}) select coalesce(json_agg(r),'[]'::json) from r;` : `select coalesce(json_agg(r),'[]'::json) from (${q}) r;`));
const testRun=Date.now();
const records={};const cache=new Map();let synthesisCalls=0;
async function authHttp(resource,options={}) {
 // HTTP stays inside the isolated Docker network; no host port is required.
 const args=['exec','-i',dbContainer,'curl','-sS','--max-time','10','-w','\n%{http_code}','-X',options.method||'GET'];
 for(const [key,value] of Object.entries(options.headers||{}))args.push('-H',key+': '+value);
 if(options.body)args.push('--data-binary','@-');
 args.push('http://'+authContainer+':9999/'+resource);
 const result=spawnSync('docker',args,{input:options.body||'',encoding:'utf8',timeout:20000});
 assert.equal(result.status,0,'Isolated Auth HTTP unavailable');
 const last=result.stdout.lastIndexOf('\n'),status=Number(result.stdout.slice(last+1));
 return new Response(result.stdout.slice(0,last)||null,{status});
}
const fixture={id:'auth-test-lesson',title:'CLASE AISLADA AUTH',topic:'Prueba',subtitle:'Prueba',teacher:'Ficticio',duration:'1 min',sourceType:'text-only',description:'Fixture',tags:[],passages:[]};
async function transport(url,options={}) {
 const u=new URL(url);
 if(u.pathname.startsWith('/auth/v1/')) return authHttp(u.pathname.slice('/auth/v1/'.length)+u.search,options);
 assert.equal(u.hostname,'lab.invalid');
 const q=u.searchParams,resource=u.pathname.split('/').at(-1),method=options.method||'GET';
 assert.equal(options.headers.apikey,serviceKey,'Only server credential may use private adapter');
 const eq=k=>(q.get(k)||'').replace(/^eq\./,'');
 if(resource==='private_user_profiles') return Response.json(jsonQuery(`select auth_user_id,payload,must_change_password from public.private_user_profiles where auth_user_id=${literal(eq('auth_user_id'))}::uuid`));
 if(resource==='user_identities'){
  if(method==='PATCH'){sql(`update fsca.user_identities set must_change_password=${literal(JSON.parse(options.body).must_change_password)} where auth_user_id=${literal(eq('auth_user_id'))}::uuid;`);return new Response(null,{status:204});}
  throw Error('Unexpected laboratory request: user_identities '+method);
 }
 if(resource==='app_sessions') {
  if(method==='POST') {const b=JSON.parse(options.body);sql(`insert into fsca.app_sessions(token_hash,auth_user_id,expires_at) values(${literal(b.token_hash)},${literal(b.auth_user_id)}::uuid,${literal(b.expires_at)}::timestamptz);`);return new Response(null,{status:201});}
  if(method==='PATCH') {sql(`update fsca.app_sessions set revoked_at=now() where token_hash=${literal(eq('token_hash'))};`);return new Response(null,{status:204});}
  return Response.json(jsonQuery(`select * from fsca.app_sessions where token_hash=${literal(eq('token_hash'))} and auth_user_id=${literal(eq('auth_user_id'))}::uuid`));
 }
 if(resource==='content_items') {
  if(method==='GET') return Response.json(jsonQuery(`select * from fsca.content_items where project_name='beit-avraham'${q.has('id') ? ' and id='+literal(eq('id'))+'::uuid' : ''}${q.has('kind') ? ' and kind='+literal(eq('kind')) : ''}`));
  if(method==='POST') {const b=JSON.parse(options.body);return Response.json(jsonQuery(`insert into fsca.content_items(project_name,kind,slug,payload) values(${literal(b.project_name)},${literal(b.kind)},${literal(b.slug)},${literal(JSON.stringify(b.payload))}::jsonb) on conflict(project_name,kind,slug) do update set payload=excluded.payload returning *`));}
 }
 throw Error('Unexpected laboratory request: '+resource+' '+method);
}
const sourceRoot=path.resolve('beit-avraham-web/src');
function load(relative) {
 const file=path.resolve(sourceRoot,relative).replaceAll('\\','/');if(cache.has(file))return cache.get(file);
 if(file.endsWith('components/LandingPage.tsx'))return {DEFAULT_LANDING_SETTINGS:{}};
 if(file.endsWith('lib/podcast/ttsEngine.ts'))return {synthesizePodcastSummary:async()=>{synthesisCalls++;return {publicUrl:'https://example.invalid/fixture.mp3',durationSeconds:1,audioBytes:1};}};
 if(file.endsWith('lib/podcast/aiSummaryScript.ts'))return {generateTwoVoiceScript:()=>({episodeId:'auth-lab-episode',title:'Fixture',description:'Test',topic:'Test',teacher:'Fixture',durationLabel:'1 min',chapters:[],turns:[]})};
 const context={exports:{},console,Request,Response,URL,URLSearchParams,AbortSignal,process:{env:{NODE_ENV:'production',SCA_SUPABASE_URL:'https://lab.invalid',SCA_SUPABASE_SERVICE_ROLE_KEY:serviceKey}},fetch:transport,require(id){
  if(id==='server-only')return {};
  if(id.startsWith('node:'))return require(id);
  if(id.startsWith('.')) {const resolved=path.resolve(path.dirname(file),id);return load(fs.existsSync(resolved+'.ts')?resolved+'.ts':resolved+'.tsx');}
  throw Error('Unexpected dependency '+id);
 }};
 cache.set(file,context.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,context,{filename:file});
 return context.exports;
}
function request(route,method='POST',cookie='',body={},origin='https://app.invalid') {
 return new Request('https://app.invalid'+route,{method,headers:{origin,'content-type':'application/json',...(cookie ? {cookie} : {})},...(!['GET','HEAD'].includes(method)?{body:JSON.stringify(body)}:{})});
}
(async()=>{
 const health=await authHttp('health');assert.equal(health.status,200,'Isolated Auth must be ready');
 const fresh=sql("select count(*) from pg_namespace where nspname='fsca';")==='0';
 const legacy=fs.readFileSync('supabase_cloud_schema.sql','utf8');
 if(fresh)sql(`create role anon;create role authenticated;create role service_role bypassrls;`+legacy.slice(0,legacy.indexOf('-- 9.'))+legacy.slice(legacy.indexOf('ALTER TABLE fsca.content_items ENABLE'),legacy.indexOf('-- 10.'))+legacy.slice(legacy.indexOf('CREATE OR REPLACE VIEW public.content_items'),legacy.indexOf('-- 12.'))+`create function fsca.match_knowledge_hybrid(query_embedding vector,query_text text,match_count int default 4,rrf_k int default 60,p_project_name text default 'beit-avraham') returns setof fsca.knowledge_base language sql as $$select * from fsca.knowledge_base limit 0$$;`);
 sql(fs.readFileSync('database/beit_avraham_secure_api.sql','utf8'));
 for(const role of ['admin','docente','estudiante']) {
  const email=role+'-'+testRun+'@auth-lab.invalid',password=crypto.randomBytes(24).toString('base64url');
  const response=await authHttp('admin/users',{method:'POST',headers:{Authorization:'Bearer '+serviceKey,'content-type':'application/json'},body:JSON.stringify({email,password,email_confirm:true,user_metadata:{role:'admin'}})});
  assert.equal(response.status,200,'Synthetic Auth account creation failed');const user=await response.json();
  const profile={id:'example-'+role+'-'+testRun,name:'Ejemplo '+role,email,role,status:'activo',sederActive:'Prueba'};
  const row=jsonQuery(`insert into fsca.content_items(project_name,kind,slug,payload) values('beit-avraham','usuario',${literal(profile.id)},${literal(JSON.stringify(profile))}::jsonb) returning id`)[0];
  records[role]={email,password,uuid:user.id,rowId:row.id,profile};
 }
 const before=sql("select json_agg(c order by id)::text from fsca.content_items c;");
 const migration=fs.readFileSync('database/beit_avraham_auth.sql','utf8');sql(migration);sql(migration);
 // Primer acceso: la migracion de bandera debe ser aplicable en cualquier orden y ser repetible.
 const firstAccess=fs.readFileSync('database/beit_avraham_first_access.sql','utf8');sql(firstAccess);sql(firstAccess);sql(migration);
 for(const r of Object.values(records))sql(`insert into fsca.user_identities(auth_user_id,content_item_id) values(${literal(r.uuid)}::uuid,${literal(r.rowId)}::uuid);`);
 // Las cuentas sinteticas de laboratorio usan clave definitiva: no deben exigir primer cambio.
 for(const r of Object.values(records))sql(`update fsca.user_identities set must_change_password=false where auth_user_id=${literal(r.uuid)}::uuid;`);
 assert.equal(sql("select json_agg(c order by id)::text from fsca.content_items c;"),before,'Linking must preserve existing profile rows and roles');
 for(const role of ['anon','authenticated'])assert.equal(sql(`select has_table_privilege('${role}','public.private_user_profiles','select');`),'f');
 console.log('PASS: Auth schema, mapping twice, stable profile IDs preserved, no public identities.');
 const login=load('app/api/auth/login/route.ts'),session=load('app/api/auth/session/route.ts'),logout=load('app/api/auth/logout/route.ts'),auth=load('lib/content/auth.ts');
 const content=load('app/api/contenido/route.ts'),podcast=load('app/api/podcast/generate-summary/route.ts');
 // Replace only content catalog reading for synthesis; no provider or audio write.
 load('lib/content/store.ts').listShiurim=async()=>[fixture];
 assert.equal((await login.POST(request('/api/auth/login','POST','',{email:records.admin.email,password:'incorrect-synthetic-password'}))).status,401);
 assert.equal((await login.POST(request('/api/auth/login','POST','',{email:records.admin.email,password:records.admin.password},'https://foreign.invalid'))).status,403);
 for(const [role,r] of Object.entries(records)) {
  const response=await login.POST(request('/api/auth/login','POST','',{email:r.email,password:r.password}));assert.equal(response.status,200,'Login '+role);
  const data=await response.json();assert.equal(data.user.role,role);assert.equal(data.access_token,undefined);assert.equal(data.refresh_token,undefined);
  const setCookie=response.headers.get('set-cookie');assert.match(setCookie,/HttpOnly/);assert.match(setCookie,/Secure/);assert.match(setCookie,/SameSite=Strict/);r.cookie=setCookie.split(';')[0];
  const verified=await session.GET(request('/api/auth/session','GET',r.cookie));assert.equal(verified.status,200);assert.equal((await verified.json()).user.id,r.profile.id);
  for(const permission of ['content','knowledge','podcast','landing','users','seed']){
   const result=await auth.authorizeContentWrite(request('/api/private','POST',r.cookie),permission);
   assert.equal(result.ok,role==='admin' || role==='docente' && ['content','knowledge','podcast'].includes(permission),role+' '+permission);
  }
  const users=await content.GET(request('/api/contenido?kind=usuario','GET',r.cookie));assert.equal(users.status,role==='admin'?200:403);
  const generated=await podcast.POST(request('/api/podcast/generate-summary','POST',r.cookie,{shiurId:fixture.id}));assert.equal(generated.status,role==='estudiante'?403:200);
 }
 assert.equal(synthesisCalls,2,'Students cannot reach synthesis');
 const profileId=records.admin.rowId;
 assert.equal((await content.PUT(request('/api/contenido','PUT',records.docente.cookie,{id:profileId,kind:'shiur',payload:fixture}))).status,400,'A teacher cannot disguise a profile as a lesson');
 assert.equal((await content.DELETE(request('/api/contenido?id='+profileId,'DELETE',records.docente.cookie))).status,403);
 assert.equal((await content.POST(request('/api/contenido','POST',records.docente.cookie,{kind:'usuario',payload:records.admin.profile}))).status,403);
 assert.equal((await auth.authorizeContentWrite(new Request('https://app.invalid/api/private',{method:'POST',headers:{origin:'https://app.invalid','x-content-token':'legacy-token'}}))).status,401);
 assert.equal((await session.GET(request('/api/auth/session','GET','__Host-beit-session=forged'))).status,401);
 sql(`update fsca.content_items set payload=jsonb_set(payload,'{status}','"pendiente"') where id=${literal(records.docente.rowId)}::uuid;`);
 assert.equal((await auth.authorizeContentWrite(request('/api/private','POST',records.docente.cookie))).status,401,'Profile activation is checked on every request');
 const closed=await logout.POST(request('/api/auth/logout','POST',records.admin.cookie));assert.equal(closed.status,200);
 assert.equal((await session.GET(request('/api/auth/session','GET',records.admin.cookie))).status,401,'Replayed cookie must be rejected after logout');
 assert.equal(sql(`select count(*) from fsca.content_items where id in (${Object.values(records).map(r=>literal(r.rowId)+'::uuid').join(',')});`),'3');
 // Exercise the invitation/password flow with real GoTrue, without sending email.
 const generated=await authHttp('admin/generate_link',{method:'POST',headers:{Authorization:'Bearer '+serviceKey,'content-type':'application/json'},body:JSON.stringify({type:'invite',email:'invite-'+testRun+'@auth-lab.invalid'})});
 assert.equal(generated.status,200,'Synthetic invitation generation');
 const invitation=await generated.json();
 const inviteId=invitation.id||invitation.user?.id;
 const hash=invitation.hashed_token||invitation.properties?.hashed_token;
 assert.equal(typeof inviteId,'string');assert.equal(typeof hash,'string');
 const inviteRow=jsonQuery(`insert into fsca.content_items(project_name,kind,slug,payload) values('beit-avraham','usuario','invite-${testRun}','{"id":"invite-${testRun}","name":"Invitado sintético","email":"invite-${testRun}@auth-lab.invalid","role":"estudiante","status":"activo"}') returning id`)[0];
 sql(`insert into fsca.user_identities(auth_user_id,content_item_id) values(${literal(inviteId)}::uuid,${literal(inviteRow.id)}::uuid);`);
 const verifiedInvite=await authHttp('verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'invite',token_hash:hash})});
 assert.equal(verifiedInvite.status,200);const invitationSession=await verifiedInvite.json();
 const newPassword=crypto.randomBytes(24).toString('base64url');
 const activate=load('app/api/auth/activate/route.ts');
 const activated=await activate.POST(request('/api/auth/activate','POST','',{accessToken:invitationSession.access_token,password:newPassword}));
 assert.equal(activated.status,200,'Set invitation password');assert.deepEqual(await activated.json(),{ok:true});
 const replay=await activate.POST(request('/api/auth/activate','POST','',{accessToken:invitationSession.access_token,password:crypto.randomBytes(24).toString('base64url')}));
 assert([401,410].includes(replay.status),'Invitation token cannot set password twice');
 const invitedLogin=await login.POST(request('/api/auth/login','POST','',{email:'invite-'+testRun+'@auth-lab.invalid',password:newPassword}));
 assert.equal(invitedLogin.status,200,'Invited user can log in with chosen password');
 assert.equal((await invitedLogin.json()).user.role,'estudiante');
 console.log('PASS: real Auth invitation verification, setting a synthetic password, replay denial and login with the chosen password. No email was sent by this test.');
 console.log('PASS: real isolated GoTrue password verification; three sessions/roles; private operations and podcast permissions; HttpOnly cookies; wrong password, foreign origin, legacy token, forged cookie, role spoofing, pending profile and logout replay denied. Audio synthesis and PostgREST transport are adapters; no production accounts or cloud deployment.');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
