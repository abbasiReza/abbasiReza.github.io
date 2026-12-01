import fs from 'fs';
import path from 'path';
import { asArray, asTable, fail, requiredText, type Table } from './validateContent';

/** One caption scored by CLIP against the example's image. */
export interface BindingCaption {
  text: string;
  correct: boolean;
  /** Cosine similarity between the image and caption embeddings. */
  cosine: number;
  /** Two-way softmax probability of this caption against the other one. */
  prob: number;
}

export interface BindingExample {
  id: string;
  /** Path under public/, e.g. /demo/scene-03.webp. */
  image: string;
  alt: string;
  captions: [BindingCaption, BindingCaption];
}

/** content/demo/binding.json, written by scripts/binding-demo/compute_scores.py (note written by hand). */
export interface BindingDemoData {
  model: string;
  pretrained: string;
  created: string;
  env: Record<string, string>;
  summary: { scenes: number; closeOrWrong: number; margin: number; minProb: number; maxProb: number };
  note: string;
  examples: BindingExample[];
}

function requiredNumber(table: Table, key: string, file: string, at: string): number {
  const value = table[key];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    fail(file, `${at}.${key}`, 'must be a number');
  }
  return value;
}

function validateCaption(raw: unknown, file: string, at: string): BindingCaption {
  const caption = asTable(raw, file, at);
  const correct = caption.correct;
  if (typeof correct !== 'boolean') {
    fail(file, `${at}.correct`, 'must be true or false');
  }
  const prob = requiredNumber(caption, 'prob', file, at);
  if (prob < 0 || prob > 1) {
    fail(file, `${at}.prob`, `must be between 0 and 1, got ${prob}`);
  }
  return {
    text: requiredText(caption, 'text', file, at),
    correct,
    cosine: requiredNumber(caption, 'cosine', file, at),
    prob,
  };
}

function validateExample(raw: unknown, file: string, at: string, publicDir: string): BindingExample {
  const example = asTable(raw, file, at);
  const image = requiredText(example, 'image', file, at);
  if (!image.startsWith('/demo/')) {
    fail(file, `${at}.image`, `must be a file in /demo/, got "${image}"`);
  }
  if (!fs.existsSync(path.join(publicDir, image))) {
    fail(file, `${at}.image`, `"${image}" not found in public/`);
  }

  const captions = asArray(example.captions, file, `${at}.captions`).map((caption, index) =>
    validateCaption(caption, file, `${at}.captions[${index}]`),
  );
  if (captions.length !== 2 || captions.filter((caption) => caption.correct).length !== 1) {
    fail(file, `${at}.captions`, 'needs two captions with exactly one correct');
  }
  const total = captions[0].prob + captions[1].prob;
  if (Math.abs(total - 1) > 0.01) {
    fail(file, `${at}.captions`, `probabilities must sum to 1, got ${total.toFixed(3)}`);
  }

  return {
    id: requiredText(example, 'id', file, at),
    image,
    alt: requiredText(example, 'alt', file, at),
    captions: [captions[0], captions[1]],
  };
}

/** Validates the demo data; the copy in `note` must be written by hand after the scores are computed. */
export function validateBindingDemo(
  data: unknown,
  file: string,
  publicDir: string = path.join(process.cwd(), 'public'),
): BindingDemoData {
  const root = asTable(data, file, '(file)');
  const note = root.note;
  if (typeof note !== 'string' || !note.trim()) {
    fail(file, 'note', 'is empty: write the caption copy by hand after computing the scores');
  }

  const summary = asTable(root.summary, file, 'summary');
  const env = asTable(root.env, file, 'env');
  const examples = asArray(root.examples, file, 'examples').map((example, index) =>
    validateExample(example, file, `examples[${index}]`, publicDir),
  );
  if (examples.length === 0) {
    fail(file, 'examples', 'needs at least one example');
  }

  return {
    model: requiredText(root, 'model', file, '(file)'),
    pretrained: requiredText(root, 'pretrained', file, '(file)'),
    created: requiredText(root, 'created', file, '(file)'),
    env: Object.fromEntries(Object.entries(env).map(([key, value]) => [key, String(value)])),
    summary: {
      scenes: requiredNumber(summary, 'scenes', file, 'summary'),
      closeOrWrong: requiredNumber(summary, 'closeOrWrong', file, 'summary'),
      margin: requiredNumber(summary, 'margin', file, 'summary'),
      minProb: requiredNumber(summary, 'minProb', file, 'summary'),
      maxProb: requiredNumber(summary, 'maxProb', file, 'summary'),
    },
    note,
    examples,
  };
}
