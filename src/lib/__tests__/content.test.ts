import { describe, it, expect } from 'vitest';
import { ContentError, parseTomlOrThrow } from '@/lib/content';
import { validateCardPage, validateHero, validateNews, validatePublicationOrder, validateTimeline } from '@/lib/validateContent';

describe('parseTomlOrThrow', () => {
  const broken = '[[news]]\ndate = "2026-09\n';

  it('names the file and line of a syntax error', () => {
    expect(() => parseTomlOrThrow(broken, 'news.toml')).toThrow(ContentError);
    expect(() => parseTomlOrThrow(broken, 'news.toml')).toThrow(/^content\/news\.toml \(line 2/);
  });

  it('returns the parsed data for valid TOML', () => {
    expect(parseTomlOrThrow('[[news]]\ndate = "2026-09"\ncontent = "x"', 'news.toml'))
      .toEqual({ news: [{ date: '2026-09', content: 'x' }] });
  });
});

describe('validateNews', () => {
  it('rejects a date that is not YYYY-MM or YYYY', () => {
    expect(() => validateNews({ news: [{ date: 'Sept 2026', content: 'x' }] }, 'news.toml'))
      .toThrow(/^content\/news\.toml: news\[0\]\.date/);
  });

  it('rejects empty content', () => {
    expect(() => validateNews({ news: [{ date: '2026-09', content: ' ' }] }, 'news.toml'))
      .toThrow(/news\[0\]\.content/);
  });

  it('accepts YYYY-MM and YYYY dates', () => {
    expect(validateNews({ news: [{ date: '2026-09', content: 'a' }, { date: '2024', content: 'b' }] }, 'news.toml'))
      .toEqual([{ date: '2026-09', content: 'a' }, { date: '2024', content: 'b' }]);
  });
});

describe('validateCardPage', () => {
  it('requires a title on every item', () => {
    expect(() => validateCardPage({ title: 'Projects', items: [{ title: 'A' }, { subtitle: 'x' }] }, 'projects.toml'))
      .toThrow(/items\[1\]\.title/);
  });

  it('rejects links that are neither absolute URLs nor site paths', () => {
    expect(() => validateCardPage({ title: 'Projects', items: [{ title: 'A', link: 'github.com/x' }] }, 'projects.toml'))
      .toThrow(/items\[0\]\.link/);
  });

  it('returns a valid card page', () => {
    const page = validateCardPage(
      { type: 'card', title: 'Projects', items: [{ title: 'A', link: 'https://github.com/x', tags: ['CLIP'] }] },
      'projects.toml',
    );
    expect(page.title).toBe('Projects');
    expect(page.items).toEqual([{ title: 'A', link: 'https://github.com/x', tags: ['CLIP'] }]);
  });
});

describe('validateTimeline', () => {
  it('returns the items', () => {
    expect(validateTimeline({ items: [{ period: '2026–', title: 'PhD', place: 'EPFL' }] }, 'timeline.toml'))
      .toEqual([{ period: '2026–', title: 'PhD', place: 'EPFL' }]);
  });

  it('requires a place', () => {
    expect(() => validateTimeline({ items: [{ period: '2026–', title: 'PhD' }] }, 'timeline.toml'))
      .toThrow(/items\[0\]\.place/);
  });
});

describe('validateHero', () => {
  const hero = { tagline: 'T', role: 'R', bio: 'bio.md' };

  it('requires the bio file', () => {
    expect(() => validateHero({ hero: { ...hero, bio: undefined } }, 'about.toml')).toThrow(/hero\.bio/);
  });

  it('requires the tagline', () => {
    expect(() => validateHero({ hero: { ...hero, tagline: undefined } }, 'about.toml')).toThrow(/hero\.tagline/);
  });

  it('returns tagline, role and bio', () => {
    expect(validateHero({ hero }, 'about.toml')).toEqual(hero);
  });
});

describe('validatePublicationOrder', () => {
  it('defaults to "date" and accepts "first-author"', () => {
    expect(validatePublicationOrder({ id: 'selected' }, 'about.toml')).toBe('date');
    expect(validatePublicationOrder({ id: 'selected', order: 'date' }, 'about.toml')).toBe('date');
    expect(validatePublicationOrder({ id: 'selected', order: 'first-author' }, 'about.toml')).toBe('first-author');
  });

  it('names the section and the allowed values for anything else', () => {
    expect(() => validatePublicationOrder({ id: 'selected', order: 'first_author' }, 'about.toml')).toThrow(ContentError);
    expect(() => validatePublicationOrder({ id: 'selected', order: 'first_author' }, 'about.toml')).toThrow(
      /^content\/about\.toml: section "selected": order: must be "date" or "first-author" \(got "first_author"\)/,
    );
  });
});
