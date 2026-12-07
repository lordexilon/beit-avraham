import {accessToken,authHeaders,authRequest,cookie,privateRequest,sameOrigin,tokenHash} from "../../../../lib/auth/session";
export async function POST(request: Request) {
 if (!sameOrigin(request)) return Response.json({error:"Origen no autorizado."},{status:403,headers:authHeaders});
 try {
  const token=accessToken(request);
  if (token) {
   const response=await privateRequest(`app_sessions?token_hash=eq.${tokenHash(token)}`,{method:"PATCH",body:JSON.stringify({revoked_at:new Date().toISOString()})});
   if (!response.ok) throw Error("Revocation unavailable");
   await authRequest("logout?scope=local",token,{method:"POST"});
  }
  return Response.json({ok:true},{headers:{...authHeaders,"Set-Cookie":cookie("",0)}});
 } catch {return Response.json({error:"No se pudo cerrar la sesión. Inténtalo de nuevo."},{status:503,headers:authHeaders});}
}
