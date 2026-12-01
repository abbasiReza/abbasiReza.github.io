#!/usr/bin/env node
/**
 * Post-build checks on the static export in out/.
 *
 * Scans every HTML page and every RSC payload (.txt) that Next.js writes, prints each
 * failed assertion, and exits 1 if any failed. Run after `npm run build`.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'smol-toml';

const OUT = 'out';
/** The contact address from content/config.toml: never in the pages as plain text, but in the CV PDF. */
const CONTACT_EMAIL = parse(readFileSync('content/config.toml', 'utf8')).social?.email ?? '';

if (!existsSync(OUT)) {
  console.error('check-site: out/ does not exist; run `npm run build` first.');
  process.exit(1);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files = walk(OUT).filter((path) => /\.(html|txt)$/.test(path));
const raw = new Map(files.map((path) => [relative(OUT, path), readFileSync(path, 'utf8')]));

/** Visible text of an HTML page: scripts and styles dropped, tags removed, entities decoded, spaces collapsed. */
function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ');
}

const failures = [];
let checks = 0;

function check(ok, message) {
  checks += 1;
  if (!ok) failures.push(message);
}

function filesContaining(needle) {
  return [...raw].filter(([, text]) => text.includes(needle)).map(([path]) => path);
}

function pageText(path) {
  const html = raw.get(path);
  check(html !== undefined, `out/${path} does not exist`);
  return html === undefined ? '' : visibleText(html);
}

/**
 * The unpublished VILAB paper must never appear on the site. Its title is matched by the SHA-256 of
 * its nine lower-case words, so this public file never names it.
 */
const UNPUBLISHED_TITLE = { words: 9, sha256: 'df36f45c2baff9907ad262938c19579504eae45d9551033b20d154a9c7500b2d' };

function containsHashedPhrase(text, { words, sha256 }) {
  const tokens = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
  for (let i = 0; i + words <= tokens.length; i += 1) {
    if (createHash('sha256').update(tokens.slice(i, i + words).join(' ')).digest('hex') === sha256) return true;
  }
  return false;
}

// --- Privacy: no plain-text email addresses anywhere (HTML or RSC payloads) ---
for (const needle of ['reza.abbasi@epfl.ch', 'reza.abbasi.uni@gmail.com']) {
  const hits = filesContaining(needle);
  check(hits.length === 0, `"${needle}" appears in: ${hits.join(', ')}`);
}

// --- No assets or links from the template author's domain ---
{
  const hits = filesContaining('jialeliu.com');
  check(hits.length === 0, `"jialeliu.com" appears in: ${hits.join(', ')}`);
}

// --- Homepage identity ---
{
  const home = pageText('index.html');
  for (const needle of ['I work on vision–language models', 'PhD student at EPFL, advised by']) {
    check(home.includes(needle), `out/index.html: visible text is missing "${needle}"`);
  }
}

