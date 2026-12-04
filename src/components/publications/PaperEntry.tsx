import { Fragment, type ReactNode } from 'react';
import Image from 'next/image';
import { PenCircle } from '@/components/pen/Marks';
import AuthorList from '@/components/publications/AuthorList';
import FormattedBibTeXText from '@/components/publications/FormattedBibTeXText';
import PaperLinks from '@/components/publications/PaperLinks';
import { splitMatches } from '@/lib/highlight';
import { primaryLink, venueShort, venueWithYear } from '@/lib/publicationFormat';
import type { Publication } from '@/types/publication';

// Used by the homepage (on the server) and by the Publications page (in the browser), so it must
// not import anything that reads files.

interface PaperEntryProps {
  pub: Publication;
  /** Show the paper's figure as a small print beside the text (the homepage). */
  figure?: boolean;
  /** The id of the content/about.toml section this entry belongs to; the site check counts by it. */
  card?: string;
  /** What the visitor is searching for: matches in the title and the authors are highlighted. */
  query?: string;
  /** "short" is "CVPR 2025"; "full" is the venue's whole name and the year. */
  venue?: 'short' | 'full';
}

/** `text` with every occurrence of `query` under the highlighter. */
function withMatches(text: string, query: string): ReactNode {
  return splitMatches(text, query).map((piece, index) => (piece.marked ? <mark key={index}>{piece.text}</mark> : piece.text));
}

function Figure({ pub }: { pub: Publication }) {
  if (!pub.preview) {
    // No figure yet: a blank print with the venue pencilled on it.
    return (
      <div className="fig blank hand" aria-hidden="true">
        {venueShort(pub)}
      </div>
    );
  }
  return (
    <div className="fig">
      <Image src={`/papers/${pub.preview}`} alt="" width={480} height={300} sizes="172px" />
    </div>
  );
}

/** One paper: its title, authors, venue, links and one-sentence takeaway. */
export default function PaperEntry({ pub, figure = false, card, query = '', venue = 'short' }: PaperEntryProps) {
  const needle = query.trim();
  const href = primaryLink(pub);
  const title = needle ? withMatches(pub.title, needle) : <FormattedBibTeXText nodes={pub.titleNodes} fallback={pub.title} />;
  const hooks = card ? { 'data-card': 'selected', 'data-section': card, 'data-pub': pub.id } : {};

  return (
    <article className={figure ? 'paper' : 'paper plain'} {...hooks}>
      {figure && <Figure pub={pub} />}
      <div>
        <h3>
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {title}
            </a>
          ) : (
            title
          )}
        </h3>
        <p>
          <AuthorList authors={pub.authors} renderName={needle ? (name) => withMatches(name, needle) : undefined} />
        </p>
        <div className="venue">
          <em>{venue === 'full' ? venueWithYear(pub) : venueShort(pub)}</em>
          {pub.awards?.map((award, index) => (
            <Fragment key={award}>
              {' '}
              <span className="hand award">
                {award}
                <PenCircle seed={index + 1} />
              </span>
            </Fragment>
          ))}
          <PaperLinks pub={pub} />
        </div>
        {pub.description && <p className="takeaway">{pub.description}</p>}
      </div>
    </article>
  );
}
