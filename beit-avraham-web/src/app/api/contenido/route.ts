import { privateSupabaseEndpoint } from "../../../lib/supabaseServer";
import { authorizeContentWrite, permits, type Permission } from "../../../lib/content/auth";
import { CONTENT_PROJECT, contentHeaders, type ContentItem } from "../../../lib/content/store";
import { validatePayload } from "../../../lib/content/validate";
import { SHIURIM_CATALOG } from "../../../data/shiurim";
import { HALAJIC_SOURCES_CATALOG } from "../../../data/sources";
import { PODCAST_SERIES } from "../../../data/podcast";
import { DEFAULT_LANDING_SETTINGS } from "../../../components/LandingPage";

/**
 * ABM del contenido editorial (shiurim y fuentes).
 *
 * Escritura protegida por sesión verificada y permisos por rol en el servidor.
 *
 * Si Matrix no está configurado, la tabla aún no existe o devuelve error,
 * se retorna de inmediato el catálogo compilado en src/data/*.ts para que la
 * interfaz administrativa nunca quede rota ni en 0.
 * Una consulta sin filtro también ofrece el seed cuando la base está vacía;
 * con kind explícito se respeta una colección vacía como resultado válido.
 */

function getFallbackContentItems(): ContentItem[] {
  const now = new Date().toISOString();
  return [
    ...SHIURIM_CATALOG.map((s, idx) => ({
      id: s.id,
      kind: "shiur" as const,
      slug: s.id,
      payload: s,
      created_at: new Date(Date.now() - (idx + 1) * 86400000).toISOString(),
      updated_at: now
    })),
    ...HALAJIC_SOURCES_CATALOG.map((f, idx) => ({
      id: f.id,
      kind: "fuente" as const,
      slug: f.id,
      payload: f,
      created_at: new Date(Date.now() - (idx + 1) * 86400000).toISOString(),
      updated_at: now
    })),
    ...(PODCAST_SERIES[0]?.episodes ?? []).map((p, idx) => ({
      id: p.id,
      kind: "podcast" as const,
      slug: p.id,
      payload: p,
      created_at: new Date(Date.now() - (idx + 1) * 86400000).toISOString(),
      updated_at: now
    })),
    {
      id: "settings",
      kind: "landing" as const,
      slug: "settings",
      payload: DEFAULT_LANDING_SETTINGS,
      created_at: now,
      updated_at: now
    }
  ];
}

const endpoint = privateSupabaseEndpoint;
function publicEndpoint() {
 const url = process.env.SCA_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key = process.env.SCA_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 return url && key ? { url: (url.endsWith("/") ? url.slice(0, -1) : url), key } : null;
}

function authorize(request: Request, permission: Permission = "content") {
 return authorizeContentWrite(request, permission);
}
function kindPermission(kind: string): Permission {
 return kind === "usuario" ? "users" : kind === "landing" ? "landing" : "content";
}
async function storedKind(id: string): Promise<string | null> {
 const target = endpoint(); if (!target) throw Error("Private connection unavailable");
 const query = new URLSearchParams({select:"kind",id: "eq." + id,project_name:"eq." + CONTENT_PROJECT,limit:"1"});
 let response = await fetch(target.url + "/rest/v1/content_items?" + query,{headers:contentHeaders(target.key,"fsca"),cache:"no-store"});
 if ([404,406].includes(response.status)) response = await fetch(target.url + "/rest/v1/content_items?" + query,{headers:contentHeaders(target.key),cache:"no-store"});
 if (!response.ok) throw Error("Row lookup unavailable");
 const rows = await response.json(); return Array.isArray(rows) && rows.length === 1 ? rows[0].kind : null;
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== null && !["shiur", "fuente", "podcast", "usuario", "landing"].includes(kind)) {
    return Response.json({ error: "kind debe ser shiur, fuente, podcast, usuario o landing." }, { status: 400 });
  }
  const auth = await authorize(request, kind === "usuario" ? "users" : "content");
  if (kind === "usuario" && !auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (kind === "usuario" && !endpoint()) return Response.json({ error: "Conexión privada no configurada." }, { status: 503 });
  // Aplicar la misma selección al resultado remoto y a todas las rutas de respaldo.
  const selectItems = (items: ContentItem[]) => items.filter(item =>
    (kind === null || item.kind === kind) && (item.kind !== "usuario" || (kind === "usuario" && auth.ok))
  );
  const target = kind === "usuario" ? endpoint() : publicEndpoint();
  if (!target) {
    const rawItems = getFallbackContentItems();
    const items = selectItems(rawItems);
    return Response.json({
      items,
      fallback: true,
      notice: "Matrix sin configurar; usando catálogo compilado base."
    });
  }

  const query = new URLSearchParams({
    select: "id,kind,slug,payload,created_at,updated_at",
    project_name: `eq.${CONTENT_PROJECT}`,
    order: "kind.asc,slug.asc"
  });
  if (kind !== null) query.set("kind", `eq.${kind}`);

  try {
    let response = await fetch(`${target.url}/rest/v1/content_items?${query.toString()}`, {
      headers: contentHeaders(target.key, "fsca"),
      cache: "no-store",
      signal: AbortSignal.timeout(5000)
    });
    if (response.status === 406 || response.status === 404) {
      response = await fetch(`${target.url}/rest/v1/content_items?${query.toString()}`, {
        headers: contentHeaders(target.key),
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
      });
    }
    const data = await response.json();
    if (!response.ok) {
      const rawItems = getFallbackContentItems();
      const items = selectItems(rawItems);
      return Response.json({
        items,
        fallback: true,
        notice: "Tabla de contenido no encontrada en Supabase; usando catálogo compilado base."
      });
    }
    if (Array.isArray(data) && data.length === 0 && kind === null) {
      const rawItems = getFallbackContentItems();
      const items = selectItems(rawItems);
      return Response.json({
        items,
        fallback: true,
        unseeded: true,
        notice: "Base de datos vacía; mostrando catálogo compilado base listo para sembrar."
      });
    }
    if (!Array.isArray(data)) throw new Error("Respuesta de contenido inválida.");
    const safeData = selectItems(data);
    return Response.json({ items: safeData });
  } catch {
    const rawItems = getFallbackContentItems();
    const items = selectItems(rawItems);
    return Response.json({
      items,
      fallback: true,
      notice: "Matrix no respondió a tiempo; usando catálogo compilado base."
    });
  }
}

