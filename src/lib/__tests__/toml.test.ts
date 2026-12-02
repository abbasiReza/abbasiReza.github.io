import { describe, it, expect } from 'vitest';
import { parseToml } from '@/lib/toml';

// smol-toml >= 1.8.1 builds tables with a null prototype; React refuses to pass
// such objects from Server to Client Components, which broke the static export.
describe('parseToml', () => {
  const doc = [
    '[site]',
    'title = "Reza Abbasi"',
    '',
    '[[navigation]]',
    'title = "About"',
    'href = "/"',
    '',
    '[[navigation]]',
    'title = "CV"',
    'href = "/cv"',
    '',
    '[i18n.labels]',
    'en = "English"',
  ].join('\n');

  it('returns plain objects at every level', () => {
    const value = parseToml<{
      site: object;
      navigation: object[];
      i18n: { labels: object };
    }>(doc);
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(value.site)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(value.navigation[1])).toBe(Object.prototype);
    expect(Object.getPrototypeOf(value.i18n.labels)).toBe(Object.prototype);
  });

  it('keeps the parsed values', () => {
    expect(parseToml(doc)).toEqual({
      site: { title: 'Reza Abbasi' },
      navigation: [
        { title: 'About', href: '/' },
        { title: 'CV', href: '/cv' },
      ],
      i18n: { labels: { en: 'English' } },
    });
  });
});
