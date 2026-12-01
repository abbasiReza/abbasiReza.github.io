/**
 * CLIP's contrastive objective at toy scale, for the homepage playground.
 *
 * Two linear heads (image, text) map frozen features into a shared 2-D space; embeddings are
 * L2-normalised, logits are cosine similarities divided by a temperature τ, and the loss is the
 * symmetric cross-entropy with matched pairs on the diagonal, exactly as in CLIP
 * (Radford et al., 2021). Everything here is pure: inputs are never mutated.
 */

/** Row-major matrix: `matrix[row][column]`. */
export type Matrix = number[][];

/** One `featureDim × 2` projection per modality. */
export interface Heads {
  image: Matrix;
  text: Matrix;
}

/** `N × featureDim` features; row i of `image` pairs with row i of `text`. */
export interface Batch {
  image: Matrix;
  text: Matrix;
}

export interface ForwardResult {
  imageEmbeddings: Matrix;
  textEmbeddings: Matrix;
  /** Cosine similarity, `similarity[image][text]`. */
  similarity: Matrix;
  loss: number;
}

export interface AdamState {
  m: Heads;
  v: Heads;
  t: number;
}

const BETA1 = 0.9;
const BETA2 = 0.999;
const ADAM_EPSILON = 1e-8;
const MIN_NORM = 1e-12;

/** mulberry32: a small, fast, seedable PRNG with values in [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** Random heads with N(0, scale²) entries, reproducible from `seed`. */
export function initHeads(featureDim: number, seed: number, scale = 0.5): Heads {
  const rng = createRng(seed);
  const head = (): Matrix => Array.from({ length: featureDim }, () => [gaussian(rng) * scale, gaussian(rng) * scale]);
  return { image: head(), text: head() };
}

interface Encoded {
  unit: Matrix;
  norms: number[];
}

/** e = Wᵀx for every row, then z = e / ‖e‖. */
function encode(head: Matrix, features: Matrix): Encoded {
  const unit: Matrix = [];
  const norms: number[] = [];
  for (const x of features) {
    let a = 0;
    let b = 0;
    for (let d = 0; d < x.length; d += 1) {
      a += head[d][0] * x[d];
      b += head[d][1] * x[d];
    }
    const norm = Math.max(Math.hypot(a, b), MIN_NORM);
    norms.push(norm);
    unit.push([a / norm, b / norm]);
  }
  return { unit, norms };
}

function cosineMatrix(images: Matrix, texts: Matrix): Matrix {
  return images.map((z) => texts.map((w) => z[0] * w[0] + z[1] * w[1]));
}

/** Softmax of each row of `logits`, with the row maximum subtracted for stability. */
function softmaxRows(logits: Matrix): Matrix {
  return logits.map((row) => {
    const max = Math.max(...row);
    const exps = row.map((value) => Math.exp(value - max));
    const total = exps.reduce((sum, value) => sum + value, 0);
    return exps.map((value) => value / total);
  });
}

function transpose(matrix: Matrix): Matrix {
  return matrix[0].map((_, column) => matrix.map((row) => row[column]));
}

function logSumExp(values: number[]): number {
  const max = Math.max(...values);
  return max + Math.log(values.reduce((sum, value) => sum + Math.exp(value - max), 0));
}

/** Mean of the image→text and text→image cross-entropies with matched pairs on the diagonal. */
function symmetricLoss(logits: Matrix): number {
  const n = logits.length;
  const columns = transpose(logits);
  let rows = 0;
  let cols = 0;
  for (let i = 0; i < n; i += 1) {
    rows += logSumExp(logits[i]) - logits[i][i];
    cols += logSumExp(columns[i]) - columns[i][i];
  }
  return (rows / n + cols / n) / 2;
}

export function forward(heads: Heads, batch: Batch, temperature: number): ForwardResult {
  const image = encode(heads.image, batch.image);
  const text = encode(heads.text, batch.text);
  const similarity = cosineMatrix(image.unit, text.unit);
  const logits = similarity.map((row) => row.map((value) => value / temperature));
  return {
    imageEmbeddings: image.unit,
    textEmbeddings: text.unit,
    similarity,
    loss: symmetricLoss(logits),
  };
}

