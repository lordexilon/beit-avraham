"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import {
  ALEFATO_CONSONANTS,
  ALEFATO_VOWELS,
  getCircularIndex,
  type AlefatoConsonant
} from "../data/alefato";

type AlefatoTab = "reference" | "vowels" | "flashcards" | "practice";
type DeckType = "consonants" | "vowels";

const IconBookOpen = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

const IconType = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="4 7 4 4 20 4 20 7" />
    <line x1="9" y1="20" x2="15" y2="20" />
    <line x1="12" y1="4" x2="12" y2="20" />
  </svg>
);

const IconLayers = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 12 12 17 22 12" />
    <polyline points="2 17 12 22 22 17" />
  </svg>
);

const IconEdit = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

const IconVolume = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

const IconChevronLeft = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const IconChevronRight = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const IconEraser = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
    <path d="M22 21H7" />
    <path d="m5 11 9 9" />
  </svg>
);

export default function AlefatoSection() {
  const [activeTab, setActiveTab] = useState<AlefatoTab>("reference");
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const playAudio = useCallback((e: MouseEvent, text: string) => {
    e.stopPropagation();
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setAudioNotice("Tu navegador no soporta la síntesis de voz para escuchar la pronunciación.");
      return;
    }
    setAudioNotice(null);
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "he-IL";
    utterance.rate = 0.8;
    window.speechSynthesis.speak(utterance);
  }, []);

  return (
    <div className="alefato-app">
      <nav className="alefato-tabs" role="tablist" aria-label="Secciones del Alefato Hebreo">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reference"}
          className={`alefato-tab ${activeTab === "reference" ? "active" : ""}`}
          onClick={() => setActiveTab("reference")}
        >
          <IconBookOpen />
          <span>Consonantes</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "vowels"}
          className={`alefato-tab ${activeTab === "vowels" ? "active" : ""}`}
          onClick={() => setActiveTab("vowels")}
        >
          <IconType />
          <span>Vocales</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "flashcards"}
          className={`alefato-tab ${activeTab === "flashcards" ? "active" : ""}`}
          onClick={() => setActiveTab("flashcards")}
        >
          <IconLayers />
          <span>Flashcards</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "practice"}
          className={`alefato-tab ${activeTab === "practice" ? "active" : ""}`}
          onClick={() => setActiveTab("practice")}
        >
          <IconEdit />
          <span>Escritura</span>
        </button>
      </nav>

      {audioNotice && (
        <div className="alefato-notice" role="status">
          {audioNotice}
        </div>
      )}

      <div className="alefato-body">
        {activeTab === "reference" && <ConsonantsTab onPlayAudio={playAudio} />}
        {activeTab === "vowels" && <VowelsTab onPlayAudio={playAudio} />}
        {activeTab === "flashcards" && <FlashcardsTab onPlayAudio={playAudio} />}
        {activeTab === "practice" && <PracticeTab onPlayAudio={playAudio} />}
      </div>
    </div>
  );
}

