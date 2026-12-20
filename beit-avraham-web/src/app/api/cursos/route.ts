import { privateSupabaseEndpoint } from "../../../lib/supabaseServer";
import { authorizeContentWrite } from "../../../lib/content/auth";
import { CONTENT_PROJECT, contentHeaders } from "../../../lib/content/store";
import { COURSES_CATALOG, type Course } from "../../../data/courses";

export const runtime = "nodejs";

function text(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

export async function GET() {
  const target = privateSupabaseEndpoint();
  if (!target) {
    return Response.json({ items: COURSES_CATALOG, fallback: true });
  }

  try {
    const q = new URLSearchParams({
      select: "slug,payload",
      project_name: `eq.${CONTENT_PROJECT}`,
      kind: "eq.curso",
      order: "slug.asc"
    });
    let res = await fetch(`${target.url}/rest/v1/content_items?${q.toString()}`, {
      headers: contentHeaders(target.key, "fsca"),
      cache: "no-store",
      signal: AbortSignal.timeout(6000)
    });
    if (res.status === 406 || res.status === 404) {
      res = await fetch(`${target.url}/rest/v1/content_items?${q.toString()}`, {
        headers: contentHeaders(target.key),
        cache: "no-store",
        signal: AbortSignal.timeout(6000)
      });
    }
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const items: Course[] = rows
          .map((r: { slug: string; payload?: Partial<Course> }) => ({
            id: r.payload?.id || r.slug,
            title: r.payload?.title || r.slug,
            description: r.payload?.description || "",
            teacher: r.payload?.teacher || "Moré Julio Valdez",
            level: r.payload?.level || "General",
            durationLabel: r.payload?.durationLabel || `${(r.payload?.shiurIds ?? []).length} clases`,
            shiurIds: Array.isArray(r.payload?.shiurIds) ? r.payload.shiurIds : [],
            requiresEnrollment: r.payload?.requiresEnrollment !== false,
            enabled: r.payload?.enabled !== false,
            contactInfo: r.payload?.contactInfo || "admin@beitavraham.org"
          }));
        return Response.json({ items, fallback: false });
      }
    }
  } catch {
    // Fallback al catálogo compilado de cursos
  }

  return Response.json({ items: COURSES_CATALOG, fallback: true });
}

export async function POST(request: Request) {
  const auth = await authorizeContentWrite(request, "content");
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = privateSupabaseEndpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }
  const c = body as Partial<Course>;
  if (!text(c.id) || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(c.id.trim())) {
    return Response.json({ error: "El id del curso debe ser un slug en minúsculas y guiones." }, { status: 400 });
  }
  if (!text(c.title)) {
    return Response.json({ error: "El título del curso es obligatorio." }, { status: 400 });
  }
  const shiurIds = Array.isArray(c.shiurIds) ? c.shiurIds.filter(s => typeof s === "string" && s.trim()) : [];
  const payload: Course = {
    id: c.id.trim(),
    title: c.title.trim(),
    description: typeof c.description === "string" ? c.description.trim() : "",
    teacher: text(c.teacher) ? c.teacher.trim() : "Moré Julio Valdez",
    level: text(c.level) ? c.level.trim() : "General",
    durationLabel: text(c.durationLabel) ? c.durationLabel.trim() : `${shiurIds.length} clases`,
    shiurIds,
    requiresEnrollment: c.requiresEnrollment !== false,
    enabled: c.enabled !== false,
    contactInfo: text(c.contactInfo) ? c.contactInfo.trim() : "admin@beitavraham.org"
  };

  try {
    let res = await fetch(`${target.url}/rest/v1/content_items?on_conflict=project_name,kind,slug`, {
      method: "POST",
      headers: { ...contentHeaders(target.key, "fsca"), Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        project_name: CONTENT_PROJECT,
        kind: "curso",
        slug: payload.id,
        payload
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (res.status === 406 || res.status === 404) {
      res = await fetch(`${target.url}/rest/v1/content_items?on_conflict=project_name,kind,slug`, {
        method: "POST",
        headers: { ...contentHeaders(target.key), Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify({
          project_name: CONTENT_PROJECT,
          kind: "curso",
          slug: payload.id,
          payload
        }),
        signal: AbortSignal.timeout(8000)
      });
    }
    const data = await res.json();
    if (!res.ok) return Response.json({ error: "No se pudo guardar el curso.", detail: data }, { status: 502 });
    return Response.json({ ok: true, item: payload }, { status: 201 });
  } catch {
    return Response.json({ error: "Error de conexión al guardar el curso." }, { status: 504 });
  }
}
