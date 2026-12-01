import type { Publication } from '@/types/publication';
import { venueShort } from '@/lib/publicationFormat';

/** "CVPR 2025" in mono, followed by a pill for each award (e.g. Oral). */
export default function VenueBadge({ pub }: { pub: Publication }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 font-mono text-[0.75rem] font-medium uppercase tracking-[0.12em]">
      <span className="text-accent">{venueShort(pub)}</span>
      {pub.awards?.map((award) => (
        <span
          key={award}
          className="rounded-full border border-accent/40 bg-accent/10 px-2 py-px text-[0.6875rem] text-accent"
        >
          {award}
        </span>
      ))}
    </span>
  );
}
