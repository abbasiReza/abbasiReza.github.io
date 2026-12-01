import type { ReactNode } from 'react';

/** Link renderer for Markdown on the dark hero band: light text, coral underline, external links in a new tab. */
export default function NightLink({ href, children }: { href?: string; children?: ReactNode }) {
  const external = href?.startsWith('http');
  return (
    <a
      href={href}
      className="text-night-ink underline decoration-night-coral/60 underline-offset-[3px] transition-colors hover:decoration-night-coral"
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}
