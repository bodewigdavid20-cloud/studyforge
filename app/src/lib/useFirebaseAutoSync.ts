import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CloudSyncStatus,
  FirebaseSyncConfig,
  MobileSyncBundle,
  MobileSyncDelta,
} from '../types';
import {
  countPendingChanges,
  loadMobileFirebaseConfig,
  saveMobileFirebaseConfig,
  type MobileOfflineRecord,
} from './mobileStorage';
import {
  deleteCloudDelta,
  downloadBundleFromCloud,
  ensureFirebaseSession,
  fetchPendingCloudDeltas,
  formatFirebaseError,
  getCloudBundleMeta,
  isFirebaseConfigComplete,
  resetFirebaseSession,
  subscribeToBundleMeta,
  subscribeToCloudDeltas,
  uploadBundleToCloud,
  uploadDeltaToCloud,
  type CloudBundleMeta,
  type CloudDeltaDoc,
} from './firebaseSync';

interface UseFirebaseAutoSyncOptions {
  isMobileOffline: boolean;
  pcDataRevision: number;
  mobileRecord: MobileOfflineRecord | null;
  onPcMerged: (summaryText: string) => Promise<void>;
  onMobileApplyCloudBundle: (
    bundle: MobileSyncBundle,
    version: string,
    preserveLocalProgress: boolean
  ) => Promise<void>;
  onMobileDeltaUploaded: (uploaded: MobileSyncDelta) => Promise<void>;
}