function ConsonantsTab({ onPlayAudio }: { onPlayAudio: (e: MouseEvent, text: string) => void }) {
  return (
    <div className="alefato-panel alefato-fade-in">
      <h2 className="alefato-panel-title">Consonantes y Letras Finales</h2>
      <p className="alefato-panel-sub">
        Haz clic en el icono del altavoz para escuchar la pronunciación. Las letras marcadas en terracota son las formas finales (Sofit).
      </p>
      <div className="alefato-consonants-grid">
        {ALEFATO_CONSONANTS.map(item => (
          <article key={item.id} className="alefato-card">
            <button
              type="button"
              className="alefato-audio-btn"
              onClick={e => onPlayAudio(e, item.letter)}
              aria-label={`Escuchar ${item.name}`}
              title={`Escuchar ${item.name}`}
            >
              <IconVolume />
            </button>
            <div className="alefato-glyphs">
              <div className="alefato-glyph-col">
                <span className="alefato-glyph" lang="he" dir="rtl">{item.letter}</span>
                <span className="alefato-glyph-caption">Normal</span>
              </div>
              {item.final && (
                <div className="alefato-glyph-col">
                  <span className="alefato-glyph is-final" lang="he" dir="rtl">{item.final}</span>
                  <span className="alefato-glyph-caption is-final">Final</span>
                </div>
              )}
            </div>
            <div className="alefato-card-info">
              <h3>{item.name}</h3>
              <p className="alefato-pron">
                <span className="alefato-pron-label">Sonido:</span> {item.pron}
              </p>
              <div className="alefato-badges">
                <span className="alefato-badge-value">Valor: {item.gematria}</span>
                {item.gematriaFinal && (
                  <span className="alefato-badge-final">Final: {item.gematriaFinal}</span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function VowelsTab({ onPlayAudio }: { onPlayAudio: (e: MouseEvent, text: string) => void }) {
  return (
    <div className="alefato-panel alefato-fade-in">
      <h2 className="alefato-panel-title">Sistema de Vocales (Niqqud)</h2>
      <p className="alefato-panel-sub">
        Utilizamos la letra Álef (א) como base para mostrar dónde se coloca el símbolo.
      </p>
      <div className="alefato-vowels-grid">
        {ALEFATO_VOWELS.map(item => (
          <article key={item.id} className="alefato-vowel-card">
            <button
              type="button"
              className="alefato-audio-btn"
              onClick={e => onPlayAudio(e, item.letter)}
              aria-label={`Escuchar vocal ${item.name}`}
              title={`Escuchar vocal ${item.name}`}
            >
              <IconVolume />
            </button>
            <div className="alefato-vowel-box" lang="he" dir="rtl">
              <span>{item.letter}</span>
            </div>
            <div className="alefato-vowel-info">
              <h3>{item.name}</h3>
              <p className="alefato-vowel-pron">Sonido: {item.pron}</p>
              <p className="alefato-vowel-desc">{item.desc}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function FlashcardsTab({ onPlayAudio }: { onPlayAudio: (e: MouseEvent, text: string) => void }) {
  const [deckType, setDeckType] = useState<DeckType>("consonants");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const activeDeck = deckType === "consonants" ? ALEFATO_CONSONANTS : ALEFATO_VOWELS;
  const currentCard = activeDeck[currentIndex] ?? activeDeck[0];

  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [deckType]);

  const handleNext = () => {
    setIsFlipped(false);
    setTimeout(() => setCurrentIndex(prev => getCircularIndex(prev, activeDeck.length, 1)), 150);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setTimeout(() => setCurrentIndex(prev => getCircularIndex(prev, activeDeck.length, -1)), 150);
  };

  const consonantCard = deckType === "consonants" ? (currentCard as AlefatoConsonant) : null;

  return (
    <div className="alefato-flashcards alefato-fade-in">
      <h2 className="alefato-panel-title">Práctica con Flashcards</h2>
      <div className="alefato-deck-switch" role="group" aria-label="Tipo de mazo">
        <button
          type="button"
          className={deckType === "consonants" ? "active" : ""}
          onClick={() => setDeckType("consonants")}
        >
          Consonantes ({ALEFATO_CONSONANTS.length})
        </button>
        <button
          type="button"
          className={deckType === "vowels" ? "active" : ""}
          onClick={() => setDeckType("vowels")}
        >
          Vocales ({ALEFATO_VOWELS.length})
        </button>
      </div>
      <p className="alefato-panel-sub">Haz clic en la tarjeta para revelar la respuesta.</p>

      <div
        className="alefato-flip-stage"
        role="button"
        tabIndex={0}
        aria-pressed={isFlipped}
        aria-label={isFlipped ? `Reverso: ${currentCard.name}` : `Frente: letra ${currentCard.letter}. Pulsa para voltear`}
        onClick={() => setIsFlipped(prev => !prev)}
        onKeyDown={e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setIsFlipped(prev => !prev);
          }
        }}
      >
        <div className={`alefato-flip-inner ${isFlipped ? "is-flipped" : ""}`}>
          <div className="alefato-flip-face alefato-flip-front">
            <button
              type="button"
              className="alefato-flash-audio"
              onClick={e => onPlayAudio(e, currentCard.letter)}
              aria-label={`Escuchar ${currentCard.name}`}
              title={`Escuchar ${currentCard.name}`}
            >
              <IconVolume />
            </button>
            <span className="alefato-flash-glyph" lang="he" dir="rtl">{currentCard.letter}</span>
            {consonantCard?.final && (
              <p className="alefato-flash-final">
                Forma final: <strong lang="he" dir="rtl">{consonantCard.final}</strong>
              </p>
            )}
          </div>

          <div className="alefato-flip-face alefato-flip-back">
            <h3>{currentCard.name}</h3>
            <div className="alefato-flash-box">
              <p className="alefato-flash-label">Pronunciación</p>
              <p className="alefato-flash-value">{currentCard.pron}</p>
            </div>
            {consonantCard ? (
              <div className="alefato-flash-box">
                <p className="alefato-flash-label">Guematría (Valor)</p>
                <p className="alefato-flash-gematria">{consonantCard.gematria}</p>
                {consonantCard.gematriaFinal && (
                  <p className="alefato-flash-extra">Valor Final: {consonantCard.gematriaFinal}</p>
                )}
              </div>
            ) : (
              <div className="alefato-flash-box">
                <p className="alefato-flash-label">Descripción</p>
                <p className="alefato-flash-desc">{"desc" in currentCard ? currentCard.desc : ""}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="alefato-flash-nav">
        <button type="button" className="alefato-nav-circle" onClick={handlePrev} aria-label="Tarjeta anterior">
          <IconChevronLeft />
        </button>
        <span className="alefato-flash-counter">
          {currentIndex + 1} / {activeDeck.length}
        </span>
        <button type="button" className="alefato-nav-circle" onClick={handleNext} aria-label="Tarjeta siguiente">
          <IconChevronRight />
        </button>
      </div>
    </div>
  );
}

function PracticeTab({ onPlayAudio }: { onPlayAudio: (e: MouseEvent, text: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [selectedLetter, setSelectedLetter] = useState<AlefatoConsonant>(ALEFATO_CONSONANTS[0]);
  const [practiceFinal, setPracticeFinal] = useState(false);

  const activeGlyph = practiceFinal && selectedLetter.final ? selectedLetter.final : selectedLetter.letter;

  const drawBackgroundAndClear = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.beginPath();
    ctx.moveTo(20, canvas.height - 60);
    ctx.lineTo(canvas.width - 20, canvas.height - 60);
    ctx.strokeStyle = "#e4d6c0";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "220px serif";
    ctx.fillStyle = "#f3ebd8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(activeGlyph, canvas.width / 2, canvas.height / 2 + 10);
  }, [activeGlyph]);

  useEffect(() => {
    drawBackgroundAndClear();
  }, [drawBackgroundAndClear]);

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const pt = getCanvasPoint(e);
    if (!canvas || !ctx || !pt) return;

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1c355e";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    const pt = getCanvasPoint(e);
    if (!ctx || !pt) return;

    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    canvasRef.current?.getContext("2d")?.beginPath();
  };

  return (
    <div className="alefato-practice alefato-fade-in">
      <h2 className="alefato-panel-title">Taller de Caligrafía</h2>
      <p className="alefato-panel-sub">
        Selecciona una letra y utiliza tu dedo o ratón para trazarla. El hebreo se escribe de derecha a izquierda.
      </p>

      <div className="alefato-practice-controls">
        <label htmlFor="alefato-letter-select">Seleccionar letra:</label>
        <select
          id="alefato-letter-select"
          value={selectedLetter.id}
          onChange={e => {
            const next = ALEFATO_CONSONANTS.find(a => a.id === Number(e.target.value));
            if (next) {
              setSelectedLetter(next);
              setPracticeFinal(false);
            }
          }}
        >
          {ALEFATO_CONSONANTS.map(item => (
            <option key={item.id} value={item.id}>
              {item.letter}{item.final ? ` / ${item.final}` : ""} — {item.name}
            </option>
          ))}
        </select>

        {selectedLetter.final && (
          <div className="alefato-deck-switch" role="group" aria-label="Forma de la letra">
            <button
              type="button"
              className={!practiceFinal ? "active" : ""}
              onClick={() => setPracticeFinal(false)}
            >
              Normal ({selectedLetter.letter})
            </button>
            <button
              type="button"
              className={practiceFinal ? "active" : ""}
              onClick={() => setPracticeFinal(true)}
            >
              Final ({selectedLetter.final})
            </button>
          </div>
        )}
      </div>

      <div className="alefato-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={340}
          height={340}
          className="alefato-canvas"
          aria-label={`Pizarra de caligrafía para la letra ${selectedLetter.name}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        />
        <button
          type="button"
          className="alefato-eraser-btn"
          onClick={drawBackgroundAndClear}
          aria-label="Borrar pizarra"
          title="Borrar trazo"
        >
          <IconEraser />
        </button>
      </div>

      <button
        type="button"
        className="alefato-listen-btn"
        onClick={e => onPlayAudio(e, activeGlyph)}
      >
        <IconVolume />
        <span>Escuchar {selectedLetter.name}</span>
      </button>
    </div>
  );
}
