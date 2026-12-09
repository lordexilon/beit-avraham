"use client";
import {useEffect,useState} from "react";
import type {UserProfile} from "../../lib/content/store";

export default function AccountPage() {
 const [user,setUser]=useState<UserProfile|null>(null),[loaded,setLoaded]=useState(false);
 const [currentPassword,setCurrentPassword]=useState(""),[password,setPassword]=useState(""),[confirmation,setConfirmation]=useState(""),[email,setEmail]=useState("");
 const [message,setMessage]=useState(""),[busy,setBusy]=useState(false),[signInRequired,setSignInRequired]=useState(false);
 useEffect(()=>{let active=true;void fetch("/api/auth/account",{cache:"no-store"}).then(async r=>r.ok?(await r.json()).user:null).then(value=>{if(active){setUser(value);setLoaded(true);}}).catch(()=>{if(active)setLoaded(true);});return()=>{active=false;};},[]);
 async function submit(event:React.FormEvent,action:"password"|"email") {
  event.preventDefault();if(busy)return;
  if(action==="password"&&password!==confirmation){setMessage("Las contraseñas no coinciden.");return;}
  setBusy(true);setMessage("");
  try {
   const r=await fetch("/api/auth/account",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,currentPassword,...(action==="password"?{password}:{email})})});
   const data=await r.json();if(!r.ok)throw Error(data.error||"No se pudo guardar.");
   setCurrentPassword("");setPassword("");setConfirmation("");
   if(data.signInRequired){setSignInRequired(true);setUser(null);setMessage("Contraseña actualizada. Vuelve a ingresar con tu contraseña nueva.");}
   else setMessage("Revisa el correo de confirmación. El cambio no se completa hasta verificar la dirección.");
  }catch(error){setMessage(error instanceof Error?error.message:"No se pudo guardar.");}finally{setBusy(false);}
 }
 const inputStyle={padding:"10px",fontSize:"16px",width:"100%"};
 return <main style={{maxWidth:"560px",margin:"5vh auto",padding:"24px",background:"#fffefa",borderRadius:"12px"}}>
  <h1>Mi cuenta</h1>
  {!loaded?<p>Consultando sesión…</p>:!user?<p>{signInRequired?"Ya puedes usar tu contraseña nueva.":"Inicia sesión para administrar tu cuenta."}</p>:<>
   <p>{user.name} · {user.email}</p>
   {user.mustChangePassword&&<p role="status">Tu contraseña es temporal. Cámbiala para habilitar las funciones de tu rol.</p>}
   <label htmlFor="current-password">Contraseña actual</label>
   <input style={inputStyle} id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} disabled={busy}/>
   <form onSubmit={e=>submit(e,"password")} style={{display:"grid",gap:"12px",marginTop:"20px"}}>
    <h2>Cambiar contraseña</h2>
    <label htmlFor="account-password">Nueva contraseña</label>
    <input style={inputStyle} id="account-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/>
    <label htmlFor="account-confirmation">Repetir contraseña</label>
    <input style={inputStyle} id="account-confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy}/>
    <button className="primary-button" disabled={busy||!currentPassword}>Guardar contraseña</button>
   </form>
   {!user.mustChangePassword&&<form onSubmit={e=>submit(e,"email")} style={{display:"grid",gap:"12px",marginTop:"24px"}}>
    <h2>Cambiar correo</h2><p>La nueva dirección debe verificarse para completar el cambio.</p>
    <label htmlFor="account-email">Nuevo correo</label>
    <input style={inputStyle} id="account-email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/>
    <button className="primary-button" disabled={busy||!currentPassword}>Enviar confirmación</button>
   </form>}
  </>}
  {message&&<p role="status">{message}</p>}
  <p><a href="/">Volver a Beit Avraham</a></p>
 </main>;
}
