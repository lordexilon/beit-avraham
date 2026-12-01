import type { ShiurPassage } from "../../data/shiurim";

export type TranscriptFormat = "srt" | "vtt" | "timestamped" | "plain";

export interface TranscriptCue {
  startSeconds: number;
  endSeconds?: number;
  text: string;
}

export interface NormalizedYouTubeUrl {
  videoId: string;
  embedUrl: string;
  watchUrl: string;
}

export interface TranscriptParseOptions {
  /** Duración objetivo aproximada de cada fragmento en segundos (default: 180s). */
  targetBlockSeconds?: number;
  /** Máximo de caracteres recomendados por fragmento antes de forzar un corte. */
  maxBlockChars?: number;
  /** Etiquetas base adicionales opcionales. */
  defaultTags?: string[];
}

export interface TranscriptParseResult {
  format: TranscriptFormat;
  cuesCount: number;
  passages: ShiurPassage[];
  estimatedDurationSeconds: number;
  durationLabel: string;
  warnings: string[];
}

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const KEYWORD_TAGS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: "Shabat", pattern: /\b(shabat|shabbat|melaj[ao]t?)\b/i },
  { tag: "Halajá", pattern: /\b(halaja|halajic[ao]s?|shuljan\s+aruj)\b/i },
  { tag: "Torá", pattern: /\b(tora|parasha|jumash|bereshit|shemot|vayikra|bamidbar|devarim)\b/i },
  { tag: "Talmud", pattern: /\b(talmud|guemara|mishna)\b/i },
  { tag: "Cábala", pattern: /\b(cabala|kabala|zohar|sefirot|sefer\s+yetzira|tikun)\b/i },
  { tag: "Kashrut", pattern: /\b(kashrut|kosher|kasher|julin)\b/i },
  { tag: "Tefilá", pattern: /\b(tefila|amida|plegaria|beraja|berajot|modo\s+ani|shema)\b/i },
  { tag: "Ética", pattern: /\b(pirkei\s+avot|musar|midot|teshuva|tzedaka)\b/i },
  { tag: "Rambam", pattern: /\b(rambam|maimonides|mishne\s+tora)\b/i },
  { tag: "Javrutá", pattern: /\b(javruta|beit\s+midrash)\b/i }
];

/**
 * Normaliza cualquier enlace estándar de YouTube (watch, youtu.be, live, shorts, embed)
 * al formato embebido privacy-enhanced con enablejsapi=1 requerido por seekToPassage.
 */
export function normalizeYouTubeUrl(rawUrl: string): NormalizedYouTubeUrl | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const candidate = /^(https?:)?\/\//i.test(trimmed)
    ? (trimmed.startsWith("//") ? `https:${trimmed}` : trimmed)
    : /^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
  const segments = parsed.pathname.split("/").filter(Boolean);
  let videoId: string | null = null;

  if (host === "youtu.be") {
    videoId = segments[0] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parsed.pathname === "/watch") {
      videoId = parsed.searchParams.get("v");
    } else if (segments.length >= 2 && ["embed", "live", "shorts", "v"].includes(segments[0])) {
      videoId = segments[1];
    }
  } else {
    return null;
  }

  if (!videoId || !YOUTUBE_ID_PATTERN.test(videoId)) return null;

  return {
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1`,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`
  };
}

/** Convierte una marca de tiempo (MM:SS, HH:MM:SS, opcionalmente con .mmm o ,mmm) a segundos. */
export function parseTimestampToSeconds(value: string): number | null {
  const clean = value.trim().replace(",", ".");
  const match = clean.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) return null;

  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = match[4] ? Number(match[4].padEnd(3, "0")) : 0;

  if (minutes >= 60 || seconds >= 60) return null;
  return hours * 3600 + minutes * 60 + seconds + millis / 1000;
}

/** Formatea segundos a MM:SS (o HH:MM:SS si supera 1 hora). */
export function formatTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