/** Back-propagates dL/dz through z = e/‖e‖ and e = Wᵀx into dL/dW (featureDim × 2). */
function headGradient(features: Matrix, encoded: Encoded, dUnit: Matrix): Matrix {
  const gradient: Matrix = features[0].map(() => [0, 0]);
  features.forEach((x, i) => {
    const [z0, z1] = encoded.unit[i];
    const [g0, g1] = dUnit[i];
    const radial = z0 * g0 + z1 * g1;
    const de0 = (g0 - z0 * radial) / encoded.norms[i];
    const de1 = (g1 - z1 * radial) / encoded.norms[i];
    for (let d = 0; d < x.length; d += 1) {
      gradient[d][0] += x[d] * de0;
      gradient[d][1] += x[d] * de1;
    }
  });
  return gradient;
}

/** The symmetric contrastive loss and its exact gradient with respect to both heads. */
export function lossAndGradients(heads: Heads, batch: Batch, temperature: number): { loss: number; gradients: Heads } {
  const image = encode(heads.image, batch.image);
  const text = encode(heads.text, batch.text);
  const similarity = cosineMatrix(image.unit, text.unit);
  const logits = similarity.map((row) => row.map((value) => value / temperature));
  const n = logits.length;

  // dL/dlogit[i][j] = ((P − I) + (Q − I)) / 2N, P = row softmax, Q = column softmax.
  const rowSoftmax = softmaxRows(logits);
  const columnSoftmax = transpose(softmaxRows(transpose(logits)));
  const dSimilarity = logits.map((row, i) =>
    row.map((_, j) => {
      const target = i === j ? 1 : 0;
      return (rowSoftmax[i][j] - target + (columnSoftmax[i][j] - target)) / (2 * n) / temperature;
    }),
  );

  const dImageUnit = image.unit.map((_, i) =>
    text.unit.reduce<[number, number]>(
      (acc, w, j) => [acc[0] + dSimilarity[i][j] * w[0], acc[1] + dSimilarity[i][j] * w[1]],
      [0, 0],
    ),
  );
  const dTextUnit = text.unit.map((_, j) =>
    image.unit.reduce<[number, number]>(
      (acc, z, i) => [acc[0] + dSimilarity[i][j] * z[0], acc[1] + dSimilarity[i][j] * z[1]],
      [0, 0],
    ),
  );

  return {
    loss: symmetricLoss(logits),
    gradients: {
      image: headGradient(batch.image, image, dImageUnit),
      text: headGradient(batch.text, text, dTextUnit),
    },
  };
}

function zerosLike(matrix: Matrix): Matrix {
  return matrix.map((row) => row.map(() => 0));
}

export function createAdam(heads: Heads): AdamState {
  return {
    m: { image: zerosLike(heads.image), text: zerosLike(heads.text) },
    v: { image: zerosLike(heads.image), text: zerosLike(heads.text) },
    t: 0,
  };
}

/** One Adam step on both heads. Returns new heads and state, plus the loss before the update. */
export function trainStep(
  heads: Heads,
  state: AdamState,
  batch: Batch,
  temperature: number,
  learningRate = 0.05,
): { heads: Heads; state: AdamState; loss: number } {
  const { loss, gradients } = lossAndGradients(heads, batch, temperature);
  const t = state.t + 1;
  const correction1 = 1 - BETA1 ** t;
  const correction2 = 1 - BETA2 ** t;

  const update = (key: keyof Heads) => {
    const m = state.m[key].map((row, r) => row.map((value, c) => BETA1 * value + (1 - BETA1) * gradients[key][r][c]));
    const v = state.v[key].map((row, r) =>
      row.map((value, c) => BETA2 * value + (1 - BETA2) * gradients[key][r][c] ** 2),
    );
    const weights = heads[key].map((row, r) =>
      row.map((value, c) => {
        const mHat = m[r][c] / correction1;
        const vHat = v[r][c] / correction2;
        return value - (learningRate * mHat) / (Math.sqrt(vHat) + ADAM_EPSILON);
      }),
    );
    return { m, v, weights };
  };

  const image = update('image');
  const text = update('text');
  return {
    heads: { image: image.weights, text: text.weights },
    state: { m: { image: image.m, text: text.m }, v: { image: image.v, text: text.v }, t },
    loss,
  };
}
