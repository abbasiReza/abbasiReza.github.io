import SectionHeader from '@/components/home/SectionHeader';
import type { TimelineItem } from '@/lib/validateContent';

interface TimelineProps {
  items: TimelineItem[];
  title?: string;
}

/** Education strip: columns from 720px, a stacked list with a left rule on phones. */
export default function Timeline({ items, title = 'Education' }: TimelineProps) {
  return (
    <section aria-labelledby="timeline">
      <SectionHeader id="timeline" title={title} />
      <ol className="grid gap-8 min-[720px]:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] min-[720px]:gap-8">
        {items.map((item, index) => (
          <li
            key={`${item.period}-${item.title}`}
            className="border-l-2 border-rule pl-5 min-[720px]:border-l-0 min-[720px]:border-t-2 min-[720px]:border-t-foreground min-[720px]:pl-0 min-[720px]:pt-5"
          >
            <p className={`font-mono text-[0.8125rem] ${index === 0 ? 'text-accent' : 'text-muted'}`}>{item.period}</p>
            <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-foreground">{item.title}</h3>
            <p className="text-neutral-700">{item.place}</p>
            {item.detail && <p className="mt-1.5 text-[0.875rem] leading-relaxed text-muted">{item.detail}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
