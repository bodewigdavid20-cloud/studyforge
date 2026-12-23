export interface ObsidianFileIndex {
  enabled: boolean;
  vault: string;
  prefix: string;
  files: string[];
}

export interface ObsidianLinkTarget {
  url: string;
  /** Relativer Pfad innerhalb von Semester 1, z. B. "ET1/MD/Kapitel 2.md" */
  filePath: string;
  /** Dateiname ohne Ordner, z. B. "Kapitel 2.md" */
  fileName: string;
}

let cachedPromise: Promise<ObsidianFileIndex | null> | null = null;

/**
 * Prüft, ob die App lokal auf dem Laptop (localhost) läuft – niemals in der Mobile-PWA.
 */
export function isLocalDesktopRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

/**
 * Lädt den lokalen Read-Only-Index der .md-Dateien einmalig vom Vite-Dev/Preview-Server.
 * Gibt auf dem Handy / außerhalb von localhost immer null zurück.
 */
export function loadObsidianIndex(): Promise<ObsidianFileIndex | null> {
  if (!isLocalDesktopRuntime()) {
    return Promise.resolve(null);
  }
  if (!cachedPromise) {
    cachedPromise = fetch('/api/obsidian-files')
      .then((res) => (res.ok ? (res.json() as Promise<ObsidianFileIndex>) : null))
      .then((data) => (data && data.enabled && data.files.length > 0 ? data : null))
      .catch(() => null);
  }
  return cachedPromise;
}

function buildTarget(filePath: string, index: ObsidianFileIndex): ObsidianLinkTarget {
  const vaultRel = index.prefix ? `${index.prefix}/${filePath}` : filePath;
  const url = `obsidian://open?vault=${encodeURIComponent(index.vault)}&file=${encodeURIComponent(vaultRel)}`;
  const parts = filePath.split('/');
  return {
    url,
    filePath,
    fileName: parts[parts.length - 1] || filePath,
  };
}

function normalize(str: string): string {
  return str.toLowerCase().replace(/\\/g, '/').trim();
}

/**
 * Findet zu einer Quellenangabe wie
 *   "Obsidian: ET1/MD/Kapitel 2.md (Der elektrische Strom)"
 *   "Obsidian: Informatik/V3_InfWS2627_final.md & V4 (...)"
 *   "Obsidian: Mathe 1/05 Diskrete Analysis - Folgen und Reihen/Skript_Woche_5 (Beispiel 7.16c)"
 * die passende .md-Datei im Semester-1-Ordner und liefert den obsidian://-Deep-Link.
 */
export function resolveObsidianLink(
  source: string | undefined | null,
  index: ObsidianFileIndex | null
): ObsidianLinkTarget | null {
  if (!source || !index || !index.enabled || index.files.length === 0) return null;

  const cleaned = source.replace(/^obsidian:\s*/i, '').trim();
  const normSource = normalize(cleaned);

  // 1) Explizite .md-Pfade oder Dateinamen im source-String suchen
  const mdMatches = cleaned.match(/[\wÄÖÜäöüß./\\()\- ]+?\.md\b/gi) || [];
  for (const rawCandidate of mdMatches) {
    const candidate = normalize(rawCandidate).replace(/^\/+/, '');
    if (!candidate) continue;

    // 1a) Exakter Suffix-Treffer (z. B. "et1/md/kapitel 2.md")
    const exact = index.files.find((f) => {
      const nf = normalize(f);
      return nf === candidate || nf.endsWith(`/${candidate}`);
    });
    if (exact) return buildTarget(exact, index);

    // 1b) Nur nach Dateiname (löst z. B. "Informatik/V3_InfWS2627_final.md" -> "Informatik/Informatik/V3_InfWS2627_final.md")
    const baseName = candidate.split('/').pop() || candidate;
    const byBase = index.files.find((f) => normalize(f.split('/').pop() || '') === baseName);
    if (byBase) return buildTarget(byBase, index);
  }

  // 2) Heuristik für Mathe-1-Skripte ("Skript_Woche_5", "Skript_kapitel_12")
  const wocheMatch = cleaned.match(/Skript[_\s]+Woche[_\s]+(\d+)/i);
  if (wocheMatch) {
    const num = wocheMatch[1];
    const re = new RegExp(`skript_woche_${num}(?:[^\\d]|\\.md$)`, 'i');
    const hit = index.files.find((f) => re.test(f));
    if (hit) return buildTarget(hit, index);
  }

  const kapitelMatch = cleaned.match(/Skript[_\s]+kapitel[_\s]+(\d+)/i);
  if (kapitelMatch) {
    const num = kapitelMatch[1];
    const re = new RegExp(`kapitel_${num}(?:[^\\d]|\\.md$)`, 'i');
    const hit = index.files.find((f) => re.test(f));
    if (hit) return buildTarget(hit, index);
  }

  // 3) Heuristik für Informatik-Folien ("Informatik/V8..." oder "V8_InfWS2627")
  if (normSource.includes('informatik')) {
    const vMatch = cleaned.match(/\bV(\d{1,2})(?=\b|_)/i);
    if (vMatch) {
      const vNum = vMatch[1];
      const re = new RegExp(`/V${vNum}_InfWS`, 'i');
      const hit = index.files.find((f) => re.test(f));
      if (hit) return buildTarget(hit, index);
    }
  }

  // 4) Heuristik für ET1-Verweise ("Kapitel 2", "Übung ET1")
  if (normSource.includes('et1')) {
    if (normSource.includes('übung') || normSource.includes('uebung')) {
      const hit = index.files.find((f) => /übung\s+et1/i.test(f));
      if (hit) return buildTarget(hit, index);
    }
    const etKapMatch = cleaned.match(/Kapitel\s+(\d+)/i);
    if (etKapMatch) {
      const kNum = etKapMatch[1];
      const hit = index.files.find((f) => normalize(f).endsWith(`et1/md/kapitel ${kNum}.md`));
      if (hit) return buildTarget(hit, index);
    }
  }

  return null;
}
