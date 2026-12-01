import fs from 'fs';
import path from 'path';
import type { ClipSkyData, SkyCredit, SkyPair, Vec3 } from './skyTypes';
import { asArray, asTable, fail, requiredText } from './validateContent';

const MIN_PAIRS = 8;
const MAX_PAIRS = 64;
const UNIT_TOLERANCE = 1e-3;

function unitVector(value: unknown, file: string, at: string): Vec3 {
  if (!Array.isArray(value) || value.length !== 3 || !value.every((x) => typeof x === 'number' && Number.isFinite(x))) {
    fail(file, at, 'must be a list of 3 finite numbers');
  }
  const [x, y, z] = value as number[];
  const length = Math.hypot(x, y, z);
  if (Math.abs(length - 1) > UNIT_TOLERANCE) {
    fail(file, at, `must lie on the unit sphere (length ${length.toFixed(4)})`);
  }
  return [x, y, z];
}

function validateCredit(value: unknown, file: string, at: string): SkyCredit {
  const table = asTable(value, file, at);
  const author = requiredText(table, 'author', file, at);
  const url = table.url;
  if (url === undefined) {
    return { author };
  }
  if (typeof url !== 'string' || !/^https:\/\/\S+$/.test(url)) {
    fail(file, `${at}.url`, `must be an https:// link, got "${String(url)}"`);
  }
  return { author, url };
}

function validatePair(raw: unknown, file: string, at: string, publicDir: string): SkyPair {
  const pair = asTable(raw, file, at);
  const photo = requiredText(pair, 'photo', file, at);
  if (!photo.startsWith('/sky/')) {
    fail(file, `${at}.photo`, `must be a file in /sky/, got "${photo}"`);
  }
  if (!fs.existsSync(path.join(publicDir, photo))) {
    fail(file, `${at}.photo`, `"${photo}" not found in public/`);
  }
  return {
    id: requiredText(pair, 'id', file, at),
    caption: requiredText(pair, 'caption', file, at),
    photo,
    credit: validateCredit(pair.credit, file, `${at}.credit`),
    image: unitVector(pair.image, file, `${at}.image`),
    text: unitVector(pair.text, file, `${at}.text`),
  };
}

/** Validates the sky data; the build fails with the file and the offending field named. */
export function validateClipSky(
  data: unknown,
  file: string,
  publicDir: string = path.join(process.cwd(), 'public'),
): ClipSkyData {
  const root = asTable(data, file, '(file)');
  const note = root.note;
  if (typeof note !== 'string' || !note.trim()) {
    fail(file, 'note', 'is empty: write the copy by hand after generating the data');
  }

  const rawPairs = asArray(root.pairs, file, 'pairs');
  if (rawPairs.length < MIN_PAIRS || rawPairs.length > MAX_PAIRS) {
    fail(file, 'pairs', `needs ${MIN_PAIRS} to ${MAX_PAIRS} pairs, got ${rawPairs.length}`);
  }
  const pairs = rawPairs.map((raw, index) => validatePair(raw, file, `pairs[${index}]`, publicDir));
  const seen = new Set<string>();
  pairs.forEach((pair, index) => {
    if (seen.has(pair.id)) {
      fail(file, `pairs[${index}].id`, `duplicate id "${pair.id}"`);
    }
    seen.add(pair.id);
  });

  const env = asTable(root.env, file, 'env');
  return {
    model: requiredText(root, 'model', file, '(file)'),
    pretrained: requiredText(root, 'pretrained', file, '(file)'),
    created: requiredText(root, 'created', file, '(file)'),
    env: Object.fromEntries(Object.entries(env).map(([key, value]) => [key, String(value)])),
    method: requiredText(root, 'method', file, '(file)'),
    pairs,
    note,
  };
}

/** The credits' heading: "Photos from Unsplash" only when every photo links there (own photos have no link). */
export function creditsLabel(credits: SkyCredit[]): string {
  const onUnsplash = ({ url }: SkyCredit) => {
    if (!url) return false;
    try {
      return /(^|\.)unsplash\.com$/.test(new URL(url).hostname);
    } catch (error) {
      if (error instanceof TypeError) return false; // not a parsable URL
      throw error;
    }
  };
  return credits.length > 0 && credits.every(onUnsplash) ? 'Photos from Unsplash' : 'Photo credits';
}

/** "ViT-L-14-quickgelu" + "openai" → "OpenAI CLIP ViT-L/14"; other weights are named in brackets. */
export function modelLabel({ model, pretrained }: Pick<ClipSkyData, 'model' | 'pretrained'>): string {
  const name = model.replace(/-quickgelu$/, '').replace(/-(\d+)$/, '/$1');
  return pretrained === 'openai' ? `OpenAI CLIP ${name}` : `CLIP ${name} (${pretrained})`;
}
