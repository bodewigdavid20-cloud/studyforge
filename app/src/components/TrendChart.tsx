import React, { useMemo, useState } from 'react';
import type { DailyActivityEntry } from '../types';
import { addDaysStr, getTodayStr } from '../lib/learning';

interface DayPoint {
  date: string;
  label: string;
  cards: number;
  questions: number;
  correct: number;
  totalActions: number;
  accuracy: number | null;
}

export const TrendChart: React.FC<{
  dailyActivity: Record<string, DailyActivityEntry>;
}> = ({ dailyActivity }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const points: DayPoint[] = useMemo(() => {
    const today = getTodayStr();
    const list: DayPoint[] = [];
    for (let i = -9; i <= 0; i++) {
      const date = addDaysStr(today, i);
      const entry = dailyActivity[date];
      const cards = entry?.cardsReviewed ?? 0;
      const questions = entry?.questionsAnswered ?? 0;
      const correct = entry?.questionsCorrect ?? 0;
      const totalActions = cards + questions;
      const accuracy = questions > 0 ? Math.round((correct / questions) * 100) : null;
      const [, m, d] = date.split('-');
      list.push({
        date,
        label: `${d}.${m}.`,
        cards,
        questions,
        correct,
        totalActions,
        accuracy,
      });
    }
    return list;
  }, [dailyActivity]);

  const maxActions = Math.max(10, ...points.map((p) => p.totalActions));
  const width = 560;
  const height = 185;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 32;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const getX = (idx: number) =>
    padLeft + (points.length <= 1 ? innerW / 2 : (idx / (points.length - 1)) * innerW);
  const getBarH = (val: number) => (val / maxActions) * innerH;
  const getAccY = (acc: number) => padTop + innerH - (acc / 100) * innerH;

  const accPoints = points
    .map((p, idx) => (p.accuracy !== null ? { x: getX(idx), y: getAccY(p.accuracy), idx, acc: p.accuracy } : null))
    .filter((v): v is { x: number; y: number; idx: number; acc: number } => v !== null);

  const linePath =
    accPoints.length > 1
      ? accPoints.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')
      : '';

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500/60" />
            Lern-Aktionen (Quizfragen & Übungen)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            Quiz-Trefferquote (%)
          </span>
        </div>
        {hovered ? (
          <div className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200">
            <span className="font-semibold text-white">{hovered.label}:</span> {hovered.questions} Aufgaben/Fragen
            {hovered.accuracy !== null ? ` (${hovered.accuracy}% richtig)` : ''}
          </div>
        ) : (
          <span>Letzte 10 Tage</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Horizontale Hilfslinien (0%, 50%, 100%) */}
        {[0, 50, 100].map((pct) => {
          const y = getAccY(pct);
          return (
            <g key={pct}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#1e293b"
                strokeWidth="1"
                strokeDasharray={pct === 50 ? '4 4' : undefined}
              />
              <text
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px]"
              >
                {pct}%
              </text>
            </g>
          );
        })}

        {/* Aktivitäts-Balken */}
        {points.map((p, idx) => {
          const x = getX(idx);
          const barW = 24;
          const barH = Math.max(p.totalActions > 0 ? 4 : 0, getBarH(p.totalActions));
          const y = padTop + innerH - barH;
          const isHovered = hoverIdx === idx;

          return (
            <g
              key={p.date}
              onMouseEnter={() => setHoverIdx(idx)}
              className="cursor-pointer"
            >
              <rect
                x={x - barW / 2 - 6}
                y={padTop}
                width={barW + 12}
                height={innerH + padBottom}
                fill="transparent"
              />
              <rect
                x={x - barW / 2}
                y={y}
                width={barW}
                height={barH}
                rx={5}
                className={
                  isHovered
                    ? 'fill-indigo-400/80 transition-colors'
                    : 'fill-indigo-500/35 transition-colors'
                }
              />
              <text
                x={x}
                y={height - 10}
                textAnchor="middle"
                className={`text-[10px] ${isHovered ? 'fill-white font-semibold' : 'fill-slate-400'}`}
              >
                {p.label}
              </text>
            </g>
          );
        })}

        {/* Trefferquoten-Kurve */}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#34d399"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {accPoints.map((pt) => (
          <circle
            key={pt.idx}
            cx={pt.x}
            cy={pt.y}
            r={hoverIdx === pt.idx ? 5.5 : 4}
            className="fill-emerald-400 stroke-slate-950 stroke-2 pointer-events-none"
          />
        ))}
      </svg>
    </div>
  );
};
