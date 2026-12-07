import { authHeaders,cookie,sessionProfile } from "../../../../lib/auth/session";
export async function GET(request: Request) {
 try { const user=await sessionProfile(request); return Response.json({user},{status:user ? 200 : 401,headers:{...authHeaders,...(!user ? {"Set-Cookie":cookie("",0)} : {})}}); }
 catch {return Response.json({error:"No se pudo verificar la sesión."},{status:503,headers:authHeaders});}
}
