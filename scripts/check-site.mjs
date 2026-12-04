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
const CV = existsSync('content/cv.toml') ? parse(readFileSync('content/cv.toml', 'utf8')) : {};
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

/** A highlighter mark in content: ==these words== (the same pattern as src/lib/highlight.ts). */
const HIGHLIGHT = /==([^=\s](?:[^=]*[^=\s])?)==/g;

/** Plain text of a one-line Markdown string: links keep their text, emphasis and highlighter marks go. */
function markdownText(markdown) {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(HIGHLIGHT, '$1')
    .replace(/[*_`]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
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

// --- Homepage layout: the portrait, no outside images, and the hero before the sections, in about.toml's order ---
{
  const html = raw.get('index.html') ?? '';
  const avatar = CONFIG.author?.avatar ?? '';
  check(Boolean(avatar) && html.includes(avatar), `content/config.toml: author.avatar ("${avatar}") is not on the homepage`);
  check(!/picsum\.photos|images\.unsplash\.com|<img[^>]+src="https?:/.test(html), 'out/index.html loads images from another site');
  // The heading id each section type renders (src/components/home/*.tsx).
  const headingIds = { publications: 'selected-research', list: 'news', timeline: 'timeline', markdown: 'about-section' };
  const wanted = ['hero-name', ...(ABOUT.sections ?? []).map((section) => headingIds[section.type] ?? `(unknown type "${section.type}")`)];
  let previous = -1;
  const misplaced = wanted.filter((id) => {
    const at = html.indexOf(`id="${id}"`, previous + 1);
    if (at === -1) return true;
    previous = at;
    return false;
  });
  check(
    misplaced.length === 0,
    `out/index.html: expected the hero, then the [[sections]] of content/about.toml in order (${wanted.join(' → ')}); missing or out of order: ${misplaced.join(', ')}`,
  );
}

// --- Every entry in content/publications.bib is on /publications/, with its award ---
{
  const html = raw.get('publications/index.html') ?? '';
  pageText('publications/index.html'); // reports the page if it is missing
  check(BIB_ENTRIES.length > 0, 'content/publications.bib: no entries found');
  for (const { key, award } of BIB_ENTRIES) {
    const at = html.indexOf(`data-pub="${key}"`);
    check(at !== -1, `content/publications.bib: entry "${key}" is not shown on /publications/`);
    if (award && at !== -1) {
      // Only the award written on this entry counts: "BMC Oral Health" elsewhere on the page is not an "Oral".
      const next = html.indexOf('data-pub="', at + 1);
      const entry = html.slice(at, next === -1 ? html.length : next);
      const awards = [...entry.matchAll(/<span\b[^>]*class="[^"]*\baward\b[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map(([, inner]) => visibleText(inner).trim());
      check(
        awards.includes(visibleText(award).trim()),
        `content/publications.bib: entry "${key}": its award "${award}" is not shown on its entry on /publications/`,
      );
    }
  }
}

// --- The CV lists every paper when content/cv.toml names the bibliography (`publications`) ---
if (CV.publications) {
  const html = raw.get('cv/index.html') ?? '';
  const missing = BIB_ENTRIES.filter(({ key }) => !html.includes(`data-cv-pub="${key}"`)).map(({ key }) => key);
  check(
    missing.length === 0,
    `/cv/ does not list ${missing.join(', ')} from content/${CV.publications} (is the <!-- publications --> line still in content/cv.md?)`,
  );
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

// --- Each publications section on the homepage shows its papers, up to its limit in content/about.toml ---
{
  const html = raw.get('index.html') ?? '';
  // Every paper card on the homepage, with the about.toml section it belongs to.
  const cards = [...html.matchAll(/<article\b[^>]*\bdata-card="selected"[^>]*>/g)].map(([tag]) => ({
    section: tag.match(/\bdata-section="([^"]*)"/)?.[1],
    key: tag.match(/\bdata-pub="([^"]*)"/)?.[1],
  }));
  const allKeys = BIB_ENTRIES.map((entry) => entry.key);
  const selected = BIB_ENTRIES.filter((entry) => entry.selected).map((entry) => entry.key);
  const sections = (ABOUT.sections ?? []).filter((section) => section.type === 'publications');
  for (const section of sections) {
    // The rules of src/app/page.tsx: `filter = "selected"` shows the selected papers, anything else all of them.
    const onlySelected = section.filter === 'selected';
    const pool = onlySelected ? selected : allKeys;
    const limit = section.limit || 5;
    const expected = Math.min(pool.length, limit);
    const shown = cards.filter((card) => card.section === section.id).map((card) => card.key);
    check(
      shown.length === expected,
      `out/index.html: section "${section.id}" features ${shown.length} papers, expected ${expected} (content/publications.bib ${onlySelected ? 'selects' : 'has'} ${pool.length}; limit ${limit} in content/about.toml)`,
    );
    for (const key of shown) {
      check(pool.includes(key), `out/index.html: section "${section.id}" features "${key}", which content/publications.bib ${onlySelected ? 'does not select' : 'does not contain'}`);
    }
  }
  const orphans = cards.filter((card) => !sections.some((section) => section.id === card.section));
  check(orphans.length === 0, `out/index.html: ${orphans.length} paper card(s) belong to no publications section of content/about.toml`);
}

// --- No interactive demos left from earlier designs ---
{
  const html = raw.get('index.html') ?? '';
  check(!html.includes('data-clip-playground'), 'out/index.html still contains the CLIP playground');
  check(!existsSync(join(OUT, 'demo/clip')), 'out/demo/clip/ still ships playground images');
  check(!existsSync(join(OUT, 'demo/scene-01.webp')), 'out/demo/ still ships the removed binding-demo images');
  check(!html.includes('data-clip-sky'), 'out/index.html still contains the CLIP sky (Fig. 1)');
  check(!existsSync(join(OUT, 'sky')), 'out/sky/ still ships the CLIP sky photos');
  check(!html.includes('night-band'), 'out/index.html: the old dark sky band is still there');
}

// --- The pen-on-paper look (plan/2026-12-04-pen-on-paper.md): the parts every page needs ---
{
  /** "/cv" and "/cv/" are the same page (Next.js writes the trailing slash itself). */
  const samePage = (a, b) => a !== undefined && b !== undefined && (a.replace(/\/+$/, '') || '/') === (b.replace(/\/+$/, '') || '/');

  const pages = [...raw].filter(([path]) => path.endsWith('.html'));
  for (const [path, html] of pages) {
    check(/<nav[^>]*class="[^"]*\bcontents\b/.test(html), `out/${path} has no handwritten navigation in the margin`);
    check(html.includes('id="pen-wobble"'), `out/${path} lacks the pen filter, so the pen strokes would not draw`);
  }
  // Each page of content/config.toml's navigation marks itself as the current one.
  for (const item of CONFIG.navigation ?? []) {
    if (item.type !== 'page') continue;
    const path = samePage(item.href, '/') ? 'index.html' : `${item.href.replace(/^\/+|\/+$/g, '')}/index.html`;
    const html = raw.get(path) ?? '';
    const current = [...html.matchAll(/<a\b[^>]*aria-current="page"[^>]*>/g)].map(([tag]) => tag.match(/href="([^"]*)"/)?.[1]);
    check(
      current.length === 1 && samePage(current[0], item.href),
      `out/${path}: the navigation should circle "${item.title}" (${item.href}) as the current page, found ${JSON.stringify(current)}`,
    );
  }
  // Every ==marked== phrase of the tagline is under the highlighter on the homepage. Both sides are
  // read the way a visitor sees them (spaces collapsed, quotes straightened).
  const home = raw.get('index.html') ?? '';
  const marks = [...home.matchAll(/<mark\b[^>]*>([\s\S]*?)<\/mark>/g)].map(([, inner]) => visibleText(inner).trim());
  for (const [, phrase] of (ABOUT.hero?.tagline ?? '').matchAll(HIGHLIGHT)) {
    check(marks.includes(visibleText(phrase).trim()), `content/about.toml: hero.tagline highlights "${phrase}", but the homepage does not`);
  }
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
