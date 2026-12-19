import { privateSupabaseEndpoint } from "../../../../lib/supabaseServer";
import { authorizeContentWrite } from "../../../../lib/content/auth";
import { CONTENT_PROJECT, contentHeaders } from "../../../../lib/content/store";
import { generateSemanticEmbedding } from "../../../../lib/halajicRetrieval";

const endpoint = privateSupabaseEndpoint;

export async function POST(request: Request) {
  const auth = await authorizeContentWrite(request, "knowledge");
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const target = endpoint();
  if (!target) return Response.json({ error: "Matrix sin configurar." }, { status: 503 });

  try {
    // 1. Obtener todos los documentos del proyecto
    const query = new URLSearchParams({
      select: "id,source_file,content",
      project_name: `eq.${CONTENT_PROJECT}`
    });

    let res = await fetch(`${target.url}/rest/v1/knowledge_base?${query.toString()}`, {
      headers: contentHeaders(target.key, "fsca"),
      cache: "no-store",
      signal: AbortSignal.timeout(5000)
    });
    if (res.status === 406 || res.status === 404) {
      res = await fetch(`${target.url}/rest/v1/knowledge_base?${query.toString()}`, {
        headers: contentHeaders(target.key),
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
      });
    }

    const docs = await res.json();
    if (!res.ok) return Response.json({ error: "No se pudo leer knowledge_base.", detail: docs }, { status: 502 });

    const items = Array.isArray(docs) ? docs : [];
    let updatedCount = 0;
    let providerUsed: "gemini" | "deterministic" = "deterministic";
    let modelUsed = "deterministic-sha256-768d";

    // 2. Recomputar embeddings y actualizar cada documento
    for (const doc of items) {
      if (!doc.content) continue;
      const { embedding, provider, model } = await generateSemanticEmbedding(doc.content, {
        taskType: "RETRIEVAL_DOCUMENT",
        title: doc.source_file
      });
      providerUsed = provider;
      modelUsed = model;

      const updateRes = await fetch(
        `${target.url}/rest/v1/knowledge_base?id=eq.${encodeURIComponent(String(doc.id))}&project_name=eq.${encodeURIComponent(CONTENT_PROJECT)}`,
        {
          method: "PATCH",
          headers: contentHeaders(target.key),
          body: JSON.stringify({ embedding }),
          signal: AbortSignal.timeout(5000)
        }
      );

      if (updateRes.ok) {
        updatedCount++;
      }
    }

    return Response.json({
      ok: true,
      total: items.length,
      reindexed: updatedCount,
      provider: providerUsed,
      model: modelUsed,
      timestamp: new Date().toISOString()
    });
  } catch {
    return Response.json({ error: "Error de conexión con Matrix al reindexar." }, { status: 504 });
  }
}
