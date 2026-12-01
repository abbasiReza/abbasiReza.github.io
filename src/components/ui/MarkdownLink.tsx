import type { ReactNode } from 'react';

/** Link renderer for react-markdown: ink text, red underline, external links open in a new tab. */
export default function MarkdownLink({ href, children }: { href?: string; children?: ReactNode }) {
  const external = href?.startsWith('http');
  return (
    <a
      href={href}
      className="text-foreground underline decoration-accent/50 underline-offset-[3px] transition-colors hover:decoration-accent"
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}
