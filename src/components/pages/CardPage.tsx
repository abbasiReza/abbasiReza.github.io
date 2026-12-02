import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import MarkdownLink from '@/components/ui/MarkdownLink';
import type { CardItem, CardPageConfig } from '@/types/page';

const markdownComponents = {
  p: ({ children }: React.ComponentProps<'p'>) => <p className="mb-3 last:mb-0">{children}</p>,
  ul: ({ children }: React.ComponentProps<'ul'>) => <ul className="mb-3 list-disc space-y-1 pl-5">{children}</ul>,
  a: MarkdownLink,
  code: ({ children }: React.ComponentProps<'code'>) => (
    <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[0.85em]">{children}</code>
  ),
};

function CardTitle({ item }: { item: CardItem }) {
  if (!item.link) {
    return <>{item.title}</>;
  }
  const external = /^https?:\/\//.test(item.link);
  return (
    <a
      href={item.link}
      className="underline decoration-neutral-300 underline-offset-[5px] transition-colors hover:decoration-accent"
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {item.title}
      {external && <span aria-hidden="true"> ↗</span>}
    </a>
  );
}

/** A page of cards (type = "card"), used for Projects. */
export default function CardPage({ config, embedded = false }: { config: CardPageConfig; embedded?: boolean }) {
  return (
    <div>
      <header className={embedded ? 'mb-8' : 'mb-10 border-b border-rule pb-8'}>
        <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-foreground md:text-5xl">{config.title}</h1>
        {config.description && (
          <div className="mt-3 max-w-2xl text-lg text-muted">
            <ReactMarkdown components={markdownComponents}>{config.description}</ReactMarkdown>
          </div>
        )}
      </header>

      <div className="grid gap-x-10 gap-y-12 min-[720px]:grid-cols-2">
        {config.items.map((item) => (
          <article key={item.title} className="flex min-w-0 flex-col">
            {item.image && (
              <div className="relative mb-5 aspect-video overflow-hidden rounded-[3px] border border-rule bg-card">
                <Image src={item.image} alt="" fill sizes="(min-width: 720px) 500px, 100vw" className="object-cover" />
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-foreground">
                <CardTitle item={item} />
              </h2>
              {item.date && <span className="shrink-0 font-mono text-[0.8125rem] text-muted">{item.date}</span>}
            </div>
            {item.subtitle && (
              <p className="mt-1 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-accent">{item.subtitle}</p>
            )}
            {item.content && (
              <div className="mt-3 text-neutral-700">
                <ReactMarkdown components={markdownComponents}>{item.content}</ReactMarkdown>
              </div>
            )}
            {item.tags && item.tags.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tags">
                {item.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-full border border-rule px-2.5 py-0.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
