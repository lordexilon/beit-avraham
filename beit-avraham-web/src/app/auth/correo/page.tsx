"use client";
import {useEffect} from "react";
export default function ConfirmEmailPage(){
 useEffect(()=>{window.history.replaceState(null,"",window.location.pathname);},[]);
 return <main style={{maxWidth:"500px",margin:"8vh auto",padding:"24px"}}><h1>Confirmación de correo</h1><p>Si Supabase confirmó el enlace, vuelve a ingresar con el correo actualizado. Si todavía aparece el anterior, completa las confirmaciones pendientes.</p><a href="/">Ir al inicio</a></main>;
}