/** Formatea una duración estimada legible para la ficha del Shiur. */
export function formatDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const totalMinutes = Math.max(1, Math.round(safe / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
}

function cleanCueText(raw: string): string {
  return raw
    // Timestamps inline de WebVTT (<00:01:23.450>)
    .replace(/<\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}>/g, " ")
    // Etiquetas de estilo/hablante VTT/SRT (<c>, </c>, <i>, <v Moré>, <font ...>)
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    // Entidades HTML frecuentes en subtítulos de YouTube
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    // Marcas de ruido no verbal como [Música] o [Aplausos] cuando vienen solas o incrustadas
    .replace(/\[(?:m[uú]sica|aplausos|risas|music|applause)\]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Elimina el solapamiento típico de los subtítulos WebVTT/SRT rodantes de YouTube,
 * donde la línea anterior reaparece al inicio del siguiente cue.
 */
function appendWithoutRollingOverlap(existing: string, incoming: string): string {
  if (!existing) return incoming;
  if (!incoming) return existing;

  const normalizedExisting = existing.toLowerCase();
  const normalizedIncoming = incoming.toLowerCase();

  if (normalizedExisting.endsWith(normalizedIncoming)) return existing;
  if (normalizedIncoming.startsWith(normalizedExisting)) return incoming;

  const existingWords = existing.split(" ");
  const incomingWords = incoming.split(" ");
  const maxOverlap = Math.min(existingWords.length, incomingWords.length, 16);

  for (let size = maxOverlap; size >= 3; size--) {
    const tail = existingWords.slice(-size).join(" ").toLowerCase();
    const head = incomingWords.slice(0, size).join(" ").toLowerCase();
    if (tail === head) {
      const remainder = incomingWords.slice(size).join(" ").trim();
      return remainder ? `${existing} ${remainder}` : existing;
    }
  }

  return `${existing} ${incoming}`;
}

function parseSrtOrVtt(raw: string, isVtt: boolean): TranscriptCue[] {
  const lines = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const cues: TranscriptCue[] = [];
  const timeRangePattern = /^((?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})/;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    if (isVtt && (line === "WEBVTT" || /^(NOTE|STYLE|REGION)\b/.test(line))) {
      i++;
      while (i < lines.length && lines[i].trim() !== "") i++;
      continue;
    }

    const match = line.match(timeRangePattern);
    if (!match) {
      i++;
      continue;
    }

    const startSeconds = parseTimestampToSeconds(match[1]);
    const endSeconds = parseTimestampToSeconds(match[2]);
    i++;

    const textLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== "") {
      // Si el siguiente cue empieza sin línea en blanco intermedia, detenerse
      if (timeRangePattern.test(lines[i].trim())) break;
      textLines.push(lines[i]);
      i++;
    }

    const cleaned = cleanCueText(textLines.join(" "));
    if (startSeconds !== null && cleaned) {
      cues.push({
        startSeconds,
        endSeconds: endSeconds ?? undefined,
        text: cleaned
      });
    }
  }

  return cues;
}