// --- Hero band: the CLIP sky, honest and self-contained ---
{
  const html = raw.get('index.html') ?? '';
  check(html.includes('data-clip-sky'), 'out/index.html: the CLIP sky band is missing');
  // count markup only: the inline RSC payload repeats attribute names as JSON
  check((html.match(/<circle[^>]*data-star/g)?.length ?? 0) === 96, 'out/index.html: the still globe should draw 96 stars');
  check(pageText('index.html').includes('CLIP ViT-L/14'), 'out/index.html: the sky does not name the model');
  check(pageText('index.html').includes('Unsplash'), 'out/index.html: photo credits are missing');
  check(html.includes('/avatar2.webp'), 'out/index.html: the About block portrait is missing');
  check(!/picsum\.photos|images\.unsplash\.com|<img[^>]+src="https?:/.test(html), 'out/index.html loads images from another site');
}

// --- Reza's order: me first, then the CLIP sky, then the research ---
{
  const html = raw.get('index.html') ?? '';
  const me = html.indexOf('id="hero-name"');
  const sky = html.indexOf('data-clip-sky');
  const research = html.indexOf('data-card="selected"');
  check(me > -1 && sky > me && research > sky, 'out/index.html: the order should be the hero (me), then the CLIP sky, then Selected research');
}

// --- Reza's content (spec: plan/2026-12-01-site-redesign.md, publication table) ---
const PUBLICATION_TITLES = [
  'CLIP Under the Microscope: A Fine-Grained Analysis of Multi-Object Representation',
  'Deciphering the Role of Representation Disentanglement: Investigating Compositional Generalization in CLIP Models',
  'GABInsight: Exploring Gender-Activity Binding Bias in Vision-Language Models',
  'Attention Overlap Is Responsible for The Entity Missing Problem in Text-to-image Diffusion Models!',
  'Artificial intelligence for detection of external cervical resorption using label-efficient self-supervised learning method',
  'A hierarchical deep learning approach for diagnosing impacted canine-induced root resorption via cone-beam computed tomography',
  'Deep learning for dentomaxillofacial cone-beam computed tomography image quality enhancement: A pilot study',
  "Analyzing CLIP's Performance Limitations in Multi-Object Scenarios: A Controlled High-Resolution Study",
  'Language Plays a Pivotal Role in the Object-Attribute Compositional Generalization of CLIP',
  'Spuriosity Rankings for Free: A Simple Framework for Last Layer Retraining Based on Object Detection',
];

{
  const publications = pageText('publications/index.html');
  for (const title of PUBLICATION_TITLES) {
    check(publications.includes(title), `out/publications/index.html is missing the paper "${title}"`);
  }
  for (const needle of ['ICCV 2023', 'Oral', '* Equal contribution']) {
    check(publications.includes(needle), `out/publications/index.html: visible text is missing "${needle}"`);
  }
}

// --- Any page that stars an equal-contribution author also explains the star ---
for (const [path, text] of raw) {
  if (path.endsWith('.html') && text.includes('(equal contribution)')) {
    check(visibleText(text).includes('* Equal contribution'), `out/${path} stars equal contributors but has no "* Equal contribution" legend`);
  }
}

// --- Nothing unpublished, nothing left over from the PRISM demo ---
{
  const leaks = [...raw]
    .filter(([path, text]) => containsHashedPhrase(text, UNPUBLISHED_TITLE) || (path.endsWith('.html') && containsHashedPhrase(visibleText(text), UNPUBLISHED_TITLE)))
    .map(([path]) => path);
  check(leaks.length === 0, `the unpublished VILAB paper's title appears in: ${leaks.join(', ')}`);
}
for (const needle of ['Jiale Liu', 'University of Example']) {
  const hits = filesContaining(needle);
  check(hits.length === 0, `"${needle}" appears in: ${hits.join(', ')}`);
}

// --- Homepage shows exactly the four selected papers ---
{
  const cards = (raw.get('index.html') ?? '').match(/data-card="selected"/g)?.length ?? 0;
  check(cards === 4, `out/index.html has ${cards} selected-research cards, expected 4`);
}

// --- No interactive demos left from earlier designs ---
{
  const html = raw.get('index.html') ?? '';
  check(!html.includes('data-clip-playground'), 'out/index.html still contains the CLIP playground');
  check(!existsSync(join(OUT, 'demo/clip')), 'out/demo/clip/ still ships playground images');
  check(!existsSync(join(OUT, 'demo/scene-01.webp')), 'out/demo/ still ships the removed binding-demo images');
}

// --- Generated assets: social preview image and the CV PDF (made from the /cv/ page) ---
check(existsSync(join(OUT, 'og.jpg')), 'out/og.jpg does not exist (run npm run og)');
{
  const pdf = join(OUT, 'assets/pdf/Reza_Abbasi_CV.pdf');
  check(existsSync(pdf), 'out/assets/pdf/Reza_Abbasi_CV.pdf does not exist (run npm run cv:pdf)');
  if (existsSync(pdf)) {
    try {
      const text = execFileSync('pdftotext', [pdf, '-'], { encoding: 'utf8' });
      check(text.includes('EPFL'), 'the CV PDF does not mention EPFL (stale PDF?)');
      check(Boolean(CONTACT_EMAIL) && text.includes(CONTACT_EMAIL), 'the CV PDF has no contact email (regenerate it: npm run cv:pdf)');
      check(!/gmail/i.test(text), 'the CV PDF contains a Gmail address');
      check(!containsHashedPhrase(text, UNPUBLISHED_TITLE), "the CV PDF contains the unpublished VILAB paper's title");
    } catch (error) {
      if (error.code === 'ENOENT') {
        console.warn('check-site: pdftotext not installed; skipping the CV PDF text checks');
      } else {
        throw error;
      }
    }
  }
}

// --- Pages and search-engine files exist ---
for (const path of ['projects/index.html', 'cv/index.html', 'sitemap.xml', 'robots.txt']) {
  check(existsSync(join(OUT, path)), `out/${path} does not exist`);
}

if (failures.length > 0) {
  console.error(`check-site: ${failures.length} of ${checks} checks failed`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`check-site: all ${checks} checks passed (${files.length} files scanned)`);
