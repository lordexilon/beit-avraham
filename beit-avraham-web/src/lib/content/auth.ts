import { sameOrigin, sessionProfile } from "../auth/session";
import type { UserProfile } from "./store";
export type Permission = "content" | "knowledge" | "podcast" | "landing" | "users" | "seed";
export type AuthResult = { ok: true; user: UserProfile } | { ok: false; status: number; error: string };
export function permits(user: UserProfile, permission: Permission): boolean {
 if (user.mustChangePassword) return false;
 if (user.status !== "activo") return false;
 if (user.role === "admin") return true;
 return user.role === "docente" && ["content", "knowledge", "podcast"].includes(permission);
}
export async function authorizeContentWrite(request: Request, permission: Permission = "content"): Promise<AuthResult> {
 if (!["GET", "HEAD"].includes(request.method) && !sameOrigin(request)) return {ok:false,status:403,error:"Origen no autorizado."};
 try {
  const user = await sessionProfile(request);
  if (!user) return {ok:false,status:401,error:"Inicia sesión para continuar."};
  if (!permits(user,permission)) return {ok:false,status:403,error:"No tienes permiso para esta operación."};
  return {ok:true,user};
 } catch {return {ok:false,status:503,error:"No se pudo verificar la sesión. Inténtalo de nuevo."};}
}
