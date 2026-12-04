import { Row } from '@/components/layout/Row';
import type { TimelineItem } from '@/lib/validateContent';

interface EducationProps {
  items: TimelineItem[];
  title?: string;
}

/** The entries of content/timeline.toml: each period in the margin in handwriting, the degree in print. */
export default function Education({ items, title = 'Education' }: EducationProps) {
  return (
    <section aria-labelledby="timeline">
      <Row>
        <h2 id="timeline" className="hand">
          {title}
        </h2>
      </Row>
      <ol>
        {items.map((item) => (
          <Row as="li" key={`${item.period}-${item.title}`} margin={<span className="hand date">{item.period}</span>}>
            <div className="entry">
              <strong>{item.title}</strong>, {item.place}
              {item.detail && (
                <>
                  <br />
                  <span className="small">{item.detail}</span>
                </>
              )}
            </div>
          </Row>
        ))}
      </ol>
    </section>
  );
}
