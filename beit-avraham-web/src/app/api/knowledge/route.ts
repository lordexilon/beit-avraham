import { privateSupabaseEndpoint } from "../../../lib/supabaseServer";
import { authorizeContentWrite } from "../../../lib/content/auth";
import { CONTENT_PROJECT, contentHeaders } from "../../../lib/content/store";
import { generateSemanticEmbedding } from "../../../lib/halajicRetrieval";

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

  const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB (límite seguro bajo 4.5 MB de Vercel Serverless)
  const MAX_BATCH_ITEMS = 50;
  const contentType = request.headers.get("content-type") ?? "";
  let incomingItems: Array<{ source_file: string; content: string }> = [];

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData().catch(() => null);
    if (!formData) return Response.json({ error: "Cuerpo de solicitud inválido (multipart/form-data requerido)." }, { status: 400 });

    const pdfFile = formData.get("file");
    if (!pdfFile || typeof pdfFile !== "object" || !("arrayBuffer" in pdfFile)) {
      return Response.json({ error: "Archivo PDF no proporcionado." }, { status: 400 });
    }
    if ("size" in pdfFile && typeof pdfFile.size === "number" && pdfFile.size > MAX_PDF_BYTES) {
      return Response.json({ error: "El PDF supera el límite máximo permitido de 4 MB." }, { status: 413 });
    }

    const buffer = Buffer.from(await pdfFile.arrayBuffer());
    if (buffer.byteLength > MAX_PDF_BYTES) {
      return Response.json({ error: "El PDF supera el límite máximo permitido de 4 MB." }, { status: 413 });
    }

    let extracted = "";
    let parser: { getText: () => Promise<{ text?: string }>; destroy: () => Promise<void> } | null = null;
    try {
      const { PDFParse } = await import("pdf-parse");
      parser = new PDFParse({ data: buffer });
      const data = await parser.getText();
      extracted = data.text ?? "";
    } catch (e: unknown) {
      const detail = e instanceof Error ? e.message : "Error desconocido";
      return Response.json({ error: "Error al parsear el PDF.", detail }, { status: 500 });
    } finally {
      if (parser) await parser.destroy().catch(() => {});
    }

    const rawName = (formData.get("source_file") as string) || ("name" in pdfFile && typeof pdfFile.name === "string" ? pdfFile.name : "");
    incomingItems = [{ source_file: rawName.trim() || "documento_sin_nombre.pdf", content: extracted }];
  } else {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return Response.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
    const rawItems = (body as { items?: unknown }).items;
    if (Array.isArray(rawItems)) {
      if (rawItems.length === 0) return Response.json({ error: "El lote items está vacío." }, { status: 400 });
      if (rawItems.length > MAX_BATCH_ITEMS) {
        return Response.json({ error: `Máximo ${MAX_BATCH_ITEMS} fragmentos por lote.` }, { status: 400 });
      }
      incomingItems = rawItems.map(entry => ({
        source_file: typeof (entry as { source_file?: unknown })?.source_file === "string" ? (entry as { source_file: string }).source_file : "",
        content: typeof (entry as { content?: unknown })?.content === "string" ? (entry as { content: string }).content : ""
      }));
    } else {
      const sf = typeof (body as { source_file?: unknown }).source_file === "string" ? (body as { source_file: string }).source_file : "";
      const ct = typeof (body as { content?: unknown }).content === "string" ? (body as { content: string }).content : "";
      incomingItems = [{ source_file: sf, content: ct }];
    }
  }

  for (const [idx, item] of incomingItems.entries()) {
    if (!text(item.source_file)) {
      return Response.json({ error: `Falta source_file en el elemento ${idx + 1}.` }, { status: 400 });
    }
    if (!text(item.content) || item.content.trim().length < 10) {
      return Response.json({ error: `El contenido del elemento ${idx + 1} debe tener al menos 10 caracteres.` }, { status: 400 });
    }
  }

  // Generación de vector semántico de 768 dimensiones (Gemini 768d o fallback determinista)
  let embeddingProvider: "gemini" | "deterministic" = "deterministic";
  let embeddingModel = "deterministic-sha256-768d";
  const records = await Promise.all(
    incomingItems.map(async item => {
      const result = await generateSemanticEmbedding(item.content.trim(), {
        taskType: "RETRIEVAL_DOCUMENT",
        title: item.source_file.trim()
      });
      embeddingProvider = result.provider;
      embeddingModel = result.model;
      return {
        project_name: CONTENT_PROJECT,
        source_file: item.source_file.trim(),
        content: item.content.trim(),
        embedding: result.embedding
      };
    })
  );

  try {
    const payload = records.length === 1 ? records[0] : records;
    let response = await fetch(`${target.url}/rest/v1/knowledge_base`, {
      method: "POST",
      headers: {
        ...contentHeaders(target.key, "fsca"),
        Prefer: "return=representation"
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
    if (response.status === 406 || response.status === 404) {
      response = await fetch(`${target.url}/rest/v1/knowledge_base`, {
        method: "POST",
        headers: {
          ...contentHeaders(target.key),
          Prefer: "return=representation"
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
    }

    const data = await response.json();
    if (!response.ok) return Response.json({ error: "No se pudo insertar en knowledge_base.", detail: data }, { status: 502 });

    const rows = Array.isArray(data) ? data : [data];
    const sanitized = rows.map((inserted: Record<string, unknown>) => ({
      id: inserted.id,
      project_name: inserted.project_name,
      source_file: inserted.source_file,
      content: inserted.content,
      created_at: inserted.created_at,
      has_embedding: true,
      embedding_dim: 768
    }));
    return Response.json({
      item: sanitized[0],
      items: sanitized,
      inserted: sanitized.length,
      embedding_provider: embeddingProvider,
      embedding_model: embeddingModel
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

  const { embedding } = await generateSemanticEmbedding(content.trim(), {
    taskType: "RETRIEVAL_DOCUMENT",
    title: source_file.trim()
  });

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

