import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  collection,
  onSnapshot,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { FirebaseSyncConfig, MobileSyncBundle, MobileSyncDelta } from '../types';
import { decodeSyncPayload, encodeSyncPayload } from './syncCodec';

const APP_NAME = 'studyforge-cloud-sync';
const MAX_CHUNK_LEN = 600_000; // ~600 KB pro Firestore-Dokument (sicher unter 1 MB Limit)

export interface CloudBundleMeta {
  version: string;
  chunkCount: number;
  updatedAt: string;
  quizCount: number;
  guideCount: number;
  exerciseCount: number;
  encodedBytes: number;
}

export interface CloudDeltaDoc {
  id: string;
  createdAt: string;
  encoded: string;
}

export interface FirebaseSession {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  uid: string;
  configKey: string;
}

let activeSession: FirebaseSession | null = null;
let initPromise: Promise<FirebaseSession> | null = null;

function makeConfigKey(cfg: FirebaseSyncConfig): string {
  return `${cfg.projectId}|${cfg.apiKey}|${cfg.email}`;
}

export function isFirebaseConfigComplete(cfg?: FirebaseSyncConfig | null): cfg is FirebaseSyncConfig {
  return Boolean(
    cfg &&
      cfg.enabled &&
      cfg.apiKey?.trim() &&
      cfg.authDomain?.trim() &&
      cfg.projectId?.trim() &&
      cfg.email?.trim() &&
      cfg.password?.trim()
  );
}

/**
 * Parst sowohl reines JSON als auch das direkte JS-Snippet aus der Firebase-Konsole:
 * const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", ... };
 */
