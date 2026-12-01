# Site Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the al-folio site with a PRISM-based (Next.js static export) editorial academic site for Reza Abbasi, with reconciled publications, a CLIP binding demo, build-time content validation and GitHub Actions deployment.

**Architecture:** Import PRISM at `xyjoey/PRISM@f2748db` into the repo root. Keep PRISM's server-side content loading (`src/lib/content.ts`, `config.ts`, `bibtexParser.ts`) and its locale plumbing with i18n switched off, harden the parsing (accents, site fields, validation that fails the build), and replace the presentation layer with the editorial design (new hero, cards, chrome) without framer-motion. All content stays in `content/` (TOML / Markdown / BibTeX) so Reza can edit it in the github.com editor.

**Tech Stack:** Next.js 15.5.29 (App Router, `output: 'export'`), React 19, Tailwind CSS v4, TypeScript, Vitest, `next/font/google` (fonts downloaded at build and self-hosted), Playwright (screenshots, CV PDF, OG image), Python via `uv` with PEP 723 inline deps (Pillow, open_clip_torch, torch).

**Spec:** `plan/2026-12-01-site-redesign.md`

## Global Constraints

- `next` and `eslint-config-next` pinned to `15.5.29`; `react` and `react-dom` on the same 19.x version (peer range `^19.0.0`); Node ≥22 (CI reads `.nvmrc` = 22).
- No runtime requests to third-party hosts for fonts or assets. The string `jialeliu.com` must not appear in `src/` or `out/`.
- Headline exactly: `Multimodal representation learning at EPFL.`
- Role line exactly: `PhD student at EPFL, advised by Amir Zamir (VILAB)`, with "Amir Zamir" linking to `https://vilab.epfl.ch/zamir/`.
- Email `reza.abbasi@epfl.ch` is reachable only through `EmailLink`; the literal address never appears in `out/` (HTML or RSC `.txt` payloads). `reza.abbasi.uni@gmail.com` appears nowhere in `content/`, `public/` or `out/`.
- The unpublished VILAB video paper appears nowhere in the repo or `out/` (check-site matches its title by hash).
- Timeline shows nothing for Sep 2024 – Sep 2026: EPFL (2026–) → Sharif MSc (2021–2024) → IUT BSc (2016–2020).
- Colour tokens. Light: paper `#F7F4EE`, ink `#17160F`, muted `#5E5B53`, rule `#E3DED3`, accent `#B51F1F`. Dark: bg `#111214`, ink `#ECEAE4`, accent `#FF6B5E`.
- Fonts: Source Serif 4 (headings), Source Sans 3 (body), IBM Plex Mono (venues, dates).
- No `framer-motion`. Motion is CSS-only and disabled under `prefers-reduced-motion: reduce`.
- Old URLs keep working: `/publications/` and `/assets/pdf/Reza_Abbasi_CV.pdf`.
- Budgets: Lighthouse mobile ≥95 for Performance, Accessibility, Best Practices and SEO on `/` and `/publications/`; homepage First Load JS ≤130 kB; axe: 0 serious or critical.
- Python scripts follow Reza's rules: type hints, docstrings, `logging` (no `print`), fixed seeds, `argparse`.
- Conventional Commits, each message ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Run `/verify` before every commit that is not docs-only. Nothing is pushed to `origin` without Reza's explicit go.

## Review Focus

1. **BibTeX pasted from Scholar or arXiv** (`O{\u{g}}uzhan`, `{{CLIP}}`, `\&`, `month = mar`) renders as clean Unicode and sorts correctly. Tests: Task 3, Task 4.
2. **A typo made in the github.com editor** (unclosed TOML string, news item without a date, duplicate bib key) fails the build with a message naming the file and the line or entry, so the live site stays as it was. Tests: Task 4, Task 5; CI gate: Task 14.
3. **A new paper added with only the basics** (no `preview`, `description`, `abbr` or links) still renders: venue falls back to `journal`/`booktitle`, the card shows a typographic placeholder. Tests: Task 4 (`accepts a minimal entry`), Task 8 (`venueShort` without `abbr`).
4. **The email never leaks in plain text**, including the RSC payload Next inlines into HTML (`self.__next_f`) and the `.txt` route files. Check: Task 7 (`scripts/check-site.mjs`).
5. **Reza's own name carrying an equal-contribution star** (`Abbasi*, Reza`) is still highlighted, and the `* Equal contribution` legend appears only on lists containing such a paper. Tests: Task 4, Task 8.

## File Structure (repo root after Task 1 is a PRISM app)

```
content/        config.toml about.toml bio.md news.toml timeline.toml publications.toml
                publications.bib projects.toml cv.toml cv.md demo/binding.json
public/         avatar.webp avatar.jpg favicon.svg og.jpg .nojekyll papers/*.webp demo/*.webp
                assets/pdf/Reza_Abbasi_CV.pdf
scripts/        check-site.mjs make-cv-pdf.mjs make-og.mjs screenshots.mjs
                binding-demo/draw_shapes.py binding-demo/compute_scores.py
src/lib/        bibtexInline.ts bibtexParser.ts content.ts config.ts        (PRISM, modified)
                validateContent.ts email.ts bindingDemo.ts publicationFormat.ts format.ts (new)
                __tests__/*.test.ts __tests__/fixtures/public/{papers,demo}/
src/components/ home/{HomePageClient,Hero,SelectedPublications,BindingDemo,News,Timeline,About}.tsx
                publications/{PublicationsList,AuthorList,VenueBadge,PaperLinks,FormattedBibTeXText}.tsx
                layout/{Navigation,Footer}.tsx  pages/{CardPage,TextPage,DynamicPageClient}.tsx
                ui/{ThemeToggle,ThemeProvider,LocaleProvider,EmailLink}.tsx
src/app/        layout.tsx page.tsx [slug]/page.tsx not-found.tsx sitemap.ts robots.ts globals.css
plan/           2026-12-01-site-redesign.md 2026-12-01-site-redesign-implementation.md
```

