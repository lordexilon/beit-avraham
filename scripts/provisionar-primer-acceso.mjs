#!/usr/bin/env node
// Provisionador de primer acceso de Beit Avraham.
// Crea las tres cuentas Auth con una contrasena temporal, las vincula a los UUID de
// perfil ya existentes y marca must_change_password para forzar el cambio en el primer
// ingreso. NO envia correos, NO modifica roles, UUID, slug ni nombre de los perfiles,
// NO imprime contrasenas ni claves, y es idempotente: si la cuenta ya existe, no la
// recrea ni le cambia la contrasena.
//
// Uso:
//   node scripts/provisionar-primer-acceso.mjs --plan
//   SCA_SUPABASE_SERVICE_ROLE_KEY=... node scripts/provisionar-primer-acceso.mjs --apply
//
// La contrasena temporal se toma de BEIT_TEMP_PASSWORD_<ROL> o de BEIT_TEMP_PASSWORD_BASE,
// que se combina con un sufijo por rol para que tres cuentas nunca compartan la misma clave.
import { readFileSync } from "node:fs";

const PROJECT = "beit-avraham";
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const plan = args.includes("--plan") || !apply;

const PERFILES = [
  { perfil: "admin-beit", uuidPerfil: "8f6a5f4a-9877-4d56-b6c4-23a45d52384d", rol: "admin", sufijo: "Admin" },
  { perfil: "docente-daniel", uuidPerfil: "b4553992-0165-4d99-b132-7257fa052d1a", rol: "docente", sufijo: "Docente" },
  { perfil: "estudiante-demo", uuidPerfil: "d05a2e29-72fe-4a78-9759-e5d9db5cf12a", rol: "estudiante", sufijo: "Estudiante" },
];