export function parseFirebaseConfigSnippet(raw: string): Partial<FirebaseSyncConfig> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1) Direkt als JSON versuchen
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      return {
        apiKey: String(parsed.apiKey ?? ''),
        authDomain: String(parsed.authDomain ?? ''),
        projectId: String(parsed.projectId ?? ''),
        appId: parsed.appId ? String(parsed.appId) : '',
      };
    }
  } catch {
    // Weiter mit Regex-Extraktion aus JS-Snippet
  }

  const pick = (key: string) => {
    const m = trimmed.match(new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`));
    return m ? m[1].trim() : '';
  };

  const apiKey = pick('apiKey');
  const authDomain = pick('authDomain');
  const projectId = pick('projectId');
  const appId = pick('appId');

  if (!apiKey && !projectId) return null;
  return { apiKey, authDomain, projectId, appId };
}

export function formatFirebaseError(err: unknown): string {
  const msg = String((err as { message?: string })?.message || err || '');
  const code = String((err as { code?: string })?.code || '');
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'E-Mail oder Passwort stimmt nicht (prüfe Authentication → Users in Firebase).';
  }
  if (code.includes('invalid-api-key')) {
    return 'Ungültiger Firebase apiKey. Bitte die Web-App-Config aus Firebase prüfen.';
  }
  if (code.includes('permission-denied')) {
    return 'Firestore-Zugriff verweigert: Bitte die Sicherheitsregeln in Firestore Database → Regeln einfügen.';
  }
  if (code.includes('unavailable') || code.includes('network-request-failed')) {
    return 'Keine Internetverbindung zu Firebase – Änderungen bleiben offline gespeichert.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'E-Mail/Passwort-Anmeldung ist in Firebase Authentication noch nicht aktiviert.';
  }
  return msg || 'Unbekannter Firebase-Fehler.';
}

export async function resetFirebaseSession(): Promise<void> {
  activeSession = null;
  initPromise = null;
  const existing = getApps().find((a) => a.name === APP_NAME);
  if (existing) {
    try {
      await deleteApp(existing);
    } catch {
      // ignore
    }
  }
}

export async function ensureFirebaseSession(cfg: FirebaseSyncConfig): Promise<FirebaseSession> {
  const key = makeConfigKey(cfg);
  if (activeSession && activeSession.configKey === key && activeSession.auth.currentUser) {
    return activeSession;
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const existing = getApps().find((a) => a.name === APP_NAME);
      if (existing && (!activeSession || activeSession.configKey !== key)) {
        await deleteApp(existing);
      }

      const app =
        getApps().find((a) => a.name === APP_NAME) ||
        initializeApp(
          {
            apiKey: cfg.apiKey.trim(),
            authDomain: cfg.authDomain.trim(),
            projectId: cfg.projectId.trim(),
            ...(cfg.appId?.trim() ? { appId: cfg.appId.trim() } : {}),
          },
          APP_NAME
        );

      const auth = getAuth(app);
      try {
        await setPersistence(auth, browserLocalPersistence);
      } catch {
        // Fallback falls Browser Persistence einschränkt
      }

      let uid = auth.currentUser?.uid;
      if (!uid || auth.currentUser?.email?.toLowerCase() !== cfg.email.trim().toLowerCase()) {
        const cred = await signInWithEmailAndPassword(auth, cfg.email.trim(), cfg.password);
        uid = cred.user.uid;
      }

      const db = getFirestore(app);
      const session: FirebaseSession = { app, auth, db, uid, configKey: key };
      activeSession = session;
      return session;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function testFirebaseConnection(cfg: FirebaseSyncConfig): Promise<{
  ok: boolean;
  uid?: string;
  error?: string;
}> {
  try {
    await resetFirebaseSession();
    const session = await ensureFirebaseSession({ ...cfg, enabled: true });
    // Test-Read auf das eigene Meta-Dokument (prüft auch Firestore-Regeln!)
    const metaRef = doc(session.db, 'users', session.uid, 'sync', 'bundleMeta');
    await getDoc(metaRef);
    return { ok: true, uid: session.uid };
  } catch (err) {
    return { ok: false, error: formatFirebaseError(err) };
  }
}

export async function getCloudBundleMeta(
  db: Firestore,
  uid: string
): Promise<CloudBundleMeta | null> {
  const snap = await getDoc(doc(db, 'users', uid, 'sync', 'bundleMeta'));
  if (!snap.exists()) return null;
  return snap.data() as CloudBundleMeta;
}

export async function uploadBundleToCloud(
  db: Firestore,
  uid: string,
  bundle: MobileSyncBundle,
  versionHash: string
): Promise<CloudBundleMeta> {
  const encoded = await encodeSyncPayload(bundle);
  const chunks: string[] = [];
  for (let i = 0; i < encoded.length; i += MAX_CHUNK_LEN) {
    chunks.push(encoded.slice(i, i + MAX_CHUNK_LEN));
  }
  if (chunks.length === 0) chunks.push('');

  const prevMeta = await getCloudBundleMeta(db, uid);

  for (let i = 0; i < chunks.length; i++) {
    await setDoc(doc(db, 'users', uid, 'bundleChunks', `chunk_${i}`), {
      index: i,
      version: versionHash,
      data: chunks[i],
    });
  }

  // Überschüssige alte Chunks aufräumen, falls das Paket kleiner geworden ist
  if (prevMeta && prevMeta.chunkCount > chunks.length) {
    for (let i = chunks.length; i < prevMeta.chunkCount; i++) {
      try {
        await deleteDoc(doc(db, 'users', uid, 'bundleChunks', `chunk_${i}`));
      } catch {
        // ignore
      }
    }
  }

  const meta: CloudBundleMeta = {
    version: versionHash,
    chunkCount: chunks.length,
    updatedAt: new Date().toISOString(),
    quizCount: bundle.modules.reduce((acc, m) => acc + m.quizzes.length, 0),
    guideCount: bundle.modules.reduce((acc, m) => acc + (m.guides?.length ?? 0), 0),
    exerciseCount: bundle.modules.reduce((acc, m) => acc + (m.exercises?.length ?? 0), 0),
    encodedBytes: encoded.length,
  };

  await setDoc(doc(db, 'users', uid, 'sync', 'bundleMeta'), meta);
  return meta;
}

export async function downloadBundleFromCloud(
  db: Firestore,
  uid: string
): Promise<{ meta: CloudBundleMeta; bundle: MobileSyncBundle } | null> {
  const meta = await getCloudBundleMeta(db, uid);
  if (!meta || meta.chunkCount <= 0) return null;

  const parts: string[] = [];
  for (let i = 0; i < meta.chunkCount; i++) {
    const snap = await getDoc(doc(db, 'users', uid, 'bundleChunks', `chunk_${i}`));
    if (!snap.exists()) {
      throw new Error(`Cloud-Paket unvollständig (Chunk ${i + 1}/${meta.chunkCount} fehlt).`);
    }
    const data = snap.data() as { data?: string };
    parts.push(data.data || '');
  }

  const encoded = parts.join('');
  const bundle = await decodeSyncPayload<MobileSyncBundle>(encoded);
  return { meta, bundle };
}

export async function uploadDeltaToCloud(
  db: Firestore,
  uid: string,
  delta: MobileSyncDelta
): Promise<string> {
  const deltaId = `d-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const encoded = await encodeSyncPayload(delta);
  await setDoc(doc(db, 'users', uid, 'deltas', deltaId), {
    id: deltaId,
    createdAt: new Date().toISOString(),
    encoded,
  });
  return deltaId;
}

export async function fetchPendingCloudDeltas(
  db: Firestore,
  uid: string
): Promise<CloudDeltaDoc[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'deltas'));
  const list: CloudDeltaDoc[] = [];
  snap.forEach((d) => {
    const data = d.data() as Partial<CloudDeltaDoc>;
    if (data.encoded) {
      list.push({
        id: d.id,
        createdAt: data.createdAt || '',
        encoded: data.encoded,
      });
    }
  });
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function deleteCloudDelta(
  db: Firestore,
  uid: string,
  deltaId: string
): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'deltas', deltaId));
}

export function subscribeToBundleMeta(
  db: Firestore,
  uid: string,
  onMeta: (meta: CloudBundleMeta | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'sync', 'bundleMeta'),
    (snap) => {
      onMeta(snap.exists() ? (snap.data() as CloudBundleMeta) : null);
    },
    (err) => onError?.(err)
  );
}

export function subscribeToCloudDeltas(
  db: Firestore,
  uid: string,
  onDeltas: (deltas: CloudDeltaDoc[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users', uid, 'deltas'),
    (snap) => {
      const list: CloudDeltaDoc[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<CloudDeltaDoc>;
        if (data.encoded) {
          list.push({
            id: d.id,
            createdAt: data.createdAt || '',
            encoded: data.encoded,
          });
        }
      });
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onDeltas(list);
    },
    (err) => onError?.(err)
  );
}
