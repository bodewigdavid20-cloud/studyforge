import React, { useEffect, useMemo, useState } from 'react';
import { SourceLink } from './SourceLink';
import {
  Clock,
  Lightbulb,
  Eye,
  Flag,
  Bookmark,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Copy,
  Check,
  GraduationCap,
} from 'lucide-react';
import type {
  Exercise,
  ExerciseSubtask,
  ModuleData,
  ProgressData,
  SubtaskStatus,
} from '../types';
import { checkNumericAnswer } from '../lib/learning';
import { AssetImage, RichText } from './RichText';
import type { FlagTarget } from './FlagModal';
import { InlineDiscussBox } from './InlineDiscussBox';

interface SubtaskUi {
  input: string;
  error: string;
  checked: boolean;
  status?: SubtaskStatus;
  showHint: boolean;
  showSolution: boolean;
}

const EMPTY_UI: SubtaskUi = {
  input: '',
  error: '',
  checked: false,
  showHint: false,
  showSolution: false,
};

export const ExerciseView: React.FC<{
  modules: ModuleData[];
  progress: ProgressData;
  discussIds: Set<string>;
  discussNotes: Map<string, string>;
  reviewIds: Set<string>;
  onRecord: (
    moduleId: string,
    exercise: Exercise,
    subtask: ExerciseSubtask,
    status: SubtaskStatus,
    answer: string
  ) => Promise<void>;
  onFlag: (target: FlagTarget) => void;
  onSaveDiscuss: (target: FlagTarget, note: string) => Promise<void>;
  onRemoveDiscuss: (target: FlagTarget) => Promise<void>;
  onToggleReview: (target: FlagTarget) => void;
}> = ({
  modules,
  progress,
  discussIds,
  discussNotes,
  reviewIds,
  onRecord,
  onFlag,
  onSaveDiscuss,
  onRemoveDiscuss,
  onToggleReview,
}) => {
  const [selectedModule, setSelectedModule] = useState('all');
  const [active, setActive] = useState<{ moduleId: string; exercise: Exercise } | null>(null);
  const [discussOpen, setDiscussOpen] = useState(false);
  const [ui, setUi] = useState<Record<string, SubtaskUi>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDiscussOpen(false);
  }, [active?.exercise.id]);

  const stats = progress.exerciseStats ?? {};
  const filtered = useMemo(
    () => (selectedModule === 'all' ? modules : modules.filter((m) => m.id === selectedModule)),
    [modules, selectedModule]
  );

  const getUi = (id: string) => ui[id] ?? EMPTY_UI;
  const patch = (id: string, p: Partial<SubtaskUi>) =>
    setUi((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_UI), ...p } }));

  const statusBadge = (s?: SubtaskStatus) =>
    s === 'correct' ? (
      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-300">sicher</span>
    ) : s === 'partial' ? (
      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">teilweise</span>
    ) : s === 'wrong' ? (
      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] text-rose-300">unsicher</span>
    ) : null;

  const copyPrompt = () => {
    const name =
      selectedModule === 'all'
        ? 'Elektrotechnik 1'
        : modules.find((m) => m.id === selectedModule)?.title || selectedModule;
    navigator.clipboard.writeText(
      `Erstelle eine neue klausurnahe Übung (mehrteilig a, b, c) für ${name}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (active) {
    const { moduleId, exercise } = active;
    const topicTitle =
      modules.find((m) => m.id === moduleId)?.topics.find((t) => t.id === exercise.topicId)?.title ||
      exercise.topicId;
    const target: FlagTarget = {
      itemType: 'exercise',
      itemId: exercise.id,
      itemPreview: exercise.title,
      moduleId,
      topicId: exercise.topicId,
    };

    const handleCheck = async (sub: ExerciseSubtask) => {
      const s = getUi(sub.id);
      const res = checkNumericAnswer(s.input, sub.correctAnswer ?? 0, sub.tolerance ?? 0);
      if (!res.valid) {
        patch(sub.id, { error: 'Bitte gib eine gültige Zahl ein (z. B. 6 oder 10,67).' });
        return;
      }
      const status: SubtaskStatus = res.isCorrect ? 'correct' : 'wrong';
      patch(sub.id, { error: '', checked: true, status, showSolution: true });
      await onRecord(moduleId, exercise, sub, status, s.input.trim());
    };

    const handleRate = async (sub: ExerciseSubtask, status: SubtaskStatus) => {
      patch(sub.id, { status });
      await onRecord(moduleId, exercise, sub, status, 'self-check');
    };

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActive(null)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Übersicht
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleReview(target)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${
                reviewIds.has(exercise.id)
                  ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-violet-300'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {reviewIds.has(exercise.id) ? 'Wiederholen ✓' : 'Wiederholen'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!discussIds.has(exercise.id)) {
                  void onSaveDiscuss(target, '');
                  setDiscussOpen(true);
                } else {
                  setDiscussOpen((v) => !v);
                }
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${
                discussIds.has(exercise.id) || discussOpen
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-sky-300'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${discussIds.has(exercise.id) ? 'fill-current' : ''}`} />
              {discussIds.has(exercise.id) ? 'Zum Besprechen vorgemerkt' : 'Besprechen'}
            </button>
            <button
              type="button"
              onClick={() => onFlag(target)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
            >
              <Flag className="h-3.5 w-3.5" /> Fehler melden
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span className="rounded bg-slate-800 px-2 py-0.5 text-indigo-300">{topicTitle}</span>
            <SourceLink prefix="Quelle: " source={exercise.source} />
            {exercise.estimatedMinutes && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> ~{exercise.estimatedMinutes} min
              </span>
            )}
          </div>
          <h2 className="mt-2 text-xl font-bold text-white">{exercise.title}</h2>
          {exercise.examRelevance && (
            <p className="mt-1 text-xs text-amber-300/90">Klausurbezug: {exercise.examRelevance}</p>
          )}
          <div className="mt-4 text-sm text-slate-200">
            <RichText content={exercise.scenario} />
            <AssetImage moduleId={moduleId} imagePath={exercise.image} />
          </div>
        </div>

        {discussOpen ? (
          <InlineDiscussBox
            target={target}
            isAlreadyMarked={discussIds.has(exercise.id)}
            existingNote={discussNotes.get(exercise.id)}
            onSave={onSaveDiscuss}
            onRemove={onRemoveDiscuss}
            onClose={() => setDiscussOpen(false)}
          />
        ) : (
          discussIds.has(exercise.id) &&
          discussNotes.get(exercise.id) && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs text-sky-100">
              <div>
                <span className="font-semibold text-sky-300">Deine Besprechungs-Notiz: </span>
                {discussNotes.get(exercise.id)}
              </div>
              <button
                type="button"
                onClick={() => setDiscussOpen(true)}
                className="shrink-0 font-medium text-sky-300 hover:underline"
              >
                Bearbeiten
              </button>
            </div>
          )
        )}

        {exercise.subtasks.map((sub) => {
          const s = getUi(sub.id);
          const prev = stats[sub.id];
          return (
            <div key={sub.id} className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-base font-bold text-indigo-300">{sub.label}</span>
                <div className="flex items-center gap-2">
                  {statusBadge(s.status ?? prev?.lastStatus)}
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                    {sub.type === 'numeric' ? 'Rechenergebnis' : 'Herleitung / Skizze / Code'}
                  </span>
                </div>
              </div>
              <div className="text-sm text-slate-100">
                <RichText content={sub.task} />
              </div>

              {sub.type === 'numeric' ? (
                <form
                  className="mt-3 space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!s.checked) handleCheck(sub);
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={s.checked}
                      value={s.input}
                      onChange={(e) => patch(sub.id, { input: e.target.value })}
                      placeholder="Ergebnis"
                      className="w-40 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white focus:border-indigo-500 focus:outline-none disabled:opacity-70"
                    />
                    {sub.unit && (
                      <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-sm text-indigo-300">
                        {sub.unit}
                      </span>
                    )}
                    {!s.checked && (
                      <button
                        type="submit"
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        Prüfen
                      </button>
                    )}
                    {(sub.tolerance ?? 0) > 0 && (
                      <span className="text-[11px] text-slate-500">(Toleranz ±{sub.tolerance})</span>
                    )}
                  </div>
                  {s.error && <p className="text-xs text-rose-400">{s.error}</p>}
                  {s.checked && (
                    <div
                      className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold ${
                        s.status === 'correct'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {s.status === 'correct' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                      {s.status === 'correct'
                        ? 'Richtig!'
                        : `Nicht ganz – Zielwert: ${sub.correctAnswer}${sub.unit ? ' ' + sub.unit : ''}`}
                    </div>
                  )}
                </form>
              ) : (
                <textarea
                  rows={4}
                  value={s.input}
                  onChange={(e) => patch(sub.id, { input: e.target.value })}
                  placeholder="Notizen / Ansatz / Code (optional – am besten auf Papier lösen)"
                  className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {sub.hint && (
                  <button
                    type="button"
                    onClick={() => patch(sub.id, { showHint: !s.showHint })}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-amber-300 hover:bg-slate-800"
                  >
                    <Lightbulb className="h-3.5 w-3.5" /> Hinweis
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => patch(sub.id, { showSolution: !s.showSolution })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-indigo-300 hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5" /> Musterlösung
                </button>
              </div>

              {s.showHint && sub.hint && (
                <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
                  <RichText content={sub.hint} />
                </div>
              )}

              {s.showSolution && (
                <div className="mt-3 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 text-sm text-slate-100">
                  <RichText content={sub.solution} />
                  {sub.type === 'open' && (
                    <div className="mt-4 border-t border-slate-800 pt-3">
                      <div className="mb-2 text-xs font-semibold text-slate-400">
                        Wie gut hast du es gelöst?
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['correct', 'Sicher gelöst', 'bg-emerald-600 hover:bg-emerald-500'],
                            ['partial', 'Teilweise', 'bg-amber-600 hover:bg-amber-500'],
                            ['wrong', 'Noch unsicher', 'bg-rose-600 hover:bg-rose-500'],
                          ] as [SubtaskStatus, string, string][]
                        ).map(([st, label, cls]) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleRate(sub, st)}
                            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white ${cls} ${
                              s.status === st ? 'ring-2 ring-white/70' : ''
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Kompakte Fach-Auswahl (ohne langen Erklärtext) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedModule('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              selectedModule === 'all'
                ? 'bg-indigo-600 text-white shadow shadow-indigo-600/25'
                : 'border border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:text-white'
            }`}
          >
            Alle
          </button>
          {modules.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedModule(m.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                selectedModule === m.id
                  ? 'bg-indigo-600 text-white shadow shadow-indigo-600/25'
                  : 'border border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              {m.shortTitle || m.title}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={copyPrompt}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-indigo-500/40 hover:text-indigo-200"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Kopiert!' : 'Neue Übung'}
        </button>
      </div>

      {filtered.map((mod) => {
        const exercises = mod.exercises ?? [];
        const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));
        return (
          <div key={mod.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">{mod.title}</h3>
              <span className="text-xs text-slate-400">{exercises.length} Übung(en)</span>
            </div>
            {exercises.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-800 p-4 text-sm text-slate-500">
                Noch keine Übungen. Im Chat: „Erstelle eine Übung zu …“
              </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              {exercises.map((ex) => {
                const done = ex.subtasks.filter((s) => stats[s.id]?.lastStatus === 'correct').length;
                const tried = ex.subtasks.filter((s) => stats[s.id]).length;
                return (
                  <div
                    key={ex.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition hover:border-slate-700"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-white">{ex.title}</h4>
                        {discussIds.has(ex.id) && <Bookmark className="h-4 w-4 shrink-0 fill-sky-400 text-sky-400" />}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {topicMap.get(ex.topicId) || ex.topicId}
                        {ex.estimatedMinutes ? ` · ~${ex.estimatedMinutes} min` : ''} ·{' '}
                        {ex.difficulty === 'hard' ? 'Schwer' : ex.difficulty === 'medium' ? 'Mittel' : 'Basis'}
                      </p>
                      {ex.examRelevance && (
                        <p className="mt-1.5 text-xs text-slate-400">{ex.examRelevance}</p>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                      <span className="text-xs text-slate-400">
                        <strong className="text-slate-200">{ex.subtasks.length}</strong> Teilaufgaben
                        {tried > 0 && (
                          <span className="ml-2 text-emerald-400">
                            · {done}/{ex.subtasks.length} sicher
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActive({ moduleId: mod.id, exercise: ex });
                          window.scrollTo({ top: 0 });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        Bearbeiten
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
