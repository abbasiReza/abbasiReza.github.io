import fs from 'fs';
import path from 'path';
import { asArray, asTable, fail, requiredText } from './validateContent';

/** One image–caption pair with frozen CLIP features (each modality reduced to `featureDim`). */
export interface PlaygroundPair {
  id: string;
  /** Path under public/, e.g. /demo/clip/red-cube.webp. */
  image: string;
  caption: string;
  /** The object's colour as #rrggbb, used for its markers. */
  colour: string;
  imageFeatures: number[];
  textFeatures: number[];
}

/** content/demo/clip-playground.json, written by scripts/clip-playground/make_data.py (note by hand). */
export interface ClipPlaygroundData {
  model: string;
  pretrained: string;
  created: string;
  env: Record<string, string>;
  featureDim: number;
  pairs: PlaygroundPair[];
  note: string;
}

const MIN_PAIRS = 2;
const MAX_PAIRS = 12;

function features(value: unknown, dim: number, file: string, at: string): number[] {
  const list = asArray(value, file, at);
  if (list.length !== dim) {
    fail(file, at, `has ${list.length} values, expected featureDim = ${dim}`);
  }
  list.forEach((item, index) => {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      fail(file, `${at}[${index}]`, 'must be a finite number');
    }
  });
  return list as number[];
}

function validatePair(raw: unknown, dim: number, file: string, at: string, publicDir: string): PlaygroundPair {
  const pair = asTable(raw, file, at);
  const image = requiredText(pair, 'image', file, at);
  if (!image.startsWith('/demo/')) {
    fail(file, `${at}.image`, `must be a file in /demo/, got "${image}"`);
  }
  if (!fs.existsSync(path.join(publicDir, image))) {
    fail(file, `${at}.image`, `"${image}" not found in public/`);
  }
  const colour = requiredText(pair, 'colour', file, at);
  if (!/^#[0-9a-f]{6}$/i.test(colour)) {
    fail(file, `${at}.colour`, `must look like #rrggbb, got "${colour}"`);
  }
  return {
    id: requiredText(pair, 'id', file, at),
    image,
    caption: requiredText(pair, 'caption', file, at),
    colour,
    imageFeatures: features(pair.imageFeatures, dim, file, `${at}.imageFeatures`),
    textFeatures: features(pair.textFeatures, dim, file, `${at}.textFeatures`),
  };
}

/** Validates the playground data; the build fails with the file and the offending field named. */
export function validateClipPlayground(
  data: unknown,
  file: string,
  publicDir: string = path.join(process.cwd(), 'public'),
): ClipPlaygroundData {
  const root = asTable(data, file, '(file)');
  const note = root.note;
  if (typeof note !== 'string' || !note.trim()) {
    fail(file, 'note', 'is empty: write the copy by hand after generating the data');
  }

  const dim = root.featureDim;
  if (typeof dim !== 'number' || !Number.isInteger(dim) || dim < 2 || dim > 64) {
    fail(file, 'featureDim', 'must be an integer between 2 and 64');
  }

  const rawPairs = asArray(root.pairs, file, 'pairs');
  if (rawPairs.length < MIN_PAIRS) {
    fail(file, 'pairs', `needs at least ${MIN_PAIRS} pairs, got ${rawPairs.length}`);
  }
  if (rawPairs.length > MAX_PAIRS) {
    fail(file, 'pairs', `allows at most ${MAX_PAIRS} pairs, got ${rawPairs.length}`);
  }

  const env = asTable(root.env, file, 'env');
  return {
    model: requiredText(root, 'model', file, '(file)'),
    pretrained: requiredText(root, 'pretrained', file, '(file)'),
    created: requiredText(root, 'created', file, '(file)'),
    env: Object.fromEntries(Object.entries(env).map(([key, value]) => [key, String(value)])),
    featureDim: dim,
    pairs: rawPairs.map((pair, index) => validatePair(pair, dim, file, `pairs[${index}]`, publicDir)),
    note,
  };
}
