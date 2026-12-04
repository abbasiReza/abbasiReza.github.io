# Pen on paper: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild every page of abbasireza.github.io in the "pen on paper" look, keeping content, pages and deploy checks.

**Architecture:** The data layer (`src/lib/`, `content/`, `src/app/page.tsx`, `src/app/[slug]/page.tsx`) is kept. Every component is rewritten on a two-column sheet (handwritten margin, printed body) styled by one plain-CSS stylesheet. Pen marks are inline SVG components. Tailwind and the icon and theme packages are removed last.

**Tech Stack:** Next.js 15 static export, React 19, react-markdown 10, plain CSS, `next/font/google` (STIX Two Text, Reenie Beanie), Vitest, Playwright for screenshots.

**Spec:** `plan/2026-12-04-pen-on-paper.md`

## Global Constraints

- Branch `pen-on-paper`. Nothing is committed or pushed without Reza's word.
- No wording in `content/` changes, except `==…==` marks added to `hero.tagline`.
- The formal register stays: no contractions, "Prof." titles, first person.
- The unpublished VILAB paper and the plain-text email must not appear anywhere (existing checks).
- The pen layer (`.hand`, SVG marks) never carries content needed to understand the page.
- Kept hooks: `id="hero-name"`, heading ids `selected-research` / `news` / `timeline` / `about-section`, `<article data-card="selected" data-section data-pub>`, `data-pub`, `data-cv-pub`, the sr-only "(equal contribution)" and the visible "* Equal contribution".
- Colours (light): paper `#fff`, text `#161616`, dim `#55534f`, ink `#2a3d9a`, rule `#efb1ad`, highlighter `rgb(255 232 70)`. Dark values follow `prefers-color-scheme` only.
- Margin column 172 px, gap 34 px, body at most 700 px; the margin folds away under 760 px.
- Files stay under 400 lines.

## Review Focus

1. Unbalanced or empty highlight marks (`a == b`, `====`, `==x`) stay literal and never swallow text. Test: Task 1.
2. A CV heading with " · " but no year (`EPFL · VILAB`) is not split; one without " · " stays whole. Test: Task 1.
3. No first-author paper, only first-author papers, or interleaved ones: runs stay in order and no paper is dropped. Test: Task 1.
4. A selected paper without a `preview` image shows a labelled blank print instead of a broken image. Check: Task 3 (temporary local edit, reverted).
5. Six navigation items or a long title: the margin navigation never overlaps the first row's margin content. Check: Task 2 (min-height from the item count).

## File structure

| File | Responsibility |
|---|---|
| `src/lib/highlight.ts` | `==…==` marks: split, strip, remark plugin |
| `src/lib/publicationFormat.ts` | + `firstAuthorRuns`, `primaryLink` |
| `src/lib/cv.ts` | + `splitPeriod` |
| `src/components/pen/Marks.tsx` | `PenFilter`, `PenUnderline`, `PenCircle`, `PenBrace`, `PenArrow` |
| `src/components/layout/Sheet.tsx` | `Sheet` (frame, margin nav, footer), `Row`, `PageTitle` |
| `src/components/ui/Markdown.tsx` | `Markdown`, `Marked` (highlight-aware) |
| `src/components/home/{HomePage,Intro,SelectedResearch,News,Education,About}.tsx` | Homepage |
| `src/components/publications/{PaperEntry,PublicationsPage,PaperLinks,AuthorList}.tsx` | Papers |
| `src/components/pages/{DynamicPage,ProjectsPage,CvPage,CvPublications}.tsx` | Subpages |
| `src/app/{globals,pages,print}.css` | Base and pen system; page parts; print and PDF |

Deleted: `layout/{Navigation,Footer}.tsx`, `home/{Hero,SectionHeader,SelectedPublications,Timeline}.tsx`, `pages/{CardPage,TextPage}.tsx`, `publications/{PublicationsList,VenueBadge}.tsx`, `ui/{ThemeProvider,ThemeToggle}.tsx`, `lib/stores/themeStore.ts`, `lib/utils.ts`, `postcss.config.mjs`.

---

### Task 1: Text helpers

**Files:** Create `src/lib/highlight.ts`, `src/lib/__tests__/highlight.test.ts`. Modify `src/lib/publicationFormat.ts`, `src/lib/cv.ts` and their tests.

**Interfaces (produced):**
- `splitHighlights(text: string): Array<{ text: string; marked: boolean }>`
- `stripHighlights(text: string): string`
- `remarkHighlight(): (tree: MdNode) => void` (text nodes become `{ type: 'highlight', data: { hName: 'mark' }, children: [text] }`)
- `firstAuthorRuns(pubs: Publication[]): Array<{ firstAuthor: boolean; items: Publication[] }>`
- `primaryLink(pub: Publication): string | undefined` (project page, else the first of `paperLinks`)
- `splitPeriod(heading: string): { title: string; period?: string }` (last " · ", only when the tail has a digit)

