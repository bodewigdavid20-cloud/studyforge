import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  Activity,
  RotateCcw,
  Lightbulb,
  Flag,
  CheckCircle2,
  BookOpen,
  Filter,
} from 'lucide-react';
import type { Flashcard, ModuleData, ProgressData } from '../types';
import { isCardDue, reviewCardSm2 } from '../lib/learning';
import { AssetImage, RichText } from './RichText';
import { SourceLink } from './SourceLink';
import type { FlagTarget } from './FlagModal';

export interface FlashcardSessionPreset {
  moduleId?: string;
  topicId?: string;
  mode?: 'due' | 'cram';
}

interface EnrichedCard {
  card: Flashcard;
  moduleId: string;
  moduleTitle: string;
  topicTitle: string;
}

export const FlashcardTrainer: React.FC<{
  modules: ModuleData[];
  progress: ProgressData;
  preset: FlashcardSessionPreset | null;
  onClearPreset: () => void;
  onRateCard: (cardId: string, nextState: ReturnType<typeof reviewCardSm2>) => Promise<void>;
  onFlag: (target: FlagTarget) => void;
}> = ({ modules, progress, preset, onClearPreset, onRateCard, onFlag }) => {
  const [selectedModule, setSelectedModule] = useState<string>(preset?.moduleId || 'all');
  const [selectedTopic, setSelectedTopic] = useState<string>(preset?.topicId || 'all');
  const [mode, setMode] = useState<'due' | 'cram'>(preset?.mode || 'due');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');

  const [sessionQueue, setSessionQueue] = useState<EnrichedCard[] | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(0);

  useEffect(() => {
    if (preset) {
      setSelectedModule(preset.moduleId || 'all');
      setSelectedTopic(preset.topicId || 'all');
      setMode(preset.mode || 'due');
      setSessionQueue(null);
      onClearPreset();
    }
  }, [preset, onClearPreset]);

  const availableTopics = useMemo(() => {
    if (selectedModule === 'all') return [];
    const mod = modules.find((m) => m.id === selectedModule);
    return mod ? mod.topics : [];
  }, [modules, selectedModule]);

  const matchingCards: EnrichedCard[] = useMemo(() => {
    const list: EnrichedCard[] = [];
    for (const mod of modules) {
      if (selectedModule !== 'all' && mod.id !== selectedModule) continue;
      const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));
      for (const card of mod.cards) {
        if (selectedTopic !== 'all' && card.topicId !== selectedTopic) continue;
        if (difficultyFilter !== 'all' && card.difficulty !== difficultyFilter) continue;
        if (mode === 'due' && !isCardDue(card.id, progress.cardStates)) continue;
        list.push({
          card,
          moduleId: mod.id,
          moduleTitle: mod.shortTitle || mod.title,
          topicTitle: topicMap.get(card.topicId) || card.topicId,
        });
      }
    }
    return list;
  }, [modules, selectedModule, selectedTopic, difficultyFilter, mode, progress.cardStates]);

  const startSession = (shuffle = false) => {
    const copy = [...matchingCards];
    if (shuffle) {
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
    }
    setSessionQueue(copy);
    setCurrentIdx(0);
    setRevealed(false);
    setShowHint(false);
    setReviewedInSession(0);
  };

  const activeItem = sessionQueue && currentIdx < sessionQueue.length ? sessionQueue[currentIdx] : null;

  const handleGrade = async (rating: 1 | 2 | 3 | 4) => {
    if (!activeItem || !sessionQueue) return;
    const prev = progress.cardStates[activeItem.card.id];
    const nextState = reviewCardSm2(prev, rating);
    await onRateCard(activeItem.card.id, nextState);

    setReviewedInSession((n) => n + 1);
    setRevealed(false);
    setShowHint(false);

    if (rating === 1) {
      // Karte ans Ende der aktuellen Sitzung anhängen, bis sie sitzt!
      setSessionQueue([...sessionQueue, activeItem]);
    }
    setCurrentIdx((idx) => idx + 1);
  };

  // Tastatur-Shortcuts im Lernmodus
  useEffect(() => {
    if (!activeItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key.toLowerCase() === 'h' && activeItem.card.hint) {
        setShowHint((s) => !s);
      } else if (revealed) {
        if (e.key === '1') handleGrade(1);
        if (e.key === '2') handleGrade(2);
        if (e.key === '3') handleGrade(3);
        if (e.key === '4') handleGrade(4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Sitzung abgeschlossen
  if (sessionQueue && currentIdx >= sessionQueue.length) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-bold text-white">Stapel durchgearbeitet!</h2>
        <p className="mt-2 text-slate-400">
          Du hast in dieser Runde <strong className="text-white">{reviewedInSession}</strong> Bewertungen abgeschlossen.
          Alle Intervalle wurden in <code className="text-slate-300">data/progress.json</code> gespeichert.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setSessionQueue(null)}
            className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
          >
            Zurück zur Stapel-Auswahl
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('cram');
              setSessionQueue(null);
            }}
            className="rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-medium text-slate-950 hover:bg-indigo-500"
          >
            Freies Pauken öffnen
          </button>
        </div>
      </div>
    );
  }

  // Aktive Karte
  if (activeItem && sessionQueue) {
    const { card, moduleId, moduleTitle, topicTitle } = activeItem;
    const prev = progress.cardStates[card.id];
    const previewState1 = reviewCardSm2(prev, 1);
    const previewState2 = reviewCardSm2(prev, 2);
    const previewState3 = reviewCardSm2(prev, 3);
    const previewState4 = reviewCardSm2(prev, 4);

    const fmtDays = (d: number) => (d === 0 ? 'sofort' : d === 1 ? '1 Tag' : `${d} Tage`);

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSessionQueue(null)}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
            >
              ← Stapel beenden
            </button>
            <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 font-medium text-indigo-300">
              {moduleTitle}
            </span>
            <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300">{topicTitle}</span>
          </div>

          <div className="flex items-center gap-3">
            <span>
              Karte <strong className="text-white">{currentIdx + 1}</strong> / {sessionQueue.length}
            </span>
            <button
              type="button"
              onClick={() =>
                onFlag({
                  itemType: 'flashcard',
                  itemId: card.id,
                  itemPreview: card.front.slice(0, 120),
                  moduleId,
                  topicId: card.topicId,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
            >
              <Flag className="h-3.5 w-3.5" />
              Fehler melden
            </button>
          </div>
        </div>

        {/* Fortschrittsbalken */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${Math.round(((currentIdx + 1) / sessionQueue.length) * 100)}%` }}
          />
        </div>

        {/* Kartenkörper */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-xl">
          <div className="mb-4 flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
              <SourceLink prefix="Quelle: " source={card.source} textClassName="text-slate-200" />
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                card.difficulty === 'hard'
                  ? 'bg-rose-500/15 text-rose-300'
                  : card.difficulty === 'medium'
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {card.difficulty === 'hard' ? 'Schwer' : card.difficulty === 'medium' ? 'Mittel' : 'Basis'}
            </span>
          </div>

          <div className="text-base sm:text-lg text-slate-100">
            <RichText content={card.front} />
            <AssetImage moduleId={moduleId} imagePath={card.image} />
          </div>

          {card.hint && !revealed && (
            <div className="mt-5">
              {!showHint ? (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Hinweis anzeigen (Taste H)
                </button>
              ) : (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                  <span className="font-semibold">Hinweis: </span>
                  <RichText content={card.hint} className="inline" />
                </div>
              )}
            </div>
          )}

          {revealed && (
            <div className="mt-6 border-t border-slate-800 pt-6">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Antwort & Herleitung
              </div>
              <div className="text-base text-slate-100">
                <RichText content={card.back} />
                <AssetImage moduleId={moduleId} imagePath={card.backImage} />
              </div>
            </div>
          )}

          <div className="mt-8">
            {!revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="w-full rounded-xl bg-indigo-500 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
              >
                Antwort aufdecken (Leertaste)
              </button>
            ) : (
              <div className="space-y-2">
                <div className="text-center text-xs text-slate-400">
                  Wie sicher saß die Antwort? (Tasten 1–4)
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => handleGrade(1)}
                    className="flex flex-col items-center rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <span className="text-sm font-semibold">1 · Nochmal</span>
                    <span className="text-[11px] opacity-80">{fmtDays(previewState1.intervalDays)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrade(2)}
                    className="flex flex-col items-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-amber-300 transition hover:bg-amber-500/20"
                  >
                    <span className="text-sm font-semibold">2 · Schwer</span>
                    <span className="text-[11px] opacity-80">{fmtDays(previewState2.intervalDays)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrade(3)}
                    className="flex flex-col items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-emerald-300 transition hover:bg-emerald-500/20"
                  >
                    <span className="text-sm font-semibold">3 · Gut</span>
                    <span className="text-[11px] opacity-80">{fmtDays(previewState3.intervalDays)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrade(4)}
                    className="flex flex-col items-center rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-sky-300 transition hover:bg-sky-500/20"
                  >
                    <span className="text-sm font-semibold">4 · Leicht</span>
                    <span className="text-[11px] opacity-80">{fmtDays(previewState4.intervalDays)}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Stapel-Konfiguration / Auswahl
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">Lernkarten-Trainer</h2>
            <p className="mt-1 text-sm text-slate-400">
              Spaced Repetition für den Alltag oder freies Pauken vor der Klausur – inkl. LaTeX, Code & Schaltbildern.
            </p>
          </div>

          {/* Modus-Umschalter */}
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setMode('due')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                mode === 'due'
                  ? 'bg-indigo-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Fällige Karten (Spaced Repetition)
            </button>
            <button
              type="button"
              onClick={() => setMode('cram')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                mode === 'cram'
                  ? 'bg-indigo-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Freies Pauken (Alle Karten)
            </button>
          </div>
        </div>

        {/* Filterleiste */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Fach / Modul</label>
            <select
              value={selectedModule}
              onChange={(e) => {
                setSelectedModule(e.target.value);
                setSelectedTopic('all');
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Alle Fächer ({modules.length})</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Thema</label>
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              disabled={selectedModule === 'all'}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white disabled:opacity-50 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Alle Themen</option>
              {availableTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Schwierigkeit</label>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Alle Schwierigkeitsgrade</option>
              <option value="easy">Basis</option>
              <option value="medium">Mittel</option>
              <option value="hard">Schwer</option>
            </select>
          </div>
        </div>

        {/* Start-Box */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-white">
                {matchingCards.length}{' '}
                {mode === 'due' ? 'fällige Karten bereit' : 'Karten in dieser Auswahl'}
              </div>
              <div className="text-xs text-slate-400">
                Tastatursteuerung aktiv: Leertaste (Aufdecken), H (Hinweis), 1–4 (Bewerten)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {matchingCards.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => startSession(false)}
                  className="rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-indigo-600/20 hover:bg-indigo-500"
                >
                  Jetzt starten
                </button>
                <button
                  type="button"
                  onClick={() => startSession(true)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  Gemischt starten
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setMode('cram')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20"
              >
                <Filter className="h-3.5 w-3.5" />
                Keine Karte fällig – Zu „Freies Pauken“ wechseln
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Karten-Vorschau Liste */}
      {matchingCards.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Enthaltene Karten ({matchingCards.length})
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {matchingCards.map(({ card, moduleTitle, topicTitle }) => {
              const st = progress.cardStates[card.id];
              return (
                <div
                  key={card.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4 text-sm"
                >
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                    <span>
                      <strong className="text-indigo-300">{moduleTitle}</strong> · {topicTitle}
                    </span>
                    <span>{st ? `Intervall: ${st.intervalDays}d` : 'Neu'}</span>
                  </div>
                  <div className="text-slate-200 line-clamp-3">
                    <RichText content={card.front} />
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500">
                    <SourceLink prefix="Quelle: " source={card.source} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
