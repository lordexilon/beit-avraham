# Propuesta Técnica — Sprint 20 (N81): RAG Híbrido de Producción con `gemini-embedding-2-preview`

**Proyecto:** Beit Avraham  
**Fecha:** 2026-12-19  
**Estado:** Propuesta para revisión y aprobación (Modo STRICT)

---

## 1. Contexto y Diagnóstico Actual

Beit Avraham ya cuenta con la base de recuperación híbrida en Supabase (`fsca.knowledge_base`):
- **Búsqueda vectorial (`pgvector` 768d + índice HNSW)** con distancia coseno.
- **Búsqueda léxica (`tsvector` español/hebreo + índice GIN)**.
- **Fusión de rankings (Reciprocal Rank Fusion — RRF, $k=60$)** en `match_knowledge_hybrid` (N37).
- **Chunking automático de PDFs en cliente** (N80): extracción con `pdfjs-dist` (hasta 20 MB), fragmentos de ~900 caracteres con 150 de overlap, referencias de página (`[Pág. N]`) y alta por lotes en `/api/knowledge`.

### Brecha actual
La generación de vectores (`generateEmbedding` en `src/lib/halajicRetrieval.ts`) utiliza un vector determinista local cuando no hay un proveedor externo configurado. Esto limita la comprensión semántica real entre **español, hebreo y terminología halájica/cabalística** (sinónimos, transliteraciones y conceptos relacionados).

---

## 2. Propuesta N81: Integración de `gemini-embedding-2-preview` (768d)

### A. Compatibilidad directa sin migrar esquema
- Utilizar el modelo **`gemini-embedding-2-preview`** (documentación: `https://ai.google.dev/gemini-api/docs/embeddings?hl=es-419`).
- Configurar **`outputDimensionality: 768`** (Matryoshka Representation Learning) y normalización L2.
- **Cero cambios de DDL:** encaja directamente en las columnas `vector(768)` y el índice HNSW ya desplegados en Supabase Producción.

### B. Optimización por tarea (`taskType`)
Aplicar las mejores prácticas de RAG en producción diferenciando indexación y consulta:
1. **Al indexar documentos/chunks (`POST`/`PUT /api/knowledge` y `/api/knowledge/reindex`):**
   - `taskType: "RETRIEVAL_DOCUMENT"`
   - `title: source_file` (ej. `Sidur Benei Noaj.pdf · Parte 1/42`) para dar contexto documental al embedding.
2. **Al consultar desde Javrutá (`/api/javruta` y `/api/javruta/stream`):**
   - `taskType: "RETRIEVAL_QUERY"` sobre la pregunta del estudiante.

### C. Degradación segura y telemetría
- Variable de entorno en Vercel Production: `GEMINI_API_KEY` (privada, solo servidor).
- Si `GEMINI_API_KEY` no está configurada o la API falla, degradar limpiamente al vector determinista actual sin romper la plataforma.
- Registrar uso y costo estimado en `fsca.ai_usage` (N41).

### D. Reindexación idempotente
- Actualizar `/api/knowledge/reindex` para recalcular en lotes los embeddings de todos los fragmentos existentes en `fsca.knowledge_base` usando `gemini-embedding-2-preview` (`RETRIEVAL_DOCUMENT`, 768d).

---

## 3. Evaluación de Cloudflare (Costos y Latencia)

| Componente | Arquitectura Actual (Recomendada hoy) | Alternativa Cloudflare (Escala futura) |
|---|---|---|
| **Base + Vector + FTS + RRF** | Supabase (`pgvector` HNSW + GIN + RRF en 1 consulta SQL) | Cloudflare Vectorize + D1 (requiere mantener 2 índices y RRF en Worker) |
| **Extracción PDF** | Navegador (`pdfjs-dist`, costo `$0`, hasta 20 MB) | Igual |
| **Almacenamiento de binarios** | No requerido aún (solo texto/chunks) | **Cloudflare R2** (ideal si a futuro se alojan MP3 de podcast o biblioteca de PDFs descargables sin costo de egress) |
| **Embeddings** | Gemini API (`gemini-embedding-2-preview`, 768d) | Workers AI (alternativa si se busca inferencia en edge) |

**Conclusión:** Mantener **Vercel + Supabase (HNSW + GIN + RRF) + `gemini-embedding-2-preview` 768d** maximiza la calidad de recuperación con costo mínimo y arquitectura unificada. Evaluar **Cloudflare R2** únicamente cuando se decida alojar archivos multimedia/PDF originales descargables.

---

## 4. Plan de Ejecución Propuesto (Siguiente Nodo)

- **N81:** Implementar proveedor `gemini-embedding-2-preview` (768d, `RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`) en `halajicRetrieval.ts`, conectarlo a `/api/knowledge`, `/api/knowledge/reindex` y `/api/javruta`, agregar pruebas locales con mock y reindexar el corpus en Producción.
