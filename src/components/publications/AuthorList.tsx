import type { Author } from '@/types/publication';

/** Comma-separated authors; the site owner is emphasised and equal contributors carry a star. */
export default function AuthorList({ authors }: { authors: Author[] }) {
  return (
    <span>
      {authors.map((author, index) => (
        <span key={`${author.name}-${index}`}>
          <span
            className={
              author.isHighlighted
                ? 'font-semibold text-foreground underline decoration-accent decoration-2 underline-offset-[3px]'
                : undefined
            }
          >
            {author.name}
          </span>
          {author.isEqualContribution && (
            <sup className="ml-px text-accent">
              <span aria-hidden="true">*</span>
              <span className="sr-only"> (equal contribution)</span>
            </sup>
          )}
          {index < authors.length - 1 && ', '}
        </span>
      ))}
    </span>
  );
}
