import { authorizeContentWrite } from "../../../../lib/content/auth";
import {
  buildPassagesFromTranscript,
  normalizeYouTubeUrl,
  type NormalizedYouTubeUrl,
  type TranscriptFormat
} from "../../../../lib/content/transcriptParser";
import type { ShiurPassage } from "../../../../data/shiurim";

const MAX_TRANSCRIPT_CHARS = 500_000;
const MAX_AI_PASSAGES = 40;

interface TranscriptRequest {
  rawTranscript?: string;
  youtubeUrl?: string;
  targetBlockSeconds?: number;
  enhanceWithAI?: boolean;
  topic?: string;
  defaultTags?: string[];
}

interface RefinedPassageItem {
  title?: unknown;
  text?: unknown;
  tags?: unknown;
}

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(cleaned);
}

async function refinePassagesWithAI(
  passages: ShiurPassage[],
  topic: string,
  apiKey: string
): Promise<{ passages: ShiurPassage[]; enhanced: boolean; warning?: string }> {
  if (passages.length === 0) return { passages, enhanced: false };
  if (passages.length > MAX_AI_PASSAGES) {
    return {
      passages,
      enhanced: false,
      warning: `La clase tiene ${passages.length} bloques (máximo ${MAX_AI_PASSAGES} para pulido automático); se conservó el estructurado determinista.`
    };
  }

  const inputPayload = passages.map((p, index) => ({
    index,
    time: p.time,
    title: p.title,
    text: p.text,
    tags: p.tags ?? []
  }));

  const systemPrompt = [
    "Eres editor pedagógico de Beit Avraham (estudios de Torá, Halajá, Talmud y Cábala en español).",
    "Recibirás un arreglo JSON de fragmentos transcritos de una clase grabada.",
    "Para CADA fragmento, devuelve un objeto JSON con el formato {\"passages\":[{\"index\":0,\"title\":\"...\",\"text\":\"...\",\"tags\":[\"...\"]}]}:",
    "1. Conserva exactamente la misma cantidad y orden de fragmentos.",
    "2. Mejora la puntuación y corrige términos hebreos/halájicos mal transcritos (ej. Shabat, Halajá, Mishná, Talmud, Javrutá, Melajot, Kashrut, Tefilá, Parashá, Zóhar, Rambam, Shulján Aruj) sin inventar contenido que no esté en la transcripción.",
    "3. Crea un título claro y breve (máximo 68 caracteres) para cada fragmento.",
    "4. Devuelve entre 1 y 4 etiquetas relevantes en tags.",
    "Responde ÚNICAMENTE con JSON válido."
  ].join("\n");

  const userPrompt = `Tema de la clase: ${topic || "General"}\nFragmentos:\n${JSON.stringify(inputPayload)}`;

  try {
    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: process.env.XAI_MODEL ?? "grok-4.20-0309-non-reasoning",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.2,
        max_tokens: 4000
      }),
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      return {
        passages,
        enhanced: false,
        warning: `El servicio de pulido IA devolvió HTTP ${response.status}; se conservó el estructurado determinista gratuito.`
      };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return {
        passages,
        enhanced: false,
        warning: "Respuesta vacía del servicio IA; se conservó el estructurado determinista gratuito."
      };
    }

    const parsed = extractJsonObject(content) as { passages?: unknown };
    if (!parsed || !Array.isArray(parsed.passages) || parsed.passages.length !== passages.length) {
      return {
        passages,
        enhanced: false,
        warning: "El pulido IA devolvió una estructura incompatible; se conservó el estructurado determinista gratuito."
      };
    }

    const aiItems = parsed.passages;
    // Preservar estrictamente seconds y time originales del parser determinista.
    const refined: ShiurPassage[] = passages.map((original, idx) => {
      const candidate = aiItems[idx] as RefinedPassageItem | undefined;
      const title = typeof candidate?.title === "string" && candidate.title.trim()
        ? candidate.title.trim().slice(0, 90)
        : original.title;
      const text = typeof candidate?.text === "string" && candidate.text.trim()
        ? candidate.text.trim()
        : original.text;
      const tags = Array.isArray(candidate?.tags)
        ? candidate.tags
            .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            .map(t => t.trim())
            .slice(0, 5)
        : original.tags;

      return tags && tags.length > 0
        ? { seconds: original.seconds, time: original.time, title, text, tags }
        : { seconds: original.seconds, time: original.time, title, text };
    });

    return { passages: refined, enhanced: true };
  } catch {
    return {
      passages,
      enhanced: false,
      warning: "No se pudo completar el pulido IA; se conservó el estructurado determinista gratuito."
    };
  }
}

export async function POST(request: Request) {
  const auth = await authorizeContentWrite(request, "content");
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => null)) as TranscriptRequest | null;
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const rawTranscript = typeof body.rawTranscript === "string" ? body.rawTranscript : "";
  const rawYoutubeUrl = typeof body.youtubeUrl === "string" ? body.youtubeUrl.trim() : "";

  if (!rawTranscript.trim() && !rawYoutubeUrl) {
    return Response.json(
      { error: "Proporciona una transcripción (.srt, .vtt o texto) o una URL de YouTube." },
      { status: 400 }
    );
  }

  if (rawTranscript.length > MAX_TRANSCRIPT_CHARS) {
    return Response.json(
      { error: `La transcripción supera el límite máximo permitido (${MAX_TRANSCRIPT_CHARS} caracteres).` },
      { status: 413 }
    );
  }

  const warnings: string[] = [];
  let youtube: NormalizedYouTubeUrl | null = null;

  if (rawYoutubeUrl) {
    youtube = normalizeYouTubeUrl(rawYoutubeUrl);
    if (!youtube) {
      warnings.push("La URL ingresada no corresponde a un video estándar de YouTube; se conserva sin modificar.");
    }
  }

  let format: TranscriptFormat | "none" = "none";
  let cuesCount = 0;
  let passages: ShiurPassage[] = [];
  let estimatedDurationSeconds = 0;
  let durationLabel = "1 min";
  let aiEnhanced = false;

  if (rawTranscript.trim()) {
    const parsed = buildPassagesFromTranscript(rawTranscript, {
      targetBlockSeconds: typeof body.targetBlockSeconds === "number" ? body.targetBlockSeconds : undefined,
      defaultTags: Array.isArray(body.defaultTags)
        ? body.defaultTags.filter((t): t is string => typeof t === "string")
        : undefined
    });

    format = parsed.format;
    cuesCount = parsed.cuesCount;
    passages = parsed.passages;
    estimatedDurationSeconds = parsed.estimatedDurationSeconds;
    durationLabel = parsed.durationLabel;
    warnings.push(...parsed.warnings);

    if (body.enhanceWithAI === true && passages.length > 0) {
      const apiKey = process.env.XAI_API_KEY;
      if (!apiKey) {
        warnings.push("XAI_API_KEY no está configurada; se devolvió el estructurado determinista gratuito.");
      } else {
        const refined = await refinePassagesWithAI(
          passages,
          typeof body.topic === "string" ? body.topic : "",
          apiKey
        );
        passages = refined.passages;
        aiEnhanced = refined.enhanced;
        if (refined.warning) warnings.push(refined.warning);
      }
    }
  }

  return Response.json({
    ok: true,
    format,
    cuesCount,
    passages,
    estimatedDurationSeconds,
    durationLabel,
    youtube,
    aiEnhanced,
    warnings
  });
}
