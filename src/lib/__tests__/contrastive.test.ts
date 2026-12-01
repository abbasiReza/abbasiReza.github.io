import { describe, it, expect } from 'vitest';
import {
  createAdam,
  createRng,
  forward,
  initHeads,
  lossAndGradients,
  trainStep,
  type Heads,
  type Matrix,
} from '@/lib/contrastive';

function randomMatrix(rows: number, cols: number, seed: number): Matrix {
  const rng = createRng(seed);
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => rng() * 2 - 1));
}

describe('createRng', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = createRng(1);
    const b = createRng(1);
    const c = createRng(2);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const value of first) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('forward', () => {
  it('returns unit embeddings and their cosine similarities', () => {
    const out = forward(initHeads(3, 7), { image: randomMatrix(4, 3, 11), text: randomMatrix(4, 3, 12) }, 0.1);
    for (const embedding of [...out.imageEmbeddings, ...out.textEmbeddings]) {
      expect(Math.hypot(...embedding)).toBeCloseTo(1, 6);
    }
    const [z, w] = [out.imageEmbeddings[1], out.textEmbeddings[2]];
    expect(out.similarity[1][2]).toBeCloseTo(z[0] * w[0] + z[1] * w[1], 10);
  });

  it('gives log N when every similarity is equal', () => {
    const rows = Array.from({ length: 4 }, () => [0.3, -0.2, 0.5]);
    expect(forward(initHeads(3, 5), { image: rows, text: rows }, 0.1).loss).toBeCloseTo(Math.log(4), 6);
  });

  it('is near zero for aligned, orthogonal pairs', () => {
    const identity: Matrix = [
      [1, 0],
      [0, 1],
    ];
    const heads: Heads = { image: identity, text: identity };
    const { loss } = forward(heads, { image: identity, text: identity }, 0.1);
    expect(loss).toBeGreaterThan(0);
    expect(loss).toBeLessThan(1e-4);
  });
});

describe('lossAndGradients', () => {
  it('matches finite differences', () => {
    const heads = initHeads(3, 21);
    const batch = { image: randomMatrix(4, 3, 22), text: randomMatrix(4, 3, 23) };
    const { loss, gradients } = lossAndGradients(heads, batch, 0.2);
    expect(loss).toBeCloseTo(forward(heads, batch, 0.2).loss, 12);
    expect(Math.max(...[...gradients.image.flat(), ...gradients.text.flat()].map(Math.abs))).toBeGreaterThan(1e-3);
    const eps = 1e-5;
    for (const key of ['image', 'text'] as const) {
      heads[key].forEach((row, r) =>
        row.forEach((_, c) => {
          const plus = structuredClone(heads);
          const minus = structuredClone(heads);
          plus[key][r][c] += eps;
          minus[key][r][c] -= eps;
          const numeric = (forward(plus, batch, 0.2).loss - forward(minus, batch, 0.2).loss) / (2 * eps);
          expect(Math.abs(gradients[key][r][c] - numeric)).toBeLessThan(1e-6);
        }),
      );
    }
  });

  it('stays finite at extreme temperatures', () => {
    const heads = initHeads(7, 3);
    const batch = { image: randomMatrix(8, 7, 31), text: randomMatrix(8, 7, 32) };
    for (const temperature of [0.02, 1.0]) {
      const { loss, gradients } = lossAndGradients(heads, batch, temperature);
      expect(Number.isFinite(loss)).toBe(true);
      expect(loss).toBeGreaterThan(0);
      for (const matrix of [gradients.image, gradients.text]) {
        for (const value of matrix.flat()) expect(Number.isFinite(value)).toBe(true);
      }
    }
  });
});

describe('trainStep', () => {
  it('lowers the loss and lights up the diagonal', () => {
    const batch = { image: randomMatrix(8, 7, 41), text: randomMatrix(8, 7, 42) };
    let heads = initHeads(7, 1);
    let state = createAdam(heads);
    const initial = forward(heads, batch, 0.07).loss;
    for (let step = 0; step < 300; step += 1) ({ heads, state } = trainStep(heads, state, batch, 0.07));
    const final = forward(heads, batch, 0.07);
    expect(final.loss).toBeLessThan(0.25 * initial);
    let diagonal = 0;
    let offDiagonal = 0;
    final.similarity.forEach((row, i) => row.forEach((value, j) => (i === j ? (diagonal += value) : (offDiagonal += value))));
    expect(diagonal / 8).toBeGreaterThan(offDiagonal / 56 + 0.5);
  });

  it('does not mutate its inputs', () => {
    const heads = initHeads(7, 2);
    const state = createAdam(heads);
    const batch = { image: randomMatrix(8, 7, 51), text: randomMatrix(8, 7, 52) };
    const before = structuredClone({ heads, state, batch });
    trainStep(heads, state, batch, 0.07);
    expect({ heads, state, batch }).toEqual(before);
  });
});
