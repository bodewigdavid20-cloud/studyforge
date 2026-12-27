import React, { useEffect, useMemo, useState } from 'react';
import { SourceLink } from './SourceLink';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  Flag,
  BookOpen,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Copy,
  Check,
  Bookmark,
  ChevronDown,
  ChevronUp,
  FolderArchive,
  History,
  Trophy,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import type { ModuleData, ProgressData, Quiz, QuizHistoryEntry, QuizQuestion } from '../types';
import { checkNumericAnswer, getProblemQuestions } from '../lib/learning';
import { AssetImage, RichText } from './RichText';
import type { FlagTarget } from './FlagModal';
import { InlineDiscussBox } from './InlineDiscussBox';

export interface QuizStartPreset {
  mode: 'quiz' | 'problems' | 'review';
  moduleId?: string;
  quizId?: string;
}

interface ActiveQuestionEntry {
  moduleId: string;
  moduleTitle: string;
  topicTitle: string;
  question: QuizQuestion;
}

interface ActiveQuizSession {
  quizId: string;
  title: string;
  moduleId: string;
  startedAt: number;
  entries: ActiveQuestionEntry[];
}

interface QuestionAnswerState {
  selectedMc: number | null;
  selectedTf: boolean | null;
  numericInput: string;
  submitted: boolean;
  correct: boolean;
}

const EMPTY_ANSWER: QuestionAnswerState = {
  selectedMc: null,
  selectedTf: null,
  numericInput: '',
  submitted: false,
  correct: false,
};

const QUIZ_DRAFTS_KEY = 'studyforge_quiz_drafts_v1';
const ACTIVE_QUIZ_ID_KEY = 'studyforge_active_quiz_id_v1';

interface SavedQuizDraft {
  session: ActiveQuizSession;
  qIdx: number;
  answers: Record<number, QuestionAnswerState>;
  updatedAt: number;
}

