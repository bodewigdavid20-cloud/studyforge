import { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  loadObsidianIndex,
  resolveObsidianLink,
  type ObsidianFileIndex,
} from '../lib/obsidian';

interface SourceLinkProps {
  source: string;
  /** Optionales Präfix wie "Quelle: " */
  prefix?: string;
  className?: string;
  textClassName?: string;
}

/**
 * Zeigt eine Quellenangabe an.
 * Auf dem Laptop (localhost) wird sie automatisch zu einem anklickbaren
 * `obsidian://open?...`-Link, sobald eine passende .md-Datei im Vault existiert.
 * Auf dem Handy / in der PWA bleibt sie reiner Text.
 */
export function SourceLink({ source, prefix = '', className = '', textClassName = '' }: SourceLinkProps) {
  const [index, setIndex] = useState<ObsidianFileIndex | null>(null);

  useEffect(() => {
    let active = true;
    loadObsidianIndex().then((data) => {
      if (active && data) setIndex(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const target = useMemo(() => resolveObsidianLink(source, index), [source, index]);

  if (!target) {
    return (
      <span className={className}>
        {prefix}
        <span className={textClassName}>{source}</span>
      </span>
    );
  }

  return (
    <span className={className}>
      {prefix}
      <a
        href={target.url}
        onClick={(e) => e.stopPropagation()}
        title={`In Obsidian öffnen: ${target.filePath}`}
        className={`inline-flex items-center gap-1 underline decoration-dotted underline-offset-2 transition hover:text-indigo-300 hover:decoration-solid ${textClassName}`}
      >
        <span>{source}</span>
        <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
      </a>
    </span>
  );
}
