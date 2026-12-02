import { describe, expect, it } from 'vitest';
import { ContentError } from '@/lib/content';
import { cvPublicationGroups, cvVenueLine, splitAtPublications } from '@/lib/cv';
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

describe('cvVenueLine', () => {
  it('adds the year after the full venue', () => {
    expect(cvVenueLine(pub('c', 'conference', 2024, { conference: 'European Conference on Computer Vision (ECCV)' })))
      .toBe('European Conference on Computer Vision (ECCV), 2024');
    expect(cvVenueLine(pub('j', 'journal', 2024, { journal: 'Journal of Endodontics', volume: '50', issue: '2', pages: '144--153.e2' })))
      .toBe('Journal of Endodontics 50(2):144–153.e2, 2024');
  });

  it('does not repeat a year the venue already names', () => {
    expect(cvVenueLine(pub('w', 'workshop', 2024, { conference: 'ECCV 2024 Workshop on Emergent Visual Abilities (EVAL-FoMo)' })))
      .toBe('ECCV 2024 Workshop on Emergent Visual Abilities (EVAL-FoMo)');
  });

  it('falls back to the year alone', () => {
    expect(cvVenueLine(pub('x', 'preprint', 2026))).toBe('2026');
  });
});
