import ReactMarkdown from 'react-markdown';
import CvPublications from '@/components/pages/CvPublications';
import MarkdownLink from '@/components/ui/MarkdownLink';
import { splitAtPublications } from '@/lib/cv';
import type { TextPageConfig } from '@/types/page';
import type { Publication } from '@/types/publication';

interface TextPageProps {
  config: TextPageConfig;
  content: string;
  /** Set when the page's .toml names a bibliography: listed in full at the Markdown's <!-- publications --> line. */
  publications?: Publication[];
  embedded?: boolean;
}

// Prose for Markdown pages such as the CV; "##" headings become the site's mono section labels.
const markdownComponents = {
  h1: ({ children }: React.ComponentProps<'h1'>) => (
    <h1 className="mb-4 mt-10 font-serif text-3xl font-semibold text-foreground">{children}</h1>
  ),
  h2: ({ children }: React.ComponentProps<'h2'>) => (
    <h2 className="mb-5 mt-12 flex items-center gap-3 border-t border-rule pt-6 font-mono text-[0.8125rem] font-medium uppercase tracking-[0.2em] text-muted first:mt-0">
      <span aria-hidden="true" className="h-px w-6 bg-accent" />
      {children}
    </h2>
  ),
  h3: ({ children }: React.ComponentProps<'h3'>) => (
    <h3 className="mt-6 font-serif text-lg font-semibold leading-snug text-foreground">{children}</h3>
  ),
  p: ({ children }: React.ComponentProps<'p'>) => <p className="mb-3 last:mb-0">{children}</p>,
  ul: ({ children }: React.ComponentProps<'ul'>) => <ul className="mb-4 list-disc space-y-1.5 pl-5">{children}</ul>,
  ol: ({ children }: React.ComponentProps<'ol'>) => <ol className="mb-4 list-decimal space-y-1.5 pl-5">{children}</ol>,
  li: ({ children }: React.ComponentProps<'li'>) => <li className="pl-1">{children}</li>,
  a: MarkdownLink,
  strong: ({ children }: React.ComponentProps<'strong'>) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }: React.ComponentProps<'em'>) => <em className="italic">{children}</em>,
};

/** A Markdown page (type = "text"), used for the CV. Shows a PDF download when `pdf` is set. */
export default function TextPage({ config, content, publications, embedded = false }: TextPageProps) {
  // Throws (failing the build, naming the file) if the Markdown lost its <!-- publications --> line.
  const parts = publications ? splitAtPublications(content, config.source) : null;
  return (
    <div className="text-page">
      <header
        className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${embedded ? 'mb-8' : 'mb-10 border-b border-rule pb-8'}`}
      >
        <div>
          <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-foreground md:text-5xl">{config.title}</h1>
          {config.description && <p className="mt-3 max-w-2xl text-lg text-muted">{config.description}</p>}
        </div>
        {config.pdf && (
          <a
            href={config.pdf}
            data-print-hide
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-foreground px-4 py-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-foreground transition-colors hover:bg-foreground hover:text-background sm:self-auto"
          >
            Download PDF <span aria-hidden="true">↓</span>
          </a>
        )}
      </header>
      <div className="max-w-[72ch] text-neutral-700">
        {parts && publications ? (
          <>
            <ReactMarkdown components={markdownComponents}>{parts.before}</ReactMarkdown>
            <CvPublications publications={publications} />
            <ReactMarkdown components={markdownComponents}>{parts.after}</ReactMarkdown>
          </>
        ) : (
          <ReactMarkdown components={markdownComponents}>{content}</ReactMarkdown>
        )}
      </div>
    </div>
  );
}
