'use client';

import { useMemo, useState } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import type { Publication, PublicationType } from '@/types/publication';
import type { PublicationPageConfig } from '@/types/page';
import { useMessages } from '@/lib/i18n/useMessages';
import { groupByYear, hasEqualContribution, venueFull } from '@/lib/publicationFormat';
import FormattedBibTeXText from './FormattedBibTeXText';
import AuthorList from './AuthorList';
import VenueBadge from './VenueBadge';
import PaperLinks from './PaperLinks';

interface PublicationsListProps {
  config: PublicationPageConfig;
  publications: Publication[];
  embedded?: boolean;
}

// Chip order; only types that occur in the bibliography are shown.
const TYPE_LABELS: Array<[PublicationType, string]> = [
  ['conference', 'Conference'],
  ['journal', 'Journal'],
  ['workshop', 'Workshop'],
  ['preprint', 'Preprint'],
  ['book-chapter', 'Book chapter'],
  ['thesis', 'Thesis'],
  ['technical-report', 'Report'],
  ['book', 'Book'],
  ['patent', 'Patent'],
];

const chipClass =
  'rounded-full border px-3 py-1 font-mono text-[0.75rem] uppercase tracking-[0.1em] transition-colors';

function matchesQuery(pub: Publication, query: string): boolean {
  if (!query) return true;
  const haystack = [pub.title, pub.journal, pub.conference, pub.abbr, ...pub.authors.map((author) => author.name)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

function PublicationEntry({ pub }: { pub: Publication }) {
  const messages = useMessages();
  const venue = venueFull(pub);

  return (
    <article className="min-w-0 max-w-[760px]">
      <VenueBadge pub={pub} />
      <h3 className="mt-1.5 font-serif text-[1.25rem] font-semibold leading-snug text-foreground">
        <FormattedBibTeXText nodes={pub.titleNodes} fallback={pub.title} />
      </h3>
      <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-neutral-700">
        <AuthorList authors={pub.authors} />
      </p>
      {venue && <p className="mt-0.5 text-[0.9375rem] italic text-muted">{venue}</p>}
      {pub.description && <p className="mt-2 text-[0.9375rem] text-neutral-700">{pub.description}</p>}
      <div className="mt-3">
        <PaperLinks pub={pub} />
      </div>
      {pub.abstract && (
        <details className="group mt-3">
          <summary className="cursor-pointer font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted transition-colors hover:text-accent">
            {messages.publications.abstract}
          </summary>
          <p className="mt-2 max-w-[70ch] text-[0.9375rem] leading-relaxed text-neutral-700">{pub.abstract}</p>
        </details>
      )}
    </article>
  );
}

export default function PublicationsList({ config, publications, embedded = false }: PublicationsListProps) {
  const messages = useMessages();
  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState<PublicationType | 'all'>('all');

  const types = useMemo(
    () => TYPE_LABELS.filter(([type]) => publications.some((pub) => pub.type === type)),
    [publications],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return publications.filter(
      (pub) => (selectedType === 'all' || pub.type === selectedType) && matchesQuery(pub, needle),
    );
  }, [publications, query, selectedType]);

  const groups = groupByYear(filtered);

  return (
    <div>
      <header className={embedded ? 'mb-8' : 'mb-10 border-b border-rule pb-8'}>
        <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-foreground md:text-5xl">{config.title}</h1>
        {config.description && <p className="mt-3 max-w-2xl text-lg text-muted">{config.description}</p>}
      </header>

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
          {[['all', 'All'] as const, ...types].map(([type, label]) => {
            const active = selectedType === type;
            const count = type === 'all' ? publications.length : publications.filter((pub) => pub.type === type).length;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedType(type)}
                className={`${chipClass} ${
                  active
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-rule text-muted hover:border-accent hover:text-accent'
                }`}
              >
                {label} <span className={active ? 'opacity-70' : 'text-neutral-500'}>{count}</span>
              </button>
            );
          })}
        </div>

        <label className="relative block sm:w-72">
          <span className="sr-only">{messages.publications.searchPlaceholder}</span>
          <MagnifyingGlassIcon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={messages.publications.searchPlaceholder}
            className="w-full rounded-full border border-rule bg-card py-2 pl-9 pr-4 text-[0.9375rem] text-foreground placeholder:text-neutral-500 focus:border-accent focus:outline-none"
          />
        </label>
      </div>

      {hasEqualContribution(filtered) && (
        <p className="mb-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted">* Equal contribution</p>
      )}

      {groups.length === 0 ? (
        <p className="border-t border-rule py-10 text-muted">{messages.publications.noResults}</p>
      ) : (
        groups.map((group) => (
          <section
            key={group.year}
            aria-labelledby={`year-${group.year}`}
            className="grid gap-4 border-t border-rule py-8 md:grid-cols-[96px_minmax(0,1fr)] md:gap-8"
          >
            <h2 id={`year-${group.year}`} className="font-mono text-sm font-medium text-muted md:pt-1">
              {group.year}
            </h2>
            <ol className="space-y-10">
              {group.items.map((pub) => (
                <li key={pub.id} data-pub={pub.id}>
                  <PublicationEntry pub={pub} />
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}
