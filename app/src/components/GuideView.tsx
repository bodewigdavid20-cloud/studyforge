import React, { useEffect, useMemo, useState } from 'react';
import { SourceLink } from './SourceLink';
import {
  BookOpen,
  Clock,
  Sparkles,
  Bookmark,
  RotateCcw,
  Flag,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  Lightbulb,
  AlertTriangle,
  Sigma,
} from 'lucide-react';
import type { Guide, ModuleData, ProgressData } from '../types';
import { AssetImage, RichText } from './RichText';
import { InteractiveWidget } from './InteractiveWidgets';
import type { FlagTarget } from './FlagModal';
import { InlineDiscussBox } from './InlineDiscussBox';

export interface GuideStartPreset {
  moduleId?: string;
  topicId?: string;
  guideId?: string;
}

export const GuideView: React.FC<{
  modules: ModuleData[];
  progress: ProgressData;
  preset: GuideStartPreset | null;
  onClearPreset: () => void;
  discussIds: Set<string>;
  discussNotes: Map<string, string>;
  onSaveDiscuss: (target: FlagTarget, note: string) => Promise<void>;
  onRemoveDiscuss: (target: FlagTarget) => Promise<void>;
  reviewIds: Set<string>;
  onToggleReview: (target: FlagTarget) => void;
  onToggleUnderstood: (guideId: string) => Promise<void>;
  onFlag: (target: FlagTarget) => void;
}> = ({
  modules,
  progress,
  preset,
  onClearPreset,
  discussIds,
  discussNotes,
  onSaveDiscuss,
  onRemoveDiscuss,
  reviewIds,
  onToggleReview,
  onToggleUnderstood,
  onFlag,
}) => {
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [activeGuide, setActiveGuide] = useState<{ moduleId: string; guide: Guide } | null>(null);
  const [discussOpen, setDiscussOpen] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    setDiscussOpen(false);
  }, [activeGuide?.guide.id]);

  const guideStates = progress.guideStates ?? {};

  const flatGuides = useMemo(() => {
    const list: { moduleId: string; moduleTitle: string; topicTitle: string; guide: Guide }[] = [];
    for (const mod of modules) {
      if (selectedModule !== 'all' && mod.id !== selectedModule) continue;
      const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));
      for (const g of mod.guides ?? []) {
        list.push({
          moduleId: mod.id,
          moduleTitle: mod.shortTitle || mod.title,
          topicTitle: topicMap.get(g.topicId) || g.topicId,
          guide: g,
        });
      }
    }
    return list;
  }, [modules, selectedModule]);

  useEffect(() => {
    if (!preset) return;
    if (preset.moduleId) setSelectedModule(preset.moduleId);
    if (preset.guideId) {
      for (const mod of modules) {
        const g = (mod.guides ?? []).find((x) => x.id === preset.guideId);
        if (g) {
          setActiveGuide({ moduleId: mod.id, guide: g });
          break;
        }
      }
    } else if (preset.topicId) {
      for (const mod of modules) {
        if (preset.moduleId && mod.id !== preset.moduleId) continue;
        const g = (mod.guides ?? []).find((x) => x.topicId === preset.topicId);
        if (g) {
          setActiveGuide({ moduleId: mod.id, guide: g });
          break;
        }
      }
    }
    onClearPreset();
  });

  // Detailansicht einer Erklärseite (mit Zurück/Vorwärts zwischen Erklärseiten + Besprechen!)
  if (activeGuide) {
    const { moduleId, guide } = activeGuide;
    const mod = modules.find((m) => m.id === moduleId);
    const topicTitle = mod?.topics.find((t) => t.id === guide.topicId)?.title || guide.topicId;
    const isUnderstood = Boolean(guideStates[guide.id]?.understood);
    const isDiscussed = discussIds.has(guide.id);

    const sameModGuides = (mod?.guides ?? []).map((g) => ({ moduleId, guide: g }));
    const curIdx = sameModGuides.findIndex((x) => x.guide.id === guide.id);
    const prevItem = curIdx > 0 ? sameModGuides[curIdx - 1] : null;
    const nextItem = curIdx >= 0 && curIdx < sameModGuides.length - 1 ? sameModGuides[curIdx + 1] : null;

    const target: FlagTarget = {
      itemType: 'guide',
      itemId: guide.id,
      itemPreview: guide.title,
      moduleId,
      topicId: guide.topicId,
    };

    return (
      <div className="mx-auto max-w-4xl space-y-5">
        {/* Top-Aktionsleiste */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveGuide(null)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Alle Erklärseiten
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleUnderstood(guide.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium transition ${
                isUnderstood
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isUnderstood ? 'Verstanden ✓' : 'Als verstanden markieren'}
            </button>

            <button
              type="button"
              onClick={() => onToggleReview(target)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium transition ${
                reviewIds.has(guide.id)
                  ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-violet-500/40 hover:text-violet-300'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {reviewIds.has(guide.id) ? 'Wiederholen ✓' : 'Wiederholen'}
            </button>

            <button
              type="button"
              onClick={() => setDiscussOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium transition ${
                isDiscussed || discussOpen
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-sky-500/40 hover:text-sky-300'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isDiscussed ? 'fill-current' : ''}`} />
              {isDiscussed ? 'Zum Besprechen vorgemerkt' : 'Besprechen'}
            </button>

            <button
              type="button"
              onClick={() => onFlag(target)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
            >
              <Flag className="h-3.5 w-3.5" /> Fehler
            </button>
          </div>
        </div>

        {/* Titel-Header */}
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 p-6 sm:p-7 shadow-xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-semibold text-indigo-300">
              {mod?.shortTitle || moduleId}
            </span>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-300">{topicTitle}</span>
            {guide.estimatedMinutes && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> ~{guide.estimatedMinutes} min
              </span>
            )}
            <SourceLink prefix="Quelle: " source={guide.source} />
          </div>
          <h2 className="mt-2.5 text-2xl font-bold text-white">{guide.title}</h2>
          {guide.subtitle && <p className="mt-1 text-sm text-slate-300">{guide.subtitle}</p>}
        </div>

        {/* Inline-Besprechen-Feld */}
        {discussOpen ? (
          <InlineDiscussBox
            target={target}
            isAlreadyMarked={isDiscussed}
            existingNote={discussNotes.get(guide.id)}
            onSave={onSaveDiscuss}
            onRemove={onRemoveDiscuss}
            onClose={() => setDiscussOpen(false)}
          />
        ) : (
          isDiscussed &&
          discussNotes.get(guide.id) && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs text-sky-100">
              <div>
                <span className="font-semibold text-sky-300">Deine Besprechungs-Notiz: </span>
                {discussNotes.get(guide.id)}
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

        {/* Abschnitte */}
        <div className="space-y-5">
          {guide.sections.map((sec, idx) => (
            <section
              key={idx}
              className="rounded-2xl border border-slate-800 bg-slate-900/85 p-5 sm:p-6 space-y-4 shadow-lg"
            >
              <h3 className="text-lg font-bold text-white">{sec.heading}</h3>

              <div className="text-sm sm:text-[15px] text-slate-200">
                <RichText content={sec.content} />
              </div>

              {sec.interactive && <InteractiveWidget config={sec.interactive} />}

              {sec.image && <AssetImage moduleId={moduleId} imagePath={sec.image} />}

              {sec.callout && (
                <div
                  className={`rounded-xl border p-4 text-sm ${
                    sec.callout.kind === 'warning'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                      : sec.callout.kind === 'formula'
                      ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-100'
                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                    {sec.callout.kind === 'warning' ? (
                      <AlertTriangle className="h-4 w-4 text-amber-400" />
                    ) : sec.callout.kind === 'formula' ? (
                      <Sigma className="h-4 w-4 text-indigo-400" />
                    ) : (
                      <Lightbulb className="h-4 w-4 text-emerald-400" />
                    )}
                    {sec.callout.title}
                  </div>
                  <RichText content={sec.callout.text} />
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Zurück / Weiter zwischen Erklärseiten */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={!prevItem}
            onClick={() => {
              if (prevItem) {
                setActiveGuide(prevItem);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-35"
          >
            <ArrowLeft className="h-4 w-4" />
            {prevItem ? prevItem.guide.title : 'Erste Erklärseite'}
          </button>

          <button
            type="button"
            disabled={!nextItem}
            onClick={() => {
              if (nextItem) {
                setActiveGuide(nextItem);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-35"
          >
            {nextItem ? nextItem.guide.title : 'Letzte Erklärseite'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Übersicht aller Erklärseiten
  const filteredModules =
    selectedModule === 'all' ? modules : modules.filter((m) => m.id === selectedModule);

  const copyNewGuidePrompt = () => {
    const modName =
      selectedModule === 'all'
        ? 'Elektrotechnik 1'
        : modules.find((m) => m.id === selectedModule)?.title || selectedModule;
    navigator.clipboard.writeText(
      `Erstelle eine neue visuelle Erklärseite mit interaktiver Slider-Grafik für ein schwieriges Thema in ${modName}`
    );
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-white">
            <BookOpen className="h-5 w-5 text-indigo-400" /> Erklärseiten &amp; interaktive Grafiken
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Für Themen, bei denen du dir Zusammenhänge visuell erschließen willst – mit Slidern, Kennlinien und
            kompakten Zusammenfassungen. (Schnelle Einheiten- &amp; Formelabfragen findest du im Bahn-Quiz!)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">Alle Fächer ({flatGuides.length})</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={copyNewGuidePrompt}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20"
          >
            {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedPrompt ? 'Chat-Befehl kopiert!' : 'Neue Erklärseite im Chat anfordern'}
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {filteredModules.map((mod) => {
          const guides = mod.guides ?? [];
          const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));

          return (
            <div key={mod.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-white">{mod.title}</h3>
                <span className="text-xs text-slate-400">{guides.length} Erklärseite(n)</span>
              </div>

              {guides.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 p-4 text-sm text-slate-500">
                  Noch keine Erklärseite für {mod.title}. Schreibe im Chat einfach: „Erstelle eine Erklärseite mit
                  interaktiver Grafik zu …“
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {guides.map((g) => {
                    const interactiveCount = g.sections.filter((s) => s.interactive).length;
                    const isUnderstood = Boolean(guideStates[g.id]?.understood);
                    const isDiscussed = discussIds.has(g.id);

                    return (
                      <div
                        key={g.id}
                        className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition hover:border-indigo-500/40"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-indigo-300">
                                {topicMap.get(g.topicId) || g.topicId}
                              </span>
                              {interactiveCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/15 px-2 py-0.5 font-medium text-cyan-300">
                                  <Sparkles className="h-3 w-3" />
                                  {interactiveCount}× Interaktiv
                                </span>
                              )}
                              {isUnderstood && (
                                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-300">
                                  Verstanden ✓
                                </span>
                              )}
                            </div>
                            {isDiscussed && <Bookmark className="h-4 w-4 shrink-0 fill-sky-400 text-sky-400" />}
                          </div>

                          <h4 className="mt-2 font-semibold text-white">{g.title}</h4>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{g.summary}</p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-slate-800/80 pt-3.5">
                          <span className="inline-flex items-center gap-2 text-xs text-slate-400">
                            <span>{g.sections.length} Abschnitte</span>
                            {g.estimatedMinutes && (
                              <span className="inline-flex items-center gap-1">
                                · <Clock className="h-3 w-3" /> ~{g.estimatedMinutes} min
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveGuide({ moduleId: mod.id, guide: g });
                              window.scrollTo({ top: 0 });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Öffnen
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
