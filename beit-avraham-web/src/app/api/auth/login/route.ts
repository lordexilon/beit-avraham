import { authHeaders,authRequest,cookie,linkedProfile,privateRequest,sameOrigin,tokenHash } from "../../../../lib/auth/session";
export async function POST(request: Request) {
 if (!sameOrigin(request)) return Response.json({error:"Origen no autorizado."},{status:403,headers:authHeaders});
 const body=await request.json().catch(()=>null);
 if (typeof body?.email!=="string" || typeof body?.password!=="string" || body.email.length>320 || body.password.length>512 || !body.password) return Response.json({error:"Introduce correo y contraseña."},{status:400,headers:authHeaders});
 try {
  const response=await authRequest("token?grant_type=password",undefined,{method:"POST",body:JSON.stringify({email:body.email.trim(),password:body.password})});
  if (!response.ok) return Response.json({error:"No pudimos iniciar sesión con esos datos."},{status:response.status===429 ? 429 : response.status>=500 ? 503 : 401,headers:authHeaders});
  const session=await response.json();
  if (typeof session.access_token!=="string" || session.access_token.length>3800 || typeof session.user?.id!=="string") throw Error("Invalid Auth response");
  const user=await linkedProfile(session.user.id);
  if (!user) { await authRequest("logout?scope=local",session.access_token,{method:"POST"}); return Response.json({error:"No pudimos iniciar sesión con esos datos."},{status:403,headers:authHeaders}); }
  const lifetime=Math.min(Number(session.expires_in)||3600,3600);
  const saved=await privateRequest("app_sessions",{method:"POST",body:JSON.stringify({token_hash:tokenHash(session.access_token),auth_user_id:session.user.id,expires_at:new Date(Date.now()+lifetime*1000).toISOString()})});
  if (!saved.ok) throw Error("Session registration failed");
  return Response.json({user},{headers:{...authHeaders,"Set-Cookie":cookie(session.access_token,lifetime)}});
 } catch {return Response.json({error:"El inicio de sesión no está disponible. Inténtalo de nuevo."},{status:503,headers:authHeaders});}
}
