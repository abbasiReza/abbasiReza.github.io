import { Row } from '@/components/layout/Row';
import { Markdown } from '@/components/ui/Markdown';
import { formatNewsDate } from '@/lib/format';
import type { NewsItem } from '@/lib/validateContent';

export type { NewsItem };

interface NewsProps {
  items: NewsItem[];
  title?: string;
  /** How many items show before "Earlier news". */
  limit?: number;
}

/** One item: its date in the margin in handwriting, the news itself in print. */
function NewsRows({ items }: { items: NewsItem[] }) {
  return (
    <ol>
      {items.map((item, index) => (
        <Row
          as="li"
          key={`${item.date}-${index}`}
          margin={
            <time className="hand date" dateTime={item.date}>
              {formatNewsDate(item.date)}
            </time>
          }
        >
          <div className="entry">
            <Markdown inline>{item.content}</Markdown>
          </div>
        </Row>
      ))}
    </ol>
  );
}

export default function News({ items, title = 'News', limit = 5 }: NewsProps) {
  const recent = items.slice(0, limit);
  const earlier = items.slice(limit);

  return (
    <section aria-labelledby="news">
      <Row>
        <h2 id="news" className="hand">
          {title}
        </h2>
      </Row>
      <NewsRows items={recent} />
      {earlier.length > 0 && (
        <details className="earlier">
          <summary className="row">
            <span className="margin" />
            <span className="body entry small">
              <span className="linklike">Earlier news ({earlier.length})</span>
            </span>
          </summary>
          <NewsRows items={earlier} />
        </details>
      )}
    </section>
  );
}
