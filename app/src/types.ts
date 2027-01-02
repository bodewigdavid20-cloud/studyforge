export type ExamWeight = 'high' | 'medium' | 'low';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Topic {
  id: string;
  title: string;
  chapter?: string;
  examWeight: ExamWeight;
  examFrequencyNote?: string;
  summary?: string;
}

export interface Flashcard {
  id: string;
  topicId: string;
  front: string;
  back: string;
  hint?: string | null;
  image?: string | null;
  backImage?: string | null;
  difficulty: Difficulty;
  source: string;
}

export type QuestionType = 'mc' | 'tf' | 'numeric';

export interface BaseQuestion {
  id: string;
  topicId: string;
  type: QuestionType;
  difficulty: Difficulty;
  question: string;
  image?: string | null;
  explanation: string;
  source: string;
}

export interface McQuestion extends BaseQuestion {
  type: 'mc';
  options: string[];
  correctIndex: number;
  /** Optionale Erklärungen pro Antwortoption (Index entspricht options[]) – erklärt bei falscher Wahl den konkreten Gedankenfehler. */
  optionExplanations?: string[];
}

export interface TfQuestion extends BaseQuestion {
  type: 'tf';
  correctBoolean: boolean;
  /** Optionale Erklärung des konkreten Gedankenfehlers, falls die falsche Antwort gewählt wurde. */
  wrongExplanation?: string;
}

export interface NumericQuestion extends BaseQuestion {
  type: 'numeric';
  correctAnswer: number;
  tolerance: number;
  unit?: string;
}

export type QuizQuestion = McQuestion | TfQuestion | NumericQuestion;

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  topicIds?: string[];
  estimatedMinutes?: number;
  archived?: boolean;
  questions: QuizQuestion[];
}

export type SubtaskStatus = 'correct' | 'partial' | 'wrong';

export interface ExerciseSubtask {
  id: string;
  label: string;
  type: 'numeric' | 'open';
  task: string;
  hint?: string | null;
  solution: string;
  correctAnswer?: number;
  tolerance?: number;
  unit?: string;
}

export interface Exercise {
  id: string;
  topicId: string;
  title: string;
  difficulty: Difficulty;
  estimatedMinutes?: number;
  examRelevance?: string;
  scenario: string;
  image?: string | null;
  source: string;
  subtasks: ExerciseSubtask[];
}

export type InteractiveWidgetType =
  | 'ohms-law'
  | 'voltage-divider'
  | 'capacitor-dielectric'
  | 'current-boundary'
  | 'complex-plane'
  | 'python-floor-div'
  | 'formula-explorer';

export interface FormulaSliderDef {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
}

export interface FormulaOutputDef {
  label: string;
  expr: string;
  unit?: string;
  decimals?: number;
}

export interface FormulaPlotDef {
  xVar: string;
  xMin: number;
  xMax: number;
  xLabel: string;
  yLabel: string;
  expr: string;
  refExpr?: string;
  refLabel?: string;
  highlightX?: string;
}

export interface BoundaryPresetDef {
  label: string;
  m1: number;
  m2: number;
  alpha1: number;
}

export interface BoundaryWidgetConfig {
  title?: string;
  materialSymbol?: string;
  materialUnit?: string;
  materialMin?: number;
  materialMax?: number;
  materialStep?: number;
  defaultM1?: number;
  defaultM2?: number;
  defaultAlpha1?: number;
  fluxSymbol?: string;
  fluxLabel?: string;
  fluxUnit?: string;
  fieldSymbol?: string;
  fieldLabel?: string;
  fieldUnit?: string;
  betterLabel?: string;
  worseLabel?: string;
  presets?: BoundaryPresetDef[];
}

export interface InteractiveWidgetConfig {
  type: InteractiveWidgetType;
  title?: string;
  description?: string;
  sliders?: FormulaSliderDef[];
  outputs?: FormulaOutputDef[];
  plot?: FormulaPlotDef;
  boundaryConfig?: BoundaryWidgetConfig;
}

export interface GuideCallout {
  kind: 'tip' | 'warning' | 'formula';
  title: string;
  text: string;
}

export interface GuideSection {
  heading: string;
  content: string;
  callout?: GuideCallout | null;
  image?: string | null;
  interactive?: InteractiveWidgetConfig | null;
}

export interface Guide {
  id: string;
  topicId: string;
  title: string;
  subtitle?: string;
  difficulty: Difficulty;
  estimatedMinutes?: number;
  summary: string;
  source: string;
  sections: GuideSection[];
}

export interface GuideState {
  understood: boolean;
  lastVisitedAt: string;
}

export interface ModuleData {
  id: string;
  title: string;
  shortTitle?: string;
  color?: string;
  icon?: string;
  description?: string;
  examDate?: string;
  topics: Topic[];
  cards: Flashcard[];
  quizzes: Quiz[];
  exercises?: Exercise[];
  guides?: Guide[];
}

export interface CardState {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueDate: string; // YYYY-MM-DD
  lastReviewedAt: string;
  lastRating: 1 | 2 | 3 | 4;
  correctCount: number;
  wrongCount: number;
}

export interface QuestionStat {
  moduleId: string;
  topicId: string;
  attempts: number;
  correct: number;
  wrong: number;
  lastCorrect: boolean;
  consecutiveCorrect: number;
  lastUserAnswer?: string;
  lastAnsweredAt: string;
}

