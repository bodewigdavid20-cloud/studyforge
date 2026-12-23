import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Smartphone,
  X,
  Wifi,
  Download,
  Upload,
  Check,
  QrCode,
  ExternalLink,
  RefreshCw,
  BookOpen,
  CheckSquare,
  PenLine,
  AlertCircle,
} from 'lucide-react';
import type { ModuleData, SyncInfoResponse } from '../types';

interface PreparedResult {
  pkgId: string;
  rawBytes: number;
  encodedBytes: number;
  pullUrl: string;
  qrDataUrl: string;
}

export const MobileSyncModal: React.FC<{
  open: boolean;
  modules: ModuleData[];
  onClose: () => void;
  onMerged: (msg: string) => Promise<void>;
}> = ({ open, modules, onClose, onMerged }) => {
  const [syncInfo, setSyncInfo] = useState<SyncInfoResponse | null>(null);
  const [selectedIp, setSelectedIp] = useState<string>('');
  const [pwaUrl, setPwaUrl] = useState<string>('');
  const [savingUrl, setSavingUrl] = useState(false);
  const [urlSaved, setUrlSaved] = useState(false);

  const [selectedQuizIds, setSelectedQuizIds] = useState<Set<string>>(new Set());
  const [selectedGuideIds, setSelectedGuideIds] = useState<Set<string>>(new Set());
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<Set<string>>(new Set());

  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState<PreparedResult | null>(null);
  const [error, setError] = useState<string>('');
  const [importingFile, setImportingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allQuizIds = useMemo(
    () => modules.flatMap((m) => m.quizzes.map((q) => q.id)),
    [modules]
  );
  const allGuideIds = useMemo(
    () => modules.flatMap((m) => (m.guides ?? []).map((g) => g.id)),
    [modules]
  );
  const allExerciseIds = useMemo(
    () => modules.flatMap((m) => (m.exercises ?? []).map((ex) => ex.id)),
    [modules]
  );

  // Beim Öffnen: LAN-IPs & gespeicherte GitHub-Pages-URL laden und Standard-Auswahl setzen
  useEffect(() => {
    if (!open) return;
    setError('');
    setPrepared(null);

    if (
      selectedQuizIds.size === 0 &&
      selectedGuideIds.size === 0 &&
      selectedExerciseIds.size === 0
    ) {
      setSelectedQuizIds(new Set(allQuizIds));
      setSelectedGuideIds(new Set(allGuideIds));
      setSelectedExerciseIds(new Set(allExerciseIds));
    }

    fetch('/api/sync/info', { cache: 'no-store' })
      .then((r) => r.json())
      .then((info: SyncInfoResponse) => {
        setSyncInfo(info);
        setSelectedIp((prev) => prev || info.lanIps[0] || window.location.hostname);
        setPwaUrl(info.pwaUrl || '');
      })
      .catch(() => {
        setError('Konnte lokale WLAN-IP nicht auslesen.');
      });
  }, [open, allQuizIds, allGuideIds, allExerciseIds]);

  if (!open) return null;

  const port = syncInfo?.port || 5173;
  const pcOrigin = `http://${selectedIp || 'localhost'}:${port}`;

  const toggleQuiz = (id: string) => {
    setPrepared(null);
    setSelectedQuizIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGuide = (id: string) => {
    setPrepared(null);
    setSelectedGuideIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExercise = (id: string) => {
    setPrepared(null);
    setSelectedExerciseIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSavePwaUrl = async () => {
    setSavingUrl(true);
    try {
      await fetch('/api/sync/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pwaUrl: pwaUrl.trim() }),
      });
      setUrlSaved(true);
      setTimeout(() => setUrlSaved(false), 2000);
    } finally {
      setSavingUrl(false);
    }
  };

  const handlePrepare = async () => {
    if (
      selectedQuizIds.size === 0 &&
      selectedGuideIds.size === 0 &&
      selectedExerciseIds.size === 0
    ) {
      setError('Bitte wähle mindestens ein Bahn-Quiz, eine Erklärseite oder eine Übung aus.');
      return;
    }
    setError('');
    setPreparing(true);
    try {
      const res = await fetch('/api/sync/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quizIds: Array.from(selectedQuizIds),
          guideIds: Array.from(selectedGuideIds),
          exerciseIds: Array.from(selectedExerciseIds),
          pcOrigin,
          pwaUrl: pwaUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Paket konnte nicht erstellt werden.');

      const qrDataUrl = await QRCode.toDataURL(data.pullUrl, {
        width: 240,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });

      setPrepared({
        pkgId: data.pkgId,
        rawBytes: data.rawBytes,
        encodedBytes: data.encodedBytes,
        pullUrl: data.pullUrl,
        qrDataUrl,
      });
    } catch (err) {
      setError(String(err));
    } finally {
      setPreparing(false);
    }
  };

  const handleImportDeltaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingFile(true);
    setError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/sync/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta: parsed }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Import fehlgeschlagen.');
      const s = data.summary;
      await onMerged(
        `Handy-Fortschritt importiert: +${s.newAnswers} Antworten, +${s.newExercises ?? 0} Übungen, +${s.newDiscuss} Besprechen, +${s.newGuides} Erklärseiten.`
      );
      onClose();
    } catch (err) {
      setError(`Datei-Import fehlgeschlagen: ${String(err)}`);
    } finally {
      setImportingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Handy-Synchronisation (Android PWA · WLAN)</h3>
              <p className="text-xs text-slate-400">
                100 % privat im Heim-WLAN: Deine Inhalte werden nie auf GitHub gespeichert, sondern lokal ans Handy übergeben.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 1. Verbindungseinstellungen (GitHub-Pages-URL & WLAN-IP) */}
        <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Deine GitHub-Pages PWA-URL (einmalig)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={pwaUrl}
                onChange={(e) => {
                  setPwaUrl(e.target.value);
                  setPrepared(null);
                }}
                placeholder="https://deinname.github.io/studyforge/"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={savingUrl}
                onClick={handleSavePwaUrl}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                {urlSaved ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : null}
                {urlSaved ? 'Gespeichert' : 'Speichern'}
              </button>
            </div>
          </div>

          <div className="sm:col-span-5">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Wifi className="h-3.5 w-3.5 text-emerald-400" /> PC-WLAN-Adresse
            </label>
            <div className="flex gap-1.5">
              {syncInfo && syncInfo.lanIps.length > 1 ? (
                <select
                  value={selectedIp}
                  onChange={(e) => {
                    setSelectedIp(e.target.value);
                    setPrepared(null);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-emerald-300 focus:border-indigo-500 focus:outline-none"
                >
                  {(syncInfo.lanInterfaces ?? syncInfo.lanIps.map((ip) => ({ name: 'LAN', ip }))).map(
                    (iface) => (
                      <option key={iface.ip} value={iface.ip}>
                        {iface.name}: {iface.ip}:{port}
                      </option>
                    )
                  )}
                </select>
              ) : (
                <input
                  type="text"
                  value={selectedIp}
                  onChange={(e) => {
                    setSelectedIp(e.target.value);
                    setPrepared(null);
                  }}
                  placeholder="192.168.x.x"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-emerald-300 focus:border-indigo-500 focus:outline-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* 2. Selektive Paketauswahl */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-white">
              Welche Inhalte sollen aufs Handy? ({selectedQuizIds.size} Quizze · {selectedGuideIds.size} Erklärseiten · {selectedExerciseIds.size} Übungen)
            </h4>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setSelectedQuizIds(new Set(allQuizIds));
                  setSelectedGuideIds(new Set(allGuideIds));
                  setSelectedExerciseIds(new Set(allExerciseIds));
                  setPrepared(null);
                }}
                className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-indigo-200 hover:bg-indigo-500/25"
              >
                Alles (wie am PC)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedQuizIds(new Set(allQuizIds));
                  setSelectedGuideIds(new Set());
                  setSelectedExerciseIds(new Set());
                  setPrepared(null);
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
              >
                Nur Bahn-Quizze
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedQuizIds(new Set());
                  setSelectedGuideIds(new Set());
                  setSelectedExerciseIds(new Set());
                  setPrepared(null);
                }}
                className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-slate-400 hover:text-white"
              >
                Keine
              </button>
            </div>
          </div>

          <div className="grid gap-3 max-h-60 overflow-y-auto pr-1">
            {modules.map((mod) => (
              <div key={mod.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-indigo-300">{mod.title}</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {/* Quizze */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                      <CheckSquare className="h-3 w-3" /> Bahn-Quizze
                    </div>
                    {mod.quizzes.map((qz) => (
                      <label
                        key={qz.id}
                        className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-2.5 py-1.5 text-xs hover:border-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={selectedQuizIds.has(qz.id)}
                          onChange={() => toggleQuiz(qz.id)}
                          className="mt-0.5 accent-indigo-500"
                        />
                        <span className="text-slate-200">
                          {qz.title}{' '}
                          <span className="text-slate-500">({qz.questions.length} Fr.)</span>
                        </span>
                      </label>
                    ))}
                  </div>

                  {/* Erklärseiten */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                      <BookOpen className="h-3 w-3" /> Erklärseiten
                    </div>
                    {(mod.guides ?? []).map((gd) => (
                      <label
                        key={gd.id}
                        className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-2.5 py-1.5 text-xs hover:border-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={selectedGuideIds.has(gd.id)}
                          onChange={() => toggleGuide(gd.id)}
                          className="mt-0.5 accent-cyan-400"
                        />
                        <span className="text-slate-200">{gd.title}</span>
                      </label>
                    ))}
                  </div>

                  {/* Übungen */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                      <PenLine className="h-3 w-3" /> Übungen
                    </div>
                    {(mod.exercises ?? []).map((ex) => (
                      <label
                        key={ex.id}
                        className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-2.5 py-1.5 text-xs hover:border-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={selectedExerciseIds.has(ex.id)}
                          onChange={() => toggleExercise(ex.id)}
                          className="mt-0.5 accent-emerald-400"
                        />
                        <span className="text-slate-200">
                          {ex.title}{' '}
                          <span className="text-slate-500">({ex.subtasks.length} T.)</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {error}
          </div>
        )}

        {/* 3. QR-Code erzeugen / Ergebnis */}
        {!prepared ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              Inkl. aktuellem Lernstand (für Problemfragen) &amp; eingebetteten SVG-Grafiken.
            </span>
            <button
              type="button"
              disabled={preparing}
              onClick={handlePrepare}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 disabled:opacity-50"
            >
              {preparing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
              QR-Code für WLAN-Sync erzeugen
            </button>
          </div>
        ) : (
          <div className="grid gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-950/15 p-4 sm:grid-cols-12 items-center">
            <div className="sm:col-span-5 flex flex-col items-center">
              <div className="rounded-xl bg-white p-2.5 shadow-lg">
                <img src={prepared.qrDataUrl} alt="WLAN-Sync QR-Code" className="h-48 w-48" />
              </div>
              <span className="mt-2 font-mono text-[11px] text-slate-400">
                {Math.max(1, Math.round(prepared.encodedBytes / 1024))} KB komprimiert (roh{' '}
                {Math.round(prepared.rawBytes / 1024)} KB)
              </span>
            </div>

            <div className="sm:col-span-7 space-y-3 text-xs">
              <h4 className="text-sm font-bold text-emerald-300">
                Bereit zum Scannen im Heim-WLAN!
              </h4>
              <ol className="list-decimal ml-4 space-y-1.5 text-slate-300">
                <li>
                  Öffne die Kamera / QR-Scanner auf deinem Android-Handy (im selben WLAN wie dieser PC).
                </li>
                <li>
                  Scanne den QR-Code → dein PC übergibt das Paket lokal an deine installierte{' '}
                  <strong className="text-white">StudyForge-PWA</strong> und speichert es offline in{' '}
                  <code className="text-indigo-300">IndexedDB</code>.
                </li>
                <li>
                  Zuhause tippst du in der Handy-App einfach auf{' '}
                  <strong className="text-emerald-300">„Mit PC synchronisieren“</strong>.
                </li>
              </ol>

              <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 font-mono text-[11px] text-slate-400 break-all">
                {prepared.pullUrl}
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`/sync-download?pkg=${encodeURIComponent(prepared.pkgId)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" /> Als Datei speichern (Fallback)
                </a>
                {pwaUrl && (
                  <a
                    href={pwaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-indigo-300 hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> PWA-Link prüfen
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 4. Rück-Sync Fallback (Datei vom Handy importieren) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <div className="text-xs text-slate-400">
            <strong className="text-slate-200">Fortschritt vom Handy importieren:</strong> Im WLAN genügt 1 Tap auf dem Handy. Alternativ kannst du hier eine exportierte{' '}
            <code className="text-slate-300">.studyforge-delta.json</code> einlesen:
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportDeltaFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={importingFile}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" />
              {importingFile ? 'Importiere...' : 'Handy-Datei importieren'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