function envFile(path) {
  const salida = {};
  for (const linea of readFileSync(path, "utf8").split(/\r?\n/)) {
    const i = linea.indexOf("=");
    if (i < 1) continue;
    const clave = linea.slice(0, i).trim();
    if (!clave || clave.startsWith("#")) continue;
    salida[clave] = linea.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
  return salida;
}

const entorno = { ...envFile(".env.local"), ...envFile(".env"), ...process.env };
const url = entorno.SCA_SUPABASE_URL;
const serviceRole = entorno.SCA_SUPABASE_SERVICE_ROLE_KEY;
const claveAnon = entorno.SCA_SUPABASE_ANON_KEY;

if (!url) throw new Error("Falta SCA_SUPABASE_URL.");
if (!claveAnon) throw new Error("Falta SCA_SUPABASE_ANON_KEY.");
if (!serviceRole) throw new Error("Falta SCA_SUPABASE_SERVICE_ROLE_KEY: los perfiles de usuario son privados y solo el servidor puede leerlos y crear las cuentas Auth.");

const cabecerasAnon = { "Content-Type": "application/json", apikey: claveAnon, Authorization: `Bearer ${claveAnon}` };
const cabeceras = serviceRole
  ? { "Content-Type": "application/json", apikey: serviceRole, Authorization: `Bearer ${serviceRole}` }
  : cabecerasAnon;

async function auth(ruta, opciones = {}) {
  if (!serviceRole) throw new Error("Falta SCA_SUPABASE_SERVICE_ROLE_KEY: solo el servidor puede listar o crear cuentas Auth.");
  const respuesta = await fetch(`${url}/auth/v1/${ruta}`, { ...opciones, headers: { ...cabeceras, ...(opciones.headers || {}) } });
  const texto = await respuesta.text();
  let cuerpo = null;
  try { cuerpo = texto ? JSON.parse(texto) : null; } catch { cuerpo = texto; }
  return { status: respuesta.status, cuerpo };
}

async function rest(ruta, opciones = {}) {
  const respuesta = await fetch(`${url}/rest/v1/${ruta}`, { ...opciones, headers: { ...cabeceras, ...(opciones.headers || {}) } });
  const texto = await respuesta.text();
  let cuerpo = null;
  try { cuerpo = texto ? JSON.parse(texto) : null; } catch { cuerpo = texto; }
  return { status: respuesta.status, cuerpo };
}

async function perfilesExistentes() {
  const q = new URLSearchParams({ project_name: `eq.${PROJECT}`, kind: "eq.usuario", select: "id,payload" });
  const { status, cuerpo } = await rest(`content_items?${q}`);
  if (status !== 200) throw new Error(`No se pudieron leer los perfiles (${status}).`);
  return cuerpo;
}

async function cuentasAuth() {
  if (!serviceRole) return [];
  const { status, cuerpo } = await auth("admin/users?per_page=200");
  if (status !== 200) throw new Error(`No se pudieron listar las cuentas Auth (${status}).`);
  return Array.isArray(cuerpo?.users) ? cuerpo.users : [];
}

function contrasenaTemporal(perfil) {
  const propia = entorno[`BEIT_TEMP_PASSWORD_${perfil.rol.toUpperCase()}`];
  if (propia) return propia;
  const base = entorno.BEIT_TEMP_PASSWORD_BASE || entorno.BEIT_TEMP_PASSWORD;
  if (!base) return null;
  return `${base}.${perfil.sufijo}`;
}

function resumen(texto) {
  return texto ? `${texto.slice(0, 2)}${"*".repeat(Math.max(0, texto.length - 2))}` : "(vacia)";
}

const perfiles = await perfilesExistentes();
const porUuid = new Map(perfiles.map((p) => [p.id, p.payload]));
const cuentas = await cuentasAuth();
const porEmail = new Map(cuentas.map((u) => [String(u.email || "").toLowerCase(), u]));

const faltantes = PERFILES.filter((p) => !porUuid.has(p.uuidPerfil));
if (faltantes.length) throw new Error(`Perfiles no encontrados en ${PROJECT}: ${faltantes.map((p) => p.perfil).join(", ")}. No se modifico nada.`);

for (const p of PERFILES) {
  const payload = porUuid.get(p.uuidPerfil);
  if (payload.role !== p.rol) throw new Error(`El perfil ${p.perfil} tiene rol ${payload.role} y se esperaba ${p.rol}. No se modifico nada.`);
  if (payload.status !== "activo") throw new Error(`El perfil ${p.perfil} no esta activo. No se modifico nada.`);
}

console.log(`Plan de provisionamiento para ${PROJECT} (${PERFILES.length} perfiles verificados: UUID, rol y estado intactos).`);
for (const p of PERFILES) {
  const payload = porUuid.get(p.uuidPerfil);
  const existente = porEmail.get(String(payload.email || "").toLowerCase());
  const clave = contrasenaTemporal(p);
  const linea = existente
    ? `existe (id ${existente.id.substring(0, 8)}..., confirmado=${existente.email_confirmed_at ? "si" : "no"})`
    : "se creara con email_confirm=true (sin envio de correo)";
  console.log(` - ${p.perfil} | ${p.rol} | ${payload.email} -> ${linea}${existente ? "" : ` | clave temporal ${resumen(clave)}`}`);
}

if (plan) {
  console.log("Solo plan: nada se creo ni se modifico. Ejecute con --apply para aplicar.");
  process.exit(0);
}

for (const p of PERFILES) {
  const payload = porUuid.get(p.uuidPerfil);
  const email = String(payload.email || "").toLowerCase();
  let cuenta = porEmail.get(email);
  if (!cuenta) {
    const clave = contrasenaTemporal(p);
    if (!clave) throw new Error(`Falta BEIT_TEMP_PASSWORD para ${p.perfil}. No se modifico nada.`);
    if (clave.length < 12) throw new Error(`La contrasena temporal de ${p.perfil} debe tener al menos 12 caracteres.`);
    const { status, cuerpo } = await auth("admin/users", {
      method: "POST",
      body: JSON.stringify({ email: payload.email, password: clave, email_confirm: true, user_metadata: { role: p.rol } }),
    });
    if (status !== 200) throw new Error(`No se pudo crear la cuenta de ${p.perfil} (${status}).`);
    cuenta = cuerpo;
    console.log(`Cuenta creada para ${p.perfil} (id ${cuenta.id.substring(0, 8)}...). No se envio ningun correo.`);
  } else {
    console.log(`Cuenta ya existente para ${p.perfil} (id ${cuenta.id.substring(0, 8)}...): no se recreo ni se cambio su contrasena.`);
  }
  const vinculo = await rest(`user_identities?auth_user_id=eq.${encodeURIComponent(cuenta.id)}&select=auth_user_id,content_item_id,must_change_password`);
  if (vinculo.status !== 200) throw new Error(`No se pudo leer el vinculo de ${p.perfil} (${vinculo.status}): ${JSON.stringify(vinculo.cuerpo)}`);
  if (Array.isArray(vinculo.cuerpo) && vinculo.cuerpo.length === 1 && vinculo.cuerpo[0].content_item_id === p.uuidPerfil) {
    console.log(`Vinculo existente para ${p.perfil}: conservado.`);
  } else if (Array.isArray(vinculo.cuerpo) && vinculo.cuerpo.length === 0) {
    const insercion = await rest("user_identities", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ auth_user_id: cuenta.id, content_item_id: p.uuidPerfil, must_change_password: true }),
    });
    if (insercion.status !== 201 && insercion.status !== 200) throw new Error(`No se pudo vincular ${p.perfil} (${insercion.status}).`);
    console.log(`Vinculo creado para ${p.perfil} con must_change_password=true.`);
  } else {
    throw new Error(`El vinculo de ${p.perfil} apunta a otro perfil o esta duplicado. No se modifico nada mas.`);
  }
}

const verificacion = await perfilesExistentes();
const iguales = JSON.stringify(verificacion.map((p) => [p.id, p.payload.role, p.payload.name, p.payload.slug]).sort()) === JSON.stringify(perfiles.map((p) => [p.id, p.payload.role, p.payload.name, p.payload.slug]).sort());
console.log(iguales ? "Verificacion final: los tres perfiles conservan UUID, rol, nombre y slug." : "ATENCION: los perfiles cambiaron; revisa manualmente.");
console.log("Cuentas preparadas para el primer ingreso. Las contrasenas temporales no se imprimen: entreguelas por un canal privado.");
