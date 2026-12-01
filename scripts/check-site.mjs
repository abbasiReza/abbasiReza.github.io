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
// What the content files say the site should show. Expectations come from here, never from a copy of
// today's wording, so a routine edit on github.com still deploys, and a mismatch names the file.
const ABOUT = parse(readFileSync('content/about.toml', 'utf8'));
const CONFIG = parse(readFileSync('content/config.toml', 'utf8'));
/** The publications section that opens with Fig. 1 (the CLIP sky), if about.toml names one. */
const FIGURE_SECTION = (ABOUT.sections ?? []).find((section) => section.type === 'publications' && section.figure);
const SKY_FILE = FIGURE_SECTION ? `content/${FIGURE_SECTION.figure}` : null;
const SKY = SKY_FILE ? JSON.parse(readFileSync(SKY_FILE, 'utf8')) : null;
const BIB_ENTRIES = bibEntries(readFileSync('content/publications.bib', 'utf8'));
/** The contact address from content/config.toml: never in the pages as plain text, but in the CV PDF. */
const CONTACT_EMAIL = CONFIG.social?.email ?? '';

/** Key, `selected` flag and award of each BibTeX entry (@comment, @preamble and @string skipped). */
function bibEntries(text) {
  const heads = [...text.matchAll(/^[ \t]*@\s*(\w+)\s*\{\s*([^,\s]+)\s*,/gm)];
  return heads
    .map((head, i) => ({ type: head[1].toLowerCase(), key: head[2], body: text.slice(head.index, heads[i + 1]?.index ?? text.length) }))
    .filter(({ type }) => !['comment', 'preamble', 'string'].includes(type))
    .map(({ key, body }) => ({
      key,
      selected: /\bselected\s*=\s*[{"]?\s*true\b/i.test(body),
      award: body.match(/\baward\s*=\s*[{"]([^}"]+)[}"]/i)?.[1]?.trim(),
    }));
}

/** Plain text of a one-line Markdown string: links keep their text, emphasis marks go. */
function markdownText(markdown) {
  return markdown.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
}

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
for (const needle of [CONTACT_EMAIL, 'reza.abbasi.uni@gmail.com'].filter(Boolean)) {
  const hits = filesContaining(needle);
  check(hits.length === 0, `"${needle}" appears in: ${hits.join(', ')}`);
}

// --- No assets or links from the template author's domain ---
{
  const hits = filesContaining('jialeliu.com');
  check(hits.length === 0, `"jialeliu.com" appears in: ${hits.join(', ')}`);
}

// --- Homepage identity: the role line and tagline from content/about.toml ---
{
  const home = pageText('index.html');
  const role = markdownText(ABOUT.hero?.role ?? '');
  const tagline = markdownText(ABOUT.hero?.tagline ?? '');
  check(Boolean(role) && home.includes(role), `content/about.toml: hero.role ("${role}") is not on the homepage`);
  check(Boolean(tagline) && home.includes(tagline), `content/about.toml: hero.tagline ("${tagline}") is not on the homepage`);
}

// --- Fig. 1: the CLIP sky opens Selected research, honest and self-contained ---
{
  const html = raw.get('index.html') ?? '';
  const home = pageText('index.html');
  const avatar = CONFIG.author?.avatar ?? '';
  check(Boolean(avatar) && html.includes(avatar), `content/config.toml: author.avatar ("${avatar}") is not on the homepage`);
  check(!/picsum\.photos|images\.unsplash\.com|<img[^>]+src="https?:/.test(html), 'out/index.html loads images from another site');
  check(!html.includes('night-band'), 'out/index.html: the old dark sky band is still there');
  if (SKY) {
    check(html.includes('data-clip-sky'), `content/about.toml: section "${FIGURE_SECTION.id}" names figure "${FIGURE_SECTION.figure}", but out/index.html has no CLIP sky`);
    // count markup only: the inline RSC payload repeats attribute names as JSON
    const stars = (SKY.pairs?.length ?? 0) * 2;
    check((html.match(/<circle[^>]*data-star/g)?.length ?? 0) === stars, `out/index.html: the still globe should draw ${stars} stars (2 × the pairs in ${SKY_FILE})`);
    check(home.includes('Fig. 1'), 'out/index.html: the CLIP sky is not captioned as Fig. 1');
    check(home.includes('CLIP ViT-L/14'), 'out/index.html: the CLIP sky does not name the model');
    // Every photographer is credited by name (the heading above the names depends on where the photos come from).
    const authors = [...new Set((SKY.pairs ?? []).map((pair) => pair.credit?.author).filter(Boolean))];
    const uncredited = authors.filter((author) => !home.includes(author.replace(/[’‘]/g, "'").replace(/\s+/g, ' ')));
    check(authors.length > 0 && uncredited.length === 0, `out/index.html: no photo credit for ${uncredited.join(', ') || 'any photo'} (from ${SKY_FILE})`);
    const lead = markdownText(FIGURE_SECTION.lead ?? '');
    check(!lead || home.includes(lead), `content/about.toml: section "${FIGURE_SECTION.id}": lead ("${lead}") is not on the homepage`);
    check(!/Fig\. \d/.test(lead) || html.includes('Fig. '), 'out/index.html: "Fig." and its number can be split across two lines in the lead');
    // Reza's order: me first, then Selected research, which opens with Fig. 1 before its cards.
    const me = html.indexOf('id="hero-name"');
    const research = html.indexOf('id="selected-research"');
    const figure = html.indexOf('data-clip-sky');
    const card = html.indexOf('data-card="selected"');
    check(
      me > -1 && research > me && figure > research && card > figure,
      'out/index.html: the order should be the hero (me), then Selected research opening with Fig. 1 (the CLIP sky), then its cards',
    );
  }
}

// --- Every entry in content/publications.bib is on /publications/, with its award ---
{
  const html = raw.get('publications/index.html') ?? '';
  const text = pageText('publications/index.html');
  check(BIB_ENTRIES.length > 0, 'content/publications.bib: no entries found');
  for (const { key, award } of BIB_ENTRIES) {
    check(html.includes(`data-pub="${key}"`), `content/publications.bib: entry "${key}" is not shown on /publications/`);
    if (award) {
      check(text.includes(award), `content/publications.bib: entry "${key}": its award "${award}" is not shown on /publications/`);
    }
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

// --- The homepage features the selected papers, up to the section's limit in content/about.toml ---
{
  const html = raw.get('index.html') ?? '';
  const section = (ABOUT.sections ?? []).find((s) => s.type === 'publications' && s.filter === 'selected');
  const limit = section?.limit ?? 5;
  const selected = BIB_ENTRIES.filter((entry) => entry.selected).map((entry) => entry.key);
  const expected = section ? Math.min(selected.length, limit) : 0;
  const cards = [...html.matchAll(/data-card="selected"[^>]*?data-pub="([^"]+)"/g)].map((match) => match[1]);
  check(
    cards.length === expected,
    `out/index.html features ${cards.length} papers; content/publications.bib selects ${selected.length} (limit ${limit} in content/about.toml)`,
  );
  for (const key of cards) {
    check(selected.includes(key), `out/index.html features "${key}", which content/publications.bib does not select`);
  }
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
