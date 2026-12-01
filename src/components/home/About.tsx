import ReactMarkdown from 'react-markdown';
import SectionHeader from '@/components/home/SectionHeader';
import MarkdownLink from '@/components/ui/MarkdownLink';

interface AboutProps {
  content: string;
  title?: string;
}

/** A free-form Markdown section on the homepage (type = "markdown" in about.toml). */
export default function About({ content, title = 'About' }: AboutProps) {
  const resolvedTitle = title;

  return (
    <section aria-labelledby="about-section">
      <SectionHeader id="about-section" title={resolvedTitle} />
      <div className="max-w-[68ch] space-y-4 text-neutral-700">
        <ReactMarkdown components={{ a: MarkdownLink }}>{content}</ReactMarkdown>
      </div>
    </section>
  );
}