export function useFirebaseAutoSync({
  isMobileOffline,
  pcDataRevision,
  mobileRecord,
  onPcMerged,
  onMobileApplyCloudBundle,
  onMobileDeltaUploaded,
}: UseFirebaseAutoSyncOptions) {
  const [config, setConfig] = useState<FirebaseSyncConfig | null>(() =>
    isMobileOffline ? loadMobileFirebaseConfig() : null
  );
  const [status, setStatus] = useState<CloudSyncStatus>({
    state: 'disabled',
    lastSyncedAt: null,
  });

  const mobileRecordRef = useRef<MobileOfflineRecord | null>(mobileRecord);
  mobileRecordRef.current = mobileRecord;

  const configRef = useRef<FirebaseSyncConfig | null>(config);
  configRef.current = config;

  const lastUploadedVersionRef = useRef<string | null>(null);
  const processingDeltaIdsRef = useRef<Set<string>>(new Set());
  const uploadingBundleRef = useRef(false);
  const pushingMobileDeltaRef = useRef(false);
  const pullingMobileBundleRef = useRef(false);
  const latestRemoteMetaRef = useRef<CloudBundleMeta | null>(null);

  const onPcMergedRef = useRef(onPcMerged);
  onPcMergedRef.current = onPcMerged;
  const onMobileApplyRef = useRef(onMobileApplyCloudBundle);
  onMobileApplyRef.current = onMobileApplyCloudBundle;
  const onMobileDeltaUploadedRef = useRef(onMobileDeltaUploaded);
  onMobileDeltaUploadedRef.current = onMobileDeltaUploaded;

  // Konfiguration laden (PC: /api/sync/info, Handy: localStorage)
  const reloadConfig = useCallback(async () => {
    if (isMobileOffline) {
      const localCfg = loadMobileFirebaseConfig();
      setConfig(localCfg);
      return localCfg;
    }
    try {
      const res = await fetch('/api/sync/info', { cache: 'no-store' });
      if (res.ok) {
        const info = (await res.json()) as { firebase?: FirebaseSyncConfig | null };
        const fb = info.firebase ?? null;
        setConfig(fb);
        return fb;
      }
    } catch {
      // ignore
    }
    return null;
  }, [isMobileOffline]);

  const updateMobileConfig = useCallback(async (next: FirebaseSyncConfig | null) => {
    saveMobileFirebaseConfig(next);
    await resetFirebaseSession();
    setConfig(next);
  }, []);

  useEffect(() => {
    reloadConfig();
  }, [reloadConfig]);

  // === PC HELPER: Bundle prüfen und bei Änderung hochladen ===
  const pushPcBundleIfChanged = useCallback(async (force = false) => {
    const cfg = configRef.current;
    if (isMobileOffline || !isFirebaseConfigComplete(cfg)) return;
    if (!navigator.onLine) {
      setStatus((prev) => ({ ...prev, state: 'offline', message: 'Offline – wartet auf Internet' }));
      return;
    }
    if (uploadingBundleRef.current) return;
    uploadingBundleRef.current = true;
    try {
      const session = await ensureFirebaseSession(cfg);
      if (lastUploadedVersionRef.current === null && !force) {
        const remoteMeta = await getCloudBundleMeta(session.db, session.uid);
        lastUploadedVersionRef.current = remoteMeta?.version ?? '';
      }

      const hashRes = await fetch('/api/sync/cloud-bundle?hashOnly=1', { cache: 'no-store' });
      if (!hashRes.ok) return;
      const hashData = (await hashRes.json()) as { ok: boolean; version?: string };
      if (!hashData.ok || !hashData.version) return;

      if (!force && hashData.version === lastUploadedVersionRef.current) {
        setStatus((prev) => ({
          state: 'synced',
          lastSyncedAt: prev.lastSyncedAt || new Date().toISOString(),
        }));
        return;
      }

      setStatus((prev) => ({ ...prev, state: 'syncing', message: 'Lade aktuelles Paket in Cloud...' }));
      const fullRes = await fetch('/api/sync/cloud-bundle', { cache: 'no-store' });
      if (!fullRes.ok) return;
      const fullData = (await fullRes.json()) as {
        ok: boolean;
        version: string;
        bundle: MobileSyncBundle;
      };
      if (!fullData.ok || !fullData.bundle) return;

      await uploadBundleToCloud(session.db, session.uid, fullData.bundle, fullData.version);
      lastUploadedVersionRef.current = fullData.version;
      setStatus({
        state: 'synced',
        lastSyncedAt: new Date().toISOString(),
        message: 'Cloud aktuell',
      });
    } catch (err) {
      setStatus((prev) => ({
        ...prev,
        state: navigator.onLine ? 'error' : 'offline',
        message: formatFirebaseError(err),
      }));
    } finally {
      uploadingBundleRef.current = false;
    }
  }, [isMobileOffline]);

  // === PC HELPER: Eingehende Handy-Deltas mergen ===
  const processPcCloudDeltas = useCallback(
    async (deltas: CloudDeltaDoc[]) => {
      const cfg = configRef.current;
      if (isMobileOffline || !isFirebaseConfigComplete(cfg) || deltas.length === 0) return;
      const session = await ensureFirebaseSession(cfg);

      let mergedAny = false;
      let totalAnswers = 0;
      let totalExercises = 0;
      let totalDiscuss = 0;
      let totalGuides = 0;

      for (const d of deltas) {
        if (processingDeltaIdsRef.current.has(d.id)) continue;
        processingDeltaIdsRef.current.add(d.id);
        try {
          setStatus((prev) => ({
            ...prev,
            state: 'syncing',
            message: 'Übernehme Handy-Fortschritt...',
          }));
          const res = await fetch('/api/sync/merge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ encoded: d.encoded }),
          });
          const data = await res.json();
          if (res.ok && data.ok) {
            await deleteCloudDelta(session.db, session.uid, d.id);
            mergedAny = true;
            const s = data.summary || {};
            totalAnswers += s.newAnswers || 0;
            totalExercises += s.newExercises || 0;
            totalDiscuss += s.newDiscuss || 0;
            totalGuides += s.newGuides || 0;
          }
        } catch (err) {
          setStatus((prev) => ({
            ...prev,
            state: 'error',
            message: formatFirebaseError(err),
          }));
        } finally {
          processingDeltaIdsRef.current.delete(d.id);
        }
      }

      if (mergedAny) {
        const parts: string[] = [];
        if (totalAnswers > 0) parts.push(`+${totalAnswers} Antworten`);
        if (totalExercises > 0) parts.push(`+${totalExercises} Übungen`);
        if (totalDiscuss > 0) parts.push(`+${totalDiscuss} Besprechen`);
        if (totalGuides > 0) parts.push(`+${totalGuides} Erklärseiten`);
        const msg =
          parts.length > 0
            ? `Cloud-Sync vom Handy: ${parts.join(', ')}`
            : 'Cloud-Sync vom Handy abgeschlossen.';
        await onPcMergedRef.current(msg);
        await pushPcBundleIfChanged(true);
      }
    },
    [isMobileOffline, pushPcBundleIfChanged]
  );

  // === HANDY HELPER: Pending Delta in die Cloud pushen ===
  const pushMobileDeltaNow = useCallback(async (): Promise<boolean> => {
    const cfg = configRef.current;
    const rec = mobileRecordRef.current;
    if (!isMobileOffline || !isFirebaseConfigComplete(cfg) || !rec) return false;
    const pending = countPendingChanges(rec.pendingDelta);
    if (pending === 0) return false;
    if (!navigator.onLine) {
      setStatus((prev) => ({
        ...prev,
        state: 'offline',
        pendingCount: pending,
        message: 'Offline – synct automatisch bei Netz',
      }));
      return false;
    }
    if (pushingMobileDeltaRef.current) return false;

    pushingMobileDeltaRef.current = true;
    try {
      setStatus((prev) => ({
        ...prev,
        state: 'syncing',
        pendingCount: pending,
        message: `Synchronisiere ${pending} Änderung(en)...`,
      }));
      const session = await ensureFirebaseSession(cfg);
      const snapshot: MobileSyncDelta = JSON.parse(JSON.stringify(rec.pendingDelta));
      await uploadDeltaToCloud(session.db, session.uid, snapshot);
      await onMobileDeltaUploadedRef.current(snapshot);
      setStatus({
        state: 'synced',
        lastSyncedAt: new Date().toISOString(),
        pendingCount: 0,
        message: 'Synchronisiert',
      });
      return true;
    } catch (err) {
      setStatus((prev) => ({
        ...prev,
        state: navigator.onLine ? 'error' : 'offline',
        pendingCount: pending,
        message: formatFirebaseError(err),
      }));
      return false;
    } finally {
      pushingMobileDeltaRef.current = false;
    }
  }, [isMobileOffline]);

  // === HANDY HELPER: Neues Cloud-Bundle herunterladen ===
  const pullMobileBundleIfNewer = useCallback(
    async (force = false, knownMeta?: CloudBundleMeta | null) => {
      const cfg = configRef.current;
      if (!isMobileOffline || !isFirebaseConfigComplete(cfg)) return;
      if (!navigator.onLine) {
        setStatus((prev) => ({ ...prev, state: 'offline', message: 'Offline bereit' }));
        return;
      }
      if (pullingMobileBundleRef.current) return;
      pullingMobileBundleRef.current = true;

      try {
        const session = await ensureFirebaseSession(cfg);
        const meta = knownMeta ?? (await getCloudBundleMeta(session.db, session.uid));
        latestRemoteMetaRef.current = meta;
        if (!meta) {
          setStatus({
            state: 'synced',
            lastSyncedAt: new Date().toISOString(),
            message: 'Verbunden (noch kein Paket vom PC in der Cloud)',
          });
          return;
        }

        const curRec = mobileRecordRef.current;
        if (!force && curRec && curRec.cloudBundleVersion === meta.version) {
          setStatus((prev) => ({
            state: 'synced',
            lastSyncedAt: prev.lastSyncedAt || new Date().toISOString(),
            pendingCount: countPendingChanges(curRec.pendingDelta),
            message: 'Alles aktuell',
          }));
          return;
        }

        setStatus((prev) => ({
          ...prev,
          state: 'syncing',
          message: 'Lade aktuelles Lernpaket...',
        }));

        const downloaded = await downloadBundleFromCloud(session.db, session.uid);
        if (downloaded) {
          const hasPending =
            mobileRecordRef.current && countPendingChanges(mobileRecordRef.current.pendingDelta) > 0;
          await onMobileApplyRef.current(
            downloaded.bundle,
            downloaded.meta.version,
            Boolean(hasPending)
          );
          setStatus({
            state: 'synced',
            lastSyncedAt: new Date().toISOString(),
            pendingCount: mobileRecordRef.current
              ? countPendingChanges(mobileRecordRef.current.pendingDelta)
              : 0,
            message: 'Aktuelles Paket offline gespeichert',
          });
        }
      } catch (err) {
        setStatus((prev) => ({
          ...prev,
          state: navigator.onLine ? 'error' : 'offline',
          message: formatFirebaseError(err),
        }));
      } finally {
        pullingMobileBundleRef.current = false;
      }
    },
    [isMobileOffline]
  );

  // === HAUPT-EFFEKT: Echtzeit-Listener & Auto-Sync starten ===
  useEffect(() => {
    if (!isFirebaseConfigComplete(config)) {
      setStatus({ state: 'disabled', lastSyncedAt: null });
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    let pcInterval: ReturnType<typeof setInterval> | null = null;

    const start = async () => {
      if (!navigator.onLine) {
        setStatus({
          state: 'offline',
          lastSyncedAt: mobileRecordRef.current?.lastSyncedAt ?? null,
          message: 'Offline – synct automatisch bei Internet',
        });
        return;
      }

      setStatus((prev) => ({ ...prev, state: 'connecting', message: 'Verbinde mit Firebase...' }));
      try {
        const session = await ensureFirebaseSession(config);
        if (cancelled) return;

        if (!isMobileOffline) {
          // PC-MODUS: Echtzeit auf Handy-Deltas lauschen + eigenes Paket hochladen
          unsubscribe = subscribeToCloudDeltas(
            session.db,
            session.uid,
            (deltas) => {
              if (!cancelled && deltas.length > 0) {
                void processPcCloudDeltas(deltas);
              }
            },
            (err) => {
              if (!cancelled) {
                setStatus((prev) => ({
                  ...prev,
                  state: navigator.onLine ? 'error' : 'offline',
                  message: formatFirebaseError(err),
                }));
              }
            }
          );

          await pushPcBundleIfChanged(false);

          // Alle 20s prüfen, ob auf der Festplatte (z. B. durch den Chat) neue Inhalte entstanden sind
          pcInterval = setInterval(() => {
            if (!cancelled && navigator.onLine) {
              void pushPcBundleIfChanged(false);
            }
          }, 20_000);
        } else {
          // HANDY-MODUS: Erst offene Deltas pushen, dann Echtzeit auf neue Pakete lauschen
          await pushMobileDeltaNow();

          unsubscribe = subscribeToBundleMeta(
            session.db,
            session.uid,
            (meta) => {
              if (!cancelled) {
                void pullMobileBundleIfNewer(false, meta);
              }
            },
            (err) => {
              if (!cancelled) {
                setStatus((prev) => ({
                  ...prev,
                  state: navigator.onLine ? 'error' : 'offline',
                  message: formatFirebaseError(err),
                }));
              }
            }
          );
        }
      } catch (err) {
        if (!cancelled) {
          setStatus({
            state: navigator.onLine ? 'error' : 'offline',
            lastSyncedAt: mobileRecordRef.current?.lastSyncedAt ?? null,
            message: formatFirebaseError(err),
          });
        }
      }
    };

    void start();

    const onOnline = () => {
      if (cancelled) return;
      if (!unsubscribe) {
        void start();
      } else if (isMobileOffline) {
        void pushMobileDeltaNow().then(() => pullMobileBundleIfNewer(false));
      } else {
        void pushPcBundleIfChanged(false);
      }
    };

    const onOffline = () => {
      if (cancelled) return;
      setStatus((prev) => ({
        ...prev,
        state: 'offline',
        message: 'Offline – Änderungen werden lokal gespeichert',
      }));
    };

    const onVisibility = () => {
      if (cancelled || document.visibilityState !== 'visible' || !navigator.onLine) return;
      if (isMobileOffline) {
        void pushMobileDeltaNow().then(() => pullMobileBundleIfNewer(false));
      } else {
        void pushPcBundleIfChanged(false);
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
      if (pcInterval) clearInterval(pcInterval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    config,
    isMobileOffline,
    processPcCloudDeltas,
    pushPcBundleIfChanged,
    pushMobileDeltaNow,
    pullMobileBundleIfNewer,
  ]);

  // PC: Wenn der Nutzer lokal etwas ändert, nach 1.5s automatisch pushen
  useEffect(() => {
    if (isMobileOffline || pcDataRevision === 0 || !isFirebaseConfigComplete(config)) return;
    const t = setTimeout(() => {
      void pushPcBundleIfChanged(false);
    }, 1500);
    return () => clearTimeout(t);
  }, [pcDataRevision, isMobileOffline, config, pushPcBundleIfChanged]);

  // Handy: Wenn neue Antworten/Markierungen entstehen, nach 2s automatisch pushen
  const pendingCount = mobileRecord ? countPendingChanges(mobileRecord.pendingDelta) : 0;
  useEffect(() => {
    if (!isMobileOffline || pendingCount === 0 || !isFirebaseConfigComplete(config)) return;
    if (!navigator.onLine) {
      setStatus((prev) => ({
        ...prev,
        state: 'offline',
        pendingCount,
        message: `Offline (${pendingCount} wartend)`,
      }));
      return;
    }
    const t = setTimeout(() => {
      void pushMobileDeltaNow();
    }, 2000);
    return () => clearTimeout(t);
  }, [pendingCount, isMobileOffline, config, pushMobileDeltaNow]);

  // Manueller Trigger ("Jetzt synchronisieren")
  const syncNow = useCallback(async () => {
    const cfg = configRef.current;
    if (!isFirebaseConfigComplete(cfg)) return;
    if (!navigator.onLine) {
      setStatus((prev) => ({ ...prev, state: 'offline', message: 'Aktuell offline' }));
      return;
    }
    try {
      const session = await ensureFirebaseSession(cfg);
      if (isMobileOffline) {
        await pushMobileDeltaNow();
        await pullMobileBundleIfNewer(true);
      } else {
        const deltas = await fetchPendingCloudDeltas(session.db, session.uid);
        if (deltas.length > 0) {
          await processPcCloudDeltas(deltas);
        } else {
          await pushPcBundleIfChanged(true);
        }
      }
    } catch (err) {
      setStatus((prev) => ({
        ...prev,
        state: 'error',
        message: formatFirebaseError(err),
      }));
    }
  }, [
    isMobileOffline,
    pushMobileDeltaNow,
    pullMobileBundleIfNewer,
    processPcCloudDeltas,
    pushPcBundleIfChanged,
  ]);

  return {
    config,
    isEnabled: isFirebaseConfigComplete(config),
    status,
    reloadConfig,
    updateMobileConfig,
    syncNow,
  };
}
