import type { Publication } from '@/types/publication';

export interface PaperLink {
  label: 'Paper' | 'arXiv' | 'Code' | 'Project';
  href: string;
}

/** How each link reads in a line of print: "paper, arXiv, code, project page". */
export const LINK_TEXT: Record<PaperLink['label'], string> = {
  Paper: 'paper',
  arXiv: 'arXiv',
  Code: 'code',
  Project: 'project page',
};

/** Short venue label: "CVPR 2025"; without an abbr, the venue's name and year, or just the year. */
export function venueShort(pub: Publication): string {
  const name = pub.abbr ?? pub.journal ?? pub.conference;
  return name ? `${name} ${pub.year}` : String(pub.year);
}

/** Full venue line: "Journal of Endodontics 50(2):144–153.e2". */
export function venueFull(pub: Publication): string {
  const name = pub.journal ?? pub.conference ?? '';
  const issue = pub.issue ? `(${pub.issue})` : '';
  const volume = pub.volume ? `${pub.volume}${issue}` : '';
  const pages = pub.pages ? pub.pages.replace(/--/g, '–') : '';
  const location = volume && pages ? `${volume}:${pages}` : volume || pages;
  return [name, location].filter(Boolean).join(' ');
}

/** "European Conference on Computer Vision (ECCV), 2024"; the year is not repeated when the venue names it. */
export function venueWithYear(pub: Publication): string {
  const venue = venueFull(pub);
  if (!venue) return String(pub.year);
  return venue.includes(String(pub.year)) ? venue : `${venue}, ${pub.year}`;
}

/** Links in a fixed order (Paper, arXiv, Code, Project); missing and repeated hrefs are dropped. */
export function paperLinks(pub: Publication): PaperLink[] {
  const candidates: Array<PaperLink | null> = [
    {
      label: 'Paper',
      href: pub.pdfUrl ?? (pub.doi ? `https://doi.org/${pub.doi}` : pub.url ?? ''),
    },
    { label: 'arXiv', href: pub.arxivId ? `https://arxiv.org/abs/${pub.arxivId}` : '' },
    { label: 'Code', href: pub.code ?? '' },
    { label: 'Project', href: pub.projectUrl ?? '' },
  ];

  const seen = new Set<string>();
  return candidates.filter((link): link is PaperLink => {
    if (!link || !link.href || seen.has(link.href)) {
      return false;
    }
    seen.add(link.href);
    return true;
  });
}

export function hasEqualContribution(pubs: Publication[]): boolean {
  return pubs.some((pub) => pub.authors.some((author) => author.isEqualContribution));
}

/** Groups publications by year, newest first, keeping their order within a year. */
export function groupByYear(pubs: Publication[]): Array<{ year: number; items: Publication[] }> {
  const groups = new Map<number, Publication[]>();
  for (const pub of pubs) {
    groups.set(pub.year, [...(groups.get(pub.year) ?? []), pub]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, items]) => ({ year, items }));
}

/**
 * True when the site owner is the first author, or shares first authorship: the owner and everyone
 * listed before them are marked as equal contributors.
 */
export function isFirstAuthor(pub: Publication): boolean {
  const owner = pub.authors.findIndex((author) => author.isHighlighted);
  if (owner === 0) return true;
  return owner > 0 && pub.authors.slice(0, owner + 1).every((author) => author.isEqualContribution);
}

/** Consecutive papers grouped by whether the owner is first author, in the order given; no paper is dropped. */
export function firstAuthorRuns(pubs: Publication[]): Array<{ firstAuthor: boolean; items: Publication[] }> {
  const runs: Array<{ firstAuthor: boolean; items: Publication[] }> = [];
  for (const pub of pubs) {
    const firstAuthor = isFirstAuthor(pub);
    const current = runs[runs.length - 1];
    if (current && current.firstAuthor === firstAuthor) {
      current.items.push(pub);
    } else {
      runs.push({ firstAuthor, items: [pub] });
    }
  }
  return runs;
}

/** Where a paper's title links to: its project page, else the first of its links (paper, arXiv, code). */
export function primaryLink(pub: Publication): string | undefined {
  return pub.projectUrl || paperLinks(pub)[0]?.href;
}

/** The owner's first-author papers first, then the rest; each group newest first, keeping file order within a year. */
export function firstAuthorFirst(pubs: Publication[]): Publication[] {
  const newestFirst = (a: Publication, b: Publication) => b.year - a.year;
  // filter() copies, so the stable sorts never reorder the caller's array
  return [...pubs.filter(isFirstAuthor).sort(newestFirst), ...pubs.filter((pub) => !isFirstAuthor(pub)).sort(newestFirst)];
}
