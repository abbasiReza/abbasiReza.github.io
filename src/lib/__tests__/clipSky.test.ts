import path from 'path';
import { describe, expect, it } from 'vitest';
import { creditsLabel, modelLabel, validateClipSky } from '@/lib/clipSky';
import { requireJsonContent } from '@/lib/content';

const F = 'demo/clip-sky.json';
const PUB = path.join(__dirname, 'fixtures', 'public');

/** A point on the unit circle in the x–y plane, so every fixture vector is on the unit sphere. */
function unit(turn: number): [number, number, number] {
  const angle = (turn / 8) * 2 * Math.PI;
  return [Math.cos(angle), Math.sin(angle), 0];
}

function pair(i: number) {
  return {
    id: `p${i}`,
    caption: `caption ${i}`,
    photo: '/sky/test.webp',
    credit: { author: `Author ${i}`, url: 'https://unsplash.com/photos/abc' },
    image: unit(i),
    text: unit(i + 0.5),
  };
}

function valid(count = 8) {
  return {
    model: 'ViT-L-14-quickgelu',
    pretrained: 'openai',
    created: '2026-12-01',
    env: { python: '3.13', seed: 0 },
    method: 'each modality centred; joint PCA to 3-D; normalised onto the unit sphere',
    pairs: Array.from({ length: count }, (_, i) => pair(i)),
    note: 'Each star is a photo or a caption.',
  };
}

function withPair(change: Record<string, unknown>) {
  const data = valid();
  data.pairs[0] = { ...data.pairs[0], ...change } as ReturnType<typeof pair>;
  return data;
}

describe('validateClipSky', () => {
  it('accepts a valid file and returns typed pairs', () => {
    const sky = validateClipSky(valid(), F, PUB);
    expect(sky.pairs).toHaveLength(8);
    expect(sky.pairs[0].credit).toEqual({ author: 'Author 0', url: 'https://unsplash.com/photos/abc' });
    expect(sky.env.seed).toBe('0');
  });

  it('rejects an empty note', () => {
    expect(() => validateClipSky({ ...valid(), note: ' ' }, F, PUB)).toThrow(/note/);
  });

  it('rejects fewer than 8 or more than 64 pairs', () => {
    expect(() => validateClipSky(valid(7), F, PUB)).toThrow(/pairs/);
    expect(() => validateClipSky(valid(65), F, PUB)).toThrow(/pairs/);
  });

  it('rejects a vector that is not 3 finite numbers', () => {
    expect(() => validateClipSky(withPair({ image: [1, 0] }), F, PUB)).toThrow(/pairs\[0\]\.image/);
    expect(() => validateClipSky(withPair({ image: [Number.NaN, 0, 0] }), F, PUB)).toThrow(/pairs\[0\]\.image/);
  });

  it('rejects a vector off the unit sphere by more than 1e-3', () => {
    expect(() => validateClipSky(withPair({ text: [1.01, 0, 0] }), F, PUB)).toThrow(/pairs\[0\]\.text.*unit/);
    expect(() => validateClipSky(withPair({ text: [1.0005, 0, 0] }), F, PUB)).not.toThrow();
  });

  it('rejects a photo outside /sky/ or missing from public/', () => {
    expect(() => validateClipSky(withPair({ photo: '/demo/test.webp' }), F, PUB)).toThrow(/pairs\[0\]\.photo/);
    expect(() => validateClipSky(withPair({ photo: '/sky/missing.webp' }), F, PUB)).toThrow(/pairs\[0\]\.photo/);
  });

  it('rejects duplicate pair ids', () => {
    const data = valid();
    data.pairs[1] = { ...data.pairs[1], id: 'p0' };
    expect(() => validateClipSky(data, F, PUB)).toThrow(/duplicate/);
  });

  it('rejects a credit without an author', () => {
    expect(() => validateClipSky(withPair({ credit: { url: 'https://unsplash.com/photos/abc' } }), F, PUB)).toThrow(/credit/);
  });

  it('accepts a credit without a url but rejects a non-https url', () => {
    expect(validateClipSky(withPair({ credit: { author: 'Reza' } }), F, PUB).pairs[0].credit).toEqual({ author: 'Reza' });
    expect(() => validateClipSky(withPair({ credit: { author: 'A', url: 'http://example.com' } }), F, PUB)).toThrow(/credit\.url/);
  });
});

describe('the committed sky data', () => {
  it('passes validation, with 48 pairs from the QuickGELU model', () => {
    const sky = validateClipSky(requireJsonContent('demo/clip-sky.json'), 'demo/clip-sky.json');
    expect(sky.pairs).toHaveLength(48);
    expect(sky.model).toBe('ViT-L-14-quickgelu');
  });

  it('states in its note the angles the data shows: a caption to its own photo, and to the other photos', () => {
    const sky = validateClipSky(requireJsonContent(F), F);
    const own = median(sky.pairs.map((pair) => degreesBetween(pair.text, pair.image)));
    const others = median(
      sky.pairs.flatMap((pair, i) => sky.pairs.filter((_, j) => j !== i).map((other) => degreesBetween(pair.text, other.image))),
    );
    // In any order, among any other numbers: each measured angle needs a stated one within 5°.
    const stated = [...sky.note.matchAll(/about (\d+)\s*°/g)].map((match) => Number(match[1]));
    const hint = `content/${F}: note: say how far a caption typically sits from its own photo and from the other photos, e.g. "about ${Math.round(own)}°" and "about ${Math.round(others)}°" (the note says: ${stated.map((angle) => `${angle}°`).join(', ') || 'no angle'})`;
    expect(stated.some((angle) => Math.abs(angle - own) <= 5), hint).toBe(true);
    expect(stated.some((angle) => Math.abs(angle - others) <= 5), hint).toBe(true);
  });
});

function degreesBetween(a: [number, number, number], b: [number, number, number]): number {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
}

function median(values: number[]): number {
  const sorted = [...values].sort((x, y) => x - y);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

describe('creditsLabel', () => {
  it('says "Photos from Unsplash" only when every photo links to unsplash.com', () => {
    const unsplash = (id: string) => ({ author: id, url: `https://unsplash.com/photos/${id}` });
    expect(creditsLabel([unsplash('a'), unsplash('b')])).toBe('Photos from Unsplash');
    expect(creditsLabel([unsplash('a'), { author: 'Own photo' }])).toBe('Photo credits');
    expect(creditsLabel([unsplash('a'), { author: 'B', url: 'https://www.flickr.com/photos/b' }])).toBe('Photo credits');
  });
});

describe('modelLabel', () => {
  it('labels OpenAI quickgelu weights as "OpenAI CLIP ViT-L/14"', () => {
    expect(modelLabel({ model: 'ViT-L-14-quickgelu', pretrained: 'openai' })).toBe('OpenAI CLIP ViT-L/14');
    expect(modelLabel({ model: 'ViT-L-14', pretrained: 'openai' })).toBe('OpenAI CLIP ViT-L/14');
  });

  it('names other pretrained weights in brackets', () => {
    expect(modelLabel({ model: 'ViT-B-32', pretrained: 'laion2b_s34b_b79k' })).toBe('CLIP ViT-B/32 (laion2b_s34b_b79k)');
  });
});
