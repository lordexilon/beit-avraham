"use client";

import { useEffect, useState } from "react";

export default function ActivateAccountPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = fragment.get("access_token");
    // Remove credentials from the address bar immediately. Do not persist tokens in browser storage.
    window.history.replaceState(null, "", window.location.pathname);
    if (accessToken && accessToken.length <= 3800) setToken(accessToken);
    else setError("Abre el enlace de invitación que recibiste por correo. Si venció, solicita uno nuevo a la administración.");
  }, []);
  async function activate(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirmation) { setError("Las contraseñas no coinciden."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/activate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessToken: token, password }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "No se pudo completar la activación.");
      setToken(""); setPassword(""); setConfirmation(""); setDone(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "No se pudo completar la activación."); }
    finally { setBusy(false); }
  }
  return (
    <main style={{ maxWidth: "480px", margin: "8vh auto", padding: "28px", border: "1px solid #c2b89d", borderRadius: "12px", background: "#fffefa", color: "#183e30" }}>
      <p lang="he" dir="rtl" style={{ fontSize: "30px" }}>בית אברהם</p>
      <h1>{done ? "Tu contraseña está lista" : "Activa tu cuenta"}</h1>
      {done ? <><p>Ya puedes ingresar con tu correo y la contraseña que elegiste.</p><a className="primary-button" href="/">Ir a Beit Avraham</a></> : <>
        <p>Elige una contraseña personal de al menos 12 caracteres. No la compartas.</p>
        <form onSubmit={activate} style={{ display: "grid", gap: "14px" }}>
          <label htmlFor="new-password">Nueva contraseña</label>
          <input id="new-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={event=>setPassword(event.target.value)} disabled={!token || busy} />
          <label htmlFor="confirm-password">Repetir contraseña</label>
          <input id="confirm-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={event=>setConfirmation(event.target.value)} disabled={!token || busy} />
          <button className="primary-button" type="submit" disabled={!token || busy}>{busy ? "Guardando…" : "Guardar mi contraseña"}</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </>}
    </main>
  );
}
