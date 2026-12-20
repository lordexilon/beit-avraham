import { privateSupabaseEndpoint } from "../../../lib/supabaseServer";
import { sessionProfile, sameOrigin } from "../../../lib/auth/session";
import { authorizeContentWrite } from "../../../lib/content/auth";
import { CONTENT_PROJECT, contentHeaders } from "../../../lib/content/store";
import { DEFAULT_CONTACT_NOTICE, type EnrollmentStatus } from "../../../data/courses";

export const runtime = "nodejs";

async function restEnrollments(
  target: { url: string; key: string },
  pathWithQuery: string,
  init: RequestInit & { prefer?: string } = {}
) {
  const extraHeaders: Record<string, string> = {};
  if (init.prefer) extraHeaders.Prefer = init.prefer;

  let res = await fetch(`${target.url}/rest/v1/course_enrollments${pathWithQuery}`, {
    ...init,
    headers: { ...contentHeaders(target.key, "fsca"), ...extraHeaders },
    cache: "no-store",
    signal: AbortSignal.timeout(8000)
  });
  if (res.status === 406 || res.status === 404) {
    res = await fetch(`${target.url}/rest/v1/private_course_enrollments${pathWithQuery}`, {
      ...init,
      headers: { ...contentHeaders(target.key), ...extraHeaders },
      cache: "no-store",
      signal: AbortSignal.timeout(8000)
    });
  }
  return res;
}

/**
 * GET /api/inscripciones
 * - Admin / Docente: lista todas las solicitudes/inscripciones del proyecto.
 * - Estudiante: lista únicamente sus propias inscripciones.
 */
export async function GET(request: Request) {
  const user = await sessionProfile(request);
  if (!user) return Response.json({ error: "Inicia sesión para consultar inscripciones." }, { status: 401 });
  if (user.mustChangePassword) return Response.json({ error: "Debes cambiar tu contraseña temporal en /cuenta." }, { status: 403 });

  const target = privateSupabaseEndpoint();
  if (!target) return Response.json({ items: [], fallback: true });

  const isStaff = user.role === "admin" || user.role === "docente";
  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status");

  const params = new URLSearchParams({
    select: "id,project_name,user_id,user_name,user_email,course_slug,status,requested_at,reviewed_by,reviewed_at,note",
    project_name: `eq.${CONTENT_PROJECT}`,
    order: "requested_at.desc"
  });
  if (!isStaff) {
    params.set("user_id", `eq.${user.id}`);
  }
  if (statusFilter && ["pendiente", "activo", "rechazado"].includes(statusFilter)) {
    params.set("status", `eq.${statusFilter}`);
  }

  try {
    const res = await restEnrollments(target, `?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) {
      return Response.json({ items: [], error: "La tabla de inscripciones aún no fue migrada.", detail: data }, { status: 502 });
    }
    return Response.json({ items: Array.isArray(data) ? data : [] });
  } catch {
    return Response.json({ items: [], error: "No se pudo consultar inscripciones." }, { status: 504 });
  }
}

/**
 * POST /api/inscripciones
 * El estudiante solicita inscripción a un curso -> queda en estado `pendiente`
 * hasta que un Administrador o Docente la apruebe.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Origen no autorizado." }, { status: 403 });
  const user = await sessionProfile(request);
  if (!user) return Response.json({ error: "Inicia sesión para solicitar inscripción." }, { status: 401 });
  if (user.mustChangePassword) return Response.json({ error: "Debes cambiar tu contraseña temporal en /cuenta." }, { status: 403 });

  const target = privateSupabaseEndpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const courseSlug = typeof body?.course_slug === "string" ? body.course_slug.trim() : "";
  if (!courseSlug || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(courseSlug)) {
    return Response.json({ error: "course_slug inválido." }, { status: 400 });
  }

  const record = {
    project_name: CONTENT_PROJECT,
    user_id: user.id,
    user_name: user.name,
    user_email: user.email,
    course_slug: courseSlug,
    status: "pendiente" as EnrollmentStatus,
    requested_at: new Date().toISOString()
  };

  try {
    const res = await restEnrollments(
      target,
      "?on_conflict=project_name,user_id,course_slug",
      {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=representation",
        body: JSON.stringify(record)
      }
    );
    const data = await res.json();
    if (!res.ok) {
      return Response.json({ error: "No se pudo registrar la solicitud de inscripción.", detail: data }, { status: 502 });
    }
    const saved = Array.isArray(data) ? data[0] : data;
    return Response.json({
      ok: true,
      enrollment: saved,
      notice: DEFAULT_CONTACT_NOTICE
    }, { status: 201 });
  } catch {
    return Response.json({ error: "Error de conexión al solicitar inscripción." }, { status: 504 });
  }
}

/**
 * PATCH /api/inscripciones
 * Solo Administrador o Docente puede aprobar (`activo`) o rechazar (`rechazado`) una solicitud.
 */
export async function PATCH(request: Request) {
  const auth = await authorizeContentWrite(request, "content");
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = privateSupabaseEndpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const status = typeof body?.status === "string" ? body.status.trim() : "";
  const note = typeof body?.note === "string" ? body.note.trim() : undefined;

  if (!id) return Response.json({ error: "Falta el id de la inscripción." }, { status: 400 });
  if (!["activo", "rechazado", "pendiente"].includes(status)) {
    return Response.json({ error: "status debe ser activo, rechazado o pendiente." }, { status: 400 });
  }

  try {
    const res = await restEnrollments(
      target,
      `?id=eq.${encodeURIComponent(id)}&project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}`,
      {
        method: "PATCH",
        prefer: "return=representation",
        body: JSON.stringify({
          status,
          reviewed_by: auth.user.name || auth.user.email,
          reviewed_at: new Date().toISOString(),
          ...(note !== undefined ? { note } : {})
        })
      }
    );
    const data = await res.json();
    if (!res.ok) {
      return Response.json({ error: "No se pudo actualizar la inscripción.", detail: data }, { status: 502 });
    }
    const updated = Array.isArray(data) ? data[0] : data;
    return Response.json({ ok: true, enrollment: updated });
  } catch {
    return Response.json({ error: "Error de conexión al actualizar la inscripción." }, { status: 504 });
  }
}
