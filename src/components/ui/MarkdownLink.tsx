import type { ReactNode } from 'react';

/** Link renderer for Markdown from content/: links to other sites open in a new tab. */
export default function MarkdownLink({ href, children }: { href?: string; children?: ReactNode }) {
  const external = href?.startsWith('http');
  return (
    <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {children}
    </a>
  );
}
