import React, { useState } from 'react';
import { Terminal, Copy, Check, X, RotateCcw } from 'lucide-react';

const SHORTCUTS = [
  {
    title: 'Neue Obsidian-Notizen einpflegen (MD-First)',
    desc: 'Liest automatisch nur deine .md-Notizen aus Semester 1 (ohne Base64/PDF-Ballast):',
    prompt: 'Pflege neue Obsidian-Notizen aus ET1 ein und ergänze eine Erklärseite, ein Bahn-Quiz und eine Übung',
  },
  {
    title: 'Interaktive Erklärseite für schwieriges Thema',
    desc: 'Erstellt eine visuelle Zusammenfassung mit Slidern, Kennlinien oder Diagrammen:',
    prompt: 'Erstelle eine interaktive Erklärseite mit Slider-Grafik zu Maschenstrom- und Knotenpotenzialverfahren in ET 1',
  },
  {
    title: 'Bahn-Quiz (Formeln, Einheiten & Kopfrechnen)',
    desc: 'Nur Multiple-Choice & Wahr/Falsch – ohne Stift, Papier und Tippen:',
    prompt: 'Erstelle ein weiteres Bahn-Quiz (8 Fragen, im Kopf lösbar) zu Differentialrechnung in Mathe 1',
  },
  {
    title: 'Klausurnahe Übung erstellen',
    desc: 'Mehrteilige Aufgaben (a, b, c) wie auf dem Übungsblatt oder in der Klausur:',
    prompt: 'Erstelle eine neue Übung mit Teilaufgaben a) bis c) zu Kondensatoren in ET 1',
  },
  {
    title: 'Vorgemerkte Fragen besprechen',
    desc: 'Erklärt alle mit „Besprechen“ markierten Quizfragen, Übungen und Erklärseiten:',
    prompt: 'Besprich mit mir die vorgemerkten Fragen aus data/discuss.json',
  },
  {
    title: 'Lernstand analysieren & Fehler korrigieren',
    desc: 'Erstellt deine themenspezifische KI-Analyse im Dashboard:',
    prompt: 'Analysiere meinen aktuellen Lernstand und korrigiere eventuelle markierte Fragen in data/flags.json',
  },
];

export const ChatShortcutsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onResetProgress: () => Promise<void>;
}> = ({ open, onClose, onResetProgress }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const copy = (idx: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-5 w-5 text-indigo-400" />
            <h3 className="text-lg font-bold text-white">Chat-Kurzbefehle & Datenverwaltung</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-xs text-slate-400">
          Dank <code className="text-slate-200">AGENTS.md</code> und den Skills in{' '}
          <code className="text-slate-200">.agents/skills/</code> kennt jeder neue Chat automatisch alle Schemas.
          Sobald der Chat fertig ist, lädt diese App die neuen Inhalte automatisch beim Wechsel ins Browserfenster!
        </p>

        <div className="space-y-3">
          {SHORTCUTS.map((s, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{s.title}</span>
                <button
                  type="button"
                  onClick={() => copy(idx, s.prompt)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-slate-800"
                >
                  {copiedIdx === idx ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedIdx === idx ? 'Kopiert!' : 'Kopieren'}
                </button>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{s.desc}</p>
              <code className="mt-2 block rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-indigo-200">
                {s.prompt}
              </code>
            </div>
          ))}
        </div>

        {/* Fortschritt zurücksetzen (z. B. um Demo-Lernstand zu leeren) */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <div className="text-xs text-slate-400">
            Lernstand komplett auf 0 zurücksetzen (<code className="text-slate-300">data/progress.json</code>):
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Lernstand zurücksetzen
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onResetProgress();
                  setConfirmReset(false);
                  onClose();
                }}
                className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Ja, jetzt leeren
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
