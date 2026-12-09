import { authHeaders, authRequest, cookie, linkedProfile, privateRequest, sameOrigin, tokenHash } from "../../../../lib/auth/session";

/** Accept only a Supabase-verified invitation session, never a role/email supplied by the browser. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Origen no autorizado." }, { status: 403, headers: authHeaders });
  const body = await request.json().catch(() => null);
  if (typeof body?.accessToken !== "string" || body.accessToken.length < 20 || body.accessToken.length > 3800 || typeof body.password !== "string" || body.password.length < 12 || body.password.length > 128) {
    return Response.json({ error: "Usa el enlace de activación y una contraseña de 12 a 128 caracteres." }, { status: 400, headers: authHeaders });
  }
  try {
    const verified = await authRequest("user", body.accessToken);
    if ([401,403].includes(verified.status)) return Response.json({ error: "El enlace venció o no es válido. Solicita una nueva invitación." }, { status: 401, headers: authHeaders });
    if (!verified.ok) throw Error("Auth unavailable");
    const identity = await verified.json();
    if (typeof identity.id !== "string" || !(await linkedProfile(identity.id))) return Response.json({ error: "Tu perfil aún no está habilitado. Contacta a la administración y vuelve a intentarlo." }, { status: 403, headers: authHeaders });
    const hash = tokenHash(body.accessToken);
    // Reserve the hash as a revoked session: one activation per token, with no application access.
    const claimed = await privateRequest("app_sessions", { method: "POST", body: JSON.stringify({ token_hash: hash, auth_user_id: identity.id, expires_at: new Date(Date.now() + 3600000).toISOString(), revoked_at: new Date().toISOString() }) });
    if (claimed.status === 409) return Response.json({ error: "Este enlace ya se utilizó. Inicia sesión o solicita una nueva invitación." }, { status: 410, headers: authHeaders });
    if (!claimed.ok) throw Error("Activation registration unavailable");
    const changed = await authRequest("user", body.accessToken, { method: "PUT", body: JSON.stringify({ password: body.password }) });
    if (!changed.ok) {
      await privateRequest(`app_sessions?token_hash=eq.${hash}`, { method: "DELETE" });
      return Response.json({ error: "No se pudo establecer la contraseña. Usa una contraseña diferente y vuelve a intentarlo." }, { status: changed.status >= 500 ? 503 : 400, headers: authHeaders });
    }
    const revoked = await privateRequest(`app_sessions?auth_user_id=eq.${encodeURIComponent(identity.id)}`, { method: "PATCH", body: JSON.stringify({ revoked_at: new Date().toISOString() }) });
    if (!revoked.ok) throw Error("Session revocation unavailable");
    // La invitacion ya deja una contrasena elegida por el usuario: no queda un primer cambio pendiente.
    const flag = await privateRequest(`user_identities?auth_user_id=eq.${encodeURIComponent(identity.id)}`, { method: "PATCH", body: JSON.stringify({ must_change_password: false }) });
    if (!flag.ok) throw Error("First access update unavailable");
    await authRequest("logout?scope=global", body.accessToken, { method: "POST" });
    return Response.json({ ok: true }, { headers: { ...authHeaders, "Set-Cookie": cookie("",0) } });
  } catch { return Response.json({ error: "La activación no está disponible. Inténtalo de nuevo o contacta a la administración." }, { status: 503, headers: authHeaders }); }
}
