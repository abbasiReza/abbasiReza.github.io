import Image from 'next/image';
import Link from 'next/link';
import type { Publication } from '@/types/publication';
import FormattedBibTeXText from '@/components/publications/FormattedBibTeXText';
import AuthorList from '@/components/publications/AuthorList';
import VenueBadge from '@/components/publications/VenueBadge';
import PaperLinks from '@/components/publications/PaperLinks';
import SectionHeader from '@/components/home/SectionHeader';
import { hasEqualContribution } from '@/lib/publicationFormat';

interface SelectedPublicationsProps {
  publications: Publication[];
  title?: string;
  /** The section's `id` in content/about.toml; marks its cards so the site check can count them per section. */
  sectionId?: string;
}

function Teaser({ pub }: { pub: Publication }) {
  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-[3px] border border-rule bg-card">
      {pub.preview ? (
        <Image
          src={`/papers/${pub.preview}`}
          alt=""
          fill
          sizes="(min-width: 720px) 500px, 100vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
        />
      ) : (
        // No figure yet: a typographic placeholder with the venue or year.
        <div aria-hidden="true" className="flex h-full items-center justify-center font-serif text-5xl font-semibold text-neutral-300">
          {pub.abbr ?? pub.year}
        </div>
      )}
    </div>
  );
}

export default function SelectedPublications({ publications, title = 'Selected research', sectionId }: SelectedPublicationsProps) {
  return (
    <section aria-labelledby="selected-research">
      <SectionHeader
        id="selected-research"
        title={title}
        action={
          <Link
            href="/publications/"
            className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted underline decoration-neutral-300 underline-offset-[4px] transition-colors hover:text-accent hover:decoration-accent"
          >
            All publications →
          </Link>
        }
      />
      <div className="grid gap-x-10 gap-y-14 min-[720px]:grid-cols-2">
        {publications.map((pub) => (
          <article key={pub.id} data-card="selected" data-section={sectionId} data-pub={pub.id} className="group flex min-w-0 flex-col">
            <Teaser pub={pub} />
            <div className="mt-5">
              <VenueBadge pub={pub} />
            </div>
            <h3 className="mt-2 font-serif text-[1.375rem] font-semibold leading-snug text-foreground">
              <FormattedBibTeXText nodes={pub.titleNodes} fallback={pub.title} />
            </h3>
            {pub.description && <p className="mt-2 line-clamp-4 text-neutral-700">{pub.description}</p>}
            <p className="mt-3 text-[0.875rem] leading-relaxed text-muted">
              <AuthorList authors={pub.authors} />
            </p>
            <div className="mt-4">
              <PaperLinks pub={pub} />
            </div>
          </article>
        ))}
      </div>
      {hasEqualContribution(publications) && (
        <p className="mt-10 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted">* Equal contribution</p>
      )}
    </section>
  );
}
