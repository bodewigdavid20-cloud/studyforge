import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  CheckSquare,
  PenLine,
  RefreshCw,
  Terminal,
  GraduationCap,
  Smartphone,
  Wifi,
} from 'lucide-react';
import type {
  Exercise,
  ExerciseSubtask,
  MobileSyncBundle,
  ProgressData,
  QuizQuestion,
  SubtaskStatus,
  WorkspaceState,
} from './types';
import { getTodayStr } from './lib/learning';
import { setInlineAssets } from './lib/assetStore';
import { decodeSyncPayload } from './lib/syncCodec';
import {
  countPendingChanges,
  createEmptyDelta,
  createRecordFromBundle,
  loadMobileRecord,
  saveMobileRecord,
  type MobileOfflineRecord,
} from './lib/mobileStorage';
import { DashboardView } from './components/DashboardView';
import { GuideView, type GuideStartPreset } from './components/GuideView';
import { QuizRunner, type QuizStartPreset } from './components/QuizRunner';
import { ExerciseView } from './components/ExerciseView';
import { FlagModal, type FlagTarget } from './components/FlagModal';
import { DiscussModal } from './components/DiscussModal';
import { ChatShortcutsModal } from './components/ChatShortcutsModal';
import { MobileSyncModal } from './components/MobileSyncModal';
import { MobileSyncPanel } from './components/MobileSyncPanel';

type ActiveTab = 'dashboard' | 'guides' | 'quizzes' | 'exercises' | 'sync';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const IS_PWA_BUILD = import.meta.env.MODE === 'pwa';