export async function POST(request: Request) {
  const auth = await authorize(request);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = endpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Cuerpo inválido." }, { status: 400 });

  const { kind, payload } = body as { kind?: string; payload?: unknown };
  if (!permits(auth.user, kindPermission(String(kind)))) return Response.json({ error: "No tienes permiso para este contenido." }, { status: 403 });
  const problem = validatePayload(String(kind), payload);
  if (problem) return Response.json({ error: problem }, { status: 400 });

  const slug = (payload as { id: string }).id;
  const record = { project_name: CONTENT_PROJECT, kind, slug, payload };

  try {
    let response = await fetch(`${target.url}/rest/v1/content_items?on_conflict=project_name,kind,slug`, {
      method: "POST",
      headers: { ...contentHeaders(target.key, "fsca"), Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(5000)
    });
    if (response.status === 406 || response.status === 404) {
      response = await fetch(`${target.url}/rest/v1/content_items?on_conflict=project_name,kind,slug`, {
        method: "POST",
        headers: { ...contentHeaders(target.key), Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(5000)
      });
    }
    const data = await response.json();
    if (!response.ok) return Response.json({ error: "No se pudo guardar.", detail: data }, { status: 502 });
    return Response.json({ item: Array.isArray(data) ? data[0] : data }, { status: 201 });
  } catch {
    return Response.json({ error: "Matrix no respondió; no se guardó nada." }, { status: 504 });
  }
}

export async function PUT(request: Request) {
  const auth = await authorize(request);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = endpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const { id, kind, payload } = (body ?? {}) as { id?: string; kind?: string; payload?: unknown };
  if (!text(id)) return Response.json({ error: "Falta el id de la fila." }, { status: 400 });

  let actualKind: string | null;
  try { actualKind = await storedKind(id); } catch { return Response.json({error:"No se pudo verificar el contenido."},{status:503}); }
  if (!actualKind) return Response.json({error:"Contenido no encontrado."},{status:404});
  if (kind !== actualKind) return Response.json({error:"El tipo de contenido no coincide."},{status:400});
  if (!permits(auth.user, kindPermission(actualKind))) return Response.json({error:"No tienes permiso para este contenido."},{status:403});
  const problem = validatePayload(String(kind), payload);
  if (problem) return Response.json({ error: problem }, { status: 400 });

  try {
    let response = await fetch(`${target.url}/rest/v1/content_items?project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}&id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { ...contentHeaders(target.key, "fsca"), Prefer: "return=representation" },
      body: JSON.stringify({ payload, slug: (payload as { id: string }).id }),
      signal: AbortSignal.timeout(5000)
    });
    if (response.status === 406 || response.status === 404) {
      response = await fetch(`${target.url}/rest/v1/content_items?project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}&id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { ...contentHeaders(target.key), Prefer: "return=representation" },
        body: JSON.stringify({ payload, slug: (payload as { id: string }).id }),
        signal: AbortSignal.timeout(5000)
      });
    }
    const data = await response.json();
    if (!response.ok) return Response.json({ error: "No se pudo actualizar.", detail: data }, { status: 502 });
    if (Array.isArray(data) && data.length === 0) {
      return Response.json({ error: "No existe una fila con ese id." }, { status: 404 });
    }
    return Response.json({ item: Array.isArray(data) ? data[0] : data });
  } catch {
    return Response.json({ error: "Matrix no respondió; no se actualizó nada." }, { status: 504 });
  }
}

export async function DELETE(request: Request) {
  const auth = await authorize(request);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = endpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const id = new URL(request.url).searchParams.get("id");
  if (!text(id)) return Response.json({ error: "Falta el parámetro id." }, { status: 400 });

  try {
    const actualKind = await storedKind(id);
    if (!actualKind) return Response.json({error:"Contenido no encontrado."},{status:404});
    if (!permits(auth.user, kindPermission(actualKind))) return Response.json({error:"No tienes permiso para este contenido."},{status:403});
    let response = await fetch(`${target.url}/rest/v1/content_items?project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}&id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { ...contentHeaders(target.key, "fsca"), Prefer: "return=representation" },
      signal: AbortSignal.timeout(5000)
    });
    if (response.status === 406 || response.status === 404) {
      response = await fetch(`${target.url}/rest/v1/content_items?project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}&id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { ...contentHeaders(target.key), Prefer: "return=representation" },
        signal: AbortSignal.timeout(5000)
      });
    }
    const data = await response.json();
    if (!response.ok) return Response.json({ error: "No se pudo borrar.", detail: data }, { status: 502 });
    if (Array.isArray(data) && data.length === 0) {
      return Response.json({ error: "No existe una fila con ese id." }, { status: 404 });
    }
    return Response.json({ deleted: Array.isArray(data) ? data.length : 1 });
  } catch {
    return Response.json({ error: "Matrix no respondió; no se borró nada." }, { status: 504 });
  }
}
