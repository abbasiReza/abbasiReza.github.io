import { ContentError } from '@/lib/content';
import type { Publication, PublicationType } from '@/types/publication';

/** The line in content/cv.md where the full publication list goes: `<!-- publications -->`, optionally with a note. */
const PUBLICATIONS_MARKER = /^[ \t]*<!--\s*publications\b[^\n]*?-->[ \t]*$/m;

/**
 * Splits a Markdown page around its `<!-- publications -->` line. Throws a ContentError naming the file
 * when the line is missing, so a deleted marker fails the build instead of silently dropping the list.
 */
export function splitAtPublications(markdown: string, file: string): { before: string; after: string } {
  const match = PUBLICATIONS_MARKER.exec(markdown);
  if (!match) {
    throw new ContentError(
      `content/${file}: add a line <!-- publications --> where the publication list should appear (the page's .toml sets \`publications\`)`,
    );
  }
  return { before: markdown.slice(0, match.index), after: markdown.slice(match.index + match[0].length) };
}

/**
 * Splits a CV heading such as "PhD, EPFL · 2026–present" into its title and its period, so the page
 * can write the period in the margin. The period is what follows the last " · ", and only when it
 * names a year (1900–2099): "EPFL · VILAB" and "Teaching assistant · CS-433" stay whole.
 */
export function splitPeriod(heading: string): { title: string; period?: string } {
  const at = heading.lastIndexOf(' · ');
  if (at === -1) return { title: heading };
  const period = heading.slice(at + 3).trim();
  if (!/\b(19|20)\d{2}\b/.test(period)) return { title: heading };
  return { title: heading.slice(0, at).trimEnd(), period };
}

/** CV sections in order; types without papers are skipped. */
const CV_GROUPS: Array<[PublicationType, string]> = [
  ['conference', 'Conference papers'],
  ['journal', 'Journal articles'],
  ['workshop', 'Workshop papers'],
  ['preprint', 'Preprints'],
  ['book-chapter', 'Book chapters'],
  ['book', 'Books'],
  ['thesis', 'Theses'],
  ['technical-report', 'Technical reports'],
  ['patent', 'Patents'],
];

export interface CvPublicationGroup {
  type: PublicationType;
  label: string;
  items: Publication[];
}

/** Papers grouped by type (conference, journal, workshop, …), newest first, keeping file order within a year. */
export function cvPublicationGroups(publications: Publication[]): CvPublicationGroup[] {
  return CV_GROUPS.map(([type, label]) => ({
    type,
    label,
    // filter() copies, so the stable sort never reorders the caller's array
    items: publications.filter((pub) => pub.type === type).sort((a, b) => b.year - a.year),
  })).filter((group) => group.items.length > 0);
}