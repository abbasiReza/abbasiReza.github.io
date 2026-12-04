'use client';

import { Fragment, useEffect, useState } from 'react';
import { LINK_TEXT, paperLinks } from '@/lib/publicationFormat';
import type { Publication } from '@/types/publication';

/**
 * " · arXiv, project page, bibtex" after a paper's venue. "bibtex" copies the entry; where the
 * browser refuses the clipboard, it shows the entry under the line instead.
 */
export default function PaperLinks({ pub }: { pub: Publication }) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(false);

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
      // No clipboard (an insecure page, or permission refused): show the text instead.
      setShown(true);
    }
  };

  const links = paperLinks(pub);
  if (links.length === 0 && !pub.bibtex) return null;

  return (
    <>
      <span className="paper-links">
        {/* Non-breaking spaces: the dot never starts a line, and the text reads "CVPR 2025 · arXiv" when copied or read aloud. */}
        <span className="sep">{' · '}</span>
        {links.map((link, index) => (
          <Fragment key={link.label}>
            {index > 0 && ', '}
            <a href={link.href} target="_blank" rel="noopener noreferrer">
              {LINK_TEXT[link.label]}
            </a>
          </Fragment>
        ))}
        {pub.bibtex && (
          <>
            {links.length > 0 && ', '}
            <button type="button" className="linklike" onClick={copyBibtex} aria-live="polite">
              {copied ? 'copied' : 'bibtex'}
            </button>
          </>
        )}
      </span>
      {shown && pub.bibtex && <pre className="bibtex">{pub.bibtex}</pre>}
    </>
  );
}
