import { privateSupabaseEndpoint } from "../../../lib/supabaseServer";
import { authorizeContentWrite } from "../../../lib/content/auth";
import { CONTENT_PROJECT, contentHeaders } from "../../../lib/content/store";
import { generateEmbedding } from "../../../lib/halajicRetrieval";

export const runtime = "nodejs";

/**
 * ABM del corpus RAG (tabla fsca.knowledge_base).
 *
 * Permite listar, agregar, editar y eliminar documentos o fragmentos del
 * corpus halájico y cabalístico utilizado por la Javrutá.
 * Al crear o editar un documento, genera automáticamente el vector embedding
 * de 768 dimensiones para indexación vectorial HNSW.
 */

const endpoint = privateSupabaseEndpoint;

function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function GET(request: Request) {
 const auth = await authorizeContentWrite(request, "knowledge");
 if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const target = endpoint();
  if (!target) return Response.json({ items: [], fallback: true, notice: "Matrix sin configurar." });

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim().toLowerCase();

  const query = new URLSearchParams({
    select: "id,project_name,source_file,content,created_at,embedding",
    project_name: `eq.${CONTENT_PROJECT}`,
    order: "source_file.asc"
  });

  try {
    let response = await fetch(`${target.url}/rest/v1/knowledge_base?${query.toString()}`, {
      headers: contentHeaders(target.key, "fsca"),
      cache: "no-store",
      signal: AbortSignal.timeout(5000)
    });
    if (response.status === 406 || response.status === 404) {
      response = await fetch(`${target.url}/rest/v1/knowledge_base?${query.toString()}`, {
        headers: contentHeaders(target.key),
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
      });
    }
    const data = await response.json();
    if (!response.ok) return Response.json({ items: [], fallback: true, notice: "Corpus RAG aún no inicializado en base de datos." });

    let items = Array.isArray(data) ? data : [];
    if (search) {
      items = items.filter(
        (doc: { source_file?: string; content?: string }) =>
          (doc.source_file && doc.source_file.toLowerCase().includes(search)) ||
          (doc.content && doc.content.toLowerCase().includes(search))
      );
    }

    // Proyectar resultado omitiendo el vector largo de 768 floats para aligerar la respuesta JSON
    const sanitized = items.map((doc: { id: number; project_name: string; source_file: string; content: string; created_at: string; embedding: unknown }) => ({
      id: doc.id,
      project_name: doc.project_name,
      source_file: doc.source_file,
      content: doc.content,
      created_at: doc.created_at,
      has_embedding: Boolean(doc.embedding),
      embedding_dim: Array.isArray(doc.embedding) ? doc.embedding.length : 768
    }));

    return Response.json({ items: sanitized });
  } catch {
    return Response.json({ items: [], fallback: true, notice: "Matrix no respondió al consultar el corpus." });
  }
}

export async function POST(request: Request) {
  const auth = await authorizeContentWrite(request, "knowledge");
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = endpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  // 1. Manejar multipart/form-data
  const formData = await request.formData().catch(() => null);
  if (!formData) return Response.json({ error: "Cuerpo de solicitud inválido (multipart/form-data requerido)." }, { status: 400 });

  // 2. Obtener el archivo PDF
  const pdfFile = formData.get("file");
  if (!pdfFile || typeof pdfFile !== 'object' || !('arrayBuffer' in pdfFile)) return Response.json({ error: "Archivo PDF no proporcionado." }, { status: 400 });

  // 3. Convertir a Buffer
  const buffer = Buffer.from(await pdfFile.arrayBuffer());
  
  // 4. Extraer texto (import dinámico para no romper GET en Vercel Serverless)
  let content = "";
  let parser: { getText: () => Promise<{ text?: string }>; destroy: () => Promise<void> } | null = null;
  try {
    const { PDFParse } = await import("pdf-parse");
    parser = new PDFParse({ data: buffer });
    const data = await parser.getText();
    content = data.text ?? "";
  } catch (e: unknown) {
    const detail = e instanceof Error ? e.message : "Error desconocido";
    return Response.json({ error: "Error al parsear el PDF.", detail }, { status: 500 });
  } finally {
    if (parser) await parser.destroy().catch(() => {});
  }
  
  // 5. Obtener nombre de archivo
  const sourceFile = (formData.get("source_file") as string) || "documento_sin_nombre.pdf";

  // 6. Validaciones de texto
  if (!text(sourceFile)) return Response.json({ error: "El nombre de la fuente (source_file) es obligatorio." }, { status: 400 });
  if (!text(content) || content.trim().length < 10) {
    return Response.json({ error: "El contenido extraído del PDF debe tener al menos 10 caracteres." }, { status: 400 });
  }

  // 7. Generación de vector determinista de 768 dimensiones
  const embedding = generateEmbedding(content.trim());

  const record = {
    project_name: CONTENT_PROJECT,
    source_file: sourceFile.trim(),
    content: content.trim(),
    embedding
  };

  try {
    let response = await fetch(`${target.url}/rest/v1/knowledge_base`, {
      method: "POST",
      headers: {
        ...contentHeaders(target.key, "fsca"),
        Prefer: "return=representation"
      },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(6000)
    });
    if (response.status === 406 || response.status === 404) {
      response = await fetch(`${target.url}/rest/v1/knowledge_base`, {
        method: "POST",
        headers: {
          ...contentHeaders(target.key, "fsca"),
          Prefer: "return=representation"
        },
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(6000)
      });
    }

    const data = await response.json();
    if (!response.ok) return Response.json({ error: "No se pudo insertar en knowledge_base.", detail: data }, { status: 502 });

    const inserted = Array.isArray(data) ? data[0] : data;
    return Response.json({
      item: {
        id: inserted.id,
        project_name: inserted.project_name,
        source_file: inserted.source_file,
        content: inserted.content,
        created_at: inserted.created_at,
        has_embedding: true,
        embedding_dim: 768
      }
    }, { status: 201 });
  } catch {
    return Response.json({ error: "Matrix no respondió al crear el documento RAG." }, { status: 504 });
  }
}

