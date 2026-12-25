import React, { useMemo, useRef, useState } from 'react';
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
  Brain,
  ChevronDown,
  ChevronUp,
  Bookmark,
  RotateCcw,
  MessageSquarePlus,
  Send,
  Layers,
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

type SectionId =
  | 'topics'
  | 'analysis'
  | 'trend'
  | 'problems'
  | 'review'
  | 'discuss'
  | 'ux';

type TopicStatusFilter = 'all' | 'critical' | 'attention' | 'unstarted' | 'green';

const AccordionSection: React.FC<{
  id: SectionId;
  title: string;
  icon: React.ReactNode;
  badges?: React.ReactNode;
  headerAction?: React.ReactNode;
  accentClass?: string;
  isOpen: boolean;
  onToggle: (id: SectionId) => void;
  sectionRef?: React.RefObject<HTMLDivElement>;
  children: React.ReactNode;
}> = ({
  id,
  title,
  icon,
  badges,
  headerAction,
  accentClass = 'border-slate-800',
  isOpen,
  onToggle,
  sectionRef,
  children,
}) => {
  return (
    <div
      ref={sectionRef}
      className={`overflow-hidden rounded-2xl border bg-slate-900/80 transition ${accentClass}`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => onToggle(id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle(id);
          }
        }}
        className="flex cursor-pointer select-none items-center justify-between gap-2 px-4 py-3.5 transition hover:bg-slate-800/40 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="shrink-0">{icon}</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="text-sm font-bold text-white sm:text-base">{title}</h3>
              {badges}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {headerAction && (
            <div onClick={(e) => e.stopPropagation()}>{headerAction}</div>
          )}
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800/80 text-slate-400">
            {isOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-slate-800/80 px-4 py-4 sm:px-5">
          {children}
        </div>
      )}
    </div>
  );
};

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
  const [topicStatusFilter, setTopicStatusFilter] = useState<TopicStatusFilter>('all');
  const [openSections, setOpenSections] = useState<Record<SectionId, boolean>>({
    topics: false,
    analysis: false,
    trend: false,
    problems: false,
    review: false,
    discuss: false,
    ux: false,
  });
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [showAllProblems, setShowAllProblems] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [uxDraft, setUxDraft] = useState<string>('');
  const [savingUx, setSavingUx] = useState<boolean>(false);
  const [detailTarget, setDetailTarget] = useState<QuestionDetailTarget | null>(null);

  const topicsRef = useRef<HTMLDivElement>(null);

  const toggleSection = (id: SectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openTopicsWithFilter = (filter: TopicStatusFilter) => {
    setTopicStatusFilter(filter);
    setOpenSections((prev) => ({ ...prev, topics: true }));
    setTimeout(() => {
      topicsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const toggleTopicRow = (key: string) => {
    setExpandedTopics((prev) => ({ ...prev, [key]: !prev[key] }));
  };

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

  // Alle Themen im aktuellen Fach-Filter
  const moduleScopedMetrics = useMemo(
    () =>
      allTopicMetrics.filter(
        (tm) => moduleFilter === 'all' || tm.moduleId === moduleFilter
      ),
    [allTopicMetrics, moduleFilter]
  );

  // Ampel-Verteilung für die grafische Übersicht oben
  const distribution = useMemo(() => {
    let green = 0;
    let yellow = 0;
    let red = 0;
    let unstarted = 0;
    let critical = 0;
    for (const tm of moduleScopedMetrics) {
      if (tm.ampel === 'green') green += 1;
      else if (tm.ampel === 'yellow') yellow += 1;
      else if (tm.ampel === 'red') red += 1;
      else unstarted += 1;
      if (tm.isExamCritical) critical += 1;
    }
    return {
      total: moduleScopedMetrics.length,
      green,
      yellow,
      red,
      unstarted,
      critical,
    };
  }, [moduleScopedMetrics]);

  // Mini-Übersicht pro Fach (für die Fach-Balken im Hero)
  const moduleSummaries = useMemo(() => {
    return modules.map((mod) => {
      const items = allTopicMetrics.filter((tm) => tm.moduleId === mod.id);
      const active = items.filter((tm) => tm.masteryPercent !== null);
      const mastery =
        active.length > 0
          ? Math.round(
              active.reduce((acc, tm) => acc + (tm.masteryPercent ?? 0), 0) /
                active.length
            )
          : 0;
      const critical = items.filter((tm) => tm.isExamCritical).length;
      const started = active.length;
      return {
        id: mod.id,
        title: mod.shortTitle || mod.title,
        fullTitle: mod.title,
        mastery,
        hasActivity: active.length > 0,
        critical,
        started,
        totalTopics: items.length,
      };
    });
  }, [modules, allTopicMetrics]);

  // Sortierte & gefilterte Themen für die Themen-Ampel
  const filteredMetrics = useMemo(() => {
    const ampelRank: Record<TopicMetrics['ampel'], number> = {
      red: 0,
      yellow: 1,
      unstarted: 2,
      green: 3,
    };
    const weightRank: Record<string, number> = {
      high: 0,
      medium: 1,
      low: 2,
    };

    return moduleScopedMetrics
      .filter((tm) => {
        if (topicStatusFilter === 'critical') return tm.isExamCritical;
        if (topicStatusFilter === 'attention') {
          return tm.ampel === 'red' || tm.ampel === 'yellow';
        }
        if (topicStatusFilter === 'unstarted') return tm.ampel === 'unstarted';
        if (topicStatusFilter === 'green') return tm.ampel === 'green';
        return true;
      })
      .sort((a, b) => {
        if (a.isExamCritical !== b.isExamCritical) {
          return a.isExamCritical ? -1 : 1;
        }
        if (ampelRank[a.ampel] !== ampelRank[b.ampel]) {
          return ampelRank[a.ampel] - ampelRank[b.ampel];
        }
        const wa = weightRank[a.topic.examWeight] ?? 2;
        const wb = weightRank[b.topic.examWeight] ?? 2;
        if (wa !== wb) return wa - wb;
        return (a.masteryPercent ?? -1) - (b.masteryPercent ?? -1);
      });
  }, [moduleScopedMetrics, topicStatusFilter]);

  // Gruppierung nach Fach, wenn "Alle Fächer" aktiv ist
  const groupedTopics = useMemo(() => {
    if (moduleFilter !== 'all') {
      const mod = modules.find((m) => m.id === moduleFilter);
      return [
        {
          moduleId: moduleFilter,
          moduleTitle: mod?.title || moduleFilter,
          items: filteredMetrics,
        },
      ];
    }
    const groups: {
      moduleId: string;
      moduleTitle: string;
      items: TopicMetrics[];
    }[] = [];
    for (const mod of modules) {
      const items = filteredMetrics.filter((tm) => tm.moduleId === mod.id);
      if (items.length > 0) {
        groups.push({
          moduleId: mod.id,
          moduleTitle: mod.title,
          items,
        });
      }
    }
    return groups;
  }, [filteredMetrics, moduleFilter, modules]);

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
    const relevant = moduleScopedMetrics.filter(
      (tm) => tm.masteryPercent !== null
    );
    if (relevant.length === 0) return 0;
    const sum = relevant.reduce((acc, tm) => acc + (tm.masteryPercent ?? 0), 0);
    return Math.round(sum / relevant.length);
  }, [moduleScopedMetrics]);

  const hasActiveMastery = useMemo(
    () => moduleScopedMetrics.some((tm) => tm.masteryPercent !== null),
    [moduleScopedMetrics]
  );

  const openFlags = useMemo(
    () => flags.flags.filter((f) => !f.resolved),
    [flags.flags]
  );

  const openReview = useMemo(
    () => review.items.filter((r) => !r.resolved),
    [review.items]
  );

  const hasReviewQuestions = useMemo(
    () => openReview.some((r) => r.itemType === 'question'),
    [openReview]
  );

  const openDiscuss = useMemo(
    () => discuss.items.filter((d) => !d.resolved),
    [discuss.items]
  );

  const openUxNotes = useMemo(
    () => uxNotes.notes.filter((n) => !n.resolved),
    [uxNotes.notes]
  );

  const filteredPriorityActions = useMemo(
    () =>
      (analysis?.priorityActions ?? []).filter(
        (a) => moduleFilter === 'all' || a.moduleId === moduleFilter
      ),
    [analysis, moduleFilter]
  );

  // SVG Donut-Ring Parameter
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (overallMastery / 100) * ringCircumference;
  const ringStrokeClass = !hasActiveMastery
    ? 'stroke-slate-600'
    : overallMastery >= 75
    ? 'stroke-emerald-400'
    : overallMastery >= 45
    ? 'stroke-amber-400'
    : 'stroke-rose-400';

  const activeModuleTitle =
    moduleFilter === 'all'
      ? 'Alle Fächer'
      : modules.find((m) => m.id === moduleFilter)?.shortTitle ||
        modules.find((m) => m.id === moduleFilter)?.title ||
        moduleFilter;

  const ampelDotClass = (ampel: TopicMetrics['ampel']) => {
    if (ampel === 'green') return 'bg-emerald-400';
    if (ampel === 'yellow') return 'bg-amber-400';
    if (ampel === 'red') return 'bg-rose-400';
    return 'bg-slate-500';
  };

  const ampelBarClass = (ampel: TopicMetrics['ampel']) => {
    if (ampel === 'green') return 'bg-emerald-500';
    if (ampel === 'yellow') return 'bg-amber-500';
    if (ampel === 'red') return 'bg-rose-500';
    return 'bg-slate-600';
  };

  return (
    <div className="space-y-4">
      {/* 1. Kompakter Fach-Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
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
              {m.shortTitle || m.title}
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
              ? 'Kopiert!'
              : `${openFlags.length} Flag(s) korrigieren`}
          </button>
        )}
      </div>

      {/* 2. Grafische Standort-Box ("Wo stehe ich gerade?") */}
      <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/35 p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          {/* Links: Fortschritts-Ring */}
          <div className="flex items-center gap-4 sm:shrink-0">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  className="stroke-slate-800"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  className={`${ringStrokeClass} transition-all duration-500`}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={hasActiveMastery ? ringOffset : ringCircumference}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold tracking-tight text-white">
                  {hasActiveMastery ? `${overallMastery}%` : '–'}
                </span>
                <span className="text-[10px] font-medium text-slate-400">
                  Beherrsch.
                </span>
              </div>
            </div>

            {/* Kompakte Titel-Info direkt neben dem Ring (besonders gut auf Mobile) */}
            <div className="sm:hidden">
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                Dein Stand · {activeModuleTitle}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {distribution.total - distribution.unstarted} von {distribution.total} Themen gestartet
              </div>
              {guideOverview.total > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenGuides(moduleFilter === 'all' ? undefined : moduleFilter)
                  }
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {guideOverview.understood}/{guideOverview.total} Erklärseiten
                </button>
              )}
            </div>
          </div>

          {/* Rechts: Gestapelter Ampel-Balken + klickbare Legende */}
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="hidden items-center justify-between gap-2 sm:flex">
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                Dein Stand · {activeModuleTitle}
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>
                  {distribution.total - distribution.unstarted}/{distribution.total} Themen aktiv
                </span>
                {guideOverview.total > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenGuides(moduleFilter === 'all' ? undefined : moduleFilter)
                    }
                    className="inline-flex items-center gap-1 font-medium text-indigo-300 hover:text-indigo-200"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {guideOverview.understood}/{guideOverview.total} Erklärseiten
                  </button>
                )}
              </div>
            </div>

            {/* Gestapelter Ampel-Balken */}
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
              {distribution.total > 0 && (
                <>
                  {distribution.green > 0 && (
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{
                        width: `${(distribution.green / distribution.total) * 100}%`,
                      }}
                      title={`${distribution.green} Sicher`}
                    />
                  )}
                  {distribution.yellow > 0 && (
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{
                        width: `${(distribution.yellow / distribution.total) * 100}%`,
                      }}
                      title={`${distribution.yellow} Ausbaufähig`}
                    />
                  )}
                  {distribution.red > 0 && (
                    <div
                      className="h-full bg-rose-500 transition-all"
                      style={{
                        width: `${(distribution.red / distribution.total) * 100}%`,
                      }}
                      title={`${distribution.red} Schwachstelle`}
                    />
                  )}
                  {distribution.unstarted > 0 && (
                    <div
                      className="h-full bg-slate-700 transition-all"
                      style={{
                        width: `${(distribution.unstarted / distribution.total) * 100}%`,
                      }}
                      title={`${distribution.unstarted} Noch offen`}
                    />
                  )}
                </>
              )}
            </div>

            {/* Klickbare Ampel-Legende */}
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => openTopicsWithFilter('green')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/60 px-2 py-1 text-emerald-300 ring-1 ring-emerald-500/20 transition hover:bg-emerald-500/10"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                {distribution.green} Sicher
              </button>
              <button
                type="button"
                onClick={() => openTopicsWithFilter('attention')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/60 px-2 py-1 text-amber-300 ring-1 ring-amber-500/20 transition hover:bg-amber-500/10"
              >
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                {distribution.yellow} Gelb
              </button>
              <button
                type="button"
                onClick={() => openTopicsWithFilter('attention')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/60 px-2 py-1 text-rose-300 ring-1 ring-rose-500/20 transition hover:bg-rose-500/10"
              >
                <span className="h-2 w-2 rounded-full bg-rose-400" />
                {distribution.red} Rot
              </button>
              <button
                type="button"
                onClick={() => openTopicsWithFilter('unstarted')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/60 px-2 py-1 text-slate-300 ring-1 ring-slate-700 transition hover:bg-slate-800"
              >
                <span className="h-2 w-2 rounded-full bg-slate-500" />
                {distribution.unstarted} Offen
              </button>
            </div>
          </div>
        </div>

        {/* Mini-Fach-Balken (nur bei "Alle Fächer") */}
        {moduleFilter === 'all' && moduleSummaries.length > 1 && (
          <div className="mt-4 grid gap-2 border-t border-slate-800/80 pt-3.5 sm:grid-cols-3">
            {moduleSummaries.map((ms) => (
              <button
                key={ms.id}
                type="button"
                onClick={() => setModuleFilter(ms.id)}
                className="group rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-left transition hover:border-indigo-500/40 hover:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-slate-200 group-hover:text-white">
                    {ms.title}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {ms.critical > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-300"
                        title={`${ms.critical} klausurkritische(s) Thema/Themen`}
                      >
                        <Flame className="h-3 w-3" />
                        {ms.critical}
                      </span>
                    )}
                    <span className="font-mono text-[11px] font-bold text-slate-300">
                      {ms.hasActivity ? `${ms.mastery}%` : '–'}
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all ${
                      !ms.hasActivity
                        ? 'bg-slate-700'
                        : ms.mastery >= 75
                        ? 'bg-emerald-500'
                        : ms.mastery >= 45
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${ms.hasActivity ? Math.max(ms.mastery, 4) : 0}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Schnellstart-Leiste */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3.5">
          {distribution.critical > 0 && (
            <button
              type="button"
              onClick={() => openTopicsWithFilter('critical')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <Flame className="h-3.5 w-3.5 text-rose-400" />
              {distribution.critical} Klausur-Fokus
            </button>
          )}

          {problemItems.length > 0 && (
            <button
              type="button"
              onClick={() => onStartProblemsQuiz(moduleFilter)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {problemItems.length} Problemfragen üben →
            </button>
          )}

          {hasReviewQuestions && (
            <button
              type="button"
              onClick={() => onStartReviewQuiz(moduleFilter)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Wiederholungs-Quiz ({openReview.length}) →
            </button>
          )}

          {distribution.critical === 0 &&
            problemItems.length === 0 &&
            !hasReviewQuestions && (
              <button
                type="button"
                onClick={() => openTopicsWithFilter('all')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
              >
                <Layers className="h-3.5 w-3.5" />
                Themen-Ampel öffnen
              </button>
            )}
        </div>
      </div>

      {/* 3. Aufklapp-System (Akkordeons) */}
      <div className="space-y-2.5">
        {/* AKKORDEON 1: Themen-Ampel & Klausur-Priorität */}
        <AccordionSection
          id="topics"
          sectionRef={topicsRef}
          title="Themen-Ampel & Klausur-Priorität"
          icon={<Layers className="h-4 w-4 text-indigo-400" />}
          isOpen={openSections.topics}
          onToggle={toggleSection}
          accentClass={
            distribution.critical > 0
              ? 'border-rose-500/30'
              : 'border-slate-800'
          }
          badges={
            <div className="flex flex-wrap items-center gap-1.5">
              {distribution.critical > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                  <Flame className="h-3 w-3" />
                  {distribution.critical} Kritisch
                </span>
              )}
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                {distribution.total} Themen
              </span>
            </div>
          }
        >
          {/* Kompakte Status-Filter-Pills */}
          <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Alle (${distribution.total})` },
                {
                  id: 'critical',
                  label: `Klausur-Fokus (${distribution.critical})`,
                },
                {
                  id: 'attention',
                  label: `Rot/Gelb (${distribution.red + distribution.yellow})`,
                },
                { id: 'unstarted', label: `Offen (${distribution.unstarted})` },
                { id: 'green', label: `Sicher (${distribution.green})` },
              ] as { id: TopicStatusFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTopicStatusFilter(f.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  topicStatusFilter === f.id
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-800 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {groupedTopics.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-center text-xs text-slate-400">
              Keine Themen für diesen Filter vorhanden.
            </div>
          ) : (
            <div className="space-y-4">
              {groupedTopics.map((group) => {
                const gRed = group.items.filter((i) => i.ampel === 'red').length;
                const gYellow = group.items.filter((i) => i.ampel === 'yellow').length;
                const gGreen = group.items.filter((i) => i.ampel === 'green').length;
                return (
                  <div key={group.moduleId} className="space-y-1.5">
                    {moduleFilter === 'all' && (
                      <div className="flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <span>{group.moduleTitle}</span>
                        <span className="font-normal normal-case text-slate-500">
                          {gRed > 0 && (
                            <span className="mr-2 text-rose-300">{gRed} Rot</span>
                          )}
                          {gYellow > 0 && (
                            <span className="mr-2 text-amber-300">
                              {gYellow} Gelb
                            </span>
                          )}
                          {gGreen > 0 && (
                            <span className="text-emerald-300">{gGreen} Sicher</span>
                          )}
                        </span>
                      </div>
                    )}

                    <div className="divide-y divide-slate-800/70 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/50">
                      {group.items.map((tm) => {
                        const rowKey = `${tm.moduleId}-${tm.topic.id}`;
                        const isRowOpen = Boolean(expandedTopics[rowKey]);
                        return (
                          <div
                            key={rowKey}
                            className={
                              tm.isExamCritical ? 'bg-rose-950/10' : undefined
                            }
                          >
                            {/* 1-Zeilen-Kompaktansicht */}
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleTopicRow(rowKey)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  toggleTopicRow(rowKey);
                                }
                              }}
                              className="flex cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 transition hover:bg-slate-800/40"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${ampelDotClass(
                                    tm.ampel
                                  )}`}
                                />
                                <span className="truncate text-xs font-semibold text-slate-100 sm:text-sm">
                                  {tm.topic.title}
                                </span>
                                {tm.topic.examWeight === 'high' && (
                                  <span
                                    className="inline-flex shrink-0 items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300"
                                    title="Hohe Klausur-Relevanz"
                                  >
                                    <Flame className="h-2.5 w-2.5" />
                                    Hoch
                                  </span>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-2.5">
                                {/* Mini-Fortschrittsbalken (ab sm sichtbar) */}
                                <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-800 sm:block">
                                  <div
                                    className={`h-full ${ampelBarClass(tm.ampel)}`}
                                    style={{
                                      width: `${
                                        tm.masteryPercent !== null
                                          ? Math.max(tm.masteryPercent, 6)
                                          : 0
                                      }%`,
                                    }}
                                  />
                                </div>
                                <span className="w-11 text-right font-mono text-xs font-semibold text-slate-300">
                                  {tm.masteryPercent !== null
                                    ? `${tm.masteryPercent}%`
                                    : 'Offen'}
                                </span>
                                {isRowOpen ? (
                                  <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                                )}
                              </div>
                            </div>

                            {/* Aufgeklappte Themen-Details */}
                            {isRowOpen && (
                              <div className="border-t border-slate-800/60 bg-slate-900/50 px-3.5 py-3 text-xs space-y-2.5">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
                                  {tm.topic.chapter && (
                                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                                      {tm.topic.chapter}
                                    </span>
                                  )}
                                  <span>
                                    Klausur:{' '}
                                    <strong className="text-slate-200">
                                      {tm.topic.examWeight === 'high'
                                        ? 'Hoch'
                                        : tm.topic.examWeight === 'medium'
                                        ? 'Mittel'
                                        : 'Basis'}
                                    </strong>
                                  </span>
                                  <span>·</span>
                                  <span>
                                    {tm.answeredQuestions}/{tm.totalQuestions}{' '}
                                    Quizfragen
                                  </span>
                                  <span>·</span>
                                  <span>
                                    {tm.answeredSubtasks}/{tm.totalSubtasks}{' '}
                                    Übungsteile
                                  </span>
                                  {tm.problemQuestions > 0 && (
                                    <span className="font-semibold text-amber-300">
                                      · {tm.problemQuestions} Problemfrage
                                      {tm.problemQuestions > 1 ? 'n' : ''}
                                    </span>
                                  )}
                                </div>

                                {tm.topic.examFrequencyNote && (
                                  <p className="text-[11px] leading-relaxed text-slate-400">
                                    {tm.topic.examFrequencyNote}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                  {tm.totalGuides > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenGuides(tm.moduleId, tm.topic.id)
                                      }
                                      className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
                                    >
                                      Erklärseite öffnen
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
                                      + Erklärseite (Prompt)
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
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-slate-800"
                                  >
                                    {copiedKey === `quiz-${tm.topic.id}` ? (
                                      <Check className="h-3 w-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    + Bahn-Quiz (Prompt)
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </AccordionSection>

        {/* AKKORDEON 2: KI-Lernstand-Analyse */}
        <AccordionSection
          id="analysis"
          title="KI-Lernstand-Analyse & nächste Schritte"
          icon={<Brain className="h-4 w-4 text-indigo-400" />}
          isOpen={openSections.analysis}
          onToggle={toggleSection}
          accentClass="border-indigo-500/25"
          badges={
            analysis ? (
              <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                {filteredPriorityActions.length} Empfehlung
                {filteredPriorityActions.length === 1 ? '' : 'en'}
              </span>
            ) : (
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                Noch offen
              </span>
            )
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {analysis?.updatedAt ? (
                <p className="text-[11px] text-slate-400">
                  Stand: {new Date(analysis.updatedAt).toLocaleString('de-DE')}
                </p>
              ) : (
                <span />
              )}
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
              <div className="space-y-3.5">
                <p className="text-sm leading-relaxed text-slate-300">
                  {analysis.overallSummary}
                </p>

                {moduleFilter !== 'all' &&
                  analysis.moduleInsights?.[moduleFilter] && (
                    <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
                      <div className="font-semibold text-indigo-300">
                        Klausur-Bereitschaft:{' '}
                        {analysis.moduleInsights[moduleFilter].readinessScore}%
                      </div>
                      {analysis.moduleInsights[moduleFilter].examTip && (
                        <p className="text-slate-300">
                          {analysis.moduleInsights[moduleFilter].examTip}
                        </p>
                      )}
                    </div>
                  )}

                <div className="space-y-2">
                  {filteredPriorityActions.map((act, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3"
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
                          <span className="text-sm font-semibold text-white">
                            {act.title}
                          </span>
                        </div>

                        {act.suggestedPrompt && (
                          <button
                            type="button"
                            onClick={() =>
                              copyPrompt(`act-${idx}`, act.suggestedPrompt!)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-slate-800"
                          >
                            {copiedKey === `act-${idx}` ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedKey === `act-${idx}` ? 'Kopiert!' : 'Prompt'}
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                        {act.advice}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Noch keine KI-Analyse vorhanden. Schreibe im Chat einfach:{' '}
                <code className="text-indigo-300">Analysiere meinen Lernstand</code>.
              </p>
            )}
          </div>
        </AccordionSection>

        {/* AKKORDEON 3: Lernverlauf & letzte Quizze */}
        <AccordionSection
          id="trend"
          title="Lernverlauf & letzte Quizze"
          icon={<TrendingUp className="h-4 w-4 text-emerald-400" />}
          isOpen={openSections.trend}
          onToggle={toggleSection}
          badges={
            progress.quizHistory.length > 0 ? (
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                {progress.quizHistory.length} Durchläufe
              </span>
            ) : undefined
          }
        >
          <div className="space-y-4">
            <TrendChart dailyActivity={progress.dailyActivity} />

            {progress.quizHistory.length > 0 && (
              <div className="border-t border-slate-800 pt-3">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Letzte Quiz-Durchläufe
                </div>
                <div className="space-y-1.5">
                  {progress.quizHistory
                    .slice(-5)
                    .reverse()
                    .map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between gap-2 text-xs text-slate-300"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            h.quizId !== 'problem-training' &&
                            onStartQuizById(h.quizId)
                          }
                          className="truncate text-left hover:text-indigo-300"
                        >
                          {h.quizTitle}
                        </button>
                        <span className="shrink-0 font-mono text-emerald-400">
                          {h.score}/{h.total} (
                          {Math.round((h.score / h.total) * 100)}%)
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </AccordionSection>

        {/* AKKORDEON 4: Meine Problemfragen */}
        {problemItems.length > 0 && (
          <AccordionSection
            id="problems"
            title="Meine Problemfragen"
            icon={<AlertTriangle className="h-4 w-4 text-amber-400" />}
            isOpen={openSections.problems}
            onToggle={toggleSection}
            accentClass="border-amber-500/30"
            badges={
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                {problemItems.length}
              </span>
            }
            headerAction={
              <button
                type="button"
                onClick={() => onStartProblemsQuiz(moduleFilter)}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-3 w-3 fill-current" />
                Üben
              </button>
            }
          >
            <p className="mb-3 text-xs text-slate-400">
              Verschwinden automatisch, sobald du sie 2× in Folge richtig löst.
            </p>
            <div className="space-y-2">
              {(showAllProblems ? problemItems : problemItems.slice(0, 5)).map(
                (item) => (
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
                    className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm transition hover:border-amber-500/50 hover:bg-slate-900"
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-medium text-indigo-300">
                          {item.moduleTitle}
                        </span>
                        <span className="text-slate-400">{item.topicTitle}</span>
                      </div>
                      <span
                        className="text-rose-300"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.wrongCount}× falsch ·{' '}
                        <SourceLink prefix="" source={item.question.source} />
                      </span>
                    </div>
                    <div className="text-slate-200">
                      <RichText content={item.question.question} />
                    </div>
                  </div>
                )
              )}
            </div>

            {problemItems.length > 5 && (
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
                    <ChevronDown className="h-3.5 w-3.5" /> Alle{' '}
                    {problemItems.length} Problemfragen zeigen
                  </>
                )}
              </button>
            )}
          </AccordionSection>
        )}

        {/* AKKORDEON 5: Zum Wiederholen vorgemerkt */}
        {openReview.length > 0 && (
          <AccordionSection
            id="review"
            title="Zum Wiederholen vorgemerkt"
            icon={<RotateCcw className="h-4 w-4 text-violet-400" />}
            isOpen={openSections.review}
            onToggle={toggleSection}
            accentClass="border-violet-500/30"
            badges={
              <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                {openReview.length}
              </span>
            }
            headerAction={
              hasReviewQuestions ? (
                <button
                  type="button"
                  onClick={() => onStartReviewQuiz(moduleFilter)}
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Quiz
                </button>
              ) : undefined
            }
          >
            <div className="space-y-2">
              {openReview.map((r) => {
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
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-indigo-300">
                          {mod?.shortTitle || r.moduleId}
                        </span>
                        <span className="text-slate-500">
                          {r.itemType === 'exercise'
                            ? 'Übung'
                            : r.itemType === 'guide'
                            ? 'Erklärseite'
                            : 'Quizfrage'}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-slate-200">
                        {r.itemPreview.replace(/\$+/g, '')}
                      </p>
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
          </AccordionSection>
        )}

        {/* AKKORDEON 6: Zum Besprechen vorgemerkt */}
        {openDiscuss.length > 0 && (
          <AccordionSection
            id="discuss"
            title="Zum Besprechen vorgemerkt"
            icon={<Bookmark className="h-4 w-4 fill-sky-400 text-sky-400" />}
            isOpen={openSections.discuss}
            onToggle={toggleSection}
            accentClass="border-sky-500/30"
            badges={
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                {openDiscuss.length}
              </span>
            }
            headerAction={
              <button
                type="button"
                onClick={() =>
                  copyPrompt(
                    'discuss-cmd',
                    'Besprich mit mir die vorgemerkten Fragen aus data/discuss.json'
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
              >
                {copiedKey === 'discuss-cmd' ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === 'discuss-cmd' ? 'Kopiert!' : 'Chat'}
              </button>
            }
          >
            <div className="space-y-2">
              {openDiscuss.map((d) => {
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
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-indigo-300">
                          {mod?.shortTitle || d.moduleId}
                        </span>
                        <span className="text-slate-500">
                          {d.itemType === 'exercise'
                            ? 'Übung'
                            : d.itemType === 'guide'
                            ? 'Erklärseite'
                            : d.itemType === 'flashcard'
                            ? 'Lernkarte'
                            : 'Quizfrage'}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-slate-200">
                        {d.itemPreview.replace(/\$+/g, '')}
                      </p>
                      {d.note && (
                        <p className="mt-1.5 whitespace-pre-wrap rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1.5 text-xs text-sky-200">
                          <span className="font-semibold text-sky-300">
                            Meine Frage:{' '}
                          </span>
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
          </AccordionSection>
        )}

        {/* AKKORDEON 7: UX-Änderungswünsche & Ideen */}
        <AccordionSection
          id="ux"
          title="UX-Wünsche & App-Ideen"
          icon={<MessageSquarePlus className="h-4 w-4 text-slate-400" />}
          isOpen={openSections.ux}
          onToggle={toggleSection}
          badges={
            openUxNotes.length > 0 ? (
              <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                {openUxNotes.length} offen
              </span>
            ) : undefined
          }
        >
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              Notiere hier gewünschte Änderungen an der App (
              <code className="text-slate-300">data/ux-notes.json</code>). Bei
              einer Lernstand-Analyse weist dich die KI auf offene Wünsche hin.
            </p>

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
              className="flex flex-col gap-2 sm:flex-row"
            >
              <textarea
                rows={2}
                value={uxDraft}
                onChange={(e) => setUxDraft(e.target.value)}
                placeholder="z. B. Im Bahn-Quiz wäre ein Timer praktisch..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingUx || !uxDraft.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 sm:self-end"
              >
                <Send className="h-3.5 w-3.5" />
                {savingUx ? 'Speichere...' : 'Speichern'}
              </button>
            </form>

            {openUxNotes.length > 0 && (
              <div className="space-y-2 pt-1">
                {openUxNotes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="whitespace-pre-wrap text-slate-200">
                        {n.text}
                      </p>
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
        </AccordionSection>
      </div>

      <QuestionDetailModal
        target={detailTarget}
        onClose={() => setDetailTarget(null)}
        onOpenGuides={onOpenGuides}
      />
    </div>
  );
};
