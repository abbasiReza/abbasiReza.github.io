import ReactMarkdown from 'react-markdown';
import SectionHeader from '@/components/home/SectionHeader';
import MarkdownLink from '@/components/ui/MarkdownLink';
import { formatNewsDate } from '@/lib/format';
import type { NewsItem } from '@/lib/validateContent';

export type { NewsItem };

interface NewsProps {
  items: NewsItem[];
  title?: string;
  /** How many items show before the "Earlier news" disclosure. */
  limit?: number;
}

function NewsList({ items }: { items: NewsItem[] }) {
  return (
    <ol className="divide-y divide-rule">
      {items.map((item, index) => (
        <li key={`${item.date}-${index}`} className="grid gap-1 py-3.5 sm:grid-cols-[104px_minmax(0,1fr)] sm:gap-6">
          <time dateTime={item.date} className="pt-0.5 font-mono text-[0.8125rem] text-muted">
            {formatNewsDate(item.date)}
          </time>
          <div className="text-neutral-700">
            <ReactMarkdown components={{ p: ({ children }) => <p>{children}</p>, a: MarkdownLink }}>
              {item.content}
            </ReactMarkdown>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function News({ items, title = 'News', limit = 5 }: NewsProps) {
  const recent = items.slice(0, limit);
  const earlier = items.slice(limit);

  return (
    <section aria-labelledby="news">
      <SectionHeader id="news" title={title} />
      <NewsList items={recent} />
      {earlier.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted transition-colors hover:text-accent">
            Earlier news ({earlier.length})
          </summary>
          <div className="mt-2">
            <NewsList items={earlier} />
          </div>
        </details>
      )}
    </section>
  );
}
