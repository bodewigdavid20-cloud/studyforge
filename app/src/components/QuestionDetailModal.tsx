import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  BookOpen,
  AlertTriangle,
  Bookmark,
} from 'lucide-react';
import type {
  Exercise,
  Guide,
  QuizQuestion,
  QuestionStat,
} from '../types';
import { RichText } from './RichText';
import { SourceLink } from './SourceLink';
import { resolveAssetUrl } from '../lib/assetStore';

export interface QuestionDetailTarget {
  kind: 'question' | 'exercise' | 'guide';
  moduleId: string;
  moduleTitle: string;
  topicId: string;
  topicTitle: string;
  itemId: string;
  question?: QuizQuestion;
  exercise?: Exercise;
  guide?: Guide;
  stat?: QuestionStat;
  note?: string;
  badgeText?: string;
}

export const QuestionDetailModal: React.FC<{
  target: QuestionDetailTarget | null;
  onClose: () => void;
  onOpenGuides?: (moduleId?: string, topicId?: string) => void;
}> = ({ target, onClose, onOpenGuides }) => {
  const [showSolution, setShowSolution] = useState(true);

  useEffect(() => {
    if (!target) return;
    setShowSolution(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const { question, exercise, guide, stat, note } = target;
  const lastUserAnswer = stat?.lastUserAnswer;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-6 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-md bg-slate-800 px-2 py-0.5 font-semibold text-indigo-300">
                {target.moduleTitle}
              </span>
              <span className="text-slate-400">{target.topicTitle}</span>
              <span className="font-mono text-slate-500">· {target.itemId}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-white">
                {target.kind === 'exercise'
                  ? exercise?.title || 'Übungsaufgabe'
                  : target.kind === 'guide'
                  ? guide?.title || 'Erklärseite'
                  : 'Quizfrage im Detail'}
              </h3>
              {target.badgeText && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                  <AlertTriangle className="h-3 w-3" />
                  {target.badgeText}
                </span>
              )}
              {stat && stat.attempts > 0 && !target.badgeText && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    stat.lastCorrect
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {stat.correct}/{stat.attempts} richtig
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Schließen"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Optionale Notiz aus Besprechen */}
          {note && (
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-sm text-sky-100">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <Bookmark className="h-3.5 w-3.5 fill-current" />
                Meine Frage / Notiz
              </div>
              <p className="whitespace-pre-wrap">{note}</p>
            </div>
          )}

          {/* === QUIZFRAGE === */}
          {target.kind === 'question' && question && (
            <>
              <div className="text-[15px] leading-relaxed text-slate-100">
                <RichText content={question.question} />
              </div>

              {question.image && (
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-white p-3">
                  <img
                    src={resolveAssetUrl(target.moduleId, question.image)}
                    alt="Aufgabenskizze"
                    className="mx-auto max-h-64 w-auto object-contain"
                  />
                </div>
              )}

              {/* Toggle Antwort anzeigen/verbergen */}
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setShowSolution((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  {showSolution ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Lösung ausblenden
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Lösung anzeigen
                    </>
                  )}
                </button>
              </div>

              {/* Antwortoptionen: MC */}
              {question.type === 'mc' && (
                <div className="space-y-2.5">
                  {question.options.map((opt, idx) => {
                    const isCorrect = idx === question.correctIndex;
                    const isLastWrong =
                      lastUserAnswer !== undefined &&
                      String(idx) === String(lastUserAnswer) &&
                      !isCorrect;
                    const optExp = question.optionExplanations?.[idx];

                    let cardClass = 'border-slate-800 bg-slate-950/60 text-slate-200';
                    if (showSolution && isCorrect) {
                      cardClass = 'border-emerald-500/50 bg-emerald-500/10 text-emerald-100';
                    } else if (showSolution && isLastWrong) {
                      cardClass = 'border-rose-500/50 bg-rose-500/10 text-rose-100';
                    }

                    return (
                      <div key={idx} className={`rounded-xl border p-3.5 text-sm ${cardClass}`}>
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 shrink-0 font-mono text-xs font-bold opacity-70">
                            {String.fromCharCode(65 + idx)})
                          </span>
                          <div className="min-w-0 flex-1">
                            <RichText content={opt} />
                            {showSolution && isCorrect && (
                              <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Richtige Antwort
                                {String(idx) === String(lastUserAnswer) && ' (zuletzt gewählt)'}
                              </div>
                            )}
                            {showSolution && isLastWrong && (
                              <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300">
                                <XCircle className="h-3.5 w-3.5" /> Deine letzte Antwort
                              </div>
                            )}
                            {showSolution && !isCorrect && optExp && (
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-300/90">
                                <RichText content={optExp} />
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Antwortoptionen: TF */}
              {question.type === 'tf' && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[true, false].map((val) => {
                    const isCorrect = question.correctBoolean === val;
                    const isLastWrong =
                      lastUserAnswer !== undefined &&
                      String(val) === String(lastUserAnswer) &&
                      !isCorrect;

                    let cardClass = 'border-slate-800 bg-slate-950/60 text-slate-200';
                    if (showSolution && isCorrect) {
                      cardClass = 'border-emerald-500/50 bg-emerald-500/10 text-emerald-100';
                    } else if (showSolution && isLastWrong) {
                      cardClass = 'border-rose-500/50 bg-rose-500/10 text-rose-100';
                    }

                    return (
                      <div key={String(val)} className={`rounded-xl border p-3.5 text-sm font-medium ${cardClass}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span>{val ? 'Wahr' : 'Falsch'}</span>
                          {showSolution && isCorrect && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Richtig
                            </span>
                          )}
                          {showSolution && isLastWrong && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300">
                              <XCircle className="h-3.5 w-3.5" /> Zuletzt gewählt
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Antwort: Numeric (falls vorhanden) */}
              {question.type === 'numeric' && showSolution && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-100">
                  <span className="font-semibold text-emerald-300">Lösungswert: </span>
                  {question.correctAnswer} {question.unit || ''}{' '}
                  <span className="text-xs text-emerald-200/70">(±{question.tolerance})</span>
                </div>
              )}

              {/* Typischer Denkfehler bei TF */}
              {showSolution && question.type === 'tf' && question.wrongExplanation && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-100">
                  <span className="font-semibold text-amber-300">Typischer Denkfehler: </span>
                  <RichText content={question.wrongExplanation} />
                </div>
              )}

              {/* Erklärung */}
              {showSolution && question.explanation && (
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/30 p-4 text-sm leading-relaxed text-slate-200">
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    Erklärung
                  </div>
                  <RichText content={question.explanation} />
                </div>
              )}

              <div className="text-xs text-slate-400">
                <SourceLink prefix="Quelle: " source={question.source} />
              </div>
            </>
          )}

          {/* === ÜBUNG === */}
          {target.kind === 'exercise' && exercise && (
            <>
              <div className="text-sm leading-relaxed text-slate-200">
                <RichText content={exercise.scenario} />
              </div>
              {exercise.image && (
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-white p-3">
                  <img
                    src={resolveAssetUrl(target.moduleId, exercise.image)}
                    alt="Übungsskizze"
                    className="mx-auto max-h-64 w-auto object-contain"
                  />
                </div>
              )}
              <div className="space-y-3">
                {exercise.subtasks.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm space-y-2"
                  >
                    <div className="font-semibold text-indigo-300">{st.label}</div>
                    <div className="text-slate-200">
                      <RichText content={st.task} />
                    </div>
                    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                      <span className="font-semibold text-emerald-300">Lösung: </span>
                      <RichText content={st.solution} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-xs text-slate-400">
                <SourceLink prefix="Quelle: " source={exercise.source} />
              </div>
            </>
          )}

          {/* === ERKLÄRSEITE === */}
          {target.kind === 'guide' && guide && (
            <div className="space-y-4">
              {guide.summary && (
                <p className="text-sm leading-relaxed text-slate-200">
                  <RichText content={guide.summary} />
                </p>
              )}
              {onOpenGuides && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGuides(target.moduleId, target.topicId);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-indigo-500"
                >
                  <BookOpen className="h-4 w-4" />
                  Erklärseite öffnen →
                </button>
              )}
            </div>
          )}

          {/* Fallback wenn Item-ID nicht mehr im Content existiert */}
          {target.kind === 'question' && !question && (
            <p className="text-sm text-slate-400">
              Diese Frage konnte im aktuellen Content nicht mehr gefunden werden (`{target.itemId}`).
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-800 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
