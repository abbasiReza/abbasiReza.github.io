import { describe, expect, it } from 'vitest';
import { ContentError } from '@/lib/content';
import { cvPublicationGroups, splitAtPublications, splitPeriod } from '@/lib/cv';
import type { Publication, PublicationType } from '@/types/publication';

function pub(id: string, type: PublicationType, year: number, extra: Partial<Publication> = {}): Publication {
  return { id, title: id, authors: [], year, type, status: 'published', tags: [], researchArea: 'machine-learning', ...extra } as Publication;
}

describe('splitAtPublications', () => {
  const markdown = '## Education\n\nMSc.\n\n## Publications\n\n<!-- publications: the list from content/publications.bib -->\n\n## Teaching\n\nTA.\n';

  it('splits the Markdown at the marker line, keeping both sides', () => {
    const { before, after } = splitAtPublications(markdown, 'cv.md');
    expect(before).toBe('## Education\n\nMSc.\n\n## Publications\n\n');
    expect(after).toBe('\n\n## Teaching\n\nTA.\n');
  });

  it('accepts the bare marker', () => {
    expect(splitAtPublications('A\n<!-- publications -->\nB', 'cv.md')).toEqual({ before: 'A\n', after: '\nB' });
  });

  it('names the file and the marker when the marker is missing', () => {
    expect(() => splitAtPublications('## Teaching', 'cv.md')).toThrow(ContentError);
    expect(() => splitAtPublications('## Teaching', 'cv.md')).toThrow(/^content\/cv\.md: .*<!-- publications -->/);
  });
});

describe('cvPublicationGroups', () => {
  it('groups conference, journal and workshop papers in that order, newest first, skipping empty groups', () => {
    const groups = cvPublicationGroups([
      pub('w23', 'workshop', 2023),
      pub('j24', 'journal', 2024),
      pub('c24', 'conference', 2024),
      pub('w24', 'workshop', 2024),
      pub('c25a', 'conference', 2025),
      pub('c25b', 'conference', 2025),
    ]);
    expect(groups.map((group) => group.label)).toEqual(['Conference papers', 'Journal articles', 'Workshop papers']);
    expect(groups.map((group) => group.items.map((item) => item.id))).toEqual([['c25a', 'c25b', 'c24'], ['j24'], ['w24', 'w23']]);
  });
});

describe('splitPeriod', () => {
  it('takes the period after the last middle dot', () => {
    expect(splitPeriod('PhD, EPFL · 2026–present')).toEqual({ title: 'PhD, EPFL', period: '2026–present' });
    expect(splitPeriod('A · B · Jan 2022 – Sep 2024')).toEqual({ title: 'A · B', period: 'Jan 2022 – Sep 2024' });
  });

  it('does not split when the tail names no year', () => {
    expect(splitPeriod('EPFL · VILAB')).toEqual({ title: 'EPFL · VILAB' });
  });

  it('keeps a heading without a middle dot whole', () => {
    expect(splitPeriod('Skills')).toEqual({ title: 'Skills' });
    expect(splitPeriod('')).toEqual({ title: '' });
  });
});

describe('splitPeriod with digits that are not a year', () => {
  it('keeps a course code or a name with a digit in the heading', () => {
    expect(splitPeriod('Teaching assistant · CS-433')).toEqual({ title: 'Teaching assistant · CS-433' });
    expect(splitPeriod('Research · 3D vision group')).toEqual({ title: 'Research · 3D vision group' });
  });

  it('still takes a single year or a year with a season', () => {
    expect(splitPeriod('Teaching Assistant, EPFL · 2027')).toEqual({ title: 'Teaching Assistant, EPFL', period: '2027' });
    expect(splitPeriod('Visiting student, MIT · Summer 2028')).toEqual({ title: 'Visiting student, MIT', period: 'Summer 2028' });
  });
});
