import "server-only";
import { createHash } from "node:crypto";
import { privateSupabaseEndpoint } from "../supabaseServer";
import type { UserProfile } from "../content/store";

export const sessionCookie = process.env.NODE_ENV === "production" ? "__Host-beit-session" : "beit-session";
export const authHeaders = { "Cache-Control": "no-store" };
export const sameOrigin = (r: Request) => r.headers.get("origin") === new URL(r.url).origin;
export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
export function cookie(value: string, maxAge: number): string {
 return `${sessionCookie}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
export function accessToken(request: Request): string | null {
 const raw = request.headers.get("cookie")?.split(";").map(s=>s.trim()).find(s=>s.startsWith(`${sessionCookie}=`));
 try { return raw ? decodeURIComponent(raw.slice(sessionCookie.length+1)) : null; } catch { return null; }
}
export async function privateRequest(resource: string, options: RequestInit = {}): Promise<Response> {
 const target = privateSupabaseEndpoint(); if (!target) throw Error("Private connection unavailable");
 return fetch(`${target.url}/rest/v1/${resource}`, {...options, cache:"no-store", signal:AbortSignal.timeout(5000), headers:{"Content-Type":"application/json",apikey:target.key,Authorization:`Bearer ${target.key}`,...options.headers}});
}
export async function authRequest(path: string, token?: string, options: RequestInit = {}): Promise<Response> {
 const target = privateSupabaseEndpoint(); if (!target) throw Error("Auth unavailable");
 return fetch(`${target.url}/auth/v1/${path}`, {...options, cache:"no-store", signal:AbortSignal.timeout(5000), headers:{"Content-Type":"application/json",apikey:target.key,...(token ? {Authorization:`Bearer ${token}`} : {})}});
}
export async function linkedProfile(authUserId: string): Promise<UserProfile | null> {
 const q = new URLSearchParams({select:"payload,must_change_password",auth_user_id:`eq.${authUserId}`,limit:"2"});
 const response = await privateRequest(`private_user_profiles?${q}`); if (!response.ok) throw Error("Profile lookup unavailable");
 const rows = await response.json(); if (!Array.isArray(rows) || rows.length!==1) return null;
 const p = rows[0]?.payload;
 if (!p || p.status!=="activo" || !["admin","docente","estudiante"].includes(p.role) || typeof p.id!=="string" || typeof p.name!=="string" || typeof p.email!=="string") return null;
 return {id:p.id,name:p.name,email:p.email,role:p.role,status:p.status,sederActive:typeof p.sederActive==="string" ? p.sederActive : "",mustChangePassword:rows[0].must_change_password !== false};
}
export async function verifiedIdentity(request: Request): Promise<{token:string;authUserId:string;email:string;pendingEmail?:string;profile:UserProfile} | null> {
 const token=accessToken(request); if (!token || token.length>3800) return null;
 // Auth verifies the token; neither decoded JWT claims nor browser metadata grant roles.
 const response=await authRequest("user",token);
 if ([401,403].includes(response.status)) return null;
 if (!response.ok) throw Error("Auth verification unavailable");
 const user=await response.json(); if (typeof user.id!=="string") return null;
 const q=new URLSearchParams({select:"auth_user_id,expires_at,revoked_at",token_hash:`eq.${tokenHash(token)}`,auth_user_id:`eq.${user.id}`,limit:"1"});
 const stored=await privateRequest(`app_sessions?${q}`); if (!stored.ok) throw Error("Session lookup unavailable");
 const rows=await stored.json();
 if (!Array.isArray(rows) || rows.length!==1 || rows[0].revoked_at || !(Date.parse(rows[0].expires_at)>Date.now())) return null;
 const profile=await linkedProfile(user.id); if (!profile || typeof user.email!=="string") return null;
 return {token,authUserId:user.id,email:user.email,pendingEmail:typeof user.new_email==="string" ? user.new_email : undefined,profile:{...profile,email:user.email}};
}
export async function sessionProfile(request: Request): Promise<UserProfile | null> {
 return (await verifiedIdentity(request))?.profile ?? null;
}
