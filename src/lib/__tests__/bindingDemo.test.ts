import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { validateBindingDemo } from '@/lib/bindingDemo';

const publicDir = fileURLToPath(new URL('./fixtures/public', import.meta.url));

function demo(overrides: Record<string, unknown> = {}, exampleOverrides: Record<string, unknown> = {}) {
  return {
    model: 'ViT-L-14',
    pretrained: 'openai',
    created: '2026-12-01',
    env: { torch: '2.5.1', open_clip: '2.29.0' },
    summary: { scenes: 12, closeOrWrong: 5, margin: 0.1, minProb: 0.41, maxProb: 0.83 },
    note: 'Across 12 rendered scenes, one model.',
    examples: [
      {
        id: 'scene-01',
        image: '/demo/scene.webp',
        alt: 'A red cube next to a blue sphere',
        captions: [
          { text: 'a red cube and a blue sphere', correct: true, cosine: 0.31, prob: 0.55 },
          { text: 'a blue cube and a red sphere', correct: false, cosine: 0.3, prob: 0.45 },
        ],
        ...exampleOverrides,
      },
    ],
    ...overrides,
  };
}

const pair = (first: Record<string, unknown>, second: Record<string, unknown>) => [
  { text: 'a red cube and a blue sphere', correct: true, cosine: 0.31, prob: 0.55, ...first },
  { text: 'a blue cube and a red sphere', correct: false, cosine: 0.3, prob: 0.45, ...second },
];

describe('validateBindingDemo', () => {
  it('accepts a valid file', () => {
    const data = demo();
    expect(validateBindingDemo(data, 'demo/binding.json', publicDir)).toEqual(data);
  });

  it('requires exactly one correct caption per example', () => {
    expect(() => validateBindingDemo(demo({}, { captions: pair({}, { correct: true }) }), 'demo/binding.json', publicDir))
      .toThrow(/exactly one correct/);
  });

  it('requires the two probabilities to sum to 1', () => {
    expect(() => validateBindingDemo(demo({}, { captions: pair({ prob: 0.6 }, { prob: 0.6 }) }), 'demo/binding.json', publicDir))
      .toThrow(/sum/);
  });

  it('requires the image to exist under public/', () => {
    expect(() => validateBindingDemo(demo({}, { image: '/demo/missing.webp' }), 'demo/binding.json', publicDir))
      .toThrow(/not found/);
  });

  it('requires images to live in /demo/', () => {
    expect(() => validateBindingDemo(demo({}, { image: '/papers/scene.webp' }), 'demo/binding.json', publicDir))
      .toThrow(/\/demo\//);
  });

  it('requires a hand-written note', () => {
    expect(() => validateBindingDemo(demo({ note: '' }), 'demo/binding.json', publicDir)).toThrow(/note/);
  });
});
