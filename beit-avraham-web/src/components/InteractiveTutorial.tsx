"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  SAMPLE_TRANSCRIPT_SRT,
  SAMPLE_TRANSCRIPT_YOUTUBE,
  SAMPLE_YOUTUBE_URL,
  canSeeTutorialSimulator,
  getVisibleTutorialFaqs,
  getVisibleTutorialTracks,
  type TutorialRoleId,
  type TutorialTargetSection
} from "../data/tutorial";
import {
  buildPassagesFromTranscript,
  normalizeYouTubeUrl
} from "../lib/content/transcriptParser";

interface InteractiveTutorialProps {
  /** Cuando es true se renderiza como página independiente en /tutorial. */
  standalone?: boolean;
  /** Rol activo del usuario autenticado (null/undefined = visitante o estudiante). */
  userRole?: TutorialRoleId | null;
  onOpenSection?: (section: TutorialTargetSection) => void;
}

const STORAGE_KEY = "beit_avraham_tutorial_checks_v1";

function isValidRole(value: unknown): value is TutorialRoleId {
  return value === "admin" || value === "docente" || value === "estudiante";
}

export default function InteractiveTutorial({
  standalone = false,
  userRole,
  onOpenSection
}: InteractiveTutorialProps) {
  const [detectedStandaloneRole, setDetectedStandaloneRole] = useState<TutorialRoleId | null>(null);

  useEffect(() => {
    if (userRole !== undefined || typeof window === "undefined") return;
    let active = true;
    void fetch("/api/auth/session",{cache:"no-store"}).then(async r=>r.ok ? (await r.json()).user : null).then(user=>{if(active) setDetectedStandaloneRole(isValidRole(user?.role) ? user.role : null);}).catch(()=>{if(active) setDetectedStandaloneRole(null);});
    return ()=>{active=false;};
  }, [userRole]);

  const effectiveUserRole: TutorialRoleId | null = userRole !== undefined ? userRole : detectedStandaloneRole;
  const visibleTracks = useMemo(() => getVisibleTutorialTracks(effectiveUserRole), [effectiveUserRole]);
  const visibleFaqs = useMemo(() => getVisibleTutorialFaqs(effectiveUserRole), [effectiveUserRole]);
  const showSimulator = canSeeTutorialSimulator(effectiveUserRole);

  const [role, setRole] = useState<TutorialRoleId>(visibleTracks[0]?.id ?? "estudiante");
  const [stepIndex, setStepIndex] = useState(0);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [openFaqId, setOpenFaqId] = useState<string | null>(visibleFaqs[0]?.id ?? null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Estado del simulador interactivo (solo visible para docente/admin; corre en navegador sin tocar Matrix)
  const [simUrl, setSimUrl] = useState(SAMPLE_YOUTUBE_URL);
  const [simTranscript, setSimTranscript] = useState(SAMPLE_TRANSCRIPT_YOUTUBE);
  const [simBlockSeconds, setSimBlockSeconds] = useState(180);
  const [simSelectedPassage, setSimSelectedPassage] = useState(0);

  useEffect(() => {
    if (!visibleTracks.some(track => track.id === role)) {
      setRole(visibleTracks[0]?.id ?? "estudiante");
      setStepIndex(0);
    }
  }, [visibleTracks, role]);

  useEffect(() => {
    if (openFaqId && !visibleFaqs.some(faq => faq.id === openFaqId)) {
      setOpenFaqId(visibleFaqs[0]?.id ?? null);
    }
  }, [visibleFaqs, openFaqId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") setCheckedItems(parsed);
      }
    } catch {}
  }, []);

  const currentTrack = useMemo(
    () => visibleTracks.find(t => t.id === role) ?? visibleTracks[0],
    [visibleTracks, role]
  );

  const safeStepIndex = Math.min(stepIndex, currentTrack.steps.length - 1);
  const currentStep = currentTrack.steps[safeStepIndex];

  const simNormalizedUrl = useMemo(() => normalizeYouTubeUrl(simUrl), [simUrl]);
  const simResult = useMemo(
    () => buildPassagesFromTranscript(simTranscript, { targetBlockSeconds: simBlockSeconds }),
    [simTranscript, simBlockSeconds]
  );

  useEffect(() => {
    setSimSelectedPassage(0);
  }, [simTranscript, simBlockSeconds]);

  function selectRole(nextRole: TutorialRoleId) {
    setRole(nextRole);
    setStepIndex(0);
  }

  function toggleCheck(key: string) {
    setCheckedItems(prev => {
      const next = { ...prev, [key]: !prev[key] };
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }

  function resetTrackProgress() {
    setCheckedItems(prev => {
      const next = { ...prev };
      for (const step of currentTrack.steps) {
        step.checklist.forEach((_, idx) => {
          delete next[`${step.id}:${idx}`];
        });
      }
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }

  async function copyTutorialUrl() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/tutorial`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  }

  const totalChecklistInTrack = currentTrack.steps.reduce((acc, s) => acc + s.checklist.length, 0);
  const completedChecklistInTrack = currentTrack.steps.reduce(
    (acc, s) => acc + s.checklist.filter((_, idx) => Boolean(checkedItems[`${s.id}:${idx}`])).length,
    0
  );
  const progressPercent = totalChecklistInTrack > 0
    ? Math.round((completedChecklistInTrack / totalChecklistInTrack) * 100)
    : 0;

  return (
    <div className={`tutorial-shell ${standalone ? "is-standalone" : ""}`}>
      {standalone && (
        <header className="tutorial-standalone-bar">
          <Link href="/" className="tutorial-brand-link">
            <Image
              src="/beit-avraham.jpg"
              alt="Beit Avraham"
              width={40}
              height={40}
              className="tutorial-brand-logo"
            />
            <div>
              <strong>BEIT AVRAHAM</strong>
              <span>Guía interactiva oficial</span>
            </div>
          </Link>
          <div className="tutorial-standalone-actions">
            <button type="button" className="tutorial-btn-secondary" onClick={() => void copyTutorialUrl()}>
              {copiedLink ? "✓ Enlace copiado" : "🔗 Copiar enlace /tutorial"}
            </button>
            <Link href="/" className="tutorial-btn-primary">
              ← Volver a Beit Avraham
            </Link>
          </div>
        </header>
      )}

      <div className="tutorial-container">
        <section className="tutorial-hero" aria-labelledby="tutorial-main-heading">
          <div className="tutorial-hero-top">
            <div>
              <p className="eyebrow">GUÍA INTERACTIVA · BEIT AVRAHAM</p>
              <h1 id="tutorial-main-heading">
                {showSimulator ? "Cómo cargar contenido y usar la plataforma" : "Cómo estudiar en Beit Avraham"}
              </h1>
              <p className="tutorial-hero-sub">
                {showSimulator
                  ? "Recorre paso a paso las herramientas habilitadas para tu rol: clases en YouTube, transcripciones sincronizadas, gestión y experiencia de estudio."
                  : "Recorre paso a paso cómo ver clases sincronizadas, preguntar a Tu Javrutá, practicar en el Alefato Hebreo y guardar tus notas."}
              </p>
            </div>
            {!standalone && (
              <div className="tutorial-hero-actions">
                <button type="button" className="tutorial-btn-secondary" onClick={() => void copyTutorialUrl()}>
                  {copiedLink ? "✓ Enlace copiado" : "🔗 Copiar enlace"}
                </button>
                <Link href="/tutorial" target="_blank" rel="noopener noreferrer" className="tutorial-btn-primary">
                  ↗ Abrir aparte (/tutorial)
                </Link>
              </div>
            )}
          </div>

          {visibleTracks.length > 1 && (
            <div className="tutorial-role-tabs" role="tablist" aria-label="Recorridos por rol">
              {visibleTracks.map(track => (
                <button
                  key={track.id}
                  type="button"
                  role="tab"
                  aria-selected={role === track.id}
                  className={`tutorial-role-tab ${role === track.id ? "active" : ""}`}
                  onClick={() => selectRole(track.id)}
                >
                  <span className="tutorial-role-badge">{track.badge}</span>
                  <strong>{track.title}</strong>
                  <small>{track.steps.length} pasos prácticos</small>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Recorrido interactivo paso a paso */}
        <section className="tutorial-walkthrough" aria-label={`Recorrido ${currentTrack.badge}`}>
          <div className="tutorial-progress-head">
            <div>
              <h2>{currentTrack.title}</h2>
              <p>{currentTrack.subtitle}</p>
            </div>
            <div className="tutorial-progress-meta">
              <span>Checklist completado: <strong>{completedChecklistInTrack}/{totalChecklistInTrack}</strong> ({progressPercent}%)</span>
              {completedChecklistInTrack > 0 && (
                <button type="button" className="tutorial-link-btn" onClick={resetTrackProgress}>
                  Reiniciar tildes
                </button>
              )}
            </div>
          </div>

          <div className="tutorial-progress-bar" aria-hidden="true">
            <div className="tutorial-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>

          <ol className="tutorial-stepper" aria-label="Pasos del recorrido">
            {currentTrack.steps.map((step, idx) => {
              const allDone = step.checklist.every((_, i) => Boolean(checkedItems[`${step.id}:${i}`]));
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    className={`tutorial-step-pill ${idx === safeStepIndex ? "active" : ""} ${allDone ? "done" : ""}`}
                    onClick={() => setStepIndex(idx)}
                  >
                    <span className="tutorial-step-num">{allDone ? "✓" : idx + 1}</span>
                    <span className="tutorial-step-label">{step.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <article className="tutorial-step-card">
            <div className="tutorial-step-card-head">
              <span className="tutorial-step-eyebrow">
                Paso {safeStepIndex + 1} de {currentTrack.steps.length} · {currentTrack.badge}
              </span>
              <h3>{currentStep.title}</h3>
              <p>{currentStep.summary}</p>
            </div>

            <div className="tutorial-checklist">
              <h4>Lista de verificación práctica (marca cada paso al completarlo):</h4>
              {currentStep.checklist.map((item, idx) => {
                const key = `${currentStep.id}:${idx}`;
                const checked = Boolean(checkedItems[key]);
                return (
                  <label key={key} className={`tutorial-check-item ${checked ? "is-checked" : ""}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCheck(key)}
                    />
                    <span>{item}</span>
                  </label>
                );
              })}
            </div>

            <div className="tutorial-tip">
              <strong>💡 Consejo práctico:</strong> {currentStep.tip}
            </div>

            <div className="tutorial-step-footer">
              <button
                type="button"
                className="tutorial-btn-secondary"
                disabled={safeStepIndex === 0}
                onClick={() => setStepIndex(i => Math.max(0, i - 1))}
              >
                ← Paso anterior
              </button>

              <div className="tutorial-step-footer-right">
                {currentStep.targetSection && onOpenSection && (
                  <button
                    type="button"
                    className="tutorial-btn-accent"
                    onClick={() => onOpenSection(currentStep.targetSection!)}
                  >
                    {currentStep.targetLabel ?? "Abrir sección"} ↗
                  </button>
                )}
                {currentStep.targetSection && !onOpenSection && (
                  <Link
                    href={currentStep.targetSection === "admin" ? "/contenido" : "/"}
                    className="tutorial-btn-accent"
                  >
                    {currentStep.targetLabel ?? "Abrir en la plataforma"} ↗
                  </Link>
                )}
                <button
                  type="button"
                  className="tutorial-btn-primary"
                  disabled={safeStepIndex >= currentTrack.steps.length - 1}
                  onClick={() => setStepIndex(i => Math.min(currentTrack.steps.length - 1, i + 1))}
                >
                  Siguiente paso →
                </button>
              </div>
            </div>
          </article>
        </section>

        {/* Simulador interactivo de importación (solo docente y administrador; sin tocar la base de datos) */}
        {showSimulator && (
          <section className="tutorial-simulator" aria-labelledby="tutorial-sim-heading">
          <div className="tutorial-sim-head">
            <div>
              <p className="eyebrow">PRÁCTICA EN VIVO · SIN RIESGO</p>
              <h2 id="tutorial-sim-heading">Simulador: prueba cómo se convierte un video de YouTube en fragmentos</h2>
              <p>
                Pega cualquier enlace de YouTube y una transcripción (<code>.srt</code>, <code>.vtt</code> o copiada de YouTube) para ver exactamente cómo quedará tu clase antes de subirla. No modifica la base de datos.
              </p>
            </div>
            <div className="tutorial-sim-presets">
              <button
                type="button"
                className="tutorial-btn-secondary"
                onClick={() => {
                  setSimUrl(SAMPLE_YOUTUBE_URL);
                  setSimTranscript(SAMPLE_TRANSCRIPT_YOUTUBE);
                }}
              >
                Cargar ejemplo YouTube
              </button>
              <button
                type="button"
                className="tutorial-btn-secondary"
                onClick={() => {
                  setSimUrl("https://www.youtube.com/watch?v=3zSS3yODul4");
                  setSimTranscript(SAMPLE_TRANSCRIPT_SRT);
                }}
              >
                Cargar ejemplo .SRT
              </button>
            </div>
          </div>

          <div className="tutorial-sim-grid">
            <div className="tutorial-sim-inputs">
              <label htmlFor="sim-yt-url">1. Enlace de YouTube</label>
              <input
                id="sim-yt-url"
                value={simUrl}
                onChange={e => setSimUrl(e.target.value)}
                placeholder="https://youtu.be/... o https://www.youtube.com/watch?v=..."
              />
              <div className={`tutorial-sim-url-status ${simNormalizedUrl ? "ok" : "warn"}`}>
                {simNormalizedUrl ? (
                  <>
                    <strong>✓ Embed sincronizado listo:</strong> <code>{simNormalizedUrl.embedUrl}</code>
                  </>
                ) : (
                  <>⚠️ Ingresa un enlace válido de YouTube para generar el formato sincronizado.</>
                )}
              </div>

              <div className="tutorial-sim-label-row">
                <label htmlFor="sim-transcript">2. Transcripción cruda (.srt, .vtt o copiada)</label>
                <select
                  aria-label="Duración aproximada por fragmento"
                  value={simBlockSeconds}
                  onChange={e => setSimBlockSeconds(Number(e.target.value) || 180)}
                >
                  <option value={120}>Bloques de ~2 min</option>
                  <option value={180}>Bloques de ~3 min</option>
                  <option value={300}>Bloques de ~5 min</option>
                </select>
              </div>
              <textarea
                id="sim-transcript"
                rows={7}
                value={simTranscript}
                onChange={e => setSimTranscript(e.target.value)}
              />
            </div>

            <div className="tutorial-sim-output">
              <div className="tutorial-sim-meta">
                <span>Formato: <strong>{simResult.format.toUpperCase()}</strong></span>
                <span>Fragmentos: <strong>{simResult.passages.length}</strong></span>
                <span>Duración aprox.: <strong>{simResult.durationLabel}</strong></span>
              </div>

              {simResult.warnings.length > 0 && (
                <div className="tutorial-sim-warning">
                  {simResult.warnings.map((w, i) => <div key={i}>⚠️ {w}</div>)}
                </div>
              )}

              {simResult.passages.length === 0 ? (
                <p className="tutorial-sim-empty">Escribe o carga una transcripción de ejemplo para previsualizar los fragmentos.</p>
              ) : (
                <div className="tutorial-sim-passages">
                  {simResult.passages.map((p, idx) => (
                    <button
                      key={`${p.seconds}-${idx}`}
                      type="button"
                      className={`tutorial-sim-passage ${simSelectedPassage === idx ? "active" : ""}`}
                      onClick={() => setSimSelectedPassage(idx)}
                    >
                      <div className="tutorial-sim-passage-head">
                        <span className="tutorial-sim-time">{p.time}</span>
                        <strong>{p.title}</strong>
                      </div>
                      <p>{p.text}</p>
                      {p.tags && p.tags.length > 0 && (
                        <div className="tutorial-sim-tags">
                          {p.tags.map(tag => <span key={tag}>{tag}</span>)}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
              <p className="tutorial-sim-note">
                Haz clic en cualquier tarjeta para ver cómo el alumno navega entre fragmentos del Folio.
              </p>
            </div>
          </div>
          </section>
        )}

        {/* Preguntas frecuentes */}
        <section className="tutorial-faq" aria-labelledby="tutorial-faq-heading">
          <h2 id="tutorial-faq-heading">Preguntas frecuentes</h2>
          <div className="tutorial-faq-list">
            {visibleFaqs.map(faq => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className={`tutorial-faq-item ${isOpen ? "open" : ""}`}>
                  <button
                    type="button"
                    className="tutorial-faq-q"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  >
                    <span>{faq.question}</span>
                    <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen && <p className="tutorial-faq-a">{faq.answer}</p>}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
