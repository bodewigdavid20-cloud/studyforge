import React, { useEffect, useRef, useState } from 'react';
import {
  Wifi,
  Upload,
  Download,
  CheckCircle2,
  Smartphone,
  RefreshCw,
  AlertCircle,
  Bookmark,
  CheckSquare,
  BookOpen,
  PenLine,
  Cloud,
  CloudOff,
  Trash2,
} from 'lucide-react';
import type {
  CloudSyncStatus,
  FirebaseSyncConfig,
  MobileSyncBundle,
} from '../types';
import {
  countPendingChanges,
  type MobileOfflineRecord,
} from '../lib/mobileStorage';
import { encodeSyncPayload } from '../lib/syncCodec';
import { isFirebaseConfigComplete } from '../lib/firebaseSync';

export const MobileSyncPanel: React.FC<{
  record: MobileOfflineRecord | null;
  onUpdatePcOrigin: (origin: string) => Promise<void>;
  onImportBundle: (bundle: MobileSyncBundle) => Promise<void>;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  firebaseConfig?: FirebaseSyncConfig | null;
  cloudStatus?: CloudSyncStatus;
  onSaveFirebaseConfig?: (cfg: FirebaseSyncConfig | null) => Promise<void>;
  onCloudSyncNow?: () => Promise<void>;
}> = ({
  record,
  onUpdatePcOrigin,
  onImportBundle,
  canInstallPwa,
  onInstallPwa,
  firebaseConfig,
  cloudStatus,
  onSaveFirebaseConfig,
  onCloudSyncNow,
}) => {
  const [pcOriginInput, setPcOriginInput] = useState(record?.pcOrigin || '');
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (record?.pcOrigin) {
      setPcOriginInput((prev) => prev || record.pcOrigin);
    }
  }, [record?.pcOrigin]);

  const pending = record ? countPendingChanges(record.pendingDelta) : 0;
  const quizCount =
    record?.workspace.modules.reduce((acc, m) => acc + m.quizzes.length, 0) ?? 0;
  const guideCount =
    record?.workspace.modules.reduce((acc, m) => acc + (m.guides?.length ?? 0), 0) ?? 0;
  const exerciseCount =
    record?.workspace.modules.reduce((acc, m) => acc + (m.exercises?.length ?? 0), 0) ?? 0;

  const hasCloudSync = isFirebaseConfigComplete(firebaseConfig);

  const handlePushToPc = async () => {
    if (!record) return;
    const cleanOrigin = pcOriginInput.trim().replace(/\/+$/, '');
    if (!cleanOrigin || !/^https?:\/\//i.test(cleanOrigin)) {
      setError('Bitte gib eine gültige PC-WLAN-Adresse ein (z. B. http://192.168.178.42:5173).');
      return;
    }
    setError('');
    setSyncing(true);
    try {
      await onUpdatePcOrigin(cleanOrigin);
      const encoded = await encodeSyncPayload(record.pendingDelta);
      const returnUrl = `${window.location.origin}${window.location.pathname}`;
      const target = `${cleanOrigin}/sync-push#payload=${encoded}&return=${encodeURIComponent(returnUrl)}`;
      window.location.href = target;
      setTimeout(() => {
        setSyncing(false);
        setError(
          `Keine Antwort von ${cleanOrigin}. Prüfe am PC: Läuft start.bat? Stimmt die WLAN-IP? Ist Port 5173 in der Windows-Firewall erlaubt (wlan-firewall-freigeben.bat)?`
        );
      }, 6000);
    } catch (err) {
      setError(`Sync-Vorbereitung fehlgeschlagen: ${String(err)}`);
      setSyncing(false);
    }
  };

  const handleExportDeltaFile = () => {
    if (!record) return;
    const blob = new Blob([JSON.stringify(record.pendingDelta, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyforge-fortschritt-${new Date().toISOString().slice(0, 10)}.studyforge-delta.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const parsed = JSON.parse(await file.text()) as MobileSyncBundle;
      if (parsed.kind !== 'studyforge-bundle' || !Array.isArray(parsed.modules)) {
        throw new Error('Ungültige StudyForge-Paketdatei.');
      }
      await onImportBundle(parsed);
      if (parsed.pcOrigin) setPcOriginInput(parsed.pcOrigin);
    } catch (err) {
      setError(String(err));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      {/* PWA-Installationsbanner (Android Chrome) */}
      {canInstallPwa && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/40 bg-indigo-500/15 p-4">
          <div className="flex items-center gap-3">
            <Smartphone className="h-5 w-5 text-indigo-300 shrink-0" />
            <div className="text-xs">
              <div className="font-semibold text-white">Als Offline-App installieren</div>
              <div className="text-indigo-200/80">
                Startet wie eine native App – auch im Flugmodus in der Bahn.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onInstallPwa}
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-indigo-500"
          >
            Installieren
          </button>
        </div>
      )}

      {/* === AUTOMATISCHER CLOUD-SYNC (FIREBASE) === */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            {cloudStatus?.state === 'offline' ? (
              <CloudOff className="h-5 w-5 text-amber-400" />
            ) : (
              <Cloud className="h-5 w-5 text-emerald-400" />
            )}
            Automatischer Cloud-Sync
          </h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              hasCloudSync
                ? cloudStatus?.state === 'offline'
                  ? 'bg-amber-500/15 text-amber-300'
                  : cloudStatus?.state === 'error'
                  ? 'bg-rose-500/15 text-rose-300'
                  : 'bg-emerald-500/15 text-emerald-300'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {!hasCloudSync
              ? 'Nicht gekoppelt'
              : cloudStatus?.state === 'offline'
              ? 'Offline (wartet)'
              : cloudStatus?.state === 'syncing' || cloudStatus?.state === 'connecting'
              ? 'Synchronisiere...'
              : cloudStatus?.state === 'error'
              ? 'Fehler'
              : 'Aktiv'}
          </span>
        </div>

        {hasCloudSync ? (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-slate-300">
              Verbunden mit <code className="text-emerald-300">{firebaseConfig.projectId}</code>.
              Antworten &amp; neue Lernpakete synchronisieren sich <strong>automatisch</strong>{' '}
              sobald du Internet hast – offline in der Bahn läuft alles lokal weiter.
            </p>
            {cloudStatus?.message && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  cloudStatus.state === 'error'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300'
                }`}
              >
                {cloudStatus.message}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {onCloudSyncNow && (
                <button
                  type="button"
                  onClick={() => void onCloudSyncNow()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      cloudStatus?.state === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  Jetzt synchronisieren
                </button>
              )}
              {onSaveFirebaseConfig && (
                <button
                  type="button"
                  onClick={() => void onSaveFirebaseConfig(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Trennen
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-slate-400">
            Für automatischen Sync ohne Klicks (über WLAN &amp; Mobilfunk): Öffne am PC{' '}
            <strong className="text-slate-200">„Handy-Sync“ → Cloud Auto-Sync (Firebase)</strong>{' '}
            und scanne einmalig den Kopplungs-QR-Code.
          </p>
        )}
      </div>

      {/* Offline-Paket Status & WLAN-Fallback */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Wifi className="h-5 w-5 text-indigo-400" /> Offline-Speicher &amp; WLAN-Sync
          </h2>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            Offline bereit
          </span>
        </div>

        {record ? (
          <>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                  <CheckSquare className="h-3.5 w-3.5 text-indigo-400" /> Quizze
                </div>
                <div className="mt-1 text-2xl font-bold text-white">{quizCount}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                  <BookOpen className="h-3.5 w-3.5 text-cyan-400" /> Guides
                </div>
                <div className="mt-1 text-2xl font-bold text-white">{guideCount}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                  <PenLine className="h-3.5 w-3.5 text-emerald-400" /> Übungen
                </div>
                <div className="mt-1 text-2xl font-bold text-white">{exerciseCount}</div>
              </div>
            </div>

            <div className="text-xs text-slate-400 space-y-0.5">
              {record.lastImportedAt && (
                <div>
                  Letzter Paket-Import: {new Date(record.lastImportedAt).toLocaleString('de-DE')}
                </div>
              )}
              {record.lastSyncedAt && (
                <div>
                  Letzter Rück-Sync: {new Date(record.lastSyncedAt).toLocaleString('de-DE')}
                </div>
              )}
            </div>

            {/* Ungesyncte Änderungen */}
            <div
              className={`rounded-xl border p-4 ${
                pending > 0
                  ? 'border-amber-500/40 bg-amber-500/10'
                  : 'border-emerald-500/30 bg-emerald-500/10'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                {pending > 0 ? (
                  <>
                    <RefreshCw className="h-4 w-4 text-amber-300" />
                    <span className="text-amber-200">
                      {pending} ungesyncte Änderung(en){' '}
                      {hasCloudSync ? '(gehen bei Internet automatisch raus)' : 'für den PC'}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="text-emerald-300">Alles synchronisiert!</span>
                  </>
                )}
              </div>
              {pending > 0 && (
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-amber-100/90">
                  <span>{record.pendingDelta.questionEvents.length} Antworten</span>
                  <span>· {record.pendingDelta.exerciseEvents?.length ?? 0} Übungen</span>
                  <span>· {record.pendingDelta.quizHistory.length} Quiz-Läufe</span>
                  <span className="inline-flex items-center gap-0.5">
                    · <Bookmark className="h-3 w-3" /> {record.pendingDelta.discussAdds.length}{' '}
                    Besprechen
                  </span>
                  <span>· {Object.keys(record.pendingDelta.guideStates).length} Erklärseiten</span>
                </div>
              )}
            </div>

            {/* Rück-Sync an PC im WLAN (Backup) */}
            <div className="space-y-3 border-t border-slate-800 pt-4">
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  PC-Adresse im Heim-WLAN (optionales Backup)
                </span>
                <input
                  type="url"
                  value={pcOriginInput}
                  onChange={(e) => setPcOriginInput(e.target.value)}
                  placeholder="http://192.168.178.42:5173"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-emerald-300 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <button
                type="button"
                disabled={syncing || pending === 0}
                onClick={handlePushToPc}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 border border-slate-700 px-4 py-3 text-xs font-bold text-slate-100 hover:bg-slate-700 disabled:opacity-40"
              >
                <Wifi className="h-4 w-4" />
                {syncing
                  ? 'Verbinde mit PC...'
                  : pending > 0
                  ? `Fortschritt per WLAN an PC senden (${pending})`
                  : 'Keine neuen Änderungen für WLAN-Sync'}
              </button>

              {pcOriginInput && (
                <a
                  href={`${pcOriginInput.replace(/\/+$/, '')}/sync-pull?pkg=latest`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-2.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20"
                >
                  <Download className="h-4 w-4" /> Neuestes Paket vom PC im WLAN abholen
                </a>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-5 text-center space-y-2">
            <p className="text-sm font-semibold text-white">Noch kein Lernpaket auf diesem Handy</p>
            <p className="text-xs leading-relaxed text-slate-400">
              Scanne am PC unter <strong className="text-emerald-300">„Handy-Sync“</strong> den
              Firebase-Kopplungs-QR-Code (oder den WLAN-QR-Code), um deine Lerninhalte offline
              herunterzuladen.
            </p>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {error}
          </div>
        )}

        {/* Datei-Fallback */}
        <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <Upload className="h-3.5 w-3.5" /> Paketdatei importieren
          </button>
          {record && pending > 0 && (
            <button
              type="button"
              onClick={handleExportDeltaFile}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> Fortschritt als Datei
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
