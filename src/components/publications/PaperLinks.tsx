'use client';

import { useEffect, useState } from 'react';
import type { Publication } from '@/types/publication';
import { paperLinks } from '@/lib/publicationFormat';

const linkClass =
  'underline decoration-neutral-300 underline-offset-[4px] transition-colors hover:text-accent hover:decoration-accent';

/** Paper · arXiv · Code · Project links, plus a button that copies the entry's BibTeX. */
export default function PaperLinks({ pub }: { pub: Publication }) {
  const [canCopy, setCanCopy] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCanCopy(typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function');
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyBibtex = async () => {
    if (!pub.bibtex) return;
    try {
      await navigator.clipboard.writeText(pub.bibtex);
      setCopied(true);
    } catch {
      // Clipboard refused (e.g. permissions): show the text instead.
      setCanCopy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted">
      {paperLinks(pub).map((link) => (
        <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {link.label}
        </a>
      ))}
      {pub.bibtex &&
        (canCopy ? (
          <button type="button" onClick={copyBibtex} className={`${linkClass} uppercase`} aria-live="polite">
            {copied ? 'Copied' : 'BibTeX'}
          </button>
        ) : (
          <details className="w-full">
            <summary className={`${linkClass} cursor-pointer`}>BibTeX</summary>
            <pre className="mt-2 overflow-x-auto rounded-[3px] border border-rule bg-card p-3 text-[0.75rem] normal-case tracking-normal text-foreground">
              {pub.bibtex}
            </pre>
          </details>
        ))}
    </div>
  );
}
