import { describe, it, expect } from 'vitest';
import type { Publication } from '@/types/publication';
import {
  firstAuthorFirst,
  groupByYear,
  hasEqualContribution,
  isFirstAuthor,
  paperLinks,
  venueFull,
  venueShort,
} from '@/lib/publicationFormat';

function pub(overrides: Partial<Publication>): Publication {
  return {
    id: 'k',
    title: 'T',
    authors: [{ name: 'Reza Abbasi' }],
    year: 2024,
    type: 'journal',
    status: 'published',
    tags: [],
    researchArea: 'machine-learning',
    ...overrides,
  };
}

describe('venueShort', () => {
  it('joins abbr and year', () => expect(venueShort(pub({ abbr: 'CVPR', year: 2025 }))).toBe('CVPR 2025'));
  it('falls back to the venue name, then to the year alone', () => {
    expect(venueShort(pub({ journal: 'Journal of Endodontics', year: 2024 }))).toBe('Journal of Endodontics 2024');
    expect(venueShort(pub({ conference: 'European Conference on Artificial Intelligence', year: 2024 }))).toBe(
      'European Conference on Artificial Intelligence 2024',
    );
    expect(venueShort(pub({ year: 2024 }))).toBe('2024');
  });
});

describe('venueFull', () => {
  it('adds volume, issue and pages with an en dash', () => {
    expect(venueFull(pub({ journal: 'Journal of Endodontics', volume: '50', issue: '2', pages: '144--153.e2' })))
      .toBe('Journal of Endodontics 50(2):144–153.e2');
  });
  it('uses the conference name when there is no journal', () => {
    expect(venueFull(pub({ conference: 'CVPR' }))).toBe('CVPR');
  });
});

describe('paperLinks', () => {
  it('lists links in a fixed order and omits missing ones', () => {
    expect(paperLinks(pub({ code: 'c', arxivId: '2401.00001', pdfUrl: 'a' })).map((link) => link.label))
      .toEqual(['Paper', 'arXiv', 'Code']);
  });
  it('builds the arXiv URL from the id', () => {
    expect(paperLinks(pub({ arxivId: '2401.00001' }))).toEqual([{ label: 'arXiv', href: 'https://arxiv.org/abs/2401.00001' }]);
  });
  it('falls back to the DOI for the paper link', () => {
    expect(paperLinks(pub({ doi: '10.1/x' }))).toEqual([{ label: 'Paper', href: 'https://doi.org/10.1/x' }]);
  });
  it('prefers the PDF over the url field', () => {
    expect(paperLinks(pub({ pdfUrl: 'a', url: 'b' }))).toEqual([{ label: 'Paper', href: 'a' }]);
  });
  it('drops a link whose href repeats an earlier one', () => {
    expect(paperLinks(pub({ pdfUrl: 'https://arxiv.org/abs/2401.00001', arxivId: '2401.00001' })))
      .toEqual([{ label: 'Paper', href: 'https://arxiv.org/abs/2401.00001' }]);
  });
});

describe('hasEqualContribution', () => {
  it('is true when any author is marked', () => {
    expect(hasEqualContribution([pub({}), pub({ authors: [{ name: 'A', isEqualContribution: true }] })])).toBe(true);
  });
  it('is false otherwise', () => expect(hasEqualContribution([pub({})])).toBe(false));
});

describe('groupByYear', () => {
  it('groups newest year first, keeping order within a year', () => {
    const groups = groupByYear([pub({ id: 'a', year: 2023 }), pub({ id: 'b', year: 2025 }), pub({ id: 'c', year: 2025 })]);
    expect(groups.map((group) => group.year)).toEqual([2025, 2023]);
    expect(groups[0].items.map((item) => item.id)).toEqual(['b', 'c']);
  });
});

describe('isFirstAuthor', () => {
  const me = { name: 'Reza Abbasi', isHighlighted: true };

  it('is true when the site owner is listed first', () => {
    expect(isFirstAuthor(pub({ authors: [me, { name: 'B' }] }))).toBe(true);
  });

  it('is true for shared first authorship: the owner and everyone before them marked equal', () => {
    expect(isFirstAuthor(pub({ authors: [{ name: 'A', isEqualContribution: true }, { ...me, isEqualContribution: true }, { name: 'C' }] }))).toBe(true);
  });

  it('is false for a later author, even after equal first authors', () => {
    expect(isFirstAuthor(pub({ authors: [{ name: 'A', isEqualContribution: true }, { name: 'B', isEqualContribution: true }, me] }))).toBe(false);
    expect(isFirstAuthor(pub({ authors: [{ name: 'A' }, me] }))).toBe(false);
    expect(isFirstAuthor(pub({ authors: [{ name: 'A' }] }))).toBe(false);
  });
});

describe('firstAuthorFirst', () => {
  it("puts the owner's first-author papers first, each group newest first, leaving the input as it was", () => {
    const me = { name: 'Reza Abbasi', isHighlighted: true };
    const other = { name: 'A' };
    const input = [
      pub({ id: 'cvpr25', year: 2025, authors: [me, other] }),
      pub({ id: 'tmlr25', year: 2025, authors: [other, me] }),
      pub({ id: 'ecai24', year: 2024, authors: [other, me] }),
      pub({ id: 'eccv24', year: 2024, authors: [me, other] }),
    ];
    expect(firstAuthorFirst(input).map((item) => item.id)).toEqual(['cvpr25', 'eccv24', 'tmlr25', 'ecai24']);
    expect(input.map((item) => item.id)).toEqual(['cvpr25', 'tmlr25', 'ecai24', 'eccv24']);
  });
});