Deleted along the way: every al-folio file and workflow, `content_zh/`, PRISM demo content (`awards/services/teaching.toml`, `public/bio.jpg`, `public/papers/example.png`), `README_cn.md`, `docs/`, `logo.png`, `screenshot.png`, `CHANGELOG.md`, `src/types/bib.d.ts`, `Profile.tsx`, `LanguageToggle.tsx`. Old sources stay reachable through the `al-folio-archive` tag (`git show al-folio-archive:<path>`).

---

### Task 1: Replace al-folio with PRISM at a pinned commit

**Files:**
- Delete: all tracked files except `plan/`
- Create: PRISM tree from `https://codeload.github.com/xyjoey/PRISM/tar.gz/f2748db9821e98ed487eee5104ce4cc282aa8c1e`, excluding `content_zh/`, `README_cn.md`, `docs/`, `logo.png`, `screenshot.png`, `CHANGELOG.md`
- Modify: `content/config.toml` (`[i18n] enabled = false`), `README.md` (two lines: what the repo is; "Based on PRISM (MIT), xyjoey/PRISM@f2748db")

**Interfaces:**
- Produces: the PRISM file layout every later task edits.

- [ ] **Step 1:** `git rm -r -q` every tracked path except `plan/`; extract the tarball into the repo root with `--strip-components=1`, then delete the excluded paths.
- [ ] **Step 2:** Set `[i18n] enabled = false`; rewrite `README.md` as above.
- [ ] **Step 3:** Run `npm install && npm run build`. Expected: build succeeds; `out/index.html` and `out/publications/index.html` exist.
- [ ] **Step 4:** Commit `chore: replace al-folio with PRISM template (xyjoey/PRISM@f2748db)`.

### Task 2: Upgrade Next.js and drop dead build config

**Files:**
- Modify: `package.json`, `package-lock.json`, `next.config.ts` (delete the `webpack` rule), `eslint.config.mjs` (add `{ ignores: ['.next/**', 'out/**', 'node_modules/**'] }`)
- Delete: `src/types/bib.d.ts`

**Interfaces:**
- Produces: `npm run lint` = `eslint .`; Next 15.5.29.

- [ ] **Step 1:** Confirm nothing imports a `.bib` module: `grep -rn "\.bib['\"]" src` shows only `getBibtexContent(...)` filename strings, no `import`.
- [ ] **Step 2:** `npm install next@15.5.29 eslint-config-next@15.5.29 react@19 react-dom@19` (same 19.x for both); set `"lint": "eslint ."`; delete the webpack rule and `bib.d.ts`.
- [ ] **Step 3:** Run `npm run lint && npm run build && npm audit --omit=dev`. Expected: all pass; audit reports 0 high/critical.
- [ ] **Step 4:** Commit `build: bump next to 15.5.29 and drop unused .bib webpack rule`.

### Task 3: Convert LaTeX accents in BibTeX text

**Files:**
- Modify: `src/lib/bibtexInline.ts`, `package.json` (devDep `vitest@^5`, script `"test": "vitest run"`)
- Create: `vitest.config.ts` (`resolve.alias` `@` → `./src`, `test.environment: 'node'`, `test.include: ['src/**/__tests__/**/*.test.ts']`), `src/lib/__tests__/bibtexInline.test.ts`

**Interfaces:**
- Produces: unchanged `parseBibTeXInline(value?: string): ParsedBibTeXInline`, now accent-aware (used by the parser and title rendering).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { parseBibTeXInline } from '@/lib/bibtexInline';

const text = (s: string) => parseBibTeXInline(s).plainText;

