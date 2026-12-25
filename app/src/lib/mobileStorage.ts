import type {
  FirebaseSyncConfig,
  MobileSyncBundle,
  MobileSyncDelta,
  WorkspaceState,
} from '../types';

const DB_NAME = 'studyforge-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'mobile-offline-record';
const FIREBASE_CFG_KEY = 'studyforge-firebase-config';

export interface MobileOfflineRecord {
  workspace: WorkspaceState;
  assets: Record<string, string>;
  pcOrigin: string;
  lastImportedAt: string | null;
  lastSyncedAt: string | null;
  cloudBundleVersion?: string | null;
  pendingDelta: MobileSyncDelta;
}

export function loadMobileFirebaseConfig(): FirebaseSyncConfig | null {
  try {
    const raw = localStorage.getItem(FIREBASE_CFG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FirebaseSyncConfig;
    if (!parsed || !parsed.apiKey || !parsed.projectId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveMobileFirebaseConfig(cfg: FirebaseSyncConfig | null): void {
  try {
    if (!cfg) {
      localStorage.removeItem(FIREBASE_CFG_KEY);
    } else {
      localStorage.setItem(FIREBASE_CFG_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Entfernt exakt die bereits erfolgreich in die Cloud übertragenen Einträge aus current,
 * sodass neue Klicks während des Uploads niemals verloren gehen.
 */
export function subtractUploadedDelta(
  current: MobileSyncDelta,
  uploaded: MobileSyncDelta
): MobileSyncDelta {
  const upQ = new Set(uploaded.questionEvents.map((e) => e.id));
  const upEx = new Set((uploaded.exerciseEvents ?? []).map((e) => e.id));
  const upQz = new Set(uploaded.quizHistory.map((e) => e.id));
  const upDiscAdd = new Set(uploaded.discussAdds.map((e) => e.id));
  const upDiscRem = new Set(uploaded.discussRemovedItemIds);
  const upRevAdd = new Set((uploaded.reviewAdds ?? []).map((e) => e.id));
  const upRevRem = new Set(uploaded.reviewRemovedItemIds ?? []);
  const upUx = new Set((uploaded.uxNoteAdds ?? []).map((e) => e.id));
  const upFlag = new Set(uploaded.flagAdds.map((e) => e.id));

  const remainingGuides: MobileSyncDelta['guideStates'] = {};
  for (const [gid, st] of Object.entries(current.guideStates)) {
    const upSt = uploaded.guideStates[gid];
    if (!upSt || upSt.lastVisitedAt !== st.lastVisitedAt || upSt.understood !== st.understood) {
      remainingGuides[gid] = st;
    }
  }

  return {
    ...current,
    questionEvents: current.questionEvents.filter((e) => !upQ.has(e.id)),
    exerciseEvents: (current.exerciseEvents ?? []).filter((e) => !upEx.has(e.id)),
    quizHistory: current.quizHistory.filter((e) => !upQz.has(e.id)),
    guideStates: remainingGuides,
    discussAdds: current.discussAdds.filter((e) => !upDiscAdd.has(e.id)),
    discussRemovedItemIds: current.discussRemovedItemIds.filter((id) => !upDiscRem.has(id)),
    reviewAdds: (current.reviewAdds ?? []).filter((e) => !upRevAdd.has(e.id)),
    reviewRemovedItemIds: (current.reviewRemovedItemIds ?? []).filter((id) => !upRevRem.has(id)),
    uxNoteAdds: (current.uxNoteAdds ?? []).filter((e) => !upUx.has(e.id)),
    flagAdds: current.flagAdds.filter((e) => !upFlag.has(e.id)),
  };
}

export function createEmptyDelta(): MobileSyncDelta {
  return {
    version: 1,
    kind: 'studyforge-delta',
    createdAt: new Date().toISOString(),
    questionEvents: [],
    exerciseEvents: [],
    quizHistory: [],
    guideStates: {},
    discussAdds: [],
    discussRemovedItemIds: [],
    reviewAdds: [],
    reviewRemovedItemIds: [],
    uxNoteAdds: [],
    flagAdds: [],
  };
}

export function countPendingChanges(delta: MobileSyncDelta): number {
  return (
    delta.questionEvents.length +
    (delta.exerciseEvents?.length ?? 0) +
    delta.quizHistory.length +
    Object.keys(delta.guideStates).length +
    delta.discussAdds.length +
    delta.discussRemovedItemIds.length +
    (delta.reviewAdds?.length ?? 0) +
    (delta.reviewRemovedItemIds?.length ?? 0) +
    (delta.uxNoteAdds?.length ?? 0) +
    delta.flagAdds.length
  );
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadMobileRecord(): Promise<MobileOfflineRecord | null> {
  try {
    const db = await openDb();
    return await new Promise<MobileOfflineRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as MobileOfflineRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      return raw ? (JSON.parse(raw) as MobileOfflineRecord) : null;
    } catch {
      return null;
    }
  }
}

export async function saveMobileRecord(record: MobileOfflineRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback auf localStorage falls IndexedDB eingeschränkt ist
    localStorage.setItem(STATE_KEY, JSON.stringify(record));
  }
}

export function createRecordFromBundle(
  bundle: MobileSyncBundle,
  prev: MobileOfflineRecord | null
): MobileOfflineRecord {
  return {
    workspace: {
      modules: bundle.modules,
      progress: bundle.progress,
      discuss: bundle.discuss ?? { items: [] },
      review: bundle.review ?? { items: [] },
      uxNotes: bundle.uxNotes ?? prev?.workspace.uxNotes ?? { notes: [] },
      flags: bundle.flags ?? { flags: [] },
      analysis: bundle.analysis ?? prev?.workspace.analysis ?? null,
    },
    assets: bundle.assets ?? {},
    pcOrigin: bundle.pcOrigin || prev?.pcOrigin || '',
    lastImportedAt: new Date().toISOString(),
    lastSyncedAt: prev?.lastSyncedAt ?? null,
    pendingDelta: prev?.pendingDelta ?? createEmptyDelta(),
  };
}
