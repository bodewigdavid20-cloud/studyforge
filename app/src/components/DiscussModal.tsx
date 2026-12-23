import React, { useEffect, useState } from 'react';
import { Bookmark, X, Check, Trash2 } from 'lucide-react';
import type { FlagTarget } from './FlagModal';

export const DiscussModal: React.FC<{
  target: FlagTarget | null;
  existingNote?: string;
  isAlreadyMarked: boolean;
  onClose: () => void;
  onSave: (target: FlagTarget, note: string) => Promise<void>;
  onRemove: (target: FlagTarget) => Promise<void>;
}> = ({ target, existingNote, isAlreadyMarked, onClose, onSave, onRemove }) => {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (target) {
      setNote(existingNote ?? '');
    }
  }, [target, existingNote]);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSave(target, note.trim());
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await onRemove(target);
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
          <div className="flex items-center gap-2.5 text-sky-400">
            <Bookmark className="h-5 w-5 fill-current" />
            <h3 className="text-lg font-semibold text-white">
              {isAlreadyMarked ? 'Besprechungs-Notiz bearbeiten' : 'Für den Chat vormerken'}
            </h3>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Deine Frage / Notiz dazu (optional)
            </label>
            <textarea
              rows={3}
              autoFocus
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Warum bleibt D konstant, aber E sinkt? Oder einfach leer lassen..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <p className="text-xs text-slate-400">
            Wird in <code className="text-slate-300">data/discuss.json</code> gespeichert. Wenn wir deine offenen Fragen
            besprechen, geht die KI direkt auf deine notierte Frage ein.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {isAlreadyMarked ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Entfernen
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {isAlreadyMarked ? 'Notiz speichern' : 'Vormerken'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
