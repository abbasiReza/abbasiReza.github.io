import { ContentError } from '@/lib/content';
import { venueFull } from '@/lib/publicationFormat';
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

/** "European Conference on Computer Vision (ECCV), 2024"; the year is not repeated when the venue names it. */
export function cvVenueLine(pub: Publication): string {
  const venue = venueFull(pub);
  if (!venue) return String(pub.year);
  return venue.includes(String(pub.year)) ? venue : `${venue}, ${pub.year}`;
}