- [ ] **Step 1: failing tests**

```ts
// highlight.test.ts
expect(splitHighlights('on ==vision-language models==: how')).toEqual([
  { text: 'on ', marked: false }, { text: 'vision-language models', marked: true }, { text: ': how', marked: false }]);
expect(splitHighlights('a == b and ==== and ==x')).toEqual([{ text: 'a == b and ==== and ==x', marked: false }]);
expect(splitHighlights('')).toEqual([]);
expect(stripHighlights('==a== b ==c==')).toBe('a b c');
// remarkHighlight on { type:'root', children:[{ type:'paragraph', children:[{ type:'text', value:'x ==y== z' }] }] }
// → paragraph children: text 'x ', highlight(hName 'mark', text 'y'), text ' z'; inlineCode nodes untouched

// publicationFormat.test.ts
// runs: [] → []; [F,F,O,O] → 2 runs; [O,F,O] → 3 runs; order and count preserved
// primaryLink: projectUrl wins; else doi/url; else arXiv; none → undefined

// cv.test.ts
expect(splitPeriod('PhD, EPFL · 2026–present')).toEqual({ title: 'PhD, EPFL', period: '2026–present' });
expect(splitPeriod('A · B · Jan 2022 – Sep 2024')).toEqual({ title: 'A · B', period: 'Jan 2022 – Sep 2024' });
expect(splitPeriod('EPFL · VILAB')).toEqual({ title: 'EPFL · VILAB' });
expect(splitPeriod('Skills')).toEqual({ title: 'Skills' });
```

- [ ] **Step 2:** `rtk proxy npx vitest run` → the new tests fail.
- [ ] **Step 3:** implement. Highlight pattern: `/==([^=\s](?:[^=]*[^=\s])?)==/g`.
- [ ] **Step 4:** `rtk proxy npx vitest run` → all pass.

### Task 2: Stylesheet, pen marks, sheet frame

**Files:** Rewrite `src/app/globals.css`, `src/app/layout.tsx`. Create `src/app/pages.css`, `src/app/print.css`, `src/components/pen/Marks.tsx`, `src/components/layout/Sheet.tsx`, `src/components/ui/Markdown.tsx`. Modify `src/components/ui/MarkdownLink.tsx`.

**Interfaces (produced):**
- `Sheet({ current, lead, children }: { current: string; lead: ReactNode; children?: ReactNode })`: `current` is the page's `href` from `config.navigation` ("" on the 404). Renders the margin navigation (every item; the current one inside a `PenCircle`), `<main>` with `lead` as the first row, then `children`, then the handwritten "last updated D Mon YYYY" (build date).
- `Row({ margin, children, as = 'div', className }: …)`: one `[margin | body]` grid row.
- `PageTitle({ title, description, aside }: …)`: printed running "Reza Abbasi" link, pen-underlined `<h1>`, optional description and `aside`.
- `Markdown({ children, inline }: { children: string; inline?: boolean })`: react-markdown with `remarkHighlight` and `MarkdownLink`; `inline` unwraps the paragraph.
- `Marked({ text }: { text: string })`: a plain string with `==…==` rendered as `<mark>`.
- CSS classes: `.sheet .row .margin .body .hand .pen .date .note .photo .tape .fig .small .links`; variables `--paper --text --dim --ink --rule --hl --font-print --font-hand`.

- [ ] Fonts: `STIX_Two_Text({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-print' })`, `Reenie_Beanie({ weight: '400', subsets: ['latin'], variable: '--font-hand', preload: false })`.
- [ ] `layout.tsx` drops `ThemeProvider`, `Navigation`, `Footer` and the theme script; keeps metadata, JSON-LD, the locale script and `LocaleProvider`; adds `<PenFilter />`.
- [ ] Load motion: `h1 .pen` draws (0.7 s), `mark` sweeps (0.5 s, 0.5 s delay); both off under `prefers-reduced-motion`.
- [ ] Navigation height reserved on the lead: `min-height: calc(var(--nav-items) * 44px + 12px)` above 760 px.
- [ ] Verify: `npx tsc --noEmit` clean (pages still compile against old components until Tasks 3 to 5).

### Task 3: Homepage

**Files:** Rewrite `src/components/home/HomePage.tsx`, `News.tsx`, `About.tsx`. Create `Intro.tsx`, `SelectedResearch.tsx`, `Education.tsx`, `src/components/publications/PaperEntry.tsx`. Rewrite `publications/AuthorList.tsx`, `PaperLinks.tsx`. Modify `content/about.toml` (tagline marks), `scripts/check-site.mjs` (`markdownText` drops `==`).

