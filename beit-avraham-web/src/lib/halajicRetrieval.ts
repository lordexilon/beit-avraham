import { privateSupabaseEndpoint } from "./supabaseServer";
import crypto from "node:crypto";

/**
 * Genera un vector determinista de 768 dimensiones normalizado L2
 * para consultas vectoriales en fsca.knowledge_base.
 */
export function generateEmbedding(text: string): number[] {
  const dim = 768;
  const vec = new Float64Array(dim);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);

  for (let i = 0; i < words.length; i++) {
    const hash = crypto.createHash("sha256").update(words[i]).digest();
    for (let j = 0; j < 32; j++) {
      const idx = (hash[j] * 31 + j * 7) % dim;
      vec[idx] += (hash[j] - 128) / 128;
    }
  }

  let norm = 0;
  for (let i = 0; i < dim; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  const result = new Array(dim);
  for (let i = 0; i < dim; i++) result[i] = Number((vec[i] / norm).toFixed(6));
  return result;
}

export type EmbeddingTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

export interface SemanticEmbeddingResult {
  embedding: number[];
  provider: "gemini" | "deterministic";
  model: string;
}

function l2Normalize(values: number[]): number[] {
  let norm = 0;
  for (let i = 0; i < values.length; i++) norm += values[i] * values[i];
  norm = Math.sqrt(norm) || 1;
  return values.map(v => Number((v / norm).toFixed(6)));
}

/**
 * Genera un vector semántico de 768 dimensiones usando Gemini Embeddings
 * (`gemini-embedding-2-preview`, Matryoshka 768d + L2) con `taskType` por tarea.
 * Si `GEMINI_API_KEY` no está configurada o la API falla, degrada limpiamente
 * al vector determinista local de 768d.
 */
export async function generateSemanticEmbedding(
  text: string,
  options?: { taskType?: EmbeddingTaskType; title?: string }
): Promise<SemanticEmbeddingResult> {
  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  const model = (process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-2-preview").trim();
  const taskType = options?.taskType ?? "RETRIEVAL_QUERY";

  if (!apiKey) {
    return {
      embedding: generateEmbedding(text),
      provider: "deterministic",
      model: "deterministic-sha256-768d"
    };
  }

  try {
    const payload: Record<string, unknown> = {
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: 768
    };
    if (taskType === "RETRIEVAL_DOCUMENT" && options?.title?.trim()) {
      payload.title = options.title.trim();
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000)
      }
    );

    if (res.ok) {
      const data = await res.json();
      const values = data?.embedding?.values;
      if (Array.isArray(values) && values.length === 768) {
        return {
          embedding: l2Normalize(values),
          provider: "gemini",
          model
        };
      }
    }
  } catch {
    // Degradación segura al vector determinista si Gemini no responde
  }

  return {
    embedding: generateEmbedding(text),
    provider: "deterministic",
    model: "deterministic-sha256-768d"
  };
}

export interface MatchedSource {
  id: number;
  source_file: string;
  content: string;
  similarity: number;
}

export interface HybridMatchedSource extends MatchedSource {
  dense_rank?: number | null;
  sparse_rank?: number | null;
  rrf_score: number;
}

export interface KnowledgeDocument {
  id: number;
  source_file: string;
  content: string;
}

/**
 * Calcula la puntuación Reciprocal Rank Fusion (RRF) combinando rango denso y disperso.
 */
export function calculateRRFScore(
  denseRank: number | null,
  sparseRank: number | null,
  k: number = 60
): number {
  const denseComponent = denseRank && denseRank > 0 ? 1.0 / (k + denseRank) : 0.0;
  const sparseComponent = sparseRank && sparseRank > 0 ? 1.0 / (k + sparseRank) : 0.0;
  return Number((denseComponent + sparseComponent).toFixed(6));
}

/**
 * Búsqueda híbrida local resiliente con RRF (Reciprocal Rank Fusion).
 */
