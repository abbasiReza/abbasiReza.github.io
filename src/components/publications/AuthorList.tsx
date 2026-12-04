import type { ReactNode } from 'react';
import type { Author } from '@/types/publication';

interface AuthorListProps {
  authors: Author[];
  /** Wraps an author's name, e.g. to highlight what the visitor searched for. */
  renderName?: (name: string) => ReactNode;
}

/** Comma-separated authors; the site owner is in bold and equal contributors carry a star. */
export default function AuthorList({ authors, renderName }: AuthorListProps) {
  return (
    <>
      {authors.map((author, index) => (
        <span key={`${author.name}-${index}`}>
          <span className={author.isHighlighted ? 'me' : undefined}>{renderName ? renderName(author.name) : author.name}</span>
          {author.isEqualContribution && (
            <>
              <span aria-hidden="true">*</span>
              <span className="sr-only"> (equal contribution)</span>
            </>
          )}
          {index < authors.length - 1 && ', '}
        </span>
      ))}
    </>
  );
}
