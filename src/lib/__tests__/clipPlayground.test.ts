import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { validateClipPlayground } from '@/lib/clipPlayground';

const publicDir = fileURLToPath(new URL('./fixtures/public', import.meta.url));
const FILE = 'demo/clip-playground.json';
const features = (length: number) => Array.from({ length }, (_, index) => (index - 3) / 3);

function pair(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    image: '/demo/clip/pair.webp',
    caption: `a ${id}`,
    colour: '#cc2a2a',
    imageFeatures: features(7),
    textFeatures: features(7),
    ...overrides,
  };
}

function data(overrides: Record<string, unknown> = {}) {
  return {
    model: 'ViT-L-14',
    pretrained: 'openai',
    created: '2026-12-01',
    env: { torch: '2.15.0' },
    featureDim: 7,
    pairs: [pair('red-cube'), pair('blue-sphere')],
    note: 'A toy version of CLIP training.',
    ...overrides,
  };
}

const validate = (value: unknown) => validateClipPlayground(value, FILE, publicDir);

describe('validateClipPlayground', () => {
  it('accepts a valid file', () => expect(validate(data())).toEqual(data()));

  it('needs at least two pairs', () => expect(() => validate(data({ pairs: [pair('a')] }))).toThrow(/at least 2/));

  it('allows at most twelve pairs', () => {
    const pairs = Array.from({ length: 13 }, (_, index) => pair(`p${index}`));
    expect(() => validate(data({ pairs }))).toThrow(/at most 12/);
  });

  it('rejects features of the wrong length', () => {
    expect(() => validate(data({ pairs: [pair('a', { imageFeatures: features(6) }), pair('b')] })))
      .toThrow(/^content\/demo\/clip-playground\.json: pairs\[0\]\.imageFeatures/);
  });

  it('rejects non-numeric features', () => {
    expect(() => validate(data({ pairs: [pair('a'), pair('b', { textFeatures: [...features(6), 'x'] })] })))
      .toThrow(/finite number/);
  });

  it('requires the image to exist', () => {
    expect(() => validate(data({ pairs: [pair('a', { image: '/demo/clip/missing.webp' }), pair('b')] }))).toThrow(/not found/);
  });

  it('requires a #rrggbb colour', () => {
    expect(() => validate(data({ pairs: [pair('a', { colour: 'red' }), pair('b')] }))).toThrow(/colour/);
  });

  it('requires a hand-written note', () => expect(() => validate(data({ note: '' }))).toThrow(/note/));
});
