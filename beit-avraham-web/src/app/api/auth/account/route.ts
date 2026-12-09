import {authHeaders,authRequest,cookie,privateRequest,sameOrigin,verifiedIdentity} from "../../../../lib/auth/session";

export async function GET(request: Request) {
 try {
  const identity=await verifiedIdentity(request);
  if (!identity) return Response.json({error:"Inicia sesión para continuar."},{status:401,headers:authHeaders});
  return Response.json({user:identity.profile,pendingEmail:identity.pendingEmail||null},{headers:authHeaders});
 } catch {return Response.json({error:"No se pudo consultar la cuenta."},{status:503,headers:authHeaders});}
}

export async function POST(request: Request) {
 if (!sameOrigin(request)) return Response.json({error:"Origen no autorizado."},{status:403,headers:authHeaders});
 const body=await request.json().catch(()=>null);
 if (!body || typeof body.currentPassword!=="string" || !body.currentPassword || body.currentPassword.length>512) return Response.json({error:"Confirma tu contraseña actual."},{status:400,headers:authHeaders});
 try {
  const identity=await verifiedIdentity(request);
  if (!identity) return Response.json({error:"Inicia sesión para continuar."},{status:401,headers:authHeaders});
  // Reauthenticate against Auth's verified email, never an email/UUID from the request body.
  const check=await authRequest("token?grant_type=password",undefined,{method:"POST",body:JSON.stringify({email:identity.email,password:body.currentPassword})});
  if (!check.ok) return Response.json({error:"La contraseña actual no es correcta."},{status:check.status===429?429:401,headers:authHeaders});
  const proof=await check.json();
  if (proof.user?.id!==identity.authUserId || typeof proof.access_token!=="string") return Response.json({error:"No se pudo verificar tu identidad."},{status:403,headers:authHeaders});
  try {
   if (body.action==="password") {
    if (typeof body.password!=="string" || body.password.length<12 || body.password.length>128 || body.password===body.currentPassword) return Response.json({error:"Elige una contraseña nueva de 12 a 128 caracteres."},{status:400,headers:authHeaders});
    const changed=await authRequest("user",proof.access_token,{method:"PUT",body:JSON.stringify({password:body.password})});
    if (!changed.ok) return Response.json({error:"No se pudo cambiar la contraseña. Prueba otra diferente."},{status:changed.status>=500?503:400,headers:authHeaders});
    const flag=await privateRequest(`user_identities?auth_user_id=eq.${encodeURIComponent(identity.authUserId)}`,{method:"PATCH",body:JSON.stringify({must_change_password:false})});
    if (!flag.ok) throw Error("First access update unavailable");
    const revoked=await privateRequest(`app_sessions?auth_user_id=eq.${encodeURIComponent(identity.authUserId)}`,{method:"PATCH",body:JSON.stringify({revoked_at:new Date().toISOString()})});
    if (!revoked.ok) throw Error("Session revocation unavailable");
    await authRequest("logout?scope=global",proof.access_token,{method:"POST"});
    return Response.json({ok:true,signInRequired:true},{headers:{...authHeaders,"Set-Cookie":cookie("",0)}});
   }
   if (body.action==="email") {
    if (identity.profile.mustChangePassword) return Response.json({error:"Cambia primero tu contraseña temporal."},{status:403,headers:authHeaders});
    if (typeof body.email!=="string" || body.email.length>320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) || body.email.trim().toLowerCase()===identity.email.toLowerCase()) return Response.json({error:"Introduce un correo nuevo válido."},{status:400,headers:authHeaders});
    const redirect=new URL("/auth/correo",request.url).toString();
    const changed=await authRequest(`user?redirect_to=${encodeURIComponent(redirect)}`,identity.token,{method:"PUT",body:JSON.stringify({email:body.email.trim()})});
    if (!changed.ok) return Response.json({error:"No se pudo solicitar el cambio de correo. Revisa la configuración de envío."},{status:changed.status>=500?503:400,headers:authHeaders});
    // Never change the profile UUID, role or confirmed email in the database from client input.
    return Response.json({ok:true,confirmationRequired:true},{headers:authHeaders});
   }
   return Response.json({error:"Operación inválida."},{status:400,headers:authHeaders});
  } finally {
   await authRequest("logout?scope=local",proof.access_token,{method:"POST"}).catch(()=>undefined);
  }
 } catch {return Response.json({error:"No se pudo completar el cambio. Intenta iniciar sesión nuevamente."},{status:503,headers:authHeaders});}
}