export async function PUT(request: Request) {
  const auth = await authorizeContentWrite(request, "knowledge");
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = endpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const { id, source_file, content } = (body ?? {}) as { id?: unknown; source_file?: unknown; content?: unknown };
  if (id === undefined || id === null) return Response.json({ error: "Falta el id numérico del documento." }, { status: 400 });
  if (!text(source_file)) return Response.json({ error: "El nombre de la fuente es obligatorio." }, { status: 400 });
  if (!text(content) || content.trim().length < 10) {
    return Response.json({ error: "El contenido debe tener al menos 10 caracteres." }, { status: 400 });
  }

  const embedding = generateEmbedding(content.trim());

  try {
    let response = await fetch(
      `${target.url}/rest/v1/knowledge_base?id=eq.${encodeURIComponent(String(id))}&project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}`,
      {
        method: "PATCH",
        headers: {
          ...contentHeaders(target.key, "fsca"),
          Prefer: "return=representation"
        },
        body: JSON.stringify({
          source_file: source_file.trim(),
          content: content.trim(),
          embedding
        }),
        signal: AbortSignal.timeout(6000)
      }
    );
    if (response.status === 406 || response.status === 404) {
      response = await fetch(
        `${target.url}/rest/v1/knowledge_base?id=eq.${encodeURIComponent(String(id))}&project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}`,
        {
          method: "PATCH",
          headers: {
            ...contentHeaders(target.key),
            Prefer: "return=representation"
          },
          body: JSON.stringify({
            source_file: source_file.trim(),
            content: content.trim(),
            embedding
          }),
          signal: AbortSignal.timeout(6000)
        }
      );
    }

    const data = await response.json();
    if (!response.ok) return Response.json({ error: "No se pudo actualizar.", detail: data }, { status: 502 });

    const updated = Array.isArray(data) ? data[0] : data;
    return Response.json({
      item: {
        id: updated.id,
        source_file: updated.source_file,
        content: updated.content,
        created_at: updated.created_at,
        has_embedding: true,
        embedding_dim: 768
      }
    });
  } catch {
    return Response.json({ error: "Matrix no respondió al actualizar." }, { status: 504 });
  }
}

export async function DELETE(request: Request) {
  const auth = await authorizeContentWrite(request, "knowledge");
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = endpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  const { searchParams } = new URL(request.url);
  let id = searchParams.get("id");
  if (!id) {
    const body = await request.json().catch(() => null);
    if (body?.id) id = String(body.id);
  }

  if (!id) return Response.json({ error: "Falta el id a eliminar." }, { status: 400 });

  try {
    let response = await fetch(
      `${target.url}/rest/v1/knowledge_base?id=eq.${encodeURIComponent(id)}&project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}`,
      {
        method: "DELETE",
        headers: contentHeaders(target.key, "fsca"),
        signal: AbortSignal.timeout(5000)
      }
    );
    if (response.status === 406 || response.status === 404) {
      response = await fetch(
        `${target.url}/rest/v1/knowledge_base?id=eq.${encodeURIComponent(id)}&project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}`,
        {
          method: "DELETE",
          headers: contentHeaders(target.key),
          signal: AbortSignal.timeout(5000)
        }
      );
    }

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      return Response.json({ error: "No se pudo eliminar el documento.", detail: data }, { status: 502 });
    }

    return Response.json({ ok: true, deletedId: id });
  } catch {
    return Response.json({ error: "Matrix no respondió al eliminar." }, { status: 504 });
  }
}