describe('parseBibTeXInline', () => {
  it.each([
    ['O{\\u{g}}uzhan', 'Oğuzhan'],
    ['O{\\u g}uzhan', 'Oğuzhan'],
    ['Schr\\"{o}dinger', 'Schrödinger'],
    ["{\\'e}cole", 'école'],
    ["\\'{\\i}ndice", 'índice'],
    ['Fran\\c{c}ois', 'François'],
    ['Stra{\\ss}e', 'Straße'],
    ['Bj{\\o}rn', 'Bjørn'],
    ['Vision \\& Language', 'Vision & Language'],
    ['{{CLIP}} Under the Microscope', 'CLIP Under the Microscope'],
    ['a~b', 'a b'],
  ])('%s → %s', (input, expected) => expect(text(input)).toBe(expected));

  it('keeps \\emph as an em node', () => {
    expect(parseBibTeXInline('\\emph{A} b').nodes[0])
      .toEqual({ type: 'em', children: [{ type: 'text', text: 'A' }] });
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/bibtexInline.test.ts`. Expected: FAIL on the accent cases (e.g. `'e` instead of `é`).
- [ ] **Step 3: Implement accents in `parseNodes`'s backslash branch.** Add `ACCENT_MARKS` (`'`→U+0301, `` ` ``→U+0300, `^`→U+0302, `"`→U+0308, `~`→U+0303, `=`→U+0304, `.`→U+0307, `u`→U+0306, `v`→U+030C, `H`→U+030B, `c`→U+0327, `k`→U+0328, `r`→U+030A, `d`→U+0323, `b`→U+0331) and `SPECIAL_LETTERS` (`ss` ß, `o` ø, `O` Ø, `ae` æ, `AE` Æ, `oe` œ, `OE` Œ, `aa` å, `AA` Å, `l` ł, `L` Ł, `i` ı, `j` ȷ). For an accent, read one argument (a `{…}` group flattened to text, or the next character after skipping one space when the command is alphabetic), map `ı`→`i`, push `(base + mark).normalize('NFC')`. For a special letter, push it and skip an immediately following `{}`.
- [ ] **Step 4:** Run the test again, then `npm run build`. Expected: PASS; build succeeds.
- [ ] **Step 5:** Commit `feat(bibtex): convert LaTeX accents and special letters to Unicode`.

### Task 4: Parse site fields, equal contribution and workshops; reject invalid entries

**Files:**
- Modify: `src/types/publication.ts`, `src/lib/bibtexParser.ts`, `src/components/home/SelectedPublications.tsx` and `src/components/publications/PublicationsList.tsx` (only the author-marker lines, so the build stays green until Task 8)
- Create: `src/lib/__tests__/bibtexParser.test.ts`, `src/lib/__tests__/fixtures/public/papers/teaser.webp` (any tiny file)

**Interfaces:**
- Consumes: `parseBibTeXInline` (Task 3).
- Produces:
  - `Author.isEqualContribution?: boolean`; `isCorresponding` and `isCoAuthor` removed.
  - `Publication` adds `abbr?: string`, `projectUrl?: string`, `video?: string`; fills `pdfUrl` ← `pdf`, `arxivId` ← `arxiv`, `projectUrl` ← `html`, `awards` ← `award` (comma-split), `video` ← `video`.
  - `type: 'workshop'` when an `@inproceedings` entry's `keywords` include `workshop` (case-insensitive).
  - `export interface ParseBibTeXOptions { highlightNames?: string[]; publicDir?: string }`. When `highlightNames` is given, `getConfig()` is not called. `publicDir` defaults to `<cwd>/public`.
  - `export class BibTeXValidationError extends Error { readonly problems: string[] }`, message `content/publications.bib:\n- entry "<key>": <problem>` (one line per problem).
  - `export function parseBibTeX(bibtexContent: string, locale?: string, options?: ParseBibTeXOptions): Publication[]`. It throws for: missing `title`, `author` or 4-digit `year`; no `journal`/`booktitle`; duplicate citation keys; `preview` missing from `<publicDir>/papers/`.
  - `pub.bibtex` excludes `selected, preview, description, keywords, code, abbr, pdf, arxiv, html, award, video` and all `*`/`#` markers.

- [ ] **Step 1: Write the failing tests** (options for every call: `{ highlightNames: ['Reza Abbasi'], publicDir: <fixtures>/public }`):
  - `maps site fields`: an entry with `abbr = {CVPR}`, `pdf`, `arxiv = {2401.00001}`, `html`, `award = {Oral}`, `video`, `selected = {true}`, `preview = {teaser.webp}`, `description`. Asserts `abbr === 'CVPR'`, `arxivId === '2401.00001'`, `awards` equals `['Oral']`, `selected === true`, `preview === 'teaser.webp'`, and `projectUrl`/`pdfUrl`/`video` set.
  - `marks equal contribution and highlights own name`: authors `Azizmalayeri*, Mohammad and Abbasi*, Reza and Rohban, Mohammad Hossein`. Asserts `authors[1]` equals `{ name: 'Reza Abbasi', isHighlighted: true, isEqualContribution: true }` and `authors[2].isEqualContribution` is falsy.
  - `types workshop papers`: `@inproceedings` + `keywords = {workshop}` gives `'workshop'`; `@inproceedings` alone gives `'conference'`; `@article` gives `'journal'`.
  - `strips site-only fields from copied BibTeX`: `pub.bibtex` matches none of `/abbr|selected|preview|arxiv|award|\*/`.
  - `accepts a minimal entry`: `@article{k, title={T}, author={Abbasi, Reza}, journal={J}, year={2024}}` parses; `preview`/`description` are undefined.
  - `sorts by year then month`: `month = mar` (2024) comes before a 2024 entry with no month and after a 2025 entry.
  - `rejects invalid entries with a readable message`: missing year → `BibTeXValidationError` with message containing `entry "k"` and `year`. Also no venue → `venue`; `preview = {missing.webp}` → `missing.webp`; two entries keyed `dup` → `duplicate`. Problems are collected, so one entry with two problems yields `problems.length === 2`.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/bibtexParser.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement in `bibtexParser.ts` and `publication.ts` per Interfaces. In the two components, replace the `isCorresponding`/`isCoAuthor` JSX with a `<sup>*</sup>` when `isEqualContribution`.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS. PRISM's demo bib still builds; fix the demo bib if validation flags it.
- [ ] **Step 5:** Commit `feat(bibtex): site fields, equal contribution, workshop type; fail build on invalid entries`.

### Task 5: Fail the build on broken content files

**Files:**
- Modify: `src/lib/content.ts`, `src/app/page.tsx`, `src/app/[slug]/page.tsx`
- Create: `src/lib/validateContent.ts`, `src/lib/__tests__/content.test.ts`

**Interfaces:**
- Produces (in `content.ts`):
  - `export class ContentError extends Error`.
  - `export function parseTomlOrThrow<T>(content: string, filename: string): T`. On a smol-toml `TomlError` it throws `ContentError("content/<filename> (line L, column C): <message>")`.
  - `getTomlContent` returns `null` only for a missing file; parse errors propagate.
  - `export function requireTomlContent<T>(filename: string, locale?: string): T` throws `ContentError("content/<filename>: file not found")`.
- Produces (in `validateContent.ts`), all throwing `ContentError("content/<file>: <path>: <problem>")`:
  - `export interface NewsItem { date: string; content: string }` (News.tsx imports it from here).
  - `export interface TimelineItem { period: string; title: string; place: string; detail?: string }`.
  - `export interface HeroConfig { headline: string; role: string; bio: string }` (`bio` = markdown filename).
  - `validateNews(data: unknown, file: string): NewsItem[]`: `news[i].date` matches `^\d{4}(-\d{2})?$`; `content` non-empty.
  - `validateTimeline(data: unknown, file: string): TimelineItem[]`, reading `items`.
  - `validateCardPage(data: unknown, file: string): CardPageConfig`: `title` set; each item has a `title`; `link`, if present, starts with `http://`, `https://` or `/`.
  - `validateHero(data: unknown, file: string): HeroConfig`, reading the `hero` table.
- `page.tsx` loads list sections via `requireTomlContent` + `validateNews`. `[slug]/page.tsx` runs `validateCardPage` on card pages.

- [ ] **Step 1: Write the failing tests:**
  - `parseTomlOrThrow('[[news]]\ndate = "2026-09\n', 'news.toml')` throws `ContentError` matching `/^content\/news\.toml \(line 2/`.
  - `validateNews({ news: [{ date: 'Sept 2026', content: 'x' }] }, 'news.toml')` throws `/news\[0\]\.date/`.
  - `validateNews({ news: [{ date: '2026-09', content: 'a' }, { date: '2024', content: 'b' }] }, 'news.toml')` returns 2 items.
  - `validateCardPage({ title: 'Projects', items: [{ title: 'A' }, { subtitle: 'x' }] }, 'projects.toml')` throws `/items\[1\]\.title/`.
  - `validateTimeline({ items: [{ period: '2026–', title: 'PhD', place: 'EPFL' }] }, 'timeline.toml')` returns 1 item.
  - `validateHero({ hero: { headline: 'H', role: 'R' } }, 'about.toml')` throws `/hero\.bio/`.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/content.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement per Interfaces; wire into both page files.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(content): fail the build on malformed TOML and missing fields`.

### Task 6: Editorial design system

**Files:**
- Modify: `src/app/globals.css`, `src/app/layout.tsx`

**Interfaces:**
- Produces: CSS variables used by every later component. Keep PRISM's names so untouched components inherit the palette: `--background` (paper), `--foreground` and `--primary` (ink), `--accent` (Groseille), and `--neutral-50…900`, a warm ramp from paper to ink, inverted in `.dark`. Add `--muted`, `--rule` and `--card` (`#FFFDF8` light / `#17191C` dark). Font variables are `--font-serif`, `--font-sans` and `--font-mono` on `<html>`.

- [ ] **Step 1:** Remove the `Georgia CDN` `@font-face` and the `dns-prefetch`/`preconnect`/`preload` tags for `jialeliu.com`. Load `Source_Serif_4`, `Source_Sans_3` and `IBM_Plex_Mono` (weights 400 and 500) from `next/font/google` with `display: 'swap'` and the three CSS variables.
- [ ] **Step 2:** Replace the `:root, .light` and `.dark` token values with the Global Constraints palette; delete the unused glass/gradient tokens and `.glass*` utilities (grep first); point `.card-bg` at `var(--card)`.
- [ ] **Step 3:** Base styles: body 17px/1.6 sans; headings serif; link underline offset 3px; `::selection` accent tint; `:focus-visible` 2px accent outline; a reduced-motion block disabling animations, transitions and smooth scroll; `@media print` hiding `nav`, `footer` and `[data-print-hide]`.
- [ ] **Step 4:** Run `npm run build && ! grep -rn jialeliu src out`. Expected: build passes; grep prints nothing.
- [ ] **Step 5:** Commit `feat(design): editorial tokens, self-hosted fonts and base typography`.

### Task 7: Homepage shell, hero and obfuscated email

**Files:**
- Create: `src/lib/email.ts`, `src/lib/__tests__/email.test.ts`, `src/components/ui/EmailLink.tsx`, `src/components/home/Hero.tsx`, `scripts/check-site.mjs`
- Modify: `src/app/page.tsx`, `src/components/home/HomePageClient.tsx` (rewrite), `content/about.toml` (add `[hero]`), `package.json` (`"check": "node scripts/check-site.mjs"`)
- Delete: `src/components/home/Profile.tsx`

**Interfaces:**
- Consumes: `validateHero`, `HeroConfig` (Task 5).
- Produces:
  - `export function obfuscateEmail(email: string): string` and `export function revealEmail(token: string): string`: base64 of the reversed address via `btoa`/`atob` (works in Node and the browser).
  - `EmailLink({ token, fallbackText, label = 'Email', className }: { token: string; fallbackText: string; label?: string; className?: string })`, a client component. It renders `<a href="#">`; on click it calls `preventDefault` and sets `window.location.href = 'mailto:' + revealEmail(token)`. It also renders `<noscript>{fallbackText}</noscript>`.
  - `HomePageLocaleData = { author: SiteConfig['author']; social: Omit<SiteConfig['social'], 'email'>; emailToken?: string; emailFallback?: string; hero: { headline: string; roleMarkdown: string; bioMarkdown: string }; pagesToShow: PageData[] }`. `page.tsx` strips `email` from `social` before passing props. `emailFallback` = `email.replace('@', ' [at] ').replaceAll('.', ' [dot] ')`.
  - `SectionConfig` (shared by `page.tsx` and `HomePageClient`) keeps PRISM's types `'markdown' | 'publications' | 'list'` for now, with `items?: NewsItem[]`. Task 10 adds `'timeline'` + `timeline?: TimelineItem[]`; Task 12 adds `'demo'` + `demo?: BindingDemoData`.
  - `Hero({ name, avatar, hero, social, emailToken, emailFallback })`. Layout: headline (serif, clamp 2.25–3.5rem); role line (inline markdown); bio (markdown); a labelled link row Email · CV (`/cv/`) · Scholar · GitHub · LinkedIn; avatar `320×356` on the right (above on mobile) with `alt={name}`.
  - `HomePageClient` drops the sidebar grid. Order: `Hero`, then sections in `about.toml` order; container `max-w-[1040px] px-4 sm:px-6`.
  - `scripts/check-site.mjs` scans `out/**/*.{html,txt}`, prints each failed assertion, and exits 1 on any failure. Initial assertions:
    1. no file contains `reza.abbasi@epfl.ch` or `reza.abbasi.uni@gmail.com`;
    2. no file contains `jialeliu.com`;
    3. `out/index.html` contains `Multimodal representation learning at EPFL.` and `PhD student at EPFL, advised by`.

- [ ] **Step 1: Write the failing tests**

```ts
it('round-trips', () =>
  expect(revealEmail(obfuscateEmail('reza.abbasi@epfl.ch'))).toBe('reza.abbasi@epfl.ch'));
it('hides the address', () => {
  const t = obfuscateEmail('reza.abbasi@epfl.ch');
  expect(t).not.toContain('@');
  expect(t).not.toMatch(/epfl|abbasi/);
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/email.test.ts`. Expected: FAIL. Write `check-site.mjs`; run `npm run build && npm run check`. Expected: FAIL (headline missing).
- [ ] **Step 3:** Implement `email.ts`, `EmailLink`, `Hero`, and the new `HomePageClient`/`page.tsx`. Add `[hero]` to `about.toml`: headline and role per Global Constraints (role in markdown with the link); `bio = "bio.md"`.
- [ ] **Step 4:** Run `npm test && npm run build && npm run check`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(home): editorial hero with obfuscated email`.

### Task 8: Publication components, selected-research cards, publications page

**Files:**
- Create: `src/lib/publicationFormat.ts`, `src/lib/__tests__/publicationFormat.test.ts`, `src/components/publications/{AuthorList,VenueBadge,PaperLinks}.tsx`
- Modify (rewrite): `src/components/home/SelectedPublications.tsx`, `src/components/publications/PublicationsList.tsx`

**Interfaces:**
- Consumes: `Publication`, `Author` (Task 4).
- Produces (in `publicationFormat.ts`):
  - `venueShort(pub: Publication): string`: `"CVPR 2025"` with `abbr`, otherwise `"2024"`.
  - `venueFull(pub: Publication): string`: `journal ?? conference`, plus `volume(issue):pages` when present, with `--` rendered as an en dash.
  - `paperLinks(pub: Publication): Array<{ label: 'Paper' | 'arXiv' | 'Code' | 'Project'; href: string }>`, in fixed order. Paper is `pdfUrl`, else `https://doi.org/<doi>`, else `url`. arXiv is `https://arxiv.org/abs/<arxivId>`. Code is `code`. Project is `projectUrl`. Missing links are omitted and duplicate hrefs dropped.
  - `hasEqualContribution(pubs: Publication[]): boolean`.
  - `groupByYear(pubs: Publication[]): Array<{ year: number; items: Publication[] }>`, years descending.
- Components:
  - `AuthorList({ authors }: { authors: Author[] })`. The highlighted author renders `font-semibold` with an accent underline; equal-contribution authors get `<sup>*</sup>`.
  - `VenueBadge({ pub }: { pub: Publication })` shows `venueShort` in mono, plus an accent pill per `awards` entry.
  - `PaperLinks({ pub }: { pub: Publication })` is a client component. It renders `paperLinks(pub)` plus a "BibTeX" button that copies `pub.bibtex` via `navigator.clipboard.writeText` and shows "Copied" for 2 s. Without the clipboard API it falls back to a `<details>` containing a `<pre>`.
  - `SelectedPublications({ publications, title }: { publications: Publication[]; title?: string })`. Cards in a 2-column grid from 720px, each marked `data-card="selected"`. Each card holds:
    - a 16:10 teaser `<img src="/papers/<preview>" loading="lazy" decoding="async">` with `object-cover`; without a preview, a placeholder showing `abbr ?? year` in large serif on `--card`;
    - `VenueBadge`, the title (`FormattedBibTeXText`), the `description` clamped to 2 lines, `AuthorList` in small type, and `PaperLinks`.
    - The header links "All publications →" to `/publications/`.
  - `PublicationsList({ config, publications, embedded })` keeps search and adds type chips. Chips are All, Conference, Journal, Workshop, showing only types present. Publications are grouped under year headings. Each entry shows `VenueBadge`, title, `AuthorList`, `venueFull`, `PaperLinks`, and the abstract in a `<details>`. The legend `* Equal contribution` appears when `hasEqualContribution(filtered)`. No framer-motion.

- [ ] **Step 1: Write the failing tests:**
  - `venueShort`: `{abbr:'CVPR', year:2025}` gives `'CVPR 2025'`; `{year:2024}` gives `'2024'`.
  - `venueFull`: `{journal:'Journal of Endodontics', volume:'50', issue:'2', pages:'144--153.e2'}` gives `'Journal of Endodontics 50(2):144–153.e2'`.
  - `paperLinks`: `{pdfUrl:'a', arxivId:'2401.00001', code:'c'}` labels are `['Paper','arXiv','Code']`; `{doi:'10.1/x'}` gives a Paper href of `'https://doi.org/10.1/x'`; identical `pdfUrl` and `url` yield one link.
  - `hasEqualContribution`: true only if some author has `isEqualContribution`.
  - `groupByYear`: `[2023, 2025, 2025]` gives years `[2025, 2023]`, with 2 items in 2025.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/publicationFormat.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the helpers and the components.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build && npm run check`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(publications): editorial cards, venue badges, links and BibTeX copy`.

### Task 9: Site chrome: navigation, theme toggle, footer, 404

**Files:**
- Modify (rewrite): `src/components/layout/Navigation.tsx`, `src/components/ui/ThemeToggle.tsx`, `src/components/layout/Footer.tsx`
- Modify: `src/app/layout.tsx`
- Create: `src/app/not-found.tsx`
- Delete: `src/components/ui/LanguageToggle.tsx`

**Interfaces:**
- Consumes: `useThemeStore` (`theme: 'light' | 'dark' | 'system'`, `setTheme`) from `src/lib/stores/themeStore.ts`.
- Produces:
  - `Navigation({ items, siteTitle }: { items: SiteConfig['navigation']; siteTitle: string })`. The wordmark links to `/`; links cover items whose `href !== '/'`. The active link is found with `usePathname()` (tolerating a trailing slash) and gets `aria-current="page"`. Under 640px the links collapse into a `<details>` menu. The header is sticky, on a paper background with a bottom rule. No motion.
  - `ThemeToggle()` is one button cycling `system → light → dark` via `setTheme`. It shows a lucide `Monitor`/`Sun`/`Moon` icon and `aria-label="Theme: <current>"`. Before mount it renders a same-size placeholder.
  - `Footer({ lastUpdated, ownerName }: { lastUpdated: string; ownerName: string })` shows "Last updated {lastUpdated}", a "Built on PRISM" link and "© {year} {ownerName}".
  - `layout.tsx` computes `lastUpdated` at build with `new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })`; `site.last_updated` is ignored.
  - `not-found.tsx` renders a serif "Page not found" with links to `/` and `/publications/`.

- [ ] **Step 1:** Implement per Interfaces.
- [ ] **Step 2:** Run `npm run lint && npm run build && test -f out/404.html && ! grep -rn framer-motion src/components/layout src/components/ui`. Expected: all pass.
- [ ] **Step 3:** Commit `feat(chrome): editorial header, theme toggle, footer and 404`.

### Task 10: News, timeline, card and text pages; remove framer-motion

**Files:**
- Create: `src/lib/format.ts`, `src/lib/__tests__/format.test.ts`, `src/components/home/Timeline.tsx`
- Modify: `src/components/home/News.tsx` (rewrite), `src/components/home/About.tsx`, `src/components/pages/CardPage.tsx`, `src/components/pages/TextPage.tsx`, `src/components/home/HomePageClient.tsx`, `src/app/page.tsx`, `src/types/page.ts` (`TextPageConfig.pdf?: string`), `src/app/globals.css` (CV print rules), `package.json` (uninstall `framer-motion`)

**Interfaces:**
- Consumes: `NewsItem`, `TimelineItem`, `validateNews`, `validateTimeline`, `requireTomlContent` (Task 5).
- Produces:
  - `formatNewsDate(date: string): string`: `'2026-09'` gives `'Sep 2026'`; `'2024'` gives `'2024'`.
  - `News({ items, title, limit = 5 }: { items: NewsItem[]; title?: string; limit?: number })`. The first `limit` items show as mono date plus inline-markdown content; the rest sit inside `<details><summary>Earlier news</summary>`. The section's `limit` comes from `about.toml`.
  - `SectionConfig.type` gains `'timeline'` with `timeline?: TimelineItem[]`.
  - `Timeline({ items, title }: { items: TimelineItem[]; title?: string })`: a horizontal strip from 720px (period mono, title, place, detail), stacked on mobile. `page.tsx` loads `timeline` sections via `requireTomlContent` + `validateTimeline`.
  - `CardPage` renders `item.image` as a 16:9 thumbnail. When `item.link` is set the title becomes a link, with `target="_blank" rel="noopener noreferrer"` for http(s).
  - `TextPage` renders a "Download PDF" button (`data-print-hide`) when `config.pdf` is set. CV print CSS: A4, 15mm margins, serif headings, black text, no link colours, `break-inside: avoid` on list items.
  - `About`, `CardPage` and `TextPage` lose their `motion.*` wrappers; `framer-motion` is uninstalled.

- [ ] **Step 1: Write the failing test:** `formatNewsDate('2026-09') === 'Sep 2026'`, `formatNewsDate('2024') === '2024'`.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/format.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement per Interfaces; `npm uninstall framer-motion`.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build && npm run check && ! grep -rn framer-motion src package.json`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sections): news, timeline, project cards and CV page; drop framer-motion`.

### Task 11: Migrate Reza's content

**Files:**
- Replace: `content/{config.toml,about.toml,bio.md,news.toml,publications.toml,publications.bib,cv.toml,cv.md}`
- Create: `content/timeline.toml`, `content/projects.toml`, `public/{avatar.webp,avatar.jpg,favicon.svg,.nojekyll}`, `public/papers/<key>.webp` (one per selected paper), `src/app/sitemap.ts`, `src/app/robots.ts`
- Delete: `content/{awards,services,teaching}.toml`, `public/bio.jpg`, `public/papers/example.png`
- Modify: `src/app/layout.tsx` (SEO), `scripts/check-site.mjs`

**Interfaces:**
- Consumes: everything above. Sources: the spec's reconciliation table; `git show al-folio-archive:_bibliography/papers.bib`, `…:assets/pdf/Reza_Abbasi_CV.pdf`, `…:assets/img/prof_pic.jpg`.

- [ ] **Step 1: Extend `check-site.mjs` first** (it must fail on PRISM's demo content):
  - `out/publications/index.html` contains all 10 titles from the spec table, plus `ICCV 2023`, `Oral` and `* Equal contribution`.
  - No file in `out/` contains the unpublished paper's title, `Jiale Liu` or `University of Example`.
  - `out/index.html` has exactly 4 `data-card="selected"`.
  - `out/projects/index.html`, `out/cv/index.html`, `out/sitemap.xml` and `out/robots.txt` exist.
  - Run `npm run build && npm run check`. Expected: FAIL.
- [ ] **Step 2: Look up metadata**, one request every ≥3 s:
  - arXiv IDs for the CVPR'25, ECCV'24, TMLR'24, ECAI'24, EVAL-FoMo'24 and SCIS'23 papers (OOD-CV'23 is `2403.18525`);
  - DOIs for the three dental papers;
  - code links from arXiv abstracts or comments.
  - Check the Spuriosity author list and `*` marks against its PDF. If the PDF can't settle it, use Scholar's six authors without stars and flag it for Reza.
- [ ] **Step 3:** Write `publications.bib` per the spec table:
  - keys `<firstauthor><year><word>`, all unique;
  - `@inproceedings` for conferences, `@inproceedings` + `keywords = {workshop}` for the 3 workshops, `@article` for journals;
  - `abbr`, `selected = {true}` on CVPR'25 / ECCV'24 / TMLR'24 / ECAI'24;
  - one-sentence `description` takeaways drafted from the abstracts; `award = {Oral}` on OOD-CV.
- [ ] **Step 4: Teasers.** For each selected paper:
  - download the arXiv PDF to the scratchpad;
  - render with `pdftoppm -r 150 -f N -l N -png` on the page holding Figure 1;
  - crop with `uv run --with pillow python -c …`;
  - save `public/papers/<key>.webp` (max width 960, quality 80, ≤120 KB) and set `preview`.
- [ ] **Step 5: Content files:**
  - `config.toml`:
    - `[site]`: `title "Reza Abbasi"`, `description "PhD student at EPFL working on multimodal representation learning."`, `favicon "/favicon.svg"`.
    - `[author]`: `name "Reza Abbasi"`, `title "PhD Student"`, `institution "EPFL"`, `avatar "/avatar.webp"`.
    - `[social]`: `email "reza.abbasi@epfl.ch"`, `location "Lausanne, Switzerland"`, `google_scholar "https://scholar.google.com/citations?user=B_lX57gAAAAJ"`, `github "https://github.com/abbasiReza"`, `linkedin "https://www.linkedin.com/in/reza-abbasi-sut"`.
    - Features: likes and one-page mode off. i18n off, `locales = ["en"]`.
    - Navigation: About `/`, Publications `/publications`, Projects `/projects`, CV `/cv`.
  - `about.toml` sections:
    - `selected` (type publications, filter selected, limit 4, title "Selected research");
    - `news` (list, `news.toml`, limit 5, title "News");
    - `education` (timeline, `timeline.toml`, title "Education").
  - `bio.md`: the spec's draft bio.
  - `news.toml`: 2026-09 "Started my PhD at EPFL in VILAB, advised by Amir Zamir."; the CVPR'25, ECCV'24, ECAI'24, TMLR'24, EVAL-FoMo'24 and OOD-CV'23 (oral) milestones; MSc completion 2024-09 (GPA 4.00/4.00). Months come from Step 2's lookups.
  - `timeline.toml`:
    - `2026–` · `PhD` · `EPFL · VILAB` · `Advisor: Amir Zamir`;
    - `2021–2024` · `MSc, Computer Engineering` · `Sharif University of Technology` · `GPA 4.00/4.00 · Advisors: Mohammad Hossein Rohban, Mahdieh Soleymani Baghshah`;
    - `2016–2020` · `BSc, Computer Engineering` · `Isfahan University of Technology`.
  - `projects.toml` (type card): the three CV projects with blurbs from the CV. `link` comes from Reza's public repos (`https://api.github.com/users/abbasiReza/repos?per_page=100`); unmatched projects get no link and are flagged for Reza.
  - `cv.toml`: `type "text"`, `source "cv.md"`, `pdf "/assets/pdf/Reza_Abbasi_CV.pdf"`.
  - `cv.md` sections: Education; Research experience (Rohban lab Jan 2022–Sep 2024 incl. mentoring eight undergraduates; Soleymani Baghshah lab Sep 2022–Sep 2024; dental-AI collaboration with Hossein Mohammad-Rahimi, Mar 2022–Apr 2024); Publications → link to `/publications/`; Teaching (Sharif AI and ML TAs 2022–23, IUT database lab 2020); Skills: Python, PyTorch, NumPy, pandas, scikit-learn, OpenCV, Git, LaTeX, Linux.
- [ ] **Step 6: Images:**
  - `ffmpeg -i prof_pic.jpg -vf scale=640:-2 -q:v 80 public/avatar.webp` (and `avatar.jpg`);
  - `favicon.svg`: 64×64 rounded square `#B51F1F` with a white serif "R";
  - empty `public/.nojekyll`.
- [ ] **Step 7: SEO in `layout.tsx`:**
  - `metadataBase: new URL('https://abbasireza.github.io')`; title default `Reza Abbasi`, template `%s · Reza Abbasi`; the site description;
  - `openGraph.images: ['/og.jpg']` (file arrives in Task 13); `twitter.card: 'summary_large_image'`;
  - JSON-LD `Person`: name, jobTitle, affiliation EPFL, alumniOf Sharif University of Technology + Isfahan University of Technology, url, image `/avatar.jpg`, sameAs Scholar/GitHub/LinkedIn. No email.
  - `sitemap.ts` and `robots.ts` with `export const dynamic = 'force-static'` (confirm static-export rules for metadata routes via Context7).
- [ ] **Step 8:** Run `npm test && npm run build && npm run check`. Expected: PASS.
- [ ] **Step 9:** Commit `feat(content): migrate profile, publications, news, projects and CV`.

### Task 12: CLIP binding demo

**Files:**
- Create: `scripts/binding-demo/draw_shapes.py`, `scripts/binding-demo/compute_scores.py`, `scripts/binding-demo/scenes.json` (generated), `public/demo/*.webp`, `content/demo/binding.json`, `src/lib/bindingDemo.ts`, `src/lib/__tests__/bindingDemo.test.ts` (+ fixture under `__tests__/fixtures/public/demo/`), `src/components/home/BindingDemo.tsx`
- Modify: `src/app/page.tsx`, `src/components/home/HomePageClient.tsx`, `content/about.toml` (a `demo` section between `selected` and `news`, title "Try it: the binding problem"), `scripts/check-site.mjs`

**Interfaces:**
- Produces (in `bindingDemo.ts`):
  - `interface BindingCaption { text: string; correct: boolean; cosine: number; prob: number }`
  - `interface BindingExample { id: string; image: string; alt: string; captions: [BindingCaption, BindingCaption] }`
  - `interface BindingDemoData { model: string; pretrained: string; created: string; env: Record<string, string>; summary: { scenes: number; closeOrWrong: number; margin: number; minProb: number; maxProb: number }; note: string; examples: BindingExample[] }`
  - `validateBindingDemo(data: unknown, file: string, publicDir?: string): BindingDemoData` throws `ContentError` when:
    - there are no examples;
    - an example doesn't have exactly one correct caption;
    - a prob falls outside [0,1], or the pair doesn't sum to 1 ± 0.01;
    - an `image` doesn't start with `/demo/` or is missing under `publicDir`;
    - `note` is empty.
- Scripts (PEP 723 inline deps; Reza's Python rules):
  - `draw_shapes.py --out public/demo --spec scripts/binding-demo/scenes.json --seed 0` renders 12 scenes as 512×512 WebP. Each scene has two objects, left and right, with distinct shapes from {cube, sphere, cylinder} and distinct colours from {red, blue, green, yellow}, flat-shaded on a light ground. It writes `scenes.json` as `[{ id, image, objects: [{shape, colour}, {shape, colour}] }]`.
  - `compute_scores.py --scenes scripts/binding-demo/scenes.json --out content/demo/binding.json --model ViT-L-14 --pretrained openai --margin 0.10`:
    - captions: correct `a {c1} {s1} and a {c2} {s2}`, swapped `a {c2} {s1} and a {c1} {s2}`;
    - L2-normalised CLIP embeddings; cosine; 2-way softmax of `100 × cosine`;
    - `summary.closeOrWrong` counts scenes with `prob(correct) < 0.5 + margin`;
    - `examples` are the scenes at the minimum, median and maximum `prob(correct)` (an honest spread, not the worst three);
    - records the torch/open_clip versions, device and seed in `env`; leaves `note` empty for the hand-written copy.
- `SectionConfig.type` gains `'demo'` with `demo?: BindingDemoData`; `page.tsx` loads it with `validateBindingDemo(JSON.parse(...), section.source)`.
- `BindingDemo({ data, title }: { data: BindingDemoData; title?: string })` (client), with state `exampleIndex` and `swapped`. It shows:
  - the image (320×320);
  - the current caption with its colour words in `<mark>`;
  - a `role="meter"` bar showing CLIP's 2-way preference for the displayed caption, with the cosine in mono;
  - a "Swap the colours" button (`aria-pressed`) and example thumbnails as a radio group;
  - an `aria-live="polite"` line: "CLIP's preference for this caption over the other: {p}%";
  - `data.note`, the summary line, and the credit "OpenAI CLIP ViT-L/14 · scores computed offline on {created}" with links to the ECCV'24 and CVPR'25 papers.

- [ ] **Step 1: Write the failing tests:** a valid fixture passes. Two correct captions throws `/exactly one correct/`. Probs summing to 1.2 throws `/sum/`. A missing image throws `/not found/`. An empty note throws `/note/`.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/bindingDemo.test.ts`. Expected: FAIL. Then implement `bindingDemo.ts` until it passes.
- [ ] **Step 3:** Run `uv run scripts/binding-demo/draw_shapes.py …` and `uv run scripts/binding-demo/compute_scores.py …` (the first run downloads about 0.9 GB of weights). Inspect all 12 scores.
- [ ] **Step 4:** Write `note` to match the actual numbers. It must name the range, the count within the margin, and "one model, rendered scenes"; no claim beyond the data.
- [ ] **Step 5:** Wire the section and component. Add check-site assertions: `out/index.html` contains `role="meter"` and `ViT-L/14`.
- [ ] **Step 6:** Run `npm test && npm run build && npm run check`. Expected: PASS.
- [ ] **Step 7:** Commit `feat(demo): CLIP attribute-binding demo with precomputed scores`.

### Task 13: Generated assets: CV PDF, OG image, screenshots

**Files:**
- Create: `scripts/make-cv-pdf.mjs`, `scripts/make-og.mjs`, `scripts/screenshots.mjs`, `public/assets/pdf/Reza_Abbasi_CV.pdf`, `public/og.jpg`
- Modify: `package.json` (devDep `playwright`; scripts `cv:pdf`, `og`, `shots`), `scripts/check-site.mjs`, `.gitignore` (`/screenshots/`)

**Interfaces:**
- All scripts take `--base` (default `http://localhost:4173`; serve with `npx serve out -l 4173`).
- `make-cv-pdf.mjs`: `goto('/cv/')`, `emulateMedia({ media: 'print' })`, `page.pdf({ path: 'public/assets/pdf/Reza_Abbasi_CV.pdf', format: 'A4', margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' } })`.
- `make-og.mjs`: viewport 1200×630; set `localStorage['theme-storage']` to light before load; screenshot the top of `/` to `public/og.jpg` (JPEG quality 85).
- `screenshots.mjs`: captures `/`, `/publications/`, `/projects/`, `/cv/` and `/404.html` at widths 390/768/1280, in light and dark, to `screenshots/<page>-<width>-<theme>.png`. It exits 1 on any console error or when `scrollWidth > innerWidth`.

- [ ] **Step 1:** Add check-site assertions: `out/og.jpg` exists; `out/assets/pdf/Reza_Abbasi_CV.pdf` exists, and its `pdftotext` output contains `EPFL` but neither `gmail` nor the unpublished paper's title. Run them. Expected: FAIL.
- [ ] **Step 2:** `npm i -D playwright && npx playwright install chromium`; build; serve; run `cv:pdf` and `og`; rebuild.
- [ ] **Step 3:** Run `npm run check && npm run shots`. Expected: PASS; 30 screenshots written.
- [ ] **Step 4:** Commit `chore(assets): generated CV PDF and Open Graph image`.

### Task 14: Deployment, README, final verification

**Files:**
- Modify: `.github/workflows/deploy.yml`, `README.md` (rewrite)

**Interfaces:**
- `deploy.yml`:
  - triggers: `push` (main), `pull_request` (main), `workflow_dispatch`; `concurrency: { group: pages, cancel-in-progress: false }`; permissions as in PRISM.
  - `build` job: checkout@v4 → setup-node@v4 (`node-version-file: .nvmrc`, `cache: npm`) → `npm ci` → `npm test` → `npm run lint` → `npm run build` → `npm run check` → upload-pages-artifact@v3 on `./out` (skipped on PRs).
  - `deploy` job: `needs: build`, `if: github.event_name != 'pull_request'`, environment `github-pages`, deploy-pages@v4.
- `README.md` covers:
  - What the site is.
  - **How to update** in the github.com editor:
    - add a paper: paste the BibTeX, add `abbr`/`selected`/`description`/`preview`, upload the teaser to `public/papers/`;
    - add news: append `[[news]]` with `date = "YYYY-MM"`;
    - replace the CV PDF at `public/assets/pdf/Reza_Abbasi_CV.pdf`;
    - edit the bio in `content/bio.md`.
  - What a failed build means: the live site is unchanged; read the message in the Actions tab.
  - Local dev: `npm ci && npm run dev`.
  - Deployment: Pages Source must be "GitHub Actions". Rollback: set the source to the `gh-pages` branch.
  - Regenerating the demo and the CV PDF.
  - Credits: PRISM, MIT, @f2748db.

- [ ] **Step 1:** Write the workflow and README.
- [ ] **Step 2: Gate checks.** `npm test && npm run lint && npm run build && npm run check` → PASS.
  - Add a news item with `date = "Sept"` → build fails naming `content/news.toml`; revert.
  - Duplicate a bib key → build fails naming the key; revert.
- [ ] **Step 3: Budgets.** Use Playwright's Chromium as `CHROME_PATH`:
  - `npx lighthouse http://localhost:4173/ --form-factor=mobile --only-categories=performance,accessibility,best-practices,seo --chrome-flags="--headless=new"`, and the same for `/publications/` → each score ≥ 95;
  - `next build`'s "First Load JS" for `/` ≤ 130 kB;
  - `npx @axe-core/cli` on the four pages → 0 serious/critical;
  - `npx linkinator ./out --recurse --skip "scholar.google.com"` → 0 broken.
- [ ] **Step 4:** Commit `ci: build and check on PRs, deploy Pages from main` and `docs: how to update the site`.
- [ ] **Step 5: Hand-off to Reza (stop here until Reza says go).** Share:
  - the screenshots;
  - the drafted bio, takeaways and news dates;
  - any flags (Spuriosity authors, unmatched project repos).
  On go: `git push -u origin redesign` (no `gh` CLI, so Reza opens the PR from the URL git prints). Reza then checks Settings › Pages › Source = GitHub Actions and merges. Afterwards: confirm the deploy is green, smoke-test the live site, edit `content/news.toml` on github.com once, and confirm it appears.
