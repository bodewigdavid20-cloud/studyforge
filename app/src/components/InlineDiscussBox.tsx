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
}> = ({ target, existingNote, onSave, onRemove, onClose, className = '' }) => {
  const [note, setNote] = useState(existingNote ?? '');
  const [savedIndicator, setSavedIndicator] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastSavedNoteRef = useRef(existingNote ?? '');

  useEffect(() => {
    const initial = existingNote ?? '';
    setNote(initial);
    lastSavedNoteRef.current = initial;
  }, [target.itemId, existingNote]);

  useEffect(() => {
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [target.itemId]);

  const flushNote = async (nextText: string) => {
    const trimmed = nextText.trim();
    if (trimmed === lastSavedNoteRef.current.trim()) return;
    lastSavedNoteRef.current = trimmed;
    await onSave(target, trimmed);
    setSavedIndicator(true);
    setTimeout(() => setSavedIndicator(false), 1500);
  };

  // Automatisches Speichern beim Tippen (600ms Debounce), kein Bestätigen nötig
  useEffect(() => {
    const trimmed = note.trim();
    if (trimmed === lastSavedNoteRef.current.trim()) return;
    const t = setTimeout(() => {
      void flushNote(note);
    }, 600);
    return () => clearTimeout(t);
  }, [note]);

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

  const handleClose = async () => {
    await flushNote(note);
    onClose();
  };

  return (
    <div
      ref={containerRef}
      className={`rounded-xl border border-sky-500/40 bg-slate-950/90 p-3.5 shadow-lg ${className}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sky-400">
          <Bookmark className="h-3.5 w-3.5 fill-current" />
          <span className="text-xs font-semibold text-white">
            Zum Besprechen vorgemerkt ✓
          </span>
          {savedIndicator && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-400">
              <Check className="h-3 w-3" /> Notiz gespeichert
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleDelete}
            title="Markierung wieder entfernen"
            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            Entfernen
          </button>
          <button
            type="button"
            onClick={() => void handleClose()}
            title="Notizfeld einklappen"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <textarea
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => void flushNote(note)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            void handleClose();
          }
        }}
        placeholder="Optionale Frage/Notiz (wird automatisch gespeichert)…"
        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
      />
    </div>
  );
};