function loadQuizDrafts(): Record<string, SavedQuizDraft> {
  try {
    const raw = localStorage.getItem(QUIZ_DRAFTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveQuizDrafts(drafts: Record<string, SavedQuizDraft>): void {
  try {
    localStorage.setItem(QUIZ_DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // ignore storage quota errors
  }
}

function getActiveQuizId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_QUIZ_ID_KEY);
  } catch {
    return null;
  }
}

function setActiveQuizId(quizId: string | null): void {
  try {
    if (quizId) localStorage.setItem(ACTIVE_QUIZ_ID_KEY, quizId);
    else localStorage.removeItem(ACTIVE_QUIZ_ID_KEY);
  } catch {
    // ignore
  }
}

function formatHistoryDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

function formatDurationCompact(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '–';
  if (sec > 10800) return '>3h (pausiert)';
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm > 0 ? `${h}h ${rm}m` : `${h}h`;
}

function getScorePillClass(pct: number): string {
  if (pct >= 80) return 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300';
  if (pct >= 50) return 'border-amber-500/35 bg-amber-500/15 text-amber-300';
  return 'border-rose-500/35 bg-rose-500/15 text-rose-300';
}

function getScoreBarClass(pct: number): string {
  if (pct >= 80) return 'bg-emerald-500';
  if (pct >= 50) return 'bg-amber-400';
  return 'bg-rose-500';
}

const QuizHistoryTrigger: React.FC<{
  attempts: QuizHistoryEntry[];
  expanded: boolean;
  onToggle: () => void;
}> = ({ attempts, expanded, onToggle }) => {
  if (attempts.length === 0) return null;
  const recent = attempts.slice(-4);
  const hasMore = attempts.length > 4;

  return (
    <button
      type="button"
      onClick={onToggle}
      title="Quiz-Historie ein-/ausblenden"
      className={`mt-1.5 inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border px-2 py-1 text-[11px] transition ${
        expanded
          ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
          : 'border-slate-700/80 bg-slate-950/70 text-slate-300 hover:border-slate-600 hover:bg-slate-800/70'
      }`}
    >
      <History className="h-3 w-3 shrink-0 text-indigo-400" />
      <span className="font-semibold text-slate-200">{attempts.length}×</span>
      <span className="text-slate-500">·</span>
      {hasMore && <span className="text-slate-500">…</span>}
      {recent.map((run, idx) => {
        const pct = run.total > 0 ? Math.round((run.score / run.total) * 100) : 0;
        return (
          <React.Fragment key={run.id}>
            {idx > 0 && <span className="text-slate-500">→</span>}
            <span
              className={`rounded border px-1.5 py-0.2 font-semibold tabular-nums ${getScorePillClass(pct)}`}
            >
              {run.score}/{run.total}
            </span>
          </React.Fragment>
        );
      })}
      {expanded ? (
        <ChevronUp className="ml-0.5 h-3 w-3 shrink-0 text-slate-400" />
      ) : (
        <ChevronDown className="ml-0.5 h-3 w-3 shrink-0 text-slate-400" />
      )}
    </button>
  );
};

const QuizHistoryDetails: React.FC<{
  attempts: QuizHistoryEntry[];
}> = ({ attempts }) => {
  if (attempts.length === 0) return null;

  const pcts = attempts.map((a) => (a.total > 0 ? (a.score / a.total) * 100 : 0));
  const avgPct = Math.round(pcts.reduce((sum, p) => sum + p, 0) / pcts.length);
  const bestRun = attempts.reduce((best, cur) => {
    const curPct = cur.total > 0 ? cur.score / cur.total : 0;
    const bestPct = best.total > 0 ? best.score / best.total : 0;
    return curPct >= bestPct ? cur : best;
  }, attempts[0]);
  const bestPct = bestRun.total > 0 ? Math.round((bestRun.score / bestRun.total) * 100) : 0;

  let trendDelta: number | null = null;
  if (attempts.length >= 2) {
    const lastPct = Math.round(pcts[pcts.length - 1]);
    const prevPct = Math.round(pcts[pcts.length - 2]);
    trendDelta = lastPct - prevPct;
  }

  const newestFirst = [...attempts].reverse();

  return (
    <div className="border-t border-slate-800/80 bg-slate-950/75 px-4 py-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
        <span className="text-slate-400">
          Durchläufe: <strong className="text-slate-100">{attempts.length}</strong>
        </span>
        <span className="text-slate-400">
          Ø:{' '}
          <strong
            className={
              avgPct >= 80
                ? 'text-emerald-300'
                : avgPct >= 50
                ? 'text-amber-300'
                : 'text-rose-300'
            }
          >
            {avgPct} %
          </strong>
        </span>
        <span className="inline-flex items-center gap-1 text-slate-400">
          <Trophy className="h-3 w-3 text-amber-400" />
          Bestwert:{' '}
          <strong className="text-slate-100">
            {bestRun.score}/{bestRun.total} ({bestPct} %)
          </strong>
        </span>
        {trendDelta !== null && (
          <span
            className={`inline-flex items-center gap-0.5 font-semibold ${
              trendDelta > 0
                ? 'text-emerald-400'
                : trendDelta < 0
                ? 'text-rose-400'
                : 'text-slate-400'
            }`}
          >
            {trendDelta > 0 ? (
              <TrendingUp className="h-3 w-3" />
            ) : trendDelta < 0 ? (
              <TrendingDown className="h-3 w-3" />
            ) : null}
            {trendDelta > 0 ? `+${trendDelta} %` : `${trendDelta} %`} zum Vorlauf
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {newestFirst.map((run, revIdx) => {
          const runNumber = attempts.length - revIdx;
          const pct = run.total > 0 ? Math.round((run.score / run.total) * 100) : 0;
          return (
            <div
              key={run.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800/70 bg-slate-900/60 px-2.5 py-1.5 text-[11px]"
            >
              <span className="w-6 shrink-0 font-mono text-slate-500">#{runNumber}</span>
              <span className="shrink-0 text-slate-300 tabular-nums">
                {formatHistoryDate(run.timestamp)}
              </span>
              <div className="hidden sm:flex flex-1 items-center px-2">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${getScoreBarClass(pct)}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
              <span
                className={`ml-auto sm:ml-0 rounded border px-1.5 py-0.5 font-semibold tabular-nums ${getScorePillClass(pct)}`}
              >
                {run.score}/{run.total} · {pct} %
              </span>
              <span className="inline-flex items-center gap-0.5 text-slate-400 tabular-nums">
                <Clock className="h-3 w-3 text-slate-500" />
                {formatDurationCompact(run.durationSec)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

function refreshSessionQuestions(
  saved: ActiveQuizSession,
  modules: ModuleData[]
): ActiveQuizSession {
  const byId = new Map<string, QuizQuestion>();
  for (const mod of modules) {
    for (const qz of mod.quizzes) {
      for (const q of qz.questions) {
        byId.set(q.id, q);
      }
    }
  }
  return {
    ...saved,
    entries: saved.entries.map((entry) => ({
      ...entry,
      question: byId.get(entry.question.id) ?? entry.question,
    })),
  };
}

export const QuizRunner: React.FC<{
  modules: ModuleData[];
  progress: ProgressData;
  preset: QuizStartPreset | null;
  onClearPreset: () => void;
  onRecordAnswer: (
    moduleId: string,
    question: QuizQuestion,
    isCorrect: boolean,
    userAnswerStr: string
  ) => Promise<void>;
  onFinishQuiz: (entry: {
    quizId: string;
    quizTitle: string;
    moduleId: string;
    score: number;
    total: number;
    durationSec: number;
  }) => Promise<void>;
  onFlag: (target: FlagTarget) => void;
  discussIds: Set<string>;
  discussNotes: Map<string, string>;
  onSaveDiscuss: (target: FlagTarget, note: string) => Promise<void>;
  onRemoveDiscuss: (target: FlagTarget) => Promise<void>;
  reviewIds: Set<string>;
  onToggleReview: (target: FlagTarget) => void;
}> = ({
  modules,
  progress,
  preset,
  onClearPreset,
  onRecordAnswer,
  onFinishQuiz,
  onFlag,
  discussIds,
  discussNotes,
  onSaveDiscuss,
  onRemoveDiscuss,
  reviewIds,
  onToggleReview,
}) => {
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [drafts, setDrafts] = useState<Record<string, SavedQuizDraft>>(() => loadQuizDrafts());
  const [session, setSession] = useState<ActiveQuizSession | null>(() => {
    const activeId = getActiveQuizId();
    if (!activeId) return null;
    const saved = loadQuizDrafts()[activeId];
    return saved ? refreshSessionQuestions(saved.session, modules) : null;
  });
  const [qIdx, setQIdx] = useState<number>(() => {
    const activeId = getActiveQuizId();
    if (!activeId) return 0;
    const saved = loadQuizDrafts()[activeId];
    return saved ? Math.min(saved.qIdx, Math.max(0, saved.session.entries.length - 1)) : 0;
  });
  const [finished, setFinished] = useState(false);
  const [quizSaved, setQuizSaved] = useState(false);

  // Antworten pro Frage-Index speichern, damit man jederzeit vor & zurück navigieren kann!
  const [answers, setAnswers] = useState<Record<number, QuestionAnswerState>>(() => {
    const activeId = getActiveQuizId();
    if (!activeId) return {};
    const saved = loadQuizDrafts()[activeId];
    return saved?.answers ?? {};
  });
  const [numericError, setNumericError] = useState<string>('');
  const [expandedSummaryIdx, setExpandedSummaryIdx] = useState<number | null>(null);
  const [discussOpenId, setDiscussOpenId] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [expandedHistoryQuizId, setExpandedHistoryQuizId] = useState<string | null>(null);

  useEffect(() => {
    setDiscussOpenId(null);
  }, [qIdx, finished, session?.startedAt]);

  // Laufenden Quiz-Stand automatisch in localStorage sichern
  useEffect(() => {
    if (!session) return;
    if (finished) {
      setActiveQuizId(null);
      setDrafts((prev) => {
        if (!prev[session.quizId]) return prev;
        const next = { ...prev };
        delete next[session.quizId];
        saveQuizDrafts(next);
        return next;
      });
      return;
    }
    setActiveQuizId(session.quizId);
    setDrafts((prev) => {
      const next: Record<string, SavedQuizDraft> = {
        ...prev,
        [session.quizId]: {
          session,
          qIdx,
          answers,
          updatedAt: Date.now(),
        },
      };
      saveQuizDrafts(next);
      return next;
    });
  }, [session, qIdx, answers, finished]);

  const clearDraft = (quizId: string) => {
    setDrafts((prev) => {
      if (!prev[quizId]) return prev;
      const next = { ...prev };
      delete next[quizId];
      saveQuizDrafts(next);
      return next;
    });
    if (getActiveQuizId() === quizId) {
      setActiveQuizId(null);
    }
  };

  const leaveToOverview = () => {
    setActiveQuizId(null);
    setSession(null);
  };

  const resumeDraft = (quizId: string) => {
    const saved = drafts[quizId];
    if (!saved) return;
    setSession(refreshSessionQuestions(saved.session, modules));
    setQIdx(Math.min(saved.qIdx, Math.max(0, saved.session.entries.length - 1)));
    setAnswers(saved.answers ?? {});
    setFinished(false);
    setQuizSaved(false);
    setNumericError('');
    setExpandedSummaryIdx(null);
    setActiveQuizId(quizId);
  };

  const problemItems = useMemo(
    () => getProblemQuestions(modules, progress, selectedModule),
    [modules, progress, selectedModule]
  );

  const reviewEntries = useMemo(() => {
    const list: ActiveQuestionEntry[] = [];
    const seen = new Set<string>();
    for (const mod of modules) {
      if (selectedModule !== 'all' && mod.id !== selectedModule) continue;
      const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));
      for (const qz of mod.quizzes) {
        for (const q of qz.questions) {
          if (reviewIds.has(q.id) && !seen.has(q.id)) {
            seen.add(q.id);
            list.push({
              moduleId: mod.id,
              moduleTitle: mod.shortTitle || mod.title,
              topicTitle: topicMap.get(q.topicId) || q.topicId,
              question: q,
            });
          }
        }
      }
    }
    return list;
  }, [modules, reviewIds, selectedModule]);

  const startSession = (nextSession: ActiveQuizSession) => {
    setSession(nextSession);
    setQIdx(0);
    setFinished(false);
    setQuizSaved(false);
    setAnswers({});
    setNumericError('');
    setExpandedSummaryIdx(null);
  };

  const launchStandardQuiz = (mod: ModuleData, quiz: Quiz, forceRestart = false) => {
    if (!forceRestart && drafts[quiz.id]) {
      resumeDraft(quiz.id);
      return;
    }
    if (forceRestart) {
      clearDraft(quiz.id);
    }
    const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));
    startSession({
      quizId: quiz.id,
      title: quiz.title,
      moduleId: mod.id,
      startedAt: Date.now(),
      entries: quiz.questions.map((q) => ({
        moduleId: mod.id,
        moduleTitle: mod.shortTitle || mod.title,
        topicTitle: topicMap.get(q.topicId) || q.topicId,
        question: q,
      })),
    });
  };

  const launchProblemsQuiz = (filterModId?: string) => {
    const items = getProblemQuestions(modules, progress, filterModId);
    if (items.length === 0) return;
    startSession({
      quizId: 'problem-training',
      title: 'Gezieltes Problemfragen-Training',
      moduleId: filterModId && filterModId !== 'all' ? filterModId : items[0].moduleId,
      startedAt: Date.now(),
      entries: items.map((it) => ({
        moduleId: it.moduleId,
        moduleTitle: it.moduleTitle,
        topicTitle: it.topicTitle,
        question: it.question,
      })),
    });
  };

  const launchReviewQuiz = (filterModId?: string) => {
    const list: ActiveQuestionEntry[] = [];
    const seen = new Set<string>();
    for (const mod of modules) {
      if (filterModId && filterModId !== 'all' && mod.id !== filterModId) continue;
      const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));
      for (const qz of mod.quizzes) {
        for (const q of qz.questions) {
          if (reviewIds.has(q.id) && !seen.has(q.id)) {
            seen.add(q.id);
            list.push({
              moduleId: mod.id,
              moduleTitle: mod.shortTitle || mod.title,
              topicTitle: topicMap.get(q.topicId) || q.topicId,
              question: q,
            });
          }
        }
      }
    }
    if (list.length === 0) return;
    startSession({
      quizId: 'review-training',
      title: 'Wiederholungs-Quiz (Vorgemerkt)',
      moduleId: filterModId && filterModId !== 'all' ? filterModId : list[0].moduleId,
      startedAt: Date.now(),
      entries: list,
    });
  };

  useEffect(() => {
    if (!preset) return;
    if (preset.mode === 'problems') {
      if (preset.moduleId) setSelectedModule(preset.moduleId);
      launchProblemsQuiz(preset.moduleId);
    } else if (preset.mode === 'review') {
      if (preset.moduleId) setSelectedModule(preset.moduleId);
      launchReviewQuiz(preset.moduleId);
    } else if (preset.mode === 'quiz' && preset.quizId) {
      for (const mod of modules) {
        const qz = mod.quizzes.find((q) => q.id === preset.quizId);
        if (qz) {
          launchStandardQuiz(mod, qz);
          break;
        }
      }
    }
    onClearPreset();
  });

  // Aktive Sitzung
  if (session) {
    // 1) Abschluss-Auswertung (mit Aufklappen, Zurückspringen & Besprechen-Button pro Frage!)
    if (finished) {
      const score = session.entries.filter((_, idx) => answers[idx]?.correct).length;
      const pct = Math.round((score / session.entries.length) * 100);
      const wrongEntries = session.entries.filter((_, idx) => !answers[idx]?.correct);

      return (
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-xl">
          <div className="text-center">
            <div
              className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-bold ${
                pct >= 75
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : pct >= 50
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              {pct}%
            </div>
            <h2 className="text-2xl font-bold text-white">{session.title} abgeschlossen</h2>
            <p className="mt-1 text-sm text-slate-400">
              Du hast <strong className="text-white">{score}</strong> von{' '}
              <strong className="text-white">{session.entries.length}</strong> Fragen richtig gelöst.
              Klicke auf eine Frage, um sie nochmal anzuschauen oder für den Chat vorzumerken.
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            {session.entries.map((entry, idx) => {
              const ans = answers[idx];
              const correct = Boolean(ans?.correct);
              const q = entry.question;
              const isExpanded = expandedSummaryIdx === idx;
              const isMarked = discussIds.has(q.id);

              return (
                <div
                  key={q.id + idx}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
                    <button
                      type="button"
                      onClick={() => setExpandedSummaryIdx(isExpanded ? null : idx)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {correct ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
                      )}
                      <div className="min-w-0 flex-1 truncate text-slate-200">
                        <span className="mr-2 text-xs text-slate-400">#{idx + 1} [{entry.topicTitle}]</span>
                        {q.question.replace(/\$+/g, '')}
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onToggleReview({
                            itemType: 'question',
                            itemId: q.id,
                            itemPreview: q.question.slice(0, 120),
                            moduleId: entry.moduleId,
                            topicId: q.topicId,
                          })
                        }
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs ${
                          reviewIds.has(q.id)
                            ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-violet-500/40 hover:text-violet-300'
                        }`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {reviewIds.has(q.id) ? 'Wiederholen ✓' : 'Wiederholen'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isMarked) {
                            void onSaveDiscuss(
                              {
                                itemType: 'question',
                                itemId: q.id,
                                itemPreview: q.question.slice(0, 120),
                                moduleId: entry.moduleId,
                                topicId: q.topicId,
                              },
                              ''
                            );
                            setExpandedSummaryIdx(idx);
                            setDiscussOpenId(q.id);
                          } else if (discussOpenId === q.id) {
                            setDiscussOpenId(null);
                          } else {
                            setExpandedSummaryIdx(idx);
                            setDiscussOpenId(q.id);
                          }
                        }}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs ${
                          isMarked || discussOpenId === q.id
                            ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-sky-500/40 hover:text-sky-300'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${isMarked ? 'fill-current' : ''}`} />
                        {isMarked ? 'Vorgemerkt' : 'Besprechen'}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-800/80 bg-slate-900/40 px-4 py-3.5 text-sm space-y-2.5">
                      <div className="text-slate-100">
                        <RichText content={q.question} />
                      </div>
                      {q.type === 'mc' &&
                        ans &&
                        !ans.correct &&
                        ans.selectedMc !== null &&
                        q.optionExplanations?.[ans.selectedMc] && (
                          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                            <span className="font-semibold text-rose-300">Dein Gedankenfehler: </span>
                            <RichText content={q.optionExplanations[ans.selectedMc]} className="inline" />
                          </div>
                        )}
                      {q.type === 'tf' && ans && !ans.correct && q.wrongExplanation && (
                        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                          <span className="font-semibold text-rose-300">Dein Gedankenfehler: </span>
                          <RichText content={q.wrongExplanation} className="inline" />
                        </div>
                      )}
                      {q.type === 'mc' && (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                          <span className="font-semibold">Richtige Antwort: </span>
                          <RichText content={q.options[q.correctIndex]} className="inline" />
                        </div>
                      )}
                      {q.type === 'tf' && (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                          <span className="font-semibold">Richtige Antwort: </span>
                          {q.correctBoolean ? 'Wahr' : 'Falsch'}
                        </div>
                      )}
                      <div className="text-xs text-slate-300">
                        <RichText content={q.explanation} />
                      </div>
                      {discussOpenId === q.id ? (
                        <InlineDiscussBox
                          target={{
                            itemType: 'question',
                            itemId: q.id,
                            itemPreview: q.question.slice(0, 120),
                            moduleId: entry.moduleId,
                            topicId: q.topicId,
                          }}
                          isAlreadyMarked={isMarked}
                          existingNote={discussNotes.get(q.id)}
                          onSave={onSaveDiscuss}
                          onRemove={onRemoveDiscuss}
                          onClose={() => setDiscussOpenId(null)}
                        />
                      ) : (
                        isMarked &&
                        discussNotes.get(q.id) && (
                          <div className="flex items-start justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-100">
                            <div>
                              <span className="font-semibold text-sky-300">Deine Notiz: </span>
                              {discussNotes.get(q.id)}
                            </div>
                            <button
                              type="button"
                              onClick={() => setDiscussOpenId(q.id)}
                              className="shrink-0 text-sky-300 hover:underline"
                            >
                              Bearbeiten
                            </button>
                          </div>
                        )
                      )}
                      <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                        <SourceLink prefix="Quelle: " source={q.source} />
                        <button
                          type="button"
                          onClick={() => {
                            setFinished(false);
                            setQIdx(idx);
                          }}
                          className="text-indigo-400 hover:underline"
                        >
                          Frage in Vollansicht öffnen →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setFinished(false);
                setQIdx(session.entries.length - 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Zurück zu den Fragen
            </button>
            <button
              type="button"
              onClick={leaveToOverview}
              className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
            >
              Quiz-Übersicht
            </button>
            {wrongEntries.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  startSession({
                    ...session,
                    title: `${session.title} (Fehler-Wiederholung)`,
                    startedAt: Date.now(),
                    entries: wrongEntries,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <RotateCcw className="h-4 w-4" />
                Falsche Fragen wiederholen ({wrongEntries.length})
              </button>
            )}
          </div>
        </div>
      );
    }

    // 2) Einzelne Frage
    const active = session.entries[qIdx];
    const q = active.question;
    const currentAns = answers[qIdx] ?? EMPTY_ANSWER;

    const patchAnswer = (patch: Partial<QuestionAnswerState>) => {
      setAnswers((prev) => ({
        ...prev,
        [qIdx]: { ...(prev[qIdx] ?? EMPTY_ANSWER), ...patch },
      }));
    };

    const handleCheckAnswer = async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (currentAns.submitted) return;

      let isCorrect = false;
      let userAns = '';

      if (q.type === 'mc') {
        if (currentAns.selectedMc === null) return;
        isCorrect = currentAns.selectedMc === q.correctIndex;
        userAns = String(currentAns.selectedMc);
      } else if (q.type === 'tf') {
        if (currentAns.selectedTf === null) return;
        isCorrect = currentAns.selectedTf === q.correctBoolean;
        userAns = String(currentAns.selectedTf);
      } else if (q.type === 'numeric') {
        const res = checkNumericAnswer(currentAns.numericInput, q.correctAnswer, q.tolerance);
        if (!res.valid) {
          setNumericError('Bitte gib eine gültige Zahl ein (z. B. 6 oder 1591,5).');
          return;
        }
        setNumericError('');
        isCorrect = res.isCorrect;
        userAns = currentAns.numericInput.trim();
      }

      patchAnswer({ submitted: true, correct: isCorrect });
      await onRecordAnswer(active.moduleId, q, isCorrect, userAns);
    };

    const handleNext = async () => {
      const isLast = qIdx + 1 >= session.entries.length;
      if (isLast) {
        if (!quizSaved) {
          const score = session.entries.filter((_, idx) => answers[idx]?.correct).length;
          const durationSec = Math.max(1, Math.round((Date.now() - session.startedAt) / 1000));
          await onFinishQuiz({
            quizId: session.quizId,
            quizTitle: session.title,
            moduleId: session.moduleId,
            score,
            total: session.entries.length,
            durationSec,
          });
          setQuizSaved(true);
        }
        setFinished(true);
        return;
      }
      setNumericError('');
      setQIdx((i) => i + 1);
    };

    const handlePrev = () => {
      if (qIdx > 0) {
        setNumericError('');
        setQIdx((i) => i - 1);
      }
    };

    // Höchster erreichbarer Index: alle bereits beantworteten + nächste offene Frage
    const highestUnlockedIdx = (() => {
      let maxIdx = 0;
      for (let i = 0; i < session.entries.length; i++) {
        if (answers[i]?.submitted) maxIdx = Math.min(session.entries.length - 1, i + 1);
      }
      return Math.max(maxIdx, qIdx);
    })();

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={leaveToOverview}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
            >
              ← Übersicht
            </button>
            <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 font-medium text-indigo-300">
              {active.moduleTitle}
            </span>
            <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300">
              {active.topicTitle}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span>
              Frage <strong className="text-white">{qIdx + 1}</strong> / {session.entries.length}
            </span>
            <button
              type="button"
              onClick={() =>
                onToggleReview({
                  itemType: 'question',
                  itemId: q.id,
                  itemPreview: q.question.slice(0, 120),
                  moduleId: active.moduleId,
                  topicId: q.topicId,
                })
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${
                reviewIds.has(q.id)
                  ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-violet-500/40 hover:text-violet-300'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {reviewIds.has(q.id) ? 'Wiederholen ✓' : 'Wiederholen'}
            </button>
            <button
              type="button"
              onClick={() => setDiscussOpenId((prev) => (prev === q.id ? null : q.id))}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${
                discussIds.has(q.id) || discussOpenId === q.id
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-sky-500/40 hover:text-sky-300'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${discussIds.has(q.id) ? 'fill-current' : ''}`} />
              {discussIds.has(q.id) ? 'Vorgemerkt' : 'Besprechen'}
            </button>
            <button
              type="button"
              onClick={() =>
                onFlag({
                  itemType: 'question',
                  itemId: q.id,
                  itemPreview: q.question.slice(0, 120),
                  moduleId: active.moduleId,
                  topicId: q.topicId,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
            >
              <Flag className="h-3.5 w-3.5" />
              Fehler
            </button>
          </div>
        </div>

        {/* Interaktive Fragen-Navigationsleiste zum direkten Zurückspringen */}
        <div className="flex flex-wrap items-center gap-1.5">
          {session.entries.map((entry, idx) => {
            const ans = answers[idx];
            const isCurrent = idx === qIdx;
            const canJump = idx <= highestUnlockedIdx;
            const isDiscussed = discussIds.has(entry.question.id);
            let pillStyle = 'border-slate-800 bg-slate-900/60 text-slate-500';
            if (ans?.submitted) {
              pillStyle = ans.correct
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-rose-500/50 bg-rose-500/15 text-rose-300';
            } else if (canJump) {
              pillStyle = 'border-slate-700 bg-slate-900 text-slate-300 hover:border-indigo-400';
            }
            return (
              <button
                key={entry.question.id + idx}
                type="button"
                disabled={!canJump}
                onClick={() => {
                  setNumericError('');
                  setQIdx(idx);
                }}
                title={`Frage ${idx + 1}${isDiscussed ? ' (Zum Besprechen vorgemerkt)' : ''}`}
                className={`relative flex h-7 min-w-[28px] items-center justify-center rounded-lg border px-2 text-xs font-semibold transition ${pillStyle} ${
                  isCurrent ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-slate-950' : ''
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {idx + 1}
                {isDiscussed && (
                  <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-sky-400" />
                )}
                {reviewIds.has(entry.question.id) && (
                  <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-violet-400" />
                )}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-8 shadow-xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
              <SourceLink prefix="Quelle: " source={q.source} textClassName="text-slate-200" />
            </span>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300">
                {q.type === 'tf' ? 'Wahr / Falsch' : 'Multiple Choice'}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  q.difficulty === 'hard'
                    ? 'bg-rose-500/15 text-rose-300'
                    : q.difficulty === 'medium'
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {q.difficulty === 'hard' ? 'Schwer' : q.difficulty === 'medium' ? 'Mittel' : 'Basis'}
              </span>
            </div>
          </div>

          <div className="text-base sm:text-lg text-slate-100">
            <RichText content={q.question} />
            <AssetImage moduleId={active.moduleId} imagePath={q.image} />
          </div>

          {/* Antwort-Eingabe nach Fragetyp */}
          <div className="mt-6">
            {q.type === 'mc' && (
              <div className="space-y-2.5">
                {q.options.map((opt, idx) => {
                  const isSelected = currentAns.selectedMc === idx;
                  const isRightOption = idx === q.correctIndex;
                  let style =
                    'border-slate-800 bg-slate-950/70 hover:border-slate-600 text-slate-200';
                  if (!currentAns.submitted && isSelected) {
                    style = 'border-indigo-500 bg-indigo-500/15 text-white';
                  } else if (currentAns.submitted) {
                    if (isRightOption) {
                      style = 'border-emerald-500/70 bg-emerald-500/15 text-emerald-100';
                    } else if (isSelected && !isRightOption) {
                      style = 'border-rose-500/70 bg-rose-500/15 text-rose-100';
                    } else {
                      style = 'border-slate-800/60 bg-slate-950/40 text-slate-400 opacity-70';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={currentAns.submitted}
                      onClick={() => patchAnswer({ selectedMc: idx })}
                      className={`flex min-h-[52px] w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${style}`}
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-current/30 text-xs font-semibold">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <div className="min-w-0 flex-1 text-sm sm:text-base">
                        <RichText content={opt} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {q.type === 'tf' && (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { val: true, label: 'Wahr' },
                  { val: false, label: 'Falsch' },
                ].map(({ val, label }) => {
                  const isSelected = currentAns.selectedTf === val;
                  const isRight = q.correctBoolean === val;
                  let style =
                    'border-slate-800 bg-slate-950/70 hover:border-slate-600 text-slate-200';
                  if (!currentAns.submitted && isSelected) {
                    style = 'border-indigo-500 bg-indigo-500/15 text-white';
                  } else if (currentAns.submitted) {
                    if (isRight) style = 'border-emerald-500/70 bg-emerald-500/15 text-emerald-100';
                    else if (isSelected) style = 'border-rose-500/70 bg-rose-500/15 text-rose-100';
                    else style = 'border-slate-800/60 bg-slate-950/40 text-slate-500';
                  }
                  return (
                    <button
                      key={label}
                      type="button"
                      disabled={currentAns.submitted}
                      onClick={() => patchAnswer({ selectedTf: val })}
                      className={`min-h-[56px] rounded-xl border py-4 text-center text-base font-semibold transition ${style}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {q.type === 'numeric' && (
              <form onSubmit={handleCheckAnswer} className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={currentAns.submitted}
                    value={currentAns.numericInput}
                    onChange={(e) => patchAnswer({ numericInput: e.target.value })}
                    placeholder="Ergebnis eingeben"
                    className="w-full max-w-xs rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 font-mono text-base text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-70"
                  />
                  {q.unit && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-3 font-mono text-sm text-indigo-300">
                      {q.unit}
                    </span>
                  )}
                </div>
                {numericError && <p className="text-xs text-rose-400">{numericError}</p>}
              </form>
            )}
          </div>

          {/* Feedback & Musterlösung */}
          {currentAns.submitted && (
            <div
              className={`mt-6 rounded-xl border p-4 ${
                currentAns.correct
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-rose-500/40 bg-rose-500/10'
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  {currentAns.correct ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      <span className="text-emerald-300">Richtig gelöst!</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-rose-400" />
                      <span className="text-rose-300">Nicht ganz richtig</span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onToggleReview({
                        itemType: 'question',
                        itemId: q.id,
                        itemPreview: q.question.slice(0, 120),
                        moduleId: active.moduleId,
                        topicId: q.topicId,
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      reviewIds.has(q.id)
                        ? 'border-violet-500/60 bg-violet-500/20 text-violet-200'
                        : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-violet-500/50 hover:text-violet-300'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {reviewIds.has(q.id) ? 'Wiederholen ✓' : 'Wiederholen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!discussIds.has(q.id)) {
                        void onSaveDiscuss(
                          {
                            itemType: 'question',
                            itemId: q.id,
                            itemPreview: q.question.slice(0, 120),
                            moduleId: active.moduleId,
                            topicId: q.topicId,
                          },
                          ''
                        );
                        setDiscussOpenId(q.id);
                      } else {
                        setDiscussOpenId((prev) => (prev === q.id ? null : q.id));
                      }
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      discussIds.has(q.id) || discussOpenId === q.id
                        ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                        : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-sky-500/50 hover:text-sky-300'
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${discussIds.has(q.id) ? 'fill-current' : ''}`} />
                    {discussIds.has(q.id) ? 'Zum Besprechen vorgemerkt' : 'Besprechen'}
                  </button>
                </div>
              </div>
              {!currentAns.correct &&
                ((q.type === 'mc' &&
                  currentAns.selectedMc !== null &&
                  q.optionExplanations?.[currentAns.selectedMc]) ||
                  (q.type === 'tf' && q.wrongExplanation)) && (
                  <div className="mb-3 rounded-lg border border-rose-500/35 bg-slate-950/60 p-3 text-sm text-rose-100">
                    <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-rose-300">
                      Warum deine Auswahl nicht stimmt (Gedankenfehler)
                    </div>
                    <RichText
                      content={
                        q.type === 'mc' && currentAns.selectedMc !== null
                          ? q.optionExplanations?.[currentAns.selectedMc] ?? ''
                          : q.type === 'tf'
                          ? q.wrongExplanation ?? ''
                          : ''
                      }
                    />
                  </div>
                )}
              <div className="text-sm text-slate-200">
                {!currentAns.correct && (
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-300">
                    Richtiger Gedankengang
                  </div>
                )}
                <RichText content={q.explanation} />
              </div>
            </div>
          )}

          {/* Inline-Besprechen-Feld direkt unter der Erklärung */}
          {discussOpenId === q.id ? (
            <InlineDiscussBox
              target={{
                itemType: 'question',
                itemId: q.id,
                itemPreview: q.question.slice(0, 120),
                moduleId: active.moduleId,
                topicId: q.topicId,
              }}
              isAlreadyMarked={discussIds.has(q.id)}
              existingNote={discussNotes.get(q.id)}
              onSave={onSaveDiscuss}
              onRemove={onRemoveDiscuss}
              onClose={() => setDiscussOpenId(null)}
              className="mt-4"
            />
          ) : (
            currentAns.submitted &&
            discussIds.has(q.id) &&
            discussNotes.get(q.id) && (
              <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs text-sky-100">
                <div>
                  <span className="font-semibold text-sky-300">Deine Besprechungs-Notiz: </span>
                  {discussNotes.get(q.id)}
                </div>
                <button
                  type="button"
                  onClick={() => setDiscussOpenId(q.id)}
                  className="shrink-0 font-medium text-sky-300 hover:underline"
                >
                  Bearbeiten
                </button>
              </div>
            )
          )}

          {/* Navigationsleiste unten: Zurück + Prüfen / Weiter */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrev}
              disabled={qIdx === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-35"
            >
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </button>

            <div className="flex items-center gap-2">
              {quizSaved && (
                <button
                  type="button"
                  onClick={() => setFinished(true)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Zur Auswertung
                </button>
              )}

              {!currentAns.submitted ? (
                <button
                  type="button"
                  onClick={() => handleCheckAnswer()}
                  disabled={
                    (q.type === 'mc' && currentAns.selectedMc === null) ||
                    (q.type === 'tf' && currentAns.selectedTf === null) ||
                    (q.type === 'numeric' && !currentAns.numericInput.trim())
                  }
                  className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-40"
                >
                  Antwort prüfen
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
                >
                  {qIdx + 1 >= session.entries.length ? 'Auswertung anzeigen' : 'Nächste Frage'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Quiz-Übersicht
  const filteredModules =
    selectedModule === 'all' ? modules : modules.filter((m) => m.id === selectedModule);

  const copyNewQuizPrompt = () => {
    const modName =
      selectedModule === 'all'
        ? 'Elektrotechnik 1'
        : modules.find((m) => m.id === selectedModule)?.title || selectedModule;
    navigator.clipboard.writeText(
      `Erstelle ein neues Bahn-Quiz (8 Fragen zu Formeln/Einheiten oder Verständnis, nur MC/Wahr-Falsch, im Kopf lösbar) für ${modName}`
    );
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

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
          onClick={copyNewQuizPrompt}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-indigo-500/40 hover:text-indigo-200"
        >
          {copiedPrompt ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedPrompt ? 'Kopiert!' : 'Neues Quiz'}
        </button>
      </div>

      {/* Kompakte Trainings-Leiste (Pausiert · Problemfragen · Wiederholen) */}
      {(problemItems.length > 0 ||
        reviewEntries.length > 0 ||
        Object.values(drafts).some(
          (d) => d.session.quizId === 'problem-training' || d.session.quizId === 'review-training'
        )) && (
        <div className="flex flex-wrap gap-2">
          {Object.values(drafts)
            .filter(
              (d) =>
                d.session.quizId === 'problem-training' || d.session.quizId === 'review-training'
            )
            .map((d) => {
              const answeredCount = Object.values(d.answers).filter((a) => a.submitted).length;
              return (
                <div
                  key={d.session.quizId}
                  className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-emerald-200">
                    Pausiert ({answeredCount}/{d.session.entries.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => resumeDraft(d.session.quizId)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3 w-3 fill-current" /> Weiter
                  </button>
                  <button
                    type="button"
                    onClick={() => clearDraft(d.session.quizId)}
                    className="text-[11px] text-slate-400 hover:text-rose-300"
                  >
                    ×
                  </button>
                </div>
              );
            })}

          {problemItems.length > 0 && (
            <button
              type="button"
              onClick={() => launchProblemsQuiz(selectedModule)}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              <span>Problemfragen ({problemItems.length})</span>
              <Play className="h-3 w-3 fill-current text-amber-300" />
            </button>
          )}

          {reviewEntries.length > 0 && (
            <button
              type="button"
              onClick={() => launchReviewQuiz(selectedModule)}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/20 transition"
            >
              <RotateCcw className="h-3.5 w-3.5 text-violet-400" />
              <span>Wiederholen ({reviewEntries.length})</span>
              <Play className="h-3 w-3 fill-current text-violet-300" />
            </button>
          )}
        </div>
      )}

      {/* Themen-Quizze klar nach Fach gruppiert */}
      <div className="space-y-5">
        {filteredModules.map((mod) => {
          const activeQuizzes = mod.quizzes.filter((q) => !q.archived);
          if (activeQuizzes.length === 0) return null;
          return (
            <div
              key={mod.id}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/60 overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5 bg-slate-900/80">
                <h3 className="text-sm font-bold text-white">{mod.title}</h3>
                <span className="text-[11px] font-medium text-slate-400">
                  {activeQuizzes.length} Themen
                </span>
              </div>

              <div className="divide-y divide-slate-800/70">
                {activeQuizzes.map((qz) => {
                  const attempts = progress.quizHistory
                    .filter((h) => h.quizId === qz.id)
                    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
                  const savedDraft = drafts[qz.id];
                  const answeredCount = savedDraft
                    ? Object.values(savedDraft.answers).filter((a) => a.submitted).length
                    : 0;
                  const isHistoryExpanded = expandedHistoryQuizId === qz.id;

                  return (
                    <div key={qz.id}>
                      <div className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-800/35 transition">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-medium text-slate-100 truncate">
                              {qz.title}
                            </h4>
                            {savedDraft && (
                              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                {answeredCount}/{savedDraft.session.entries.length}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span>{qz.questions.length} Fr.</span>
                            {qz.estimatedMinutes && (
                              <span className="inline-flex items-center gap-0.5">
                                · <Clock className="h-3 w-3" /> ~{qz.estimatedMinutes}m
                              </span>
                            )}
                            {attempts.length === 0 && (
                              <span className="text-slate-500">· noch offen</span>
                            )}
                          </div>
                          <QuizHistoryTrigger
                            attempts={attempts}
                            expanded={isHistoryExpanded}
                            onToggle={() =>
                              setExpandedHistoryQuizId((cur) => (cur === qz.id ? null : qz.id))
                            }
                          />
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {savedDraft && (
                            <button
                              type="button"
                              title="Neu starten"
                              onClick={() => launchStandardQuiz(mod, qz, true)}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => launchStandardQuiz(mod, qz)}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition ${
                              savedDraft
                                ? 'bg-emerald-600 hover:bg-emerald-500'
                                : 'bg-indigo-600 hover:bg-indigo-500'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" />
                            {savedDraft ? 'Weiter' : 'Start'}
                          </button>
                        </div>
                      </div>
                      {isHistoryExpanded && <QuizHistoryDetails attempts={attempts} />}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Ordner für alte / archivierte Quizze */}
      {(() => {
        const archivedTotal = filteredModules.reduce(
          (acc, m) => acc + m.quizzes.filter((q) => q.archived).length,
          0
        );
        if (archivedTotal === 0) return null;
        return (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-800/40 transition"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300">
                  <FolderArchive className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">
                    Alte Quizze (Archiv)
                  </h3>
                  <p className="text-xs text-slate-400">
                    {archivedTotal} frühere{archivedTotal === 1 ? 's' : ''} Quiz
                    {archivedTotal === 1 ? '' : 'ze'} – jederzeit zum Wiederholen aufklappbar
                  </p>
                </div>
              </div>
              {showArchived ? (
                <ChevronUp className="h-5 w-5 text-slate-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-slate-400" />
              )}
            </button>

            {showArchived && (
              <div className="border-t border-slate-800/80 p-5 space-y-5">
                {filteredModules.map((mod) => {
                  const archivedQuizzes = mod.quizzes.filter((q) => q.archived);
                  if (archivedQuizzes.length === 0) return null;
                  return (
                    <div key={mod.id} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          {mod.title}
                        </h4>
                        <span className="text-[11px] text-slate-500">
                          {archivedQuizzes.length} Quiz(ze)
                        </span>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        {archivedQuizzes.map((qz) => {
                          const attempts = progress.quizHistory
                            .filter((h) => h.quizId === qz.id)
                            .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
                          const savedDraft = drafts[qz.id];
                          const isHistoryExpanded = expandedHistoryQuizId === qz.id;
                          return (
                            <div
                              key={qz.id}
                              className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-950/60 overflow-hidden"
                            >
                              <div className="p-4">
                                <div className="flex items-start justify-between gap-2">
                                  <h5 className="text-sm font-semibold text-slate-200">{qz.title}</h5>
                                  {qz.estimatedMinutes && (
                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-400">
                                      <Clock className="h-3 w-3" />~{qz.estimatedMinutes} min
                                    </span>
                                  )}
                                </div>
                                {qz.description && (
                                  <p className="mt-1 text-xs text-slate-500">{qz.description}</p>
                                )}
                                <QuizHistoryTrigger
                                  attempts={attempts}
                                  expanded={isHistoryExpanded}
                                  onToggle={() =>
                                    setExpandedHistoryQuizId((cur) => (cur === qz.id ? null : qz.id))
                                  }
                                />
                              </div>
                              {isHistoryExpanded && <QuizHistoryDetails attempts={attempts} />}
                              <div className="flex items-center justify-between gap-2 border-t border-slate-800/70 px-4 py-3">
                                <div className="text-xs text-slate-400">
                                  <strong className="text-slate-300">{qz.questions.length}</strong> Fragen
                                  {attempts.length === 0 && (
                                    <span className="ml-2 text-slate-500">· noch offen</span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => launchStandardQuiz(mod, qz)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                                >
                                  <Play className="h-3 w-3 fill-current" />
                                  {savedDraft ? 'Fortsetzen' : 'Starten'}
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
            )}
          </div>
        );
      })()}
    </div>
  );
};
