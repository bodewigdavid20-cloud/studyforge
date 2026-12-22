import React, { useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Maximize2, X } from 'lucide-react';
import { resolveAssetUrl } from '../lib/assetStore';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Rendert eine einzelne Zeile mit Inline-LaTeX ($...$), Inline-Code (`...`), **fett** und *kursiv*.
 * Mathematische Ausdrücke und Inline-Code werden zuerst geschützt, damit _ oder * darin nicht als Markdown interpretiert werden.
 */
function renderInlineHtml(text: string): string {
  const placeholders: string[] = [];
  const stash = (html: string) => {
    const token = `@@TOKEN_${placeholders.length}@@`;
    placeholders.push(html);
    return token;
  };

  // 1. Inline-Code `...`
  let working = text.replace(/`([^`\n]+)`/g, (_m, code: string) =>
    stash(
      `<code class="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[0.9em] text-amber-300 border border-slate-700/70">${escapeHtml(
        code
      )}</code>`
    )
  );

  // 2. Display-Math innerhalb einer Zeile $$...$$
  working = working.replace(/\$\$([\s\S]+?)\$\$/g, (_m, tex: string) => {
    try {
      return stash(katex.renderToString(tex.trim(), { displayMode: true, throwOnError: false }));
    } catch {
      return stash(`<code>${escapeHtml(tex)}</code>`);
    }
  });

  // 3. Inline-Math $...$
  working = working.replace(/\$([^\$\n]+?)\$/g, (_m, tex: string) => {
    try {
      return stash(katex.renderToString(tex.trim(), { displayMode: false, throwOnError: false }));
    } catch {
      return stash(`<code>${escapeHtml(tex)}</code>`);
    }
  });

  // 4. HTML escapen
  working = escapeHtml(working);

  // 5. **bold** & *italic*
  working = working.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>');
  working = working.replace(/\*([^*]+)\*/g, '<em class="italic text-slate-200">$1</em>');

  // 6. Tokens wieder einsetzen
  return working.replace(/@@TOKEN_(\d+)@@/g, (_m, idxStr: string) => placeholders[Number(idxStr)] ?? '');
}

interface BlockSegment {
  kind: 'code' | 'displayMath' | 'text';
  content: string;
  lang?: string;
}

function splitBlocks(raw: string): BlockSegment[] {
  const segments: BlockSegment[] = [];
  const regex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```|\$\$([\s\S]*?)\$\$/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ kind: 'text', content: raw.slice(lastIdx, match.index) });
    }
    if (match[2] !== undefined) {
      segments.push({ kind: 'code', lang: match[1] || '', content: match[2].replace(/\n$/, '') });
    } else if (match[3] !== undefined) {
      segments.push({ kind: 'displayMath', content: match[3].trim() });
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < raw.length) {
    segments.push({ kind: 'text', content: raw.slice(lastIdx) });
  }
  return segments;
}

export const RichText: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => {
  const segments = splitBlocks(content);

  return (
    <div className={`space-y-2.5 leading-relaxed ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'code') {
          return (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950/90 shadow-inner"
            >
              {seg.lang && (
                <div className="border-b border-slate-800 bg-slate-900/80 px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  {seg.lang}
                </div>
              )}
              <pre className="overflow-x-auto p-3.5 text-sm font-mono leading-relaxed text-emerald-300">
                <code>{seg.content}</code>
              </pre>
            </div>
          );
        }

        if (seg.kind === 'displayMath') {
          const html = katex.renderToString(seg.content, {
            displayMode: true,
            throwOnError: false,
          });
          return (
            <div
              key={idx}
              className="overflow-x-auto rounded-lg bg-slate-900/50 px-3 py-1"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        // Textblöcke in Absätze, Listen und Markdown-Tabellen aufteilen
        const lines = seg.content.split('\n');
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];
        let tableLines: string[] = [];

        const flushList = (keyPrefix: string) => {
          if (listItems.length > 0) {
            elements.push(
              <ul key={keyPrefix} className="ml-5 list-disc space-y-1 text-slate-200">
                {listItems.map((li, i) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: renderInlineHtml(li) }} />
                ))}
              </ul>
            );
            listItems = [];
          }
        };

        const flushTable = (keyPrefix: string) => {
          if (tableLines.length === 0) return;
          const rows = tableLines
            .map((r) =>
              r
                .trim()
                .replace(/^\|/, '')
                .replace(/\|$/, '')
                .split('|')
                .map((c) => c.trim())
            )
            .filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));
          if (rows.length > 0) {
            const [header, ...body] = rows;
            elements.push(
              <div key={keyPrefix} className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead className="bg-slate-900/90 text-slate-300">
                    <tr>
                      {header.map((cell, cIdx) => (
                        <th
                          key={cIdx}
                          className="border-b border-slate-800 px-3 py-2 font-semibold"
                          dangerouslySetInnerHTML={{ __html: renderInlineHtml(cell) }}
                        />
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 bg-slate-950/60">
                    {body.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-3 py-2 text-slate-200"
                            dangerouslySetInnerHTML={{ __html: renderInlineHtml(cell) }}
                          />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          tableLines = [];
        };

        lines.forEach((line, lIdx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            flushList(`list-${idx}-${lIdx}`);
            flushTable(`table-${idx}-${lIdx}`);
            return;
          }
          if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
            flushList(`list-${idx}-${lIdx}`);
            tableLines.push(trimmed);
            return;
          }
          flushTable(`table-${idx}-${lIdx}`);
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            listItems.push(trimmed.slice(2));
          } else {
            flushList(`list-${idx}-${lIdx}`);
            elements.push(
              <p
                key={`p-${idx}-${lIdx}`}
                dangerouslySetInnerHTML={{ __html: renderInlineHtml(line) }}
              />
            );
          }
        });
        flushList(`list-end-${idx}`);
        flushTable(`table-end-${idx}`);

        return <React.Fragment key={idx}>{elements}</React.Fragment>;
      })}
    </div>
  );
};

export const AssetImage: React.FC<{
  moduleId: string;
  imagePath?: string | null;
  alt?: string;
}> = ({ moduleId, imagePath, alt = 'Aufgabenskizze / Schaltbild' }) => {
  const [zoomed, setZoomed] = useState(false);
  if (!imagePath) return null;

  const src = resolveAssetUrl(moduleId, imagePath);

  return (
    <>
      <div className="group relative my-3 inline-block max-w-full overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900/90 p-2">
        <img
          src={src}
          alt={alt}
          onClick={() => setZoomed(true)}
          className="max-h-60 w-auto cursor-zoom-in rounded-lg object-contain mx-auto"
        />
        <button
          type="button"
          onClick={() => setZoomed(true)}
          title="Vergrößern"
          className="absolute right-2.5 top-2.5 rounded-lg bg-slate-900/80 p-1.5 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:bg-slate-800 hover:text-white"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      {zoomed && (
        <div
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="absolute right-3 top-3 rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <img src={src} alt={alt} className="max-h-[80vh] w-auto rounded-lg object-contain" />
          </div>
        </div>
      )}
    </>
  );
};
