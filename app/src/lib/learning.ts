import type {
  AmpelStatus,
  CardState,
  ModuleData,
  ProgressData,
  QuizQuestion,
  TopicMetrics,
} from '../types';

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysStr(baseDateStr: string, days: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function isCardDue(cardId: string, cardStates: Record<string, CardState>, today = getTodayStr()): boolean {
  const st = cardStates[cardId];
  if (!st) return true; // Neue Karten sind fällig
  return st.dueDate <= today;
}

/**
 * SM-2 Spaced-Repetition Bewertung:
 * 1 = Nochmal (heute/sofort fällig, Intervall zurücksetzen)
 * 2 = Schwer (kurzes Intervall)
 * 3 = Gut (reguläres Intervall)
 * 4 = Leicht (längeres Intervall + höherer Ease-Faktor)
 */
export function reviewCardSm2(prev: CardState | undefined, rating: 1 | 2 | 3 | 4): CardState {
  const today = getTodayStr();
  let easeFactor = prev?.easeFactor ?? 2.5;
  let repetitions = prev?.repetitions ?? 0;
  let intervalDays = prev?.intervalDays ?? 0;
  let correctCount = prev?.correctCount ?? 0;
  let wrongCount = prev?.wrongCount ?? 0;

  if (rating === 1) {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    wrongCount += 1;
  } else {
    correctCount += 1;
    if (rating === 2) {
      easeFactor = Math.max(1.3, easeFactor - 0.15);
      intervalDays = repetitions === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
      repetitions += 1;
    } else if (rating === 3) {
      if (repetitions === 0) intervalDays = 1;
      else if (repetitions === 1) intervalDays = 3;
      else intervalDays = Math.max(2, Math.round(intervalDays * easeFactor));
      repetitions += 1;
    } else {
      // rating === 4 (Leicht)
      easeFactor = Math.min(3.2, easeFactor + 0.15);
      if (repetitions === 0) intervalDays = 4;
      else if (repetitions === 1) intervalDays = 7;
      else intervalDays = Math.max(4, Math.round(intervalDays * easeFactor * 1.3));
      repetitions += 1;
    }
  }

  return {
    repetitions,
    intervalDays,
    easeFactor: Number(easeFactor.toFixed(2)),
    dueDate: addDaysStr(today, intervalDays),
    lastReviewedAt: new Date().toISOString(),
    lastRating: rating,
    correctCount,
    wrongCount,
  };
}

export function checkNumericAnswer(
  rawInput: string,
  correctAnswer: number,
  tolerance: number
): { valid: boolean; parsed?: number; isCorrect: boolean } {
  const normalized = rawInput.trim().replace(',', '.');
  if (!normalized) return { valid: false, isCorrect: false };
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return { valid: false, isCorrect: false };
  const diff = Math.abs(parsed - correctAnswer);
  return {
    valid: true,
    parsed,
    isCorrect: diff <= tolerance + 1e-9,
  };
}

export interface ProblemQuestionItem {
  moduleId: string;
  moduleTitle: string;
  topicTitle: string;
  quizTitle: string;
  question: QuizQuestion;
  wrongCount: number;
  attempts: number;
  lastCorrect: boolean;
}

export function getProblemQuestions(
  modules: ModuleData[],
  progress: ProgressData,
  filterModuleId?: string
): ProblemQuestionItem[] {
  const result: ProblemQuestionItem[] = [];
  const seenIds = new Set<string>();

  for (const mod of modules) {
    if (filterModuleId && filterModuleId !== 'all' && mod.id !== filterModuleId) continue;
    const topicMap = new Map(mod.topics.map((t) => [t.id, t.title]));

    for (const quiz of mod.quizzes) {
      for (const q of quiz.questions) {
        if (seenIds.has(q.id)) continue;
        const stat = progress.questionStats[q.id];
        if (!stat) continue;
        // Problemfrage = mindestens einmal falsch UND noch nicht 2x hintereinander sicher gelöst
        if (stat.wrong > 0 && (!stat.lastCorrect || stat.consecutiveCorrect < 2)) {
          seenIds.add(q.id);
          result.push({
            moduleId: mod.id,
            moduleTitle: mod.shortTitle || mod.title,
            topicTitle: topicMap.get(q.topicId) || q.topicId,
            quizTitle: quiz.title,
            question: q,
            wrongCount: stat.wrong,
            attempts: stat.attempts,
            lastCorrect: stat.lastCorrect,
          });
        }
      }
    }
  }

  return result.sort((a, b) => {
    if (a.lastCorrect !== b.lastCorrect) return a.lastCorrect ? 1 : -1;
    return b.wrongCount - a.wrongCount;
  });
}

export function computeAllTopicMetrics(
  modules: ModuleData[],
  progress: ProgressData
): TopicMetrics[] {
  const today = getTodayStr();
  const metrics: TopicMetrics[] = [];

  for (const mod of modules) {
    const allQuestions = mod.quizzes.flatMap((qz) => qz.questions);
    const allSubtasks = (mod.exercises ?? []).flatMap((ex) =>
      ex.subtasks.map((s) => ({ id: s.id, topicId: ex.topicId }))
    );
    const allGuides = mod.guides ?? [];
    const exStats = progress.exerciseStats ?? {};
    const gStates = progress.guideStates ?? {};

    for (const topic of mod.topics) {
      const topicCards = mod.cards.filter((c) => c.topicId === topic.id);
      const topicQuestions = allQuestions.filter((q) => q.topicId === topic.id);
      const topicSubtasks = allSubtasks.filter((s) => s.topicId === topic.id);
      const topicGuides = allGuides.filter((g) => g.topicId === topic.id);
      const understoodGuides = topicGuides.filter((g) => gStates[g.id]?.understood).length;

      let dueCards = 0;
      let learnedCards = 0;
      let cardScoreSum = 0;
      let reviewedCardsCount = 0;

      for (const card of topicCards) {
        if (isCardDue(card.id, progress.cardStates, today)) {
          dueCards += 1;
        }
        const st = progress.cardStates[card.id];
        if (st) {
          reviewedCardsCount += 1;
          if (st.repetitions >= 2) learnedCards += 1;
          const totalCardReviews = st.correctCount + st.wrongCount;
          const acc = totalCardReviews > 0 ? st.correctCount / totalCardReviews : 0;
          const stabilityBonus = Math.min(1, st.repetitions / 3);
          cardScoreSum += 0.6 * acc + 0.4 * stabilityBonus;
        }
      }

      let answeredQuestions = 0;
      let problemQuestions = 0;
      let questionScoreSum = 0;

      for (const q of topicQuestions) {
        const st = progress.questionStats[q.id];
        if (st && st.attempts > 0) {
          answeredQuestions += 1;
          if (st.wrong > 0 && (!st.lastCorrect || st.consecutiveCorrect < 2)) {
            problemQuestions += 1;
          }
          const ratio = st.correct / st.attempts;
          const latestScore = st.lastCorrect ? 1 : 0.15;
          questionScoreSum += 0.55 * latestScore + 0.45 * ratio;
        }
      }

      let answeredSubtasks = 0;
      let subtaskScoreSum = 0;
      for (const s of topicSubtasks) {
        const st = exStats[s.id];
        if (st && st.attempts > 0) {
          answeredSubtasks += 1;
          subtaskScoreSum +=
            st.lastStatus === 'correct' ? 1 : st.lastStatus === 'partial' ? 0.55 : 0.15;
        }
      }

      let masteryPercent: number | null = null;
      if (reviewedCardsCount > 0 || answeredQuestions > 0 || answeredSubtasks > 0) {
        // Beziehe Abdeckung leicht mit ein, damit 1 gelöste Frage von 10 nicht sofort 100% Beherrschung vortäuscht
        const cardAvg = reviewedCardsCount > 0 ? cardScoreSum / reviewedCardsCount : null;
        const cardCoverage = topicCards.length > 0 ? reviewedCardsCount / topicCards.length : 1;

        const answeredAll = answeredQuestions + answeredSubtasks;
        const totalAll = topicQuestions.length + topicSubtasks.length;
        const qAvg = answeredAll > 0 ? (questionScoreSum + subtaskScoreSum) / answeredAll : null;
        const qCoverage = totalAll > 0 ? answeredAll / totalAll : 1;

        let rawScore = 0;
        if (cardAvg !== null && qAvg !== null) {
          const cardComponent = cardAvg * (0.65 + 0.35 * cardCoverage);
          const qComponent = qAvg * (0.65 + 0.35 * qCoverage);
          rawScore = 0.4 * cardComponent + 0.6 * qComponent;
        } else if (qAvg !== null) {
          rawScore = qAvg * (0.65 + 0.35 * qCoverage);
        } else if (cardAvg !== null) {
          rawScore = cardAvg * (0.65 + 0.35 * cardCoverage);
        }

        masteryPercent = Math.max(0, Math.min(100, Math.round(rawScore * 100)));
      }

      let ampel: AmpelStatus = 'unstarted';
      if (masteryPercent !== null) {
        if (masteryPercent >= 75) ampel = 'green';
        else if (masteryPercent >= 45) ampel = 'yellow';
        else ampel = 'red';
      }

      const isExamCritical =
        topic.examWeight === 'high' && (masteryPercent === null || masteryPercent < 75);

      metrics.push({
        moduleId: mod.id,
        moduleTitle: mod.shortTitle || mod.title,
        moduleColor: mod.color || 'indigo',
        topic,
        totalCards: topicCards.length,
        dueCards,
        learnedCards,
        totalGuides: topicGuides.length,
        understoodGuides,
        totalQuestions: topicQuestions.length,
        answeredQuestions,
        totalSubtasks: topicSubtasks.length,
        answeredSubtasks,
        problemQuestions,
        masteryPercent,
        ampel,
        isExamCritical,
      });
    }
  }

  return metrics;
}
