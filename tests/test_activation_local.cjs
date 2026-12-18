const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ts=require('../beit-avraham-web/node_modules/typescript');
function load({verified=true,linked=true,used=false,available=true,change=true}={}) {
 const calls=[];
 const api={authHeaders:{'Cache-Control':'no-store'},sameOrigin:r=>r.headers.get('origin')===new URL(r.url).origin,tokenHash:()=> 'synthetic-hash',cookie:()=> 'cleared; HttpOnly; Secure',linkedProfile:async()=>linked?{id:'fixture',role:'estudiante'}:null,
 authRequest:async(resource,token,options={})=>{calls.push({resource,method:options.method||'GET'});if(resource==='user'&&!options.method)return Response.json({id:'synthetic-user'},{status:verified?200:401});return new Response(null,{status:change?200:400});},
  privateRequest:async(resource,options)=>{calls.push({resource,method:options.method});if(resource.startsWith('user_identities?'))return new Response(null,{status:options.method==='PATCH'?204:200});return new Response(null,{status:options.method==='POST' ? !available?503:used?409:201 : 204});}};
 const c={exports:{},Request,Response,Date,encodeURIComponent,require:()=>api};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('beit-avraham-web/src/app/api/auth/activate/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,c);
 return {calls,post:(body={accessToken:'synthetic-invitation-access-token',password:'synthetic-password-123'},origin='https://app.invalid')=>c.exports.POST(new Request('https://app.invalid/api/auth/activate',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(body)}))};
}
(async()=>{
 const good=load();const response=await good.post();assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});assert.equal(response.headers.get('cache-control'),'no-store');assert.match(response.headers.get('set-cookie'),/HttpOnly/);
  assert(good.calls.some(c=>c.resource==='user'&&c.method==='PUT'));assert(good.calls.some(c=>c.resource.startsWith('app_sessions?auth_user_id=')&&c.method==='PATCH'));assert(good.calls.some(c=>c.resource.startsWith('user_identities?auth_user_id=')&&c.method==='PATCH'),'La activacion debe limpiar el primer acceso pendiente');
 for(const [options,status] of [[{verified:false},401],[{linked:false},403],[{used:true},410],[{available:false},503]]){const app=load(options);assert.equal((await app.post()).status,status);assert(!app.calls.some(c=>c.method==='PUT'));}
 const failed=load({change:false});assert.equal((await failed.post()).status,400);assert(failed.calls.some(c=>c.method==='DELETE'));
 const foreign=load();assert.equal((await foreign.post(undefined,'https://foreign.invalid')).status,403);assert.equal(foreign.calls.length,0);
 const invalid=load();assert.equal((await invalid.post({password:'short'})).status,400);assert.equal(invalid.calls.length,0);
 console.log('PASS: activation handler requires verified identity, active linked profile and unused token; rejects foreign origin and malformed inputs, revokes sessions, and returns no token. Auth/DB are mocked in this test.');
})().catch(error=>{console.error(error);process.exitCode=1;});
