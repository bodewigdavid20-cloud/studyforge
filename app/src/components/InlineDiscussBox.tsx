import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Trash2, X } from 'lucide-react';
import type { FlagTarget } from './FlagModal';

export const InlineDiscussBox: React.FC<{
  target: FlagTarget;
  isAlreadyMarked: boolean;
  existingNote?: string;
  onSave: (target: FlagTarget, note: string) => Promise<void>;
  onRemove: (target: FlagTarget) => Promise<void>;
  onClose: () => void;
  className?: string;
}> = ({ target, isAlreadyMarked, existingNote, onSave, onRemove, onClose, className = '' }) => {
  const [note, setNote] = useState(existingNote ?? '');
  const [submitting, setSubmitting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setNote(existingNote ?? '');
  }, [target.itemId, existingNote]);

  useEffect(() => {
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    textareaRef.current?.focus();
  }, [target.itemId]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSave(target, note.trim());
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (submitting) return;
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
      ref={containerRef}
      className={`rounded-xl border border-sky-500/40 bg-slate-950/90 p-4 shadow-lg ${className}`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sky-400">
          <Bookmark className="h-4 w-4 fill-current" />
          <span className="text-sm font-semibold text-white">
            {isAlreadyMarked ? 'Besprechungs-Notiz bearbeiten' : 'Für den Chat vormerken'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Schließen"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Deine Frage / Notiz dazu (optional)
          </label>
          <textarea
            ref={textareaRef}
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleSubmit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="z. B. Warum bleibt D konstant, aber E sinkt? Oder einfach leer lassen..."
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {isAlreadyMarked ? (
            <button
              type="button"
              disabled={submitting}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Entfernen
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">
              Wird in <code className="text-slate-300">data/discuss.json</code> gespeichert (Strg+Enter zum Speichern).
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {isAlreadyMarked ? 'Notiz speichern' : 'Vormerken'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
