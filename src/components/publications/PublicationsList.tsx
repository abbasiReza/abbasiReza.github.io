'use client';

import { useMemo, useState } from 'react';
import { Row } from '@/components/layout/Row';
import { PenCircle } from '@/components/pen/Marks';
import PaperEntry from '@/components/publications/PaperEntry';
import { useMessages } from '@/lib/i18n/useMessages';
import { groupByYear, hasEqualContribution } from '@/lib/publicationFormat';
import type { Publication, PublicationType } from '@/types/publication';

// Filter order; only types that occur in the bibliography are offered.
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

function matchesQuery(pub: Publication, query: string): boolean {
  if (!query) return true;
  const haystack = [pub.title, pub.journal, pub.conference, pub.abbr, ...pub.authors.map((author) => author.name)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

/**
 * Every paper, by year (the year is written in the margin). Above the list, in handwriting: the
 * kinds of paper, with the chosen one circled, and a line to write on to find a paper.
 */
export default function PublicationsList({ publications }: { publications: Publication[] }) {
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
  const choices: Array<[PublicationType | 'all', string]> = [['all', messages.common.all], ...types];

  return (
    <>
      <Row>
        <div className="tools hand" data-print-hide>
          <div className="filters" role="group" aria-label="Filter by type">
            {choices.map(([type, label], index) => {
              const active = selectedType === type;
              const count = type === 'all' ? publications.length : publications.filter((pub) => pub.type === type).length;
              return (
                <button key={type} type="button" aria-pressed={active} onClick={() => setSelectedType(type)}>
                  {label} <small>({count})</small>
                  {active && <PenCircle seed={index} />}
                </button>
              );
            })}
          </div>
          <label className="find">
            <span>find:</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" spellCheck={false} />
          </label>
        </div>
      </Row>

      {groups.length === 0 ? (
        <Row>
          <p className="entry small" role="status">
            {messages.publications.noResults}
          </p>
        </Row>
      ) : (
        groups.map((group) => (
          <Row
            as="section"
            key={group.year}
            className="year-group"
            margin={
              <h2 id={`year-${group.year}`} className="hand year">
                {group.year}
              </h2>
            }
          >
            <ol aria-labelledby={`year-${group.year}`}>
              {group.items.map((pub) => (
                <li key={pub.id} data-pub={pub.id}>
                  <PaperEntry pub={pub} query={query} venue="full" />
                </li>
              ))}
            </ol>
          </Row>
        ))
      )}

      {hasEqualContribution(filtered) && (
        <Row>
          <p className="small legend">* Equal contribution</p>
        </Row>
      )}
    </>
  );
}
