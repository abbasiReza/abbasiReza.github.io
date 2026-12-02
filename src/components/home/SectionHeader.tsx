import type { ReactNode } from 'react';

interface SectionHeaderProps {
  id: string;
  title: string;
  action?: ReactNode;
}

/** Editorial section label: a short red rule, mono small caps, and an optional link on the right. */
export default function SectionHeader({ id, title, action }: SectionHeaderProps) {
  return (
    <div className="mb-8 flex items-end justify-between gap-6 border-b border-rule pb-3">
      <h2
        id={id}
        className="flex items-center gap-3 font-mono text-[0.8125rem] font-medium uppercase tracking-[0.2em] text-muted"
      >
        <span aria-hidden="true" className="h-px w-6 bg-accent" />
        {title}
      </h2>
      {action}
    </div>
  );
}
