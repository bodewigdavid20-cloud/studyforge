import type {
  MobileSyncBundle,
  MobileSyncDelta,
  WorkspaceState,
} from '../types';

const DB_NAME = 'studyforge-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'mobile-offline-record';

export interface MobileOfflineRecord {
  workspace: WorkspaceState;
  assets: Record<string, string>;
  pcOrigin: string;
  lastImportedAt: string | null;
  lastSyncedAt: string | null;
  pendingDelta: MobileSyncDelta;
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