export interface ExerciseStat {
  moduleId: string;
  topicId: string;
  exerciseId: string;
  attempts: number;
  correct: number;
  partial: number;
  wrong: number;
  lastStatus: SubtaskStatus;
  lastAnswer?: string;
  lastAnsweredAt: string;
}

export interface QuizHistoryEntry {
  id: string;
  quizId: string;
  quizTitle: string;
  moduleId: string;
  timestamp: string;
  score: number;
  total: number;
  durationSec: number;
}

export interface DailyActivityEntry {
  cardsReviewed: number;
  questionsAnswered: number;
  questionsCorrect: number;
}

export interface ProgressData {
  version: number;
  updatedAt: string;
  cardStates: Record<string, CardState>;
  questionStats: Record<string, QuestionStat>;
  exerciseStats?: Record<string, ExerciseStat>;
  guideStates?: Record<string, GuideState>;
  syncedEventIds?: string[];
  quizHistory: QuizHistoryEntry[];
  dailyActivity: Record<string, DailyActivityEntry>;
}

export interface QuestionAnswerEvent {
  id: string;
  timestamp: string;
  moduleId: string;
  topicId: string;
  questionId: string;
  isCorrect: boolean;
  userAnswer: string;
}

export interface ExerciseSubtaskEvent {
  id: string;
  timestamp: string;
  moduleId: string;
  topicId: string;
  exerciseId: string;
  subtaskId: string;
  status: SubtaskStatus;
  answer: string;
}

export interface MobileSyncBundle {
  version: 1;
  kind: 'studyforge-bundle';
  createdAt: string;
  pcOrigin?: string;
  modules: ModuleData[];
  assets: Record<string, string>;
  progress: ProgressData;
  discuss: DiscussData;
  review?: ReviewData;
  uxNotes?: UxNotesData;
  flags: FlagsData;
  analysis?: AnalysisData | null;
}

export interface MobileSyncDelta {
  version: 1;
  kind: 'studyforge-delta';
  createdAt: string;
  questionEvents: QuestionAnswerEvent[];
  exerciseEvents?: ExerciseSubtaskEvent[];
  quizHistory: QuizHistoryEntry[];
  guideStates: Record<string, GuideState>;
  discussAdds: DiscussEntry[];
  discussRemovedItemIds: string[];
  reviewAdds?: ReviewEntry[];
  reviewRemovedItemIds?: string[];
  uxNoteAdds?: UxNoteEntry[];
  flagAdds: FlagEntry[];
}

export interface FirebaseSyncConfig {
  enabled: boolean;
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId?: string;
  email: string;
  password: string;
}

export type CloudSyncState =
  | 'disabled'
  | 'offline'
  | 'connecting'
  | 'syncing'
  | 'synced'
  | 'error';

export interface CloudSyncStatus {
  state: CloudSyncState;
  lastSyncedAt: string | null;
  message?: string;
  pendingCount?: number;
}

export interface SyncInfoResponse {
  lanIps: string[];
  lanInterfaces?: { name: string; ip: string }[];
  port: number;
  pwaUrl: string;
  firebase?: FirebaseSyncConfig | null;
}

export interface FlagEntry {
  id: string;
  itemType: 'flashcard' | 'question' | 'exercise' | 'guide';
  itemId: string;
  itemPreview: string;
  moduleId: string;
  topicId: string;
  reason: string;
  note?: string;
  createdAt: string;
  resolved: boolean;
  resolutionNote?: string;
}

export interface FlagsData {
  flags: FlagEntry[];
}

export interface DiscussEntry {
  id: string;
  itemType: 'flashcard' | 'question' | 'exercise' | 'guide';
  itemId: string;
  itemPreview: string;
  moduleId: string;
  topicId: string;
  note?: string;
  createdAt: string;
  resolved: boolean;
  resolutionNote?: string;
}

export interface DiscussData {
  items: DiscussEntry[];
}

export type ReviewEntry = DiscussEntry;

export interface ReviewData {
  items: ReviewEntry[];
}

export interface UxNoteEntry {
  id: string;
  text: string;
  createdAt: string;
  resolved: boolean;
}

export interface UxNotesData {
  notes: UxNoteEntry[];
}

export interface PriorityAction {
  moduleId: string;
  topicId?: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  advice: string;
  suggestedPrompt?: string;
}

export interface ModuleInsight {
  readinessScore: number;
  strengths: string[];
  weaknesses: string[];
  examTip?: string;
}

export interface AnalysisData {
  updatedAt: string;
  overallSummary: string;
  priorityActions: PriorityAction[];
  moduleInsights: Record<string, ModuleInsight>;
}

export interface WorkspaceState {
  modules: ModuleData[];
  progress: ProgressData;
  flags: FlagsData;
  discuss: DiscussData;
  review?: ReviewData;
  uxNotes?: UxNotesData;
  analysis: AnalysisData | null;
}

export type AmpelStatus = 'green' | 'yellow' | 'red' | 'unstarted';

export interface TopicMetrics {
  moduleId: string;
  moduleTitle: string;
  moduleColor: string;
  topic: Topic;
  totalCards: number;
  dueCards: number;
  learnedCards: number;
  totalGuides: number;
  understoodGuides: number;
  totalQuestions: number;
  answeredQuestions: number;
  totalSubtasks: number;
  answeredSubtasks: number;
  problemQuestions: number;
  masteryPercent: number | null;
  ampel: AmpelStatus;
  isExamCritical: boolean; // Hohe Klausurrelevanz + noch nicht sicher (< 75%)
}