export function computeLocalHybridRRF(
  query: string,
  documents: KnowledgeDocument[],
  matchCount: number = 5,
  rrfK: number = 60,
  threshold: number = 0.005
): HybridMatchedSource[] {
  if (!query || !documents || documents.length === 0) return [];

  const queryVec = generateEmbedding(query);
  const queryTokens = query.toLowerCase().split(/[\s,.;:!?()"'״׳\-—]+/).filter(Boolean);

  // 1. Ranking Denso (Vectorial)
  const denseScored = documents.map((doc) => {
    const docVec = generateEmbedding(doc.content);
    let dot = 0;
    for (let i = 0; i < queryVec.length; i++) dot += queryVec[i] * docVec[i];
    return { doc, sim: Number(dot.toFixed(6)) };
  }).sort((a, b) => b.sim - a.sim);

  const denseRankMap = new Map<number, { rank: number; sim: number }>();
  denseScored.forEach((item, index) => {
    denseRankMap.set(item.doc.id, { rank: index + 1, sim: item.sim });
  });

  // 2. Ranking Disperso (Léxico / Token Match)
  const sparseScored = documents.map((doc) => {
    const contentLower = doc.content.toLowerCase();
    let score = 0;
    for (const token of queryTokens) {
      if (contentLower.includes(token)) score += token.length;
    }
    return { doc, score };
  }).sort((a, b) => b.score - a.score);

  const sparseRankMap = new Map<number, number>();
  sparseScored.forEach((item, index) => {
    if (item.score > 0) {
      sparseRankMap.set(item.doc.id, index + 1);
    }
  });

  // 3. Fusión RRF
  const fused: HybridMatchedSource[] = documents.map((doc) => {
    const denseInfo = denseRankMap.get(doc.id);
    const denseRank = denseInfo ? denseInfo.rank : null;
    const similarity = denseInfo ? denseInfo.sim : 0.0;
    const sparseRank = sparseRankMap.get(doc.id) || null;

    const rrf_score = calculateRRFScore(denseRank, sparseRank, rrfK);

    return {
      id: doc.id,
      source_file: doc.source_file,
      content: doc.content,
      dense_rank: denseRank,
      sparse_rank: sparseRank,
      similarity,
      rrf_score
    };
  });

  return fused
    .filter((item) => item.rrf_score >= threshold)
    .sort((a, b) => b.rrf_score - a.rrf_score)
    .slice(0, matchCount);
}

/**
 * Búsqueda híbrida principal (RPC match_knowledge_hybrid en Matrix + fallback local).
 */
export async function matchHalajicSourcesHybrid(
  query: string,
  matchCount: number = 3,
  rrfK: number = 60,
  threshold: number = 0.005,
  fallbackDocuments: KnowledgeDocument[] = []
): Promise<HybridMatchedSource[]> {
  const target = privateSupabaseEndpoint();
  const supabaseUrl = target?.url;
  const supabaseKey = target?.key;

  if (supabaseUrl && supabaseKey) {
    const { embedding: queryEmbedding } = await generateSemanticEmbedding(query, {
      taskType: "RETRIEVAL_QUERY"
    });

    try {
      let res = await fetch(`${supabaseUrl}/rest/v1/rpc/match_knowledge_hybrid`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Accept-Profile": "fsca",
          "Content-Profile": "fsca"
        },
        body: JSON.stringify({
          query_text: query,
          query_embedding: queryEmbedding,
          match_count: matchCount,
          rrf_k: rrfK,
          threshold: threshold,
          p_project_name: "beit-avraham"
        }),
        cache: "no-store"
      });

      if (res.status === 406 || res.status === 404) {
        res = await fetch(`${supabaseUrl}/rest/v1/rpc/match_knowledge_hybrid`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`
          },
          body: JSON.stringify({
            query_text: query,
            query_embedding: queryEmbedding,
            match_count: matchCount,
            rrf_k: rrfK,
            threshold: threshold,
            p_project_name: "beit-avraham"
          }),
          cache: "no-store"
        });
      }

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) return data;
      }
    } catch {
      // Fallback si la función aún no está migrada o la red falla
    }
  }

  // Fallback offline / local
  if (fallbackDocuments.length > 0) {
    return computeLocalHybridRRF(query, fallbackDocuments, matchCount, rrfK, threshold);
  }

  return [];
}

/**
 * Mantiene compatibilidad total con invocadores existentes de matchHalajicSources.
 */
export async function matchHalajicSources(
  query: string,
  matchCount: number = 2,
  threshold: number = 0.05
): Promise<MatchedSource[]> {
  const hybridResults = await matchHalajicSourcesHybrid(query, matchCount, 60, threshold);
  if (hybridResults.length > 0) {
    return hybridResults.map((h) => ({
      id: h.id,
      source_file: h.source_file,
      content: h.content,
      similarity: h.similarity || h.rrf_score
    }));
  }

  // Fallback tradicional si no hubo resultados híbridos
  const target = privateSupabaseEndpoint();
  const supabaseUrl = target?.url;
  const supabaseKey = target?.key;
  if (!supabaseUrl || !supabaseKey) return [];

  const { embedding: queryEmbedding } = await generateSemanticEmbedding(query, {
    taskType: "RETRIEVAL_QUERY"
  });
  try {
    let res = await fetch(`${supabaseUrl}/rest/v1/rpc/match_knowledge`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Accept-Profile": "fsca",
        "Content-Profile": "fsca"
      },
      body: JSON.stringify({
        query_embedding: queryEmbedding,
        match_threshold: threshold,
        match_count: matchCount,
        p_project_name: "beit-avraham"
      }),
      cache: "no-store"
    });

    if (res.status === 406 || res.status === 404) {
      res = await fetch(`${supabaseUrl}/rest/v1/rpc/match_knowledge`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`
        },
        body: JSON.stringify({
          query_embedding: queryEmbedding,
          match_threshold: threshold,
          match_count: matchCount,
          p_project_name: "beit-avraham"
        }),
        cache: "no-store"
      });
    }

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch {
    // Red no disponible
  }

  return [];
}