function parseTimestampedText(raw: string): TranscriptCue[] {
  const lines = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const cues: TranscriptCue[] = [];

  // Línea con solo timestamp: "0:00", "12:34", "1:02:15", "[00:45]"
  const standaloneTs = /^[\[(]?((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]?$/;
  // Línea con timestamp al inicio + texto: "00:15 Moré: texto" o "[01:02:30] - texto"
  const inlineTs = /^[\[(]?((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]?\s*(?:[-–—|:]\s*)?(.+)$/;

  let currentStart: number | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (currentStart === null) return;
    const text = cleanCueText(buffer.join(" "));
    if (text) {
      cues.push({ startSeconds: currentStart, text });
    }
    currentStart = null;
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const soloMatch = line.match(standaloneTs);
    if (soloMatch) {
      const sec = parseTimestampToSeconds(soloMatch[1]);
      if (sec !== null) {
        flush();
        currentStart = sec;
        continue;
      }
    }

    const inlineMatch = line.match(inlineTs);
    if (inlineMatch) {
      const sec = parseTimestampToSeconds(inlineMatch[1]);
      if (sec !== null) {
        flush();
        currentStart = sec;
        buffer.push(inlineMatch[2]);
        continue;
      }
    }

    if (currentStart !== null) {
      buffer.push(line);
    }
  }

  flush();
  return cues;
}

/** Detecta el formato de la transcripción y extrae cues ordenados cronológicamente. */
export function parseTranscriptCues(raw: string): { format: TranscriptFormat; cues: TranscriptCue[] } {
  const normalized = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) return { format: "plain", cues: [] };

  const hasTimeRange = /(?:^|\n)(?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->\s*(?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}/.test(normalized);
  const isVtt = /^WEBVTT(?:\s|$)/m.test(normalized) || (hasTimeRange && /\d{2}\.\d{3}\s*-->/.test(normalized) && !/\d{2},\d{3}\s*-->/.test(normalized));

  if (hasTimeRange) {
    const cues = parseSrtOrVtt(normalized, isVtt);
    if (cues.length > 0) {
      return { format: isVtt ? "vtt" : "srt", cues };
    }
  }

  const timestampedCues = parseTimestampedText(normalized);
  if (timestampedCues.length > 0) {
    return { format: "timestamped", cues: timestampedCues };
  }

  const cleanedPlain = cleanCueText(normalized);
  if (!cleanedPlain) return { format: "plain", cues: [] };
  return {
    format: "plain",
    cues: [{ startSeconds: 0, text: cleanedPlain }]
  };
}

function buildPassageTitle(text: string, index: number, timeLabel: string): string {
  const firstSentence = text.split(/(?<=[.!?])\s+/)[0] ?? text;
  const cleaned = firstSentence.replace(/^[\s\-–—•]+/, "").trim();
  if (!cleaned) return `Fragmento ${index + 1} (${timeLabel})`;

  const maxLen = 68;
  if (cleaned.length <= maxLen) return cleaned;

  const truncated = cleaned.slice(0, maxLen);
  const lastSpace = truncated.lastIndexOf(" ");
  const nice = lastSpace > 24 ? truncated.slice(0, lastSpace) : truncated;
  return `${nice.replace(/[,;:\s]+$/, "")}…`;
}

function detectTags(text: string, defaultTags: string[]): string[] | undefined {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const found = new Set<string>(defaultTags.map(t => t.trim()).filter(Boolean));
  for (const rule of KEYWORD_TAGS) {
    if (rule.pattern.test(normalized)) found.add(rule.tag);
  }
  const result = Array.from(found).slice(0, 5);
  return result.length > 0 ? result : undefined;
}

/**
 * Convierte una transcripción cruda (.srt, .vtt, texto con timestamps de YouTube/Meet o texto plano)
 * en fragmentos estructurados ShiurPassage[] listos para editar y guardar en Matrix.
 */
export function buildPassagesFromTranscript(
  rawTranscript: string,
  options: TranscriptParseOptions = {}
): TranscriptParseResult {
  const targetBlockSeconds = Math.min(900, Math.max(30, Math.round(options.targetBlockSeconds ?? 180)));
  const maxBlockChars = Math.min(4000, Math.max(400, Math.round(options.maxBlockChars ?? 1800)));
  const defaultTags = options.defaultTags ?? [];
  const warnings: string[] = [];

  const { format, cues } = parseTranscriptCues(rawTranscript);
  if (cues.length === 0) {
    return {
      format,
      cuesCount: 0,
      passages: [],
      estimatedDurationSeconds: 0,
      durationLabel: "1 min",
      warnings: ["No se encontró texto utilizable en la transcripción."]
    };
  }

  if (format === "plain") {
    warnings.push("No se detectaron marcas de tiempo; se generó un bloque inicial en 00:00.");
  }

  const sortedCues = [...cues].sort((a, b) => a.startSeconds - b.startSeconds);

  const grouped: Array<{ startSeconds: number; text: string }> = [];
  let blockStart = sortedCues[0].startSeconds;
  let blockText = "";

  const flushBlock = () => {
    const finalText = blockText.trim();
    if (!finalText) return;
    grouped.push({ startSeconds: blockStart, text: finalText });
    blockText = "";
  };

  for (const cue of sortedCues) {
    if (!blockText) {
      blockStart = cue.startSeconds;
      blockText = cue.text;
      continue;
    }

    const elapsed = cue.startSeconds - blockStart;
    const endsSentence = /[.!?]$/.test(blockText);
    const exceedsTarget = elapsed >= targetBlockSeconds;
    const nearTargetWithSentence = endsSentence && elapsed >= targetBlockSeconds * 0.8;
    const exceedsChars = blockText.length + cue.text.length + 1 > maxBlockChars;

    if (exceedsTarget || nearTargetWithSentence || exceedsChars) {
      flushBlock();
      blockStart = cue.startSeconds;
      blockText = cue.text;
    } else {
      blockText = appendWithoutRollingOverlap(blockText, cue.text);
    }
  }
  flushBlock();

  const passages: ShiurPassage[] = grouped.map((block, index) => {
    const seconds = Math.max(0, Math.floor(block.startSeconds));
    const time = formatTimestamp(seconds);
    const title = buildPassageTitle(block.text, index, time);
    const tags = detectTags(block.text, defaultTags);
    return tags
      ? { seconds, time, title, text: block.text, tags }
      : { seconds, time, title, text: block.text };
  });

  const lastCue = sortedCues[sortedCues.length - 1];
  const estimatedDurationSeconds = Math.max(
    0,
    Math.round(lastCue.endSeconds ?? lastCue.startSeconds + 15)
  );

  return {
    format,
    cuesCount: sortedCues.length,
    passages,
    estimatedDurationSeconds,
    durationLabel: formatDurationLabel(estimatedDurationSeconds),
    warnings
  };
}