**Interfaces:**
- Consumes: `Sheet`, `Row`, `Markdown`, `Marked`, marks, `firstAuthorRuns`, `primaryLink`.
- Produces: `PaperEntry({ pub, figure, card, query }: { pub: Publication; figure?: boolean; card?: string; query?: string })`. `card` is the about.toml section id and adds the `data-card` hooks; `query` highlights matches in the title and authors.
- `HomePage({ data }: { data: HomePageLocaleData })` keeps its exported types, so `src/app/page.tsx` only loses nothing.

- [ ] Tagline in `content/about.toml`: `==vision-language models==` and `==where that alignment fails==`.
- [ ] Papers: one `Row` per run of `firstAuthorRuns`; first-author runs get the brace and the "first author" note.
- [ ] Link labels: `paper`, `arXiv`, `code`, `project page`, `bibtex` (copies; "copied" for 2 s).
- [ ] Verify: `npm run build && npm run check` → all checks pass; screenshot `/` at 1280 and 390.
- [ ] Review Focus 4: remove one `preview` locally, rebuild, look, restore.

### Task 4: Publications page

**Files:** Create `src/components/publications/PublicationsPage.tsx` (client). Delete `PublicationsList.tsx`, `VenueBadge.tsx`.

- [ ] Year in the margin (`<h2 class="hand" id="year-YYYY">`), entries as `<li data-pub>` without figures.
- [ ] Filter: handwritten buttons `all (10)`, `conference (3)`, …; `aria-pressed`; the active one circled.
- [ ] Find: `<label class="find hand">find: <input type="search"></label>`; typed text in the hand font; matches highlighted through `PaperEntry`'s `query`.
- [ ] Award: `<span class="hand award">Oral<PenCircle /></span>` after the venue.
- [ ] Verify: build, check, screenshots; type "clip" in a Playwright run and confirm marks appear and the list narrows.

### Task 5: Projects, CV, 404, print

**Files:** Create `src/components/pages/ProjectsPage.tsx`, `CvPage.tsx`. Rewrite `CvPublications.tsx`, `DynamicPage.tsx`, `src/app/not-found.tsx`, `src/app/print.css`. Modify `scripts/make-cv-pdf.mjs` (identity selector `.cv-body p`). Delete `CardPage.tsx`, `TextPage.tsx`.

- [ ] Projects: subtitle as the margin note; printed title link, text, comma-separated tags.
- [ ] CV: `h2` handwritten; `h3` through `splitPeriod`, the period as `<span class="when hand">` placed in the margin; "PDF" link in the title's `aside`.
- [ ] Print: only the CV body; no margin, rule, pen or highlighter; the period back on the heading line; STIX Two Text throughout.
- [ ] Verify: build, check; `npm run cv:pdf` to a scratch path; the PDF is typeset only and lists every paper.

### Task 6: Assets, scripts, README

**Files:** Rewrite `public/favicon.svg`. Regenerate `public/og.jpg`, `public/assets/pdf/Reza_Abbasi_CV.pdf`. Modify `scripts/screenshots.mjs`, `scripts/make-og.mjs` (no `theme-storage`), `README.md`.

- [ ] Favicon: a pen "R" over a highlighter stroke on white.
- [ ] README: the look in two lines, `==…==`, the `### Title · period` convention, credits, pointer to the spec.

### Task 7: Remove what nothing uses

**Files:** Delete the files listed under "Deleted". Modify `package.json`, `package-lock.json`.

- [ ] Remove `tailwindcss`, `@tailwindcss/postcss`, `lightningcss`, `lightningcss-linux-x64-gnu`, `@headlessui/react`, `@heroicons/react`, `lucide-react`, `next-themes`, `clsx`. Keep `zustand` (locale store).
- [ ] Verify: `rm -rf node_modules .next out && npm ci && npm test && npm run lint && npm run build && npm run check`.

### Task 8: Whole-site verification

- [ ] `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run check`.
- [ ] `npm run shots`: every page at 390, 768, 1280, light and dark; no console errors, no horizontal scroll; look at each image.
- [ ] Reduced motion and JavaScript off: the homepage reads completely.
- [ ] Fresh-eyes code review of the whole diff; fix what it finds.

## Rulings

- The plan-review pause is skipped and execution is Native: Reza asked to "brainstorm … and design it completely", and chose Native for the earlier plans in this repository. Cost if wrong: Reza reads the plan after the build.
- Commit steps are left out: commits wait for Reza's word. Proposed split afterwards: helpers; look and components; assets and docs; dependency removal.
