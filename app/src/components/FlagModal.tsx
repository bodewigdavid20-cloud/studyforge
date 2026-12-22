import React, { useState } from 'react';
import { Flag, X, Check } from 'lucide-react';

export interface FlagTarget {
  itemType: 'flashcard' | 'question' | 'exercise' | 'guide';
  itemId: string;
  itemPreview: string;
  moduleId: string;
  topicId: string;
}

const REASONS = [
  'Rechenfehler / Falsche Musterlösung',
  'Unklare oder mehrdeutige Formulierung',
  'LaTeX-Formel oder Schaltbild fehlerhaft',
  'Toleranz / Einheit bei Zahlenwert unpassend',
  'Sonstiges',
];

export const FlagModal: React.FC<{
  target: FlagTarget | null;
  onClose: () => void;
  onSubmit: (target: FlagTarget, reason: string, note: string) => Promise<void>;
}> = ({ target, onClose, onSubmit }) => {
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!target) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(target, reason, note.trim());
      setNote('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-rose-400">
            <Flag className="h-5 w-5" />
            <h3 className="text-lg font-semibold text-white">Frage / Karte zur Prüfung markieren</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300 line-clamp-2">
          <span className="font-mono text-slate-400">[{target.itemId}]</span> {target.itemPreview}
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Grund der Markierung
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Kurze Notiz für den Chat (optional)
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Vorzeichen bei Z_C müsste negativ sein..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <p className="text-xs text-slate-400">
            Wird lokal in <code className="text-slate-300">data/flags.json</code> gespeichert. Im Chat reicht danach:{' '}
            <span className="italic text-indigo-300">„Korrigiere meine markierten Fragen“</span>.
          </p>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              Markierung speichern
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
