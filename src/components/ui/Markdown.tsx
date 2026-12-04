import ReactMarkdown, { type Components } from 'react-markdown';
import MarkdownLink from '@/components/ui/MarkdownLink';
import { remarkHighlight, splitHighlights } from '@/lib/highlight';

const PLUGINS = [remarkHighlight];
const INLINE: Components = { p: ({ children }) => <>{children}</>, a: MarkdownLink };
const BLOCK: Components = { a: MarkdownLink };

interface MarkdownProps {
  children: string;
  /** One line of Markdown set inside the caller's own element: no surrounding paragraph. */
  inline?: boolean;
  /** Extra renderers, e.g. the CV's headings. */
  components?: Components;
}

/** Markdown from content/, with `==words==` under the highlighter and outside links in a new tab. */
export function Markdown({ children, inline = false, components }: MarkdownProps) {
  return (
    <ReactMarkdown remarkPlugins={PLUGINS} components={{ ...(inline ? INLINE : BLOCK), ...components }}>
      {children}
    </ReactMarkdown>
  );
}

/** A plain string (not Markdown) whose `==words==` are highlighted. */
export function Marked({ text }: { text: string }) {
  return (
    <>
      {splitHighlights(text).map((piece, index) => (piece.marked ? <mark key={index}>{piece.text}</mark> : piece.text))}
    </>
  );
}