export const App: React.FC = () => {
  const [isMobileOffline, setIsMobileOffline] = useState<boolean>(IS_PWA_BUILD);
  const [mobileRecord, setMobileRecord] = useState<MobileOfflineRecord | null>(null);
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>(IS_PWA_BUILD ? 'quizzes' : 'dashboard');

  const [guidePreset, setGuidePreset] = useState<GuideStartPreset | null>(null);
  const [quizPreset, setQuizPreset] = useState<QuizStartPreset | null>(null);
  const [flagTarget, setFlagTarget] = useState<FlagTarget | null>(null);
  const [discussTarget, setDiscussTarget] = useState<FlagTarget | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  // Android Chrome PWA-Installationsprompt abfangen
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  // Boot: Entweder Mobile-Offline-PWA (IndexedDB + #import/#synced) oder lokaler PC-Server (/api/state)
  const fetchWorkspace = useCallback(
    async (isSilent = false) => {
      if (!isSilent) setRefreshing(true);

      // Prüfe Hash auf #import=... oder #synced=... (kommt vom PC WLAN-Sync!)
      const rawHash = window.location.hash.replace(/^#/, '');
      const hashParams = new URLSearchParams(rawHash);
      const importEncoded = hashParams.get('import');
      const syncedTs = hashParams.get('synced');

      if (IS_PWA_BUILD || importEncoded || syncedTs) {
        try {
          setIsMobileOffline(true);
          let rec = await loadMobileRecord();

          if (syncedTs && rec) {
            rec = {
              ...rec,
              lastSyncedAt: new Date().toISOString(),
              pendingDelta: createEmptyDelta(),
            };
            await saveMobileRecord(rec);
            showToast('Fortschritt erfolgreich mit dem PC synchronisiert!');
          }

          if (importEncoded) {
            const bundle = await decodeSyncPayload<MobileSyncBundle>(importEncoded);
            rec = createRecordFromBundle(bundle, rec);
            if (syncedTs) {
              rec.lastSyncedAt = new Date().toISOString();
              rec.pendingDelta = createEmptyDelta();
            }
            await saveMobileRecord(rec);
            const qCount = bundle.modules.reduce((acc, m) => acc + m.quizzes.length, 0);
            const gCount = bundle.modules.reduce((acc, m) => acc + (m.guides?.length ?? 0), 0);
            showToast(`Offline gespeichert: ${qCount} Bahn-Quiz(ze) & ${gCount} Erklärseite(n)!`);
          }

          if (importEncoded || syncedTs) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }

          setMobileRecord(rec);
          if (rec) {
            setInlineAssets(rec.assets);
            setState(rec.workspace);
            if (activeTab === 'dashboard' || activeTab === 'exercises') {
              setActiveTab('quizzes');
            }
          } else {
            setState(null);
            setActiveTab('sync');
          }
        } catch (err) {
          showToast(`Import-Fehler: ${String(err)}`);
          setActiveTab('sync');
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
        return;
      }

      // Lokaler PC-Modus
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as WorkspaceState;
          setIsMobileOffline(false);
          setInlineAssets(undefined);
          setState(data);
        } else {
          throw new Error('Kein lokaler Server');
        }
      } catch {
        // Fallback auf IndexedDB falls lokal offline geöffnet
        const rec = await loadMobileRecord();
        setIsMobileOffline(true);
        setMobileRecord(rec);
        if (rec) {
          setInlineAssets(rec.assets);
          setState(rec.workspace);
          setActiveTab('quizzes');
        } else {
          setActiveTab('sync');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchWorkspace();
    const onFocus = () => {
      if (!isMobileOffline) fetchWorkspace(true);
    };
    const onHashChange = () => fetchWorkspace(true);
    window.addEventListener('focus', onFocus);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [fetchWorkspace, isMobileOffline]);

  const commitMobileRecord = async (next: MobileOfflineRecord) => {
    setMobileRecord(next);
    setInlineAssets(next.assets);
    setState(next.workspace);
    await saveMobileRecord(next);
  };

  const persistProgress = async (nextProgress: ProgressData) => {
    setState((prev) => (prev ? { ...prev, progress: nextProgress } : prev));
    if (!isMobileOffline) {
      await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextProgress),
      });
    }
  };

  const handleToggleGuideUnderstood = async (guideId: string) => {
    if (!state) return;
    const prev = state.progress.guideStates?.[guideId];
    const nextState = {
      understood: !prev?.understood,
      lastVisitedAt: new Date().toISOString(),
    };
    const nextProgress: ProgressData = {
      ...state.progress,
      guideStates: {
        ...(state.progress.guideStates ?? {}),
        [guideId]: nextState,
      },
    };

    if (isMobileOffline && mobileRecord) {
      await commitMobileRecord({
        ...mobileRecord,
        workspace: { ...mobileRecord.workspace, progress: nextProgress },
        pendingDelta: {
          ...mobileRecord.pendingDelta,
          guideStates: {
            ...mobileRecord.pendingDelta.guideStates,
            [guideId]: nextState,
          },
        },
      });
    } else {
      await persistProgress(nextProgress);
    }
    showToast(nextState.understood ? 'Erklärseite als verstanden markiert.' : 'Markierung entfernt.');
  };

  const handleRecordQuestionAnswer = async (
    moduleId: string,
    question: QuizQuestion,
    isCorrect: boolean,
    userAnswerStr: string
  ) => {
    if (!state) return;
    const today = getTodayStr();
    const nowIso = new Date().toISOString();
    const prevStat = state.progress.questionStats[question.id];
    const prevDay = state.progress.dailyActivity[today] || {
      cardsReviewed: 0,
      questionsAnswered: 0,
      questionsCorrect: 0,
    };

    const nextProgress: ProgressData = {
      ...state.progress,
      questionStats: {
        ...state.progress.questionStats,
        [question.id]: {
          moduleId,
          topicId: question.topicId,
          attempts: (prevStat?.attempts ?? 0) + 1,
          correct: (prevStat?.correct ?? 0) + (isCorrect ? 1 : 0),
          wrong: (prevStat?.wrong ?? 0) + (isCorrect ? 0 : 1),
          lastCorrect: isCorrect,
          consecutiveCorrect: isCorrect ? (prevStat?.consecutiveCorrect ?? 0) + 1 : 0,
          lastUserAnswer: userAnswerStr,
          lastAnsweredAt: nowIso,
        },
      },
      dailyActivity: {
        ...state.progress.dailyActivity,
        [today]: {
          ...prevDay,
          questionsAnswered: prevDay.questionsAnswered + 1,
          questionsCorrect: prevDay.questionsCorrect + (isCorrect ? 1 : 0),
        },
      },
    };

    if (isMobileOffline && mobileRecord) {
      await commitMobileRecord({
        ...mobileRecord,
        workspace: { ...mobileRecord.workspace, progress: nextProgress },
        pendingDelta: {
          ...mobileRecord.pendingDelta,
          questionEvents: [
            ...mobileRecord.pendingDelta.questionEvents,
            {
              id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              timestamp: nowIso,
              moduleId,
              topicId: question.topicId,
              questionId: question.id,
              isCorrect,
              userAnswer: userAnswerStr,
            },
          ],
        },
      });
    } else {
      await persistProgress(nextProgress);
    }
  };

  const handleFinishQuiz = async (entry: {
    quizId: string;
    quizTitle: string;
    moduleId: string;
    score: number;
    total: number;
    durationSec: number;
  }) => {
    if (!state) return;
    const newEntry = {
      id: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const nextProgress: ProgressData = {
      ...state.progress,
      quizHistory: [...state.progress.quizHistory, newEntry],
    };

    if (isMobileOffline && mobileRecord) {
      await commitMobileRecord({
        ...mobileRecord,
        workspace: { ...mobileRecord.workspace, progress: nextProgress },
        pendingDelta: {
          ...mobileRecord.pendingDelta,
          quizHistory: [...mobileRecord.pendingDelta.quizHistory, newEntry],
        },
      });
    } else {
      await persistProgress(nextProgress);
    }
  };

  const handleRecordSubtask = async (
    moduleId: string,
    exercise: Exercise,
    subtask: ExerciseSubtask,
    status: SubtaskStatus,
    answer: string
  ) => {
    if (!state) return;
    const today = getTodayStr();
    const prev = state.progress.exerciseStats?.[subtask.id];
    const prevDay = state.progress.dailyActivity[today] || {
      cardsReviewed: 0,
      questionsAnswered: 0,
      questionsCorrect: 0,
    };
    const nextProgress: ProgressData = {
      ...state.progress,
      exerciseStats: {
        ...(state.progress.exerciseStats ?? {}),
        [subtask.id]: {
          moduleId,
          topicId: exercise.topicId,
          exerciseId: exercise.id,
          attempts: (prev?.attempts ?? 0) + 1,
          correct: (prev?.correct ?? 0) + (status === 'correct' ? 1 : 0),
          partial: (prev?.partial ?? 0) + (status === 'partial' ? 1 : 0),
          wrong: (prev?.wrong ?? 0) + (status === 'wrong' ? 1 : 0),
          lastStatus: status,
          lastAnswer: answer,
          lastAnsweredAt: new Date().toISOString(),
        },
      },
      dailyActivity: {
        ...state.progress.dailyActivity,
        [today]: {
          ...prevDay,
          questionsAnswered: prevDay.questionsAnswered + 1,
          questionsCorrect: prevDay.questionsCorrect + (status === 'correct' ? 1 : 0),
        },
      },
    };
    await persistProgress(nextProgress);
  };

  const handleSubmitFlag = async (target: FlagTarget, reason: string, note: string) => {
    if (!state) return;
    const newFlag = {
      id: `flag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemType: target.itemType,
      itemId: target.itemId,
      itemPreview: target.itemPreview,
      moduleId: target.moduleId,
      topicId: target.topicId,
      reason,
      note,
      createdAt: new Date().toISOString(),
      resolved: false,
    };
    const nextFlags = { flags: [...state.flags.flags, newFlag] };

    if (isMobileOffline && mobileRecord) {
      await commitMobileRecord({
        ...mobileRecord,
        workspace: { ...mobileRecord.workspace, flags: nextFlags },
        pendingDelta: {
          ...mobileRecord.pendingDelta,
          flagAdds: [...mobileRecord.pendingDelta.flagAdds, newFlag],
        },
      });
      showToast('Offline zur Korrektur vorgemerkt (wird beim PC-Sync übertragen).');
    } else {
      setState((prev) => (prev ? { ...prev, flags: nextFlags } : prev));
      await fetch('/api/flags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextFlags),
      });
      showToast('In data/flags.json zur Korrektur markiert.');
    }
  };

  const persistDiscuss = async (next: WorkspaceState['discuss']) => {
    setState((prev) => (prev ? { ...prev, discuss: next } : prev));
    if (!isMobileOffline) {
      await fetch('/api/discuss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
    }
  };

  const handleToggleDiscuss = (target: FlagTarget) => {
    setDiscussTarget(target);
  };

  const handleSaveDiscuss = async (target: FlagTarget, note: string) => {
    if (!state) return;
    const items = state.discuss?.items ?? [];
    const existing = items.find((i) => i.itemId === target.itemId && !i.resolved);
    const trimmedNote = note.trim();

    if (existing) {
      const updatedItem = { ...existing, note: trimmedNote || undefined };
      const nextDiscuss = {
        items: items.map((i) => (i.id === existing.id ? updatedItem : i)),
      };
      if (isMobileOffline && mobileRecord) {
        const filteredAdds = mobileRecord.pendingDelta.discussAdds.filter(
          (d) => d.itemId !== target.itemId
        );
        await commitMobileRecord({
          ...mobileRecord,
          workspace: { ...mobileRecord.workspace, discuss: nextDiscuss },
          pendingDelta: {
            ...mobileRecord.pendingDelta,
            discussAdds: [...filteredAdds, updatedItem],
            discussRemovedItemIds: mobileRecord.pendingDelta.discussRemovedItemIds.filter(
              (id) => id !== target.itemId
            ),
          },
        });
        showToast('Besprechungs-Notiz offline aktualisiert.');
      } else {
        await persistDiscuss(nextDiscuss);
        showToast('Besprechungs-Notiz gespeichert (data/discuss.json).');
      }
    } else {
      const newItem = {
        id: `discuss-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemType: target.itemType,
        itemId: target.itemId,
        itemPreview: target.itemPreview,
        moduleId: target.moduleId,
        topicId: target.topicId,
        note: trimmedNote || undefined,
        createdAt: new Date().toISOString(),
        resolved: false,
      };
      const nextDiscuss = { items: [...items, newItem] };
      if (isMobileOffline && mobileRecord) {
        await commitMobileRecord({
          ...mobileRecord,
          workspace: { ...mobileRecord.workspace, discuss: nextDiscuss },
          pendingDelta: {
            ...mobileRecord.pendingDelta,
            discussAdds: [...mobileRecord.pendingDelta.discussAdds, newItem],
            discussRemovedItemIds: mobileRecord.pendingDelta.discussRemovedItemIds.filter(
              (id) => id !== target.itemId
            ),
          },
        });
        showToast('Offline für den Chat vorgemerkt (wird beim PC-Sync übertragen).');
      } else {
        await persistDiscuss(nextDiscuss);
        showToast('Für den Chat vorgemerkt (data/discuss.json).');
      }
    }
  };

  const handleUnmarkDiscuss = async (target: FlagTarget) => {
    if (!state) return;
    const items = state.discuss?.items ?? [];
    const existing = items.find((i) => i.itemId === target.itemId && !i.resolved);
    if (!existing) return;
    const nextDiscuss = { items: items.filter((i) => i.id !== existing.id) };
    if (isMobileOffline && mobileRecord) {
      await commitMobileRecord({
        ...mobileRecord,
        workspace: { ...mobileRecord.workspace, discuss: nextDiscuss },
        pendingDelta: {
          ...mobileRecord.pendingDelta,
          discussAdds: mobileRecord.pendingDelta.discussAdds.filter(
            (d) => d.itemId !== target.itemId
          ),
          discussRemovedItemIds: Array.from(
            new Set([...mobileRecord.pendingDelta.discussRemovedItemIds, target.itemId])
          ),
        },
      });
    } else {
      await persistDiscuss(nextDiscuss);
    }
    showToast('Besprechungs-Markierung entfernt.');
  };

  const handleRemoveDiscuss = async (id: string) => {
    if (!state) return;
    await persistDiscuss({ items: (state.discuss?.items ?? []).filter((i) => i.id !== id) });
  };

  const persistReview = async (next: NonNullable<WorkspaceState['review']>) => {
    setState((prev) => (prev ? { ...prev, review: next } : prev));
    if (!isMobileOffline) {
      await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
    }
  };

  const handleToggleReview = async (target: FlagTarget) => {
    if (!state) return;
    const items = state.review?.items ?? [];
    const existing = items.find((i) => i.itemId === target.itemId && !i.resolved);

    if (existing) {
      const nextReview = { items: items.filter((i) => i.id !== existing.id) };
      if (isMobileOffline && mobileRecord) {
        await commitMobileRecord({
          ...mobileRecord,
          workspace: { ...mobileRecord.workspace, review: nextReview },
          pendingDelta: {
            ...mobileRecord.pendingDelta,
            reviewAdds: (mobileRecord.pendingDelta.reviewAdds ?? []).filter(
              (r) => r.itemId !== target.itemId
            ),
            reviewRemovedItemIds: Array.from(
              new Set([...(mobileRecord.pendingDelta.reviewRemovedItemIds ?? []), target.itemId])
            ),
          },
        });
      } else {
        await persistReview(nextReview);
      }
      showToast('Von der Wiederholungsliste entfernt.');
    } else {
      const newItem = {
        id: `review-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemType: target.itemType,
        itemId: target.itemId,
        itemPreview: target.itemPreview,
        moduleId: target.moduleId,
        topicId: target.topicId,
        createdAt: new Date().toISOString(),
        resolved: false,
      };
      const nextReview = { items: [...items, newItem] };
      if (isMobileOffline && mobileRecord) {
        await commitMobileRecord({
          ...mobileRecord,
          workspace: { ...mobileRecord.workspace, review: nextReview },
          pendingDelta: {
            ...mobileRecord.pendingDelta,
            reviewAdds: [...(mobileRecord.pendingDelta.reviewAdds ?? []), newItem],
            reviewRemovedItemIds: (mobileRecord.pendingDelta.reviewRemovedItemIds ?? []).filter(
              (id) => id !== target.itemId
            ),
          },
        });
        showToast('Offline zum Wiederholen vorgemerkt.');
      } else {
        await persistReview(nextReview);
        showToast('Zum Wiederholen vorgemerkt (data/review.json).');
      }
    }
  };

  const handleRemoveReview = async (id: string) => {
    if (!state) return;
    await persistReview({ items: (state.review?.items ?? []).filter((i) => i.id !== id) });
  };

  const handleAddUxNote = async (text: string) => {
    if (!state) return;
    const newNote = {
      id: `ux-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      createdAt: new Date().toISOString(),
      resolved: false,
    };
    const nextUxNotes = { notes: [...(state.uxNotes?.notes ?? []), newNote] };
    setState((prev) => (prev ? { ...prev, uxNotes: nextUxNotes } : prev));
    if (isMobileOffline && mobileRecord) {
      await commitMobileRecord({
        ...mobileRecord,
        workspace: { ...mobileRecord.workspace, uxNotes: nextUxNotes },
        pendingDelta: {
          ...mobileRecord.pendingDelta,
          uxNoteAdds: [...(mobileRecord.pendingDelta.uxNoteAdds ?? []), newNote],
        },
      });
      showToast('UX-Wunsch offline notiert (wird beim PC-Sync übertragen).');
    } else {
      await fetch('/api/ux-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextUxNotes),
      });
      showToast('UX-Wunsch in data/ux-notes.json gespeichert.');
    }
  };

  const handleRemoveUxNote = async (id: string) => {
    if (!state) return;
    const nextUxNotes = { notes: (state.uxNotes?.notes ?? []).filter((n) => n.id !== id) };
    setState((prev) => (prev ? { ...prev, uxNotes: nextUxNotes } : prev));
    if (!isMobileOffline) {
      await fetch('/api/ux-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextUxNotes),
      });
    }
  };

  const discussIds = new Set(
    (state?.discuss?.items ?? []).filter((i) => !i.resolved).map((i) => i.itemId)
  );
  const reviewIds = new Set(
    (state?.review?.items ?? []).filter((i) => !i.resolved).map((i) => i.itemId)
  );

  const handleResetProgress = async () => {
    const res = await fetch('/api/progress/reset', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setState((prev) => (prev ? { ...prev, progress: data.progress } : prev));
      showToast('Lernstand wurde zurückgesetzt.');
    }
  };

  const pendingSyncCount = mobileRecord ? countPendingChanges(mobileRecord.pendingDelta) : 0;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        Lade Lernplattform...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-3 sm:px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/25">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">StudyForge</span>
              {isMobileOffline ? (
                <span className="ml-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Offline-Handy
                </span>
              ) : (
                <span className="ml-2 hidden rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
                  Mathe · E-Technik · Informatik
                </span>
              )}
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
            {!isMobileOffline && (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === 'dashboard'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('quizzes')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'quizzes'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              Bahn-Quiz
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('guides')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'guides'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Erklärseiten
            </button>

            {!isMobileOffline && (
              <button
                type="button"
                onClick={() => setActiveTab('exercises')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === 'exercises'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                Übungen
              </button>
            )}

            {isMobileOffline && (
              <button
                type="button"
                onClick={() => setActiveTab('sync')}
                className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === 'sync'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Wifi className="h-3.5 w-3.5" />
                PC-Sync
                {pendingSyncCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
                    {pendingSyncCount}
                  </span>
                )}
              </button>
            )}
          </nav>

          {!isMobileOffline && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Handy-Sync</span>
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-indigo-500/40 hover:text-white"
              >
                <Terminal className="h-3.5 w-3.5 text-indigo-400" />
                <span className="hidden md:inline">Chat-Befehle</span>
              </button>
              <button
                type="button"
                onClick={() => fetchWorkspace(false)}
                title="Dateien aus content/ und data/ neu einlesen"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-indigo-400' : ''}`} />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-3 sm:px-4 py-5 sm:py-6">
        {!isMobileOffline && activeTab === 'dashboard' && state && (
          <DashboardView
            modules={state.modules}
            progress={state.progress}
            flags={state.flags}
            analysis={state.analysis}
            discuss={state.discuss ?? { items: [] }}
            review={state.review ?? { items: [] }}
            uxNotes={state.uxNotes ?? { notes: [] }}
            onRemoveDiscuss={handleRemoveDiscuss}
            onRemoveReview={handleRemoveReview}
            onAddUxNote={handleAddUxNote}
            onRemoveUxNote={handleRemoveUxNote}
            onOpenGuides={(moduleId, topicId) => {
              setGuidePreset({ moduleId, topicId });
              setActiveTab('guides');
            }}
            onStartProblemsQuiz={(moduleId) => {
              setQuizPreset({ mode: 'problems', moduleId });
              setActiveTab('quizzes');
            }}
            onStartReviewQuiz={(moduleId) => {
              setQuizPreset({ mode: 'review', moduleId });
              setActiveTab('quizzes');
            }}
            onStartQuizById={(quizId) => {
              setQuizPreset({ mode: 'quiz', quizId });
              setActiveTab('quizzes');
            }}
          />
        )}

        {activeTab === 'guides' &&
          (state ? (
            <GuideView
              modules={state.modules}
              progress={state.progress}
              preset={guidePreset}
              onClearPreset={() => setGuidePreset(null)}
              discussIds={discussIds}
              onToggleDiscuss={handleToggleDiscuss}
              reviewIds={reviewIds}
              onToggleReview={handleToggleReview}
              onToggleUnderstood={handleToggleGuideUnderstood}
              onFlag={setFlagTarget}
            />
          ) : (
            <MobileSyncPanel
              record={mobileRecord}
              onUpdatePcOrigin={async () => {}}
              onImportBundle={async (b) => {
                const rec = createRecordFromBundle(b, mobileRecord);
                await commitMobileRecord(rec);
                setActiveTab('guides');
              }}
              canInstallPwa={Boolean(installPrompt)}
              onInstallPwa={handleInstallPwa}
            />
          ))}

        {activeTab === 'quizzes' &&
          (state ? (
            <QuizRunner
              modules={state.modules}
              progress={state.progress}
              preset={quizPreset}
              onClearPreset={() => setQuizPreset(null)}
              onRecordAnswer={handleRecordQuestionAnswer}
              onFinishQuiz={handleFinishQuiz}
              onFlag={setFlagTarget}
              discussIds={discussIds}
              onToggleDiscuss={handleToggleDiscuss}
              reviewIds={reviewIds}
              onToggleReview={handleToggleReview}
            />
          ) : (
            <MobileSyncPanel
              record={mobileRecord}
              onUpdatePcOrigin={async () => {}}
              onImportBundle={async (b) => {
                const rec = createRecordFromBundle(b, mobileRecord);
                await commitMobileRecord(rec);
                setActiveTab('quizzes');
              }}
              canInstallPwa={Boolean(installPrompt)}
              onInstallPwa={handleInstallPwa}
            />
          ))}

        {!isMobileOffline && activeTab === 'exercises' && state && (
          <ExerciseView
            modules={state.modules}
            progress={state.progress}
            discussIds={discussIds}
            reviewIds={reviewIds}
            onRecord={handleRecordSubtask}
            onFlag={setFlagTarget}
            onToggleDiscuss={handleToggleDiscuss}
            onToggleReview={handleToggleReview}
          />
        )}

        {isMobileOffline && activeTab === 'sync' && (
          <MobileSyncPanel
            record={mobileRecord}
            onUpdatePcOrigin={async (origin) => {
              if (mobileRecord) {
                await commitMobileRecord({ ...mobileRecord, pcOrigin: origin });
              }
            }}
            onImportBundle={async (bundle) => {
              const rec = createRecordFromBundle(bundle, mobileRecord);
              await commitMobileRecord(rec);
              showToast('Lernpaket erfolgreich offline gespeichert!');
              setActiveTab('quizzes');
            }}
            canInstallPwa={Boolean(installPrompt)}
            onInstallPwa={handleInstallPwa}
          />
        )}
      </main>

      {/* Modals & Toast */}
      <FlagModal
        target={flagTarget}
        onClose={() => setFlagTarget(null)}
        onSubmit={handleSubmitFlag}
      />

      <DiscussModal
        target={discussTarget}
        isAlreadyMarked={Boolean(
          discussTarget &&
            state?.discuss?.items.some((i) => i.itemId === discussTarget.itemId && !i.resolved)
        )}
        existingNote={
          discussTarget
            ? state?.discuss?.items.find((i) => i.itemId === discussTarget.itemId && !i.resolved)
                ?.note
            : undefined
        }
        onClose={() => setDiscussTarget(null)}
        onSave={handleSaveDiscuss}
        onRemove={handleUnmarkDiscuss}
      />

      {!isMobileOffline && state && (
        <>
          <MobileSyncModal
            open={syncModalOpen}
            modules={state.modules}
            onClose={() => setSyncModalOpen(false)}
            onMerged={async (msg) => {
              await fetchWorkspace(false);
              showToast(msg);
            }}
          />

          <ChatShortcutsModal
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
            onResetProgress={handleResetProgress}
          />
        </>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-indigo-500/40 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
