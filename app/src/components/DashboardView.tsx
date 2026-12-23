import React, { useMemo, useState } from 'react';
import { SourceLink } from './SourceLink';
import {
  Flame,
  AlertTriangle,
  Sparkles,
  BookOpen,
  Play,
  Copy,
  Check,
  Flag,
  TrendingUp,
  Target,
  Brain,
  ChevronDown,
  ChevronUp,
  Bookmark,
  RotateCcw,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import type {
  AnalysisData,
  DiscussData,
  ReviewData,
  UxNotesData,
  FlagsData,
  ModuleData,
  ProgressData,
  TopicMetrics,
} from '../types';
import {
  computeAllTopicMetrics,
  getProblemQuestions,
} from '../lib/learning';
import { TrendChart } from './TrendChart';
import { RichText } from './RichText';
import {
  QuestionDetailModal,
  type QuestionDetailTarget,
} from './QuestionDetailModal';

export const DashboardView: React.FC<{
  modules: ModuleData[];
  progress: ProgressData;
  flags: FlagsData;
  analysis: AnalysisData | null;
  discuss: DiscussData;
  review: ReviewData;
  uxNotes: UxNotesData;
  onRemoveDiscuss: (id: string) => void;
  onRemoveReview: (id: string) => void;
  onAddUxNote: (text: string) => Promise<void>;
  onRemoveUxNote: (id: string) => Promise<void>;
  onOpenGuides: (moduleId?: string, topicId?: string) => void;
  onStartProblemsQuiz: (moduleId?: string) => void;
  onStartReviewQuiz: (moduleId?: string) => void;
  onStartQuizById: (quizId: string) => void;
}> = ({
  modules,
  progress,
  flags,
  analysis,
  discuss,
  review,
  uxNotes,
  onRemoveDiscuss,
  onRemoveReview,
  onAddUxNote,
  onRemoveUxNote,
  onOpenGuides,
  onStartProblemsQuiz,
  onStartReviewQuiz,
  onStartQuizById,
}) => {
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [onlyCritical, setOnlyCritical] = useState<boolean>(false);
  const [showAllProblems, setShowAllProblems] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [uxDraft, setUxDraft] = useState<string>('');
  const [savingUx, setSavingUx] = useState<boolean>(false);
  const [detailTarget, setDetailTarget] = useState<QuestionDetailTarget | null>(null);

  const openItemDetail = (opts: {
    itemType: string;
    itemId: string;
    moduleId: string;
    topicId: string;
    note?: string;
    badgeText?: string;
  }) => {
    const mod = modules.find((m) => m.id === opts.moduleId);
    const topic = mod?.topics.find((t) => t.id === opts.topicId);
    const base = {
      moduleId: opts.moduleId,
      moduleTitle: mod?.shortTitle || mod?.title || opts.moduleId,
      topicId: opts.topicId,
      topicTitle: topic?.title || opts.topicId,
      itemId: opts.itemId,
      note: opts.note,
      badgeText: opts.badgeText,
    };

    if (opts.itemType === 'exercise') {
      const exercise = mod?.exercises?.find((ex) => ex.id === opts.itemId);
      setDetailTarget({ ...base, kind: 'exercise', exercise });
      return;
    }
    if (opts.itemType === 'guide') {
      const guide = mod?.guides?.find((g) => g.id === opts.itemId);
      setDetailTarget({ ...base, kind: 'guide', guide });
      return;
    }

    let foundQuestion = undefined;
    for (const qz of mod?.quizzes ?? []) {
      const q = qz.questions.find((item) => item.id === opts.itemId);
      if (q) {
        foundQuestion = q;
        break;
      }
    }
    setDetailTarget({
      ...base,
      kind: 'question',
      question: foundQuestion,
      stat: progress.questionStats?.[opts.itemId],
    });
  };

  const copyPrompt = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const allTopicMetrics = useMemo(
    () => computeAllTopicMetrics(modules, progress),
    [modules, progress]
  );

  const filteredMetrics = useMemo(() => {
    return allTopicMetrics.filter((tm) => {
      if (moduleFilter !== 'all' && tm.moduleId !== moduleFilter) return false;
      if (onlyCritical && !tm.isExamCritical) return false;
      return true;
    });
  }, [allTopicMetrics, moduleFilter, onlyCritical]);

  const problemItems = useMemo(
    () => getProblemQuestions(modules, progress, moduleFilter),
    [modules, progress, moduleFilter]
  );

  const guideOverview = useMemo(() => {
    let total = 0;
    let understood = 0;
    const states = progress.guideStates ?? {};
    for (const mod of modules) {
      if (moduleFilter !== 'all' && mod.id !== moduleFilter) continue;
      for (const g of mod.guides ?? []) {
        total += 1;
        if (states[g.id]?.understood) understood += 1;
      }
    }
    return { total, understood };
  }, [modules, progress.guideStates, moduleFilter]);

  const overallMastery = useMemo(() => {
    const relevant = allTopicMetrics.filter(
      (tm) => (moduleFilter === 'all' || tm.moduleId === moduleFilter) && tm.masteryPercent !== null
    );
    if (relevant.length === 0) return 0;
    const sum = relevant.reduce((acc, tm) => acc + (tm.masteryPercent ?? 0), 0);
    return Math.round(sum / relevant.length);
  }, [allTopicMetrics, moduleFilter]);

  const criticalCount = useMemo(
    () =>
      allTopicMetrics.filter(
        (tm) => (moduleFilter === 'all' || tm.moduleId === moduleFilter) && tm.isExamCritical
      ).length,
    [allTopicMetrics, moduleFilter]
  );

  const openFlags = useMemo(
    () => flags.flags.filter((f) => !f.resolved),
    [flags.flags]
  );

  const ampelBadge = (tm: TopicMetrics) => {
    if (tm.ampel === 'green') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Sicher ({tm.masteryPercent}%)
        </span>
      );
    }
    if (tm.ampel === 'yellow') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Ausbaufähig ({tm.masteryPercent}%)
        </span>
      );
    }
    if (tm.ampel === 'red') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          Schwachstelle ({tm.masteryPercent}%)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-400">
        <span className="h-2 w-2 rounded-full bg-slate-500" />
        Noch offen
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Modul-Schnellfilter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Fach:
          </span>
          <button
            type="button"
            onClick={() => setModuleFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              moduleFilter === 'all'
                ? 'bg-indigo-600 text-white shadow shadow-indigo-600/25 ring-1 ring-indigo-400/50'
                : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Alle Fächer
          </button>
          {modules.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setModuleFilter(m.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                moduleFilter === m.id
                  ? 'bg-indigo-600 text-white shadow shadow-indigo-600/25 ring-1 ring-indigo-400/50'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {m.title}
            </button>
          ))}
        </div>

        {openFlags.length > 0 && (
          <button
            type="button"
            onClick={() =>
              copyPrompt(
                'flags-cmd',
                'Prüfe und korrigiere meine markierten Fragen in data/flags.json und aktualisiere die Analyse'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
          >
            {copiedKey === 'flags-cmd' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Flag className="h-3.5 w-3.5" />
            )}
            {copiedKey === 'flags-cmd'
              ? 'Befehl kopiert!'
              : `${openFlags.length} markierte Frage(n) im Chat korrigieren lassen`}
          </button>
        )}
      </div>

      {/* 1. Wichtigste Kennzahlen (KPI-Hierarchie) */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
          Überblick &amp; akuter Fokus
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-indigo-500/35 bg-gradient-to-br from-slate-900 to-indigo-950/35 p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-indigo-200/80">
              <span>Beherrschung (Ø aktiv)</span>
              <Target className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-3xl font-extrabold tracking-tight text-white">{overallMastery}%</div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all ${
                  overallMastery >= 75
                    ? 'bg-emerald-500'
                    : overallMastery >= 45
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${overallMastery}%` }}
              />
            </div>
          </div>

          <div
            className={`flex flex-col justify-between rounded-2xl border p-5 ${
              criticalCount > 0
                ? 'border-rose-500/35 bg-rose-950/15'
                : 'border-slate-800 bg-slate-900/80'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Klausur-Fokus (Hoch &amp; &lt;75%)</span>
              <Flame className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-3xl font-bold text-white">{criticalCount}</span>
              <button
                type="button"
                onClick={() => setOnlyCritical((v) => !v)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  onlyCritical
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {onlyCritical ? 'Filter aktiv' : 'Filtern'}
              </button>
            </div>
          </div>

          <div
            className={`flex flex-col justify-between rounded-2xl border p-5 ${
              problemItems.length > 0
                ? 'border-amber-500/35 bg-amber-950/15'
                : 'border-slate-800 bg-slate-900/80'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Meine Problemfragen</span>
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-3xl font-bold text-white">{problemItems.length}</span>
              {problemItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onStartProblemsQuiz(moduleFilter)}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Nachüben →
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Erklärseiten &amp; Grafiken</span>
              <BookOpen className="h-4 w-4 text-indigo-400" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-bold text-white">{guideOverview.total}</span>
                <span className="ml-2 text-xs text-slate-400">({guideOverview.understood} verstanden)</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenGuides(moduleFilter === 'all' ? undefined : moduleFilter)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Öffnen →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Hauptbereich: KI-Coach + Verlaufskurve */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
          Nächste Schritte &amp; Verlauf
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
        {/* KI-Lernstand-Analyse Box */}
        <div className="lg:col-span-7 rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">KI-Lernstand-Analyse</h3>
                {analysis?.updatedAt && (
                  <p className="text-[11px] text-slate-400">
                    Stand: {new Date(analysis.updatedAt).toLocaleString('de-DE')}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                copyPrompt(
                  'refresh-analysis',
                  'Analysiere meinen aktuellen Lernstand aus data/progress.json und aktualisiere data/analysis.json'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20"
            >
              {copiedKey === 'refresh-analysis' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'refresh-analysis'
                ? 'Chat-Befehl kopiert!'
                : 'Neue Analyse im Chat anfordern'}
            </button>
          </div>

          {analysis ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm leading-relaxed text-slate-300">{analysis.overallSummary}</p>

              {/* Modul-spezifischer Tipp, wenn ein Modul ausgewählt ist */}
              {moduleFilter !== 'all' && analysis.moduleInsights?.[moduleFilter] && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1.5">
                  <div className="font-semibold text-indigo-300">
                    Klausur-Bereitschaft: {analysis.moduleInsights[moduleFilter].readinessScore}%
                  </div>
                  {analysis.moduleInsights[moduleFilter].examTip && (
                    <p className="text-slate-300">{analysis.moduleInsights[moduleFilter].examTip}</p>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Empfohlene nächste Schritte
                </div>
                {analysis.priorityActions
                  .filter((a) => moduleFilter === 'all' || a.moduleId === moduleFilter)
                  .map((act, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              act.priority === 'high'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {act.priority === 'high' ? 'Prio Hoch' : 'Prio Mittel'}
                          </span>
                          <span className="text-sm font-semibold text-white">{act.title}</span>
                        </div>

                        {act.suggestedPrompt && (
                          <button
                            type="button"
                            onClick={() => copyPrompt(`act-${idx}`, act.suggestedPrompt!)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-slate-800"
                          >
                            {copiedKey === `act-${idx}` ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedKey === `act-${idx}` ? 'Kopiert!' : 'Übungs-Prompt kopieren'}
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{act.advice}</p>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-400">
              Noch keine KI-Analyse vorhanden. Schreibe im Chat einfach:{' '}
              <code className="text-indigo-300">Analysiere meinen Lernstand</code>.
            </p>
          )}
        </div>

        {/* Verlaufskurve */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 flex flex-col justify-between">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              <h3 className="text-base font-bold text-white">Lernverlauf & Trefferquote</h3>
            </div>
            <TrendChart dailyActivity={progress.dailyActivity} />
          </div>

          {progress.quizHistory.length > 0 && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Letzte Quiz-Durchläufe
              </div>
              <div className="space-y-1.5">
                {progress.quizHistory
                  .slice(-3)
                  .reverse()
                  .map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between text-xs text-slate-300"
                    >
                      <button
                        type="button"
                        onClick={() => h.quizId !== 'problem-training' && onStartQuizById(h.quizId)}
                        className="truncate text-left hover:text-indigo-300"
                      >
                        {h.quizTitle}
                      </button>
                      <span className="shrink-0 font-mono text-emerald-400">
                        {h.score}/{h.total} ({Math.round((h.score / h.total) * 100)}%)
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* 3. Themen-Ampel & Klausur-Priorität */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
          Details nach Themen
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white">Themen-Ampel & Klausur-Priorität</h3>
            <p className="text-xs text-slate-400">
              Kombiniert deine echte Trefferquote (Bahn-Quizze + Übungen) mit der Altklausur-Gewichtung jedes Themas.
            </p>
          </div>
          {onlyCritical && (
            <button
              type="button"
              onClick={() => setOnlyCritical(false)}
              className="text-xs text-indigo-400 hover:underline"
            >
              Alle Themen anzeigen
            </button>
          )}
        </div>

        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredMetrics.map((tm) => (
            <div
              key={`${tm.moduleId}-${tm.topic.id}`}
              className={`rounded-xl border p-4 transition ${
                tm.isExamCritical
                  ? 'border-rose-500/35 bg-rose-950/10'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                      {tm.moduleTitle}
                    </span>
                    {tm.topic.chapter && (
                      <span className="text-[11px] text-slate-500">{tm.topic.chapter}</span>
                    )}
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        tm.topic.examWeight === 'high'
                          ? 'bg-rose-500/15 text-rose-300'
                          : tm.topic.examWeight === 'medium'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      Klausur: {tm.topic.examWeight === 'high' ? 'Hoch' : tm.topic.examWeight === 'medium' ? 'Mittel' : 'Basis'}
                    </span>
                  </div>
                  <h4 className="mt-1.5 font-semibold text-white">{tm.topic.title}</h4>
                </div>
                {ampelBadge(tm)}
              </div>

              {tm.topic.examFrequencyNote && (
                <p className="mt-1 text-[11px] text-slate-400">{tm.topic.examFrequencyNote}</p>
              )}

              {/* Fortschrittsbalken */}
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    tm.ampel === 'green'
                      ? 'bg-emerald-500'
                      : tm.ampel === 'yellow'
                      ? 'bg-amber-500'
                      : tm.ampel === 'red'
                      ? 'bg-rose-500'
                      : 'bg-slate-600'
                  }`}
                  style={{ width: `${tm.masteryPercent ?? 4}%` }}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>
                  {tm.totalGuides} Erklärseite{tm.totalGuides === 1 ? '' : 'n'} · {tm.answeredQuestions}/{tm.totalQuestions} Quizfragen · {tm.answeredSubtasks}/{tm.totalSubtasks} Übungsteile
                  {tm.problemQuestions > 0 && (
                    <strong className="ml-1 text-amber-300">
                      ({tm.problemQuestions} Problemfrage{tm.problemQuestions > 1 ? 'n' : ''})
                    </strong>
                  )}
                </span>

                <div className="flex items-center gap-1.5">
                  {tm.totalGuides > 0 ? (
                    <button
                      type="button"
                      onClick={() => onOpenGuides(tm.moduleId, tm.topic.id)}
                      className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20"
                    >
                      Erklärseite
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        copyPrompt(
                          `guide-${tm.topic.id}`,
                          `Erstelle eine visuelle Erklärseite mit interaktiver Grafik zum Thema "${tm.topic.title}" in ${tm.moduleTitle}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800"
                    >
                      {copiedKey === `guide-${tm.topic.id}` ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      + Erklärseite
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      copyPrompt(
                        `quiz-${tm.topic.id}`,
                        `Erstelle ein neues Bahn-Quiz (6 Fragen, im Kopf lösbar) zum Thema "${tm.topic.title}" in ${tm.moduleTitle}`
                      )
                    }
                    title="Chat-Befehl für neues Quiz zu diesem Thema kopieren"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-slate-800"
                  >
                    {copiedKey === `quiz-${tm.topic.id}` ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    + Quiz
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        </div>
      </div>

      {/* Zum Wiederholen vorgemerkt */}
      {review.items.filter((r) => !r.resolved).length > 0 && (
        <div className="rounded-2xl border border-violet-500/30 bg-slate-900/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-white">
                <RotateCcw className="h-5 w-5 text-violet-400" />
                Zum Wiederholen vorgemerkt ({review.items.filter((r) => !r.resolved).length})
              </h3>
              <p className="text-xs text-slate-400">
                Fragen, Übungen und Erklärseiten auf deiner persönlichen Wiederholungsliste.
              </p>
            </div>
            {review.items.some((r) => !r.resolved && r.itemType === 'question') && (
              <button
                type="button"
                onClick={() => onStartReviewQuiz(moduleFilter)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Wiederholungs-Quiz starten
              </button>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {review.items
              .filter((r) => !r.resolved)
              .map((r) => {
                const mod = modules.find((m) => m.id === r.moduleId);
                return (
                  <div
                    key={r.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      openItemDetail({
                        itemType: r.itemType,
                        itemId: r.itemId,
                        moduleId: r.moduleId,
                        topicId: r.topicId,
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openItemDetail({
                          itemType: r.itemType,
                          itemId: r.itemId,
                          moduleId: r.moduleId,
                          topicId: r.topicId,
                        });
                      }
                    }}
                    className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm transition hover:border-violet-500/50 hover:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-indigo-300">
                          {mod?.shortTitle || r.moduleId}
                        </span>
                        <span className="text-slate-500">
                          {r.itemType === 'exercise'
                            ? 'Übung'
                            : r.itemType === 'guide'
                            ? 'Erklärseite'
                            : 'Quizfrage'}{' '}
                          · {r.itemId}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-slate-200">{r.itemPreview.replace(/\$+/g, '')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveReview(r.id);
                      }}
                      className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Entfernen
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* UX-Änderungswünsche & Ideen (werden bei Lernstand-Analyse nur als Hinweis gemeldet) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <MessageSquarePlus className="h-5 w-5 text-indigo-400" />
            UX-Änderungswünsche &amp; App-Ideen
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Notiere hier gewünschte Änderungen an der App (<code className="text-slate-300">data/ux-notes.json</code>).
            Bei einer Lernstand-Analyse setzt die KI zuerst nur die Analyse um und weist dich danach auf diese offenen Wünsche hin.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const trimmed = uxDraft.trim();
            if (!trimmed) return;
            setSavingUx(true);
            try {
              await onAddUxNote(trimmed);
              setUxDraft('');
            } finally {
              setSavingUx(false);
            }
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <textarea
            rows={2}
            value={uxDraft}
            onChange={(e) => setUxDraft(e.target.value)}
            placeholder="z. B. Im Bahn-Quiz wäre ein Timer oder Dark/Light-Toggle praktisch..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingUx || !uxDraft.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 sm:self-end"
          >
            <Send className="h-3.5 w-3.5" />
            {savingUx ? 'Speichere...' : 'UX-Wunsch speichern'}
          </button>
        </form>

        {uxNotes.notes.filter((n) => !n.resolved).length > 0 && (
          <div className="space-y-2 pt-1">
            {uxNotes.notes
              .filter((n) => !n.resolved)
              .map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="text-slate-200 whitespace-pre-wrap">{n.text}</p>
                    <span className="text-[11px] text-slate-500">
                      {new Date(n.createdAt).toLocaleString('de-DE')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveUxNote(n.id)}
                    className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    Entfernen
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Zum Besprechen vorgemerkt */}
      {discuss.items.filter((d) => !d.resolved).length > 0 && (
        <div className="rounded-2xl border border-sky-500/30 bg-slate-900/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-white">
                <Bookmark className="h-5 w-5 fill-sky-400 text-sky-400" />
                Zum Besprechen vorgemerkt ({discuss.items.filter((d) => !d.resolved).length})
              </h3>
              <p className="text-xs text-slate-400">
                Fragen und Übungen, die du im Chat genauer erklärt haben möchtest.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                copyPrompt(
                  'discuss-cmd',
                  'Besprich mit mir die vorgemerkten Fragen aus data/discuss.json'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
            >
              {copiedKey === 'discuss-cmd' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'discuss-cmd' ? 'Befehl kopiert!' : 'Im Chat besprechen'}
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {discuss.items
              .filter((d) => !d.resolved)
              .map((d) => {
                const mod = modules.find((m) => m.id === d.moduleId);
                return (
                  <div
                    key={d.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      openItemDetail({
                        itemType: d.itemType,
                        itemId: d.itemId,
                        moduleId: d.moduleId,
                        topicId: d.topicId,
                        note: d.note,
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openItemDetail({
                          itemType: d.itemType,
                          itemId: d.itemId,
                          moduleId: d.moduleId,
                          topicId: d.topicId,
                          note: d.note,
                        });
                      }
                    }}
                    className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm transition hover:border-sky-500/50 hover:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-indigo-300">
                          {mod?.shortTitle || d.moduleId}
                        </span>
                        <span className="text-slate-500">
                          {d.itemType === 'exercise'
                            ? 'Übung'
                            : d.itemType === 'guide'
                            ? 'Erklärseite'
                            : d.itemType === 'flashcard'
                            ? 'Lernkarte'
                            : 'Quizfrage'}{' '}
                          · {d.itemId}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-slate-200">{d.itemPreview.replace(/\$+/g, '')}</p>
                      {d.note && (
                        <p className="mt-1.5 rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1.5 text-xs text-sky-200 whitespace-pre-wrap">
                          <span className="font-semibold text-sky-300">Meine Frage: </span>
                          {d.note}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveDiscuss(d.id);
                      }}
                      className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Entfernen
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Fehler-Sammlung: Meine Problemfragen */}
      {problemItems.length > 0 && (
        <div className="rounded-2xl border border-amber-500/25 bg-slate-900/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-white">
                Meine Problemfragen ({problemItems.length})
              </h3>
              <p className="text-xs text-slate-400">
                Alle Fragen mit bisherigen Fehlern – verschwinden automatisch, sobald du sie 2× in Folge richtig löst.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartProblemsQuiz(moduleFilter)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Alle Problemfragen jetzt üben
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {(showAllProblems ? problemItems : problemItems.slice(0, 4)).map((item) => (
              <div
                key={item.question.id}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setDetailTarget({
                    kind: 'question',
                    moduleId: item.moduleId,
                    moduleTitle: item.moduleTitle,
                    topicId: item.question.topicId,
                    topicTitle: item.topicTitle,
                    itemId: item.question.id,
                    question: item.question,
                    stat: progress.questionStats?.[item.question.id],
                    badgeText: `${item.wrongCount}× falsch (${item.attempts} Versuche)`,
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetailTarget({
                      kind: 'question',
                      moduleId: item.moduleId,
                      moduleTitle: item.moduleTitle,
                      topicId: item.question.topicId,
                      topicTitle: item.topicTitle,
                      itemId: item.question.id,
                      question: item.question,
                      stat: progress.questionStats?.[item.question.id],
                      badgeText: `${item.wrongCount}× falsch (${item.attempts} Versuche)`,
                    });
                  }
                }}
                className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-sm transition hover:border-amber-500/50 hover:bg-slate-900"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-medium text-indigo-300">
                      {item.moduleTitle}
                    </span>
                    <span className="text-slate-400">{item.topicTitle}</span>
                  </div>
                  <span className="text-rose-300" onClick={(e) => e.stopPropagation()}>
                    {item.wrongCount}× falsch ({item.attempts} Versuche) ·{' '}
                    <SourceLink prefix="Quelle: " source={item.question.source} />
                  </span>
                </div>
                <div className="text-slate-200">
                  <RichText content={item.question.question} />
                </div>
              </div>
            ))}
          </div>

          {problemItems.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllProblems((s) => !s)}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              {showAllProblems ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" /> Weniger anzeigen
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" /> Alle {problemItems.length} Problemfragen zeigen
                </>
              )}
            </button>
          )}
        </div>
      )}
      <QuestionDetailModal
        target={detailTarget}
        onClose={() => setDetailTarget(null)}
        onOpenGuides={onOpenGuides}
      />
    </div>
  );
};
