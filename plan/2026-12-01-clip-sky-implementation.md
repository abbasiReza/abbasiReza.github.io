# CLIP Sky Hero Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the homepage headline and the "Train a tiny CLIP" playground with a dark hero band whose celestial globe shows 48 photos and their captions as stars placed by CLIP ViT-L/14.

**Architecture:** An offline uv script turns a hand-written photo list into `content/demo/clip-sky.json` (unit-sphere coordinates) and small WebP thumbnails. The server validates the data and renders the band, a still SVG frame of the globe, an About block and a method note. A small client island (canvas) animates the globe over the still frame. All sphere math lives in a pure, unit-tested module.

**Tech Stack:** Next.js 15.5 static export, React 19, Tailwind v4, TypeScript, Vitest, Playwright (browser checks), Python via uv (open_clip, torch, numpy, pillow).

**Spec:** `plan/2026-12-01-clip-sky.md` (approved by Reza on 2026-12-01).

## Global Constraints

- Static export only; no new npm dependencies; canvas and SVG are drawn by hand.
- Homepage First Load JS ≤ 130 kB; Lighthouse mobile ≥ 95 in all four categories on `/` and `/publications/` (target 100); axe: 0 violations on `/`, `/publications/`, `/projects/`, `/cv/`, light and dark.
- No runtime requests to other sites: photos are served from `public/sky/`, fonts are already self-hosted.
- Existing privacy checks keep passing: no plain-text email in built HTML; the unpublished paper's title never appears (checked by hash).
- Model: open_clip `ViT-L-14-quickgelu` with `pretrained="openai"`; shown to visitors as "CLIP ViT-L/14".
- Tagline, verbatim: `I work on vision–language models: how CLIP-style models tie images and words into one shared space, and where that space breaks.` (U+2013 in "vision–language").
- Legend, verbatim: `● photo ● caption · placed on a sphere by CLIP ViT-L/14 · drag to turn`.
- The band is dark in both themes; the header is unchanged; photos and captions are chosen by hand, never by CLIP.
- Reduced motion: no turning, no opening, no automatic reveals. A Pause button stops all motion (WCAG 2.2.2).
- Phones: the band stacks with the globe on top (≥ 280 px wide). Sideways drag turns the globe and vertical swipes scroll the page (`touch-action: pan-y`).
- Conventional Commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The index holds unrelated staged deletions until Task 1, so commit with explicit pathspecs. Nothing is pushed.
- Python: uv with PEP 723 inline dependencies, ruff-clean. JS tests: `rtk proxy npm test` (RTK's filter breaks Vitest output).

## Review Focus

- A phone user swipes vertically over the globe: the page must scroll, not trap the gesture (Task 6, `touch-action` and drag checks).
- The window is resized or a phone rotates mid-animation: the globe re-measures and stays sharp, never stretched (Task 6, resize check).
- A photo fails to load (offline, blocked): the card hides cleanly, with no broken-image icon and no page error (Task 6, aborted-photo check).
- The visitor switches the site theme: the band stays dark and readable (Task 6, band colour check in both themes; Task 7, axe in both themes).
- The tab is hidden for a minute or frames drop: no jump and no replayed opening (Task 4, `clampDt` and `openingProgress` tests).

---

### Task 1: Clean slate: commit the design, the portrait swap, and remove the playground

**Files:**
- Commit as-is: `plan/2026-12-01-clip-sky.md`, `plan/2026-12-01-clip-sky-implementation.md`
- Commit as-is: `public/avatar2.webp`, `public/avatar2.jpg`, deletions of `public/avatar.webp` and `public/avatar.jpg`, `content/config.toml`, `src/app/layout.tsx`, `src/components/home/Hero.tsx`, `public/og.jpg`
- Delete: `src/components/home/ClipPlayground.tsx` (untracked), `src/lib/contrastive.ts`, `src/lib/__tests__/contrastive.test.ts`, `src/lib/clipPlayground.ts`, `src/lib/__tests__/clipPlayground.test.ts`, `scripts/clip-playground/`, `content/demo/clip-playground.json`, `public/demo/clip/`
- Modify: `content/about.toml` (drop the `playground` section), `src/components/home/HomePage.tsx` and `src/app/page.tsx` (drop the `playground` type, case and imports), `src/lib/__tests__/content.test.ts` (JSON-parse tests use the file name `demo/clip-sky.json`), `README.md` (drop the playground paragraph), `scripts/check-site.mjs`

**Interfaces:**
- Produces: `SectionConfig['type']` = `'markdown' | 'publications' | 'list' | 'timeline'`; no `playground` field.

- [ ] **Step 1: Archive and commit the docs.** Save the uncommitted playground work for reference: `git diff -- src content scripts README.md > <workspace>/playground-wip.patch` and copy `src/components/home/ClipPlayground.tsx` into the workspace. Then:
  `git add plan/2026-12-01-clip-sky.md plan/2026-12-01-clip-sky-implementation.md && git commit -m "docs: design and plan for the CLIP sky hero" -- plan/2026-12-01-clip-sky.md plan/2026-12-01-clip-sky-implementation.md`
- [ ] **Step 2: Commit the portrait swap.** Stage only its paths, then `git commit -m "feat(profile): new portrait" -- <those paths>`. Expected: `git show --stat HEAD` lists exactly the 8 portrait paths.
- [ ] **Step 3: Write the failing check.** In `scripts/check-site.mjs`, replace the "CLIP training playground" block with:

```js
// --- No interactive demos left from earlier designs ---
{
  const html = raw.get('index.html') ?? '';
  check(!html.includes('data-clip-playground'), 'out/index.html still contains the CLIP playground');
  check(!existsSync(join(OUT, 'demo/clip')), 'out/demo/clip/ still ships playground images');
  check(!existsSync(join(OUT, 'demo/scene-01.webp')), 'out/demo/ still ships the removed binding-demo images');
}
```

- [ ] **Step 4: Verify RED.** Run `npm run build && npm run check`. Expected: FAIL with "still contains the CLIP playground".
- [ ] **Step 5: Remove the playground** (files and wiring listed above).
- [ ] **Step 6: Verify GREEN.** Run `rtk proxy npm test && npm run lint && npx tsc --noEmit && npm run build && npm run check`. Expected: tests pass (contrastive and clipPlayground suites gone), "check-site: all … checks passed".
- [ ] **Step 7: Commit.** `git add -A content/about.toml src scripts README.md content/demo public/demo` (deletions included), then `git commit -m "refactor(home): remove the binding demo and the CLIP playground"`. Expected: `git status --short` shows nothing staged.

### Task 2: Validated data format

**Files:**
- Create: `src/lib/skyTypes.ts`, `src/lib/clipSky.ts`, `src/lib/__tests__/clipSky.test.ts`, `src/lib/__tests__/fixtures/public/sky/test.webp` (any tiny file)

**Interfaces:**
- Consumes: `fail`, `asTable`, `asArray`, `requiredText` from `src/lib/validateContent.ts`.
- Produces (`skyTypes.ts`, types only, client-safe): `export type Vec3 = [number, number, number]`; `export interface SkyCredit { author: string; url?: string }`; `export interface SkyPair { id: string; caption: string; photo: string; credit: SkyCredit; image: Vec3; text: Vec3 }`; `export interface ClipSkyData { model: string; pretrained: string; created: string; env: Record<string, string>; method: string; pairs: SkyPair[]; note: string }`.
- Produces (`clipSky.ts`, server only): `validateClipSky(data: unknown, file: string, publicDir?: string): ClipSkyData` (default `publicDir` = `<cwd>/public`) and `modelLabel(data: Pick<ClipSkyData, 'model' | 'pretrained'>): string`.

- [ ] **Step 1: Write the failing tests.** Use a valid fixture with 8 pairs, photos `/sky/test.webp`, unit vectors, and fixture public dir `src/lib/__tests__/fixtures/public`:

```ts
it('accepts a valid file and returns typed pairs', () => expect(validateClipSky(valid(), F, PUB).pairs).toHaveLength(8));
it('rejects an empty note', () => expect(() => validateClipSky({ ...valid(), note: ' ' }, F, PUB)).toThrow(/note/));
it('rejects fewer than 8 or more than 64 pairs', ...);          // /pairs/
it('rejects a vector that is not 3 finite numbers', ...);        // /pairs\[0\]\.image/
it('rejects a vector off the unit sphere by more than 1e-3', ...); // /pairs\[0\]\.text.*unit/
it('rejects a photo outside /sky/ or missing from public/', ...); // /pairs\[0\]\.photo/
it('rejects duplicate pair ids', ...);                            // /duplicate/
it('rejects a credit without an author', ...);                    // /credit/
it('accepts a credit without a url but rejects a non-https url', ...); // /credit\.url/
it('labels OpenAI quickgelu weights as "OpenAI CLIP ViT-L/14"', () =>
  expect(modelLabel({ model: 'ViT-L-14-quickgelu', pretrained: 'openai' })).toBe('OpenAI CLIP ViT-L/14'));
```

- [ ] **Step 2: Verify RED.** Run `rtk proxy npx vitest run src/lib/__tests__/clipSky.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `skyTypes.ts` and `clipSky.ts`, following `validateNews` (named file and field paths in every error). Pairs: 8–64.
- [ ] **Step 4: Verify GREEN.** Same command. Expected: all pass; then `rtk proxy npm test`, all pass.
- [ ] **Step 5: Commit** `feat(sky): validated data format for the CLIP sky` (the four files).

### Task 3: Photos, captions and the data script

**Files:**
- Create: `scripts/clip-sky/photos.toml`, `scripts/clip-sky/make_sky.py`, `content/demo/clip-sky.json`, `public/sky/<picsum id>.webp` ×48

**Interfaces:**
- Consumes: `validateClipSky` (Task 2) as the acceptance test for the output.
- Produces: `content/demo/clip-sky.json` matching `ClipSkyData`, with `id` = `"p<picsum id>"`, `photo` = `"/sky/<picsum id>.webp"`, `credit` = `{ author, url }` (Unsplash page), `method` = `"each modality centred; joint PCA to 3-D; normalised onto the unit sphere"`, and `note` written by hand.

- [ ] **Step 1: Pick and caption.** Candidates: the first 150 of every 6th entry in Lorem Picsum's `/v2/list` catalogue (pages 1–11, 100 per page). Look at them and pick 48 by hand for variety: landscapes, water, cities, interiors, objects, animals and people, with no near-duplicates. Write one caption per photo: plain, 3–9 words, starting lower-case, describing what is visible, and no place names unless certain. Record each as `[[photos]]` with `picsum`, `author`, `unsplash` (from the list's `url`) and `caption`. CLIP plays no part in this step.
- [ ] **Step 2: Write `make_sky.py`** (PEP 723: `open_clip_torch`, `torch`, `numpy`, `pillow`). CLI: `--photos scripts/clip-sky/photos.toml --out content/demo/clip-sky.json --images public/sky --cache <dir>`.
  - Download `https://picsum.photos/id/<id>/448/448.jpg` into the cache.
  - Encode with `ViT-L-14-quickgelu`/`openai` on CPU.
  - L2-normalise; subtract each modality's mean and re-normalise. Joint PCA to 3 dimensions (SVD of the centred joint matrix), then normalise each row.
  - Write 160×160 WebP (quality 80) thumbnails, and JSON with `note: ""`. Log the median pair angle, the median angle between any two stars, and the length of the mean vector (clumping).
  - Fail clearly on a malformed list: duplicate ids, empty captions, or a count other than 48.
- [ ] **Step 3: Run it.** `uv run scripts/clip-sky/make_sky.py`, then `uvx ruff check scripts/clip-sky/`. Expected: no "QuickGELU mismatch" warning; 48 thumbnails; ruff clean. Ledger the logged angles.
- [ ] **Step 4: Write the note by hand** (2–3 sentences of Markdown). Cover: each star is a photo or a caption; CLIP ViT-L/14 embeds both; each modality is centred (closing the modality gap the opening depicts); the three main directions place them on a sphere; photos and captions were chosen by hand.
- [ ] **Step 5: Verify.** Add a test `the committed sky data passes validation` to `clipSky.test.ts`: read the real file with `requireJsonContent('demo/clip-sky.json')` and expect 48 pairs. Run `rtk proxy npm test`. Expected: pass.
- [ ] **Step 6: Commit** `feat(sky): 48 hand-picked photos and captions placed by CLIP ViT-L/14`.

### Task 4: Sphere math

**Files:**
- Create: `src/lib/sky.ts`, `src/lib/__tests__/sky.test.ts`

**Interfaces:**
- Consumes: `Vec3` from `skyTypes.ts`.
- Produces: `rotate(p: Vec3, yaw: number, pitch: number): Vec3` (yaw about the vertical axis: `x' = x cos + z sin`, `z' = −x sin + z cos`; then pitch about the horizontal axis: `y' = y cos − z sin`, `z' = y sin + z cos`); `project(p: Vec3, cx: number, cy: number, radius: number): { x: number; y: number; depth: number }` (orthographic, screen y down); `slerp(a: Vec3, b: Vec3, t: number): Vec3`; `arcPoints(a: Vec3, b: Vec3, segments: number): Vec3[]`; `gapStart(p: Vec3, side: -1 | 1): Vec3` (= normalise `[x + side·2.4, y·0.5, z·0.5]`); `easeInOutCubic(t: number): number`; `openingProgress(elapsedMs: number): number` (0 until 1000 ms, then eased over 3000 ms, then 1); `clampDt(seconds: number): number` (into [0, 0.05]); `pickFacingPair(order: number[], from: number, isFacing: (pair: number) => boolean): { pair: number | null; next: number }`; `labelAnchor(star: { x: number; y: number }, center: { x: number; y: number }, distance: number): { x: number; y: number; side: 'left' | 'right' }` (radially outward; within 30 px of the centre, up-right at 45°); constants `SKY = { turnSeconds: 80, revealEveryMs: 4200, initialYaw: 0.6, initialPitch: 0.28, facingZ: 0.2, dprMax: 2 }`.

- [ ] **Step 1: Write the failing tests:**

```ts
expectClose(rotate([1, 0, 0], Math.PI / 2, 0), [0, 0, -1]);
expectClose(rotate([0, 1, 0], 0, Math.PI / 2), [0, 0, 1]);
// rotate keeps length for 20 seeded random unit vectors
expect(project([0.5, 0.5, 0.2], 100, 100, 50)).toEqual({ x: 125, y: 75, depth: 0.2 });
expectClose(slerp([1, 0, 0], [0, 1, 0], 0.5), [Math.SQRT1_2, Math.SQRT1_2, 0]);
// slerp(a, b, 0) = a, slerp(a, b, 1) = b, slerp(a, a, 0.3) = a
expect(arcPoints(a, b, 4)).toHaveLength(5);   // from a to b, all unit length
// gapStart: unit length; x < 0 for side −1 and x > 0 for side +1, for any unit p
expect(openingProgress(0)).toBe(0); expect(openingProgress(1000)).toBe(0);
expect(openingProgress(2500)).toBeCloseTo(0.5); expect(openingProgress(9e9)).toBe(1);
expect(clampDt(60)).toBe(0.05); expect(clampDt(-1)).toBe(0);
expect(pickFacingPair([3, 1, 2], 0, (p) => p !== 3)).toEqual({ pair: 1, next: 2 });
expect(pickFacingPair([3, 1, 2], 2, () => true)).toEqual({ pair: 2, next: 0 });
expect(pickFacingPair([3, 1, 2], 1, () => false)).toEqual({ pair: null, next: 1 });
expect(labelAnchor({ x: 150, y: 100 }, { x: 100, y: 100 }, 30)).toEqual({ x: 180, y: 100, side: 'right' });
expect(labelAnchor({ x: 50, y: 100 }, { x: 100, y: 100 }, 30)).toEqual({ x: 20, y: 100, side: 'left' });
// within 30 px of the centre: up-right at 45°, side 'right'
```

- [ ] **Step 2: Verify RED.** `rtk proxy npx vitest run src/lib/__tests__/sky.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `src/lib/sky.ts` (no DOM, no randomness).
- [ ] **Step 4: Verify GREEN.** Same command, then `rtk proxy npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(sky): tested sphere math`.

### Task 5: The band, the still globe, the About block and the method note (server)

**Files:**
- Create: `src/components/home/sky/StillGlobe.tsx`, `src/components/home/Intro.tsx`, `src/components/home/SkyNote.tsx`
- Modify: `src/components/home/Hero.tsx` (rewrite as the band), `src/components/home/HomePage.tsx` (band full-bleed outside the 1040 px container; Intro first inside it), `src/app/page.tsx` (load and validate the sky), `src/lib/validateContent.ts` (`HeroConfig = { tagline: string; role: string; bio: string; sky: string }`), `content/about.toml` (`[hero]`: drop `headline`, add `tagline` and `sky = "demo/clip-sky.json"`), `src/app/globals.css` (`--sky-*` tokens, identical in both themes), `src/lib/__tests__/content.test.ts`, `scripts/check-site.mjs`

**Interfaces:**
- Consumes: `ClipSkyData`, `validateClipSky`, `modelLabel` (Task 2); `rotate`, `project`, `SKY` (Task 4).
- Produces: `HeroContent = { tagline: string; roleMarkdown: string; bioMarkdown: string; sky: ClipSkyData }`. `<StillGlobe data={ClipSkyData} size={number} />` is an SVG with role="img", a globe circle, 6 meridians, 5 parallels and one `<circle data-star>` per star, at the final positions under `SKY.initialYaw` and `SKY.initialPitch`, back stars dimmer. The band root carries `data-clip-sky`; its right column is the slot that Task 6 wraps with the client island.

- [ ] **Step 1: Write the failing tests.**
  - `content.test.ts`: `validateHero` requires `tagline` and `sky`, and returns `{ tagline, role, bio, sky }`.
  - `check-site.mjs`: replace the "Homepage identity" needles with `'I work on vision–language models'` and `'PhD student at EPFL, advised by'`, and add:

```js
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
```

- [ ] **Step 2: Verify RED.** `rtk proxy npm test` (validateHero cases fail), then `npm run build && npm run check`. Expected: FAIL on the new hero checks.
- [ ] **Step 3: Implement.**
  - Band layout per the spec's sketch: role line, then the name as `<h1 id="hero-name">` in serif, then the tagline, then the existing link row (EmailLink, CV, Scholar, GitHub, LinkedIn), all in sky-ink on the dark gradient. The right column holds `StillGlobe` plus the legend (verbatim).
  - `Intro`: "About" SectionHeader, bio Markdown and the portrait (the old Hero figure styles, `avatar2.webp`, 320×400).
  - `SkyNote`: `<details>` "What am I looking at?" with the note Markdown, then "Photos from Unsplash by" + linked photographer names.
  - Mobile: the globe column comes first, then the text.
- [ ] **Step 4: Verify GREEN.** `rtk proxy npm test && npm run lint && npx tsc --noEmit && npm run build && npm run check`. Expected: all pass. Look at a 1280 px and a 390 px screenshot of `/`.
- [ ] **Step 5: Commit** `feat(home): dark hero band with a still CLIP sky, about block and method note`.

### Task 6: The animated sky (client island)

**Files:**
- Create: `src/components/home/sky/ClipSky.tsx` (`'use client'`), `src/components/home/sky/drawSky.ts`, `scripts/check-sky.mjs`
- Modify: `src/components/home/Hero.tsx` (wrap the slot: `<ClipSky data={sky}>{<StillGlobe … />}</ClipSky>`, so the still frame stays server-rendered), `package.json` (`"check:sky": "node scripts/check-sky.mjs"`)

**Interfaces:**
- Consumes: Task 4's functions and `SKY`; `ClipSkyData`.
- Produces: the root `[data-clip-sky-stage]` exposes `data-state` (`opening` | `turning` | `paused` | `still` | `offscreen`), `data-yaw` (3 decimals) and `data-revealed` (pair id or empty). It contains a canvas (`touch-action: pan-y`, backing store = CSS size × min(devicePixelRatio, 2)), a Pause button (`aria-pressed`), the photo card (`img` from `pair.photo`, hidden on error), the caption pill, and a polite live region that is used only for keyboard-triggered reveals.
  - Keyboard on the focusable stage: ArrowLeft/ArrowRight turn the globe; Enter/Space reveals the next pair.
  - Hover: the nearest facing star within 16 px lights its pair and holds it until the pointer leaves.
  - The still frame hides once the canvas has drawn.
  - The loop stops when off-screen (IntersectionObserver) and in reduced motion. Reduced motion shows one pair, no turning and no auto-reveal.
  - Photos load on reveal, and the next one is preloaded.

- [ ] **Step 1: Write the failing browser check** `scripts/check-sky.mjs` (Playwright against `http://localhost:4173/`, same style as the earlier checks, exit 1 on any failure). Assertions:
  - Desktop, light: `data-state` goes from `opening` to `turning` within 6 s, and `data-yaw` changes over 1 s.
  - Within 10 s, `data-revealed` is set, the card image is visible with src under `/sky/`, and the pill text equals that pair's caption from `content/demo/clip-sky.json`.
  - Pause: `aria-pressed="true"`, state `paused`, and yaw unchanged over 1 s; pressing it again resumes `turning`.
  - Keyboard: focus the stage; Enter changes `data-revealed`, and ArrowRight changes `data-yaw`.
  - Scrolling to the page bottom makes the state `offscreen` within 1.5 s; scrolling back gives `turning`.
  - Reduced motion (`emulateMedia`): state `still`, yaw constant over 1.5 s, one pair revealed.
  - JavaScript disabled: 96 `[data-star]` circles are visible.
  - 390 px: no horizontal overflow; canvas `touch-action` is `pan-y`; globe ≥ 280 px wide; a horizontal pointer drag changes yaw.
  - Resizing from 1280 to 800 px: `canvas.width === Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2))`.
  - With `/sky/*` requests aborted: after a reveal the card is hidden and there are no page errors.
  - Dark theme (`colorScheme: 'dark'`): the band's computed background equals the light theme's.
  - No console errors except in the aborted-photo case.
- [ ] **Step 2: Verify RED.** `npm run build`, then `npm run check:sky` (the server already serves `out/` at :4173). Expected: FAIL on the first state check.
- [ ] **Step 3: Implement.**
  - `drawSky.ts`: twinkling dust, the globe (fill, rim, graticule; back segments dimmer), stars sorted by depth (warm white for photos, coral for captions, with a soft halo), and the lit arc.
  - `ClipSky.tsx`: state, events, the DOM card and pill positioned with `labelAnchor` and clamped to the stage, the opening via `openingProgress` and `gapStart`, and reveals via `pickFacingPair` every `SKY.revealEveryMs`.
- [ ] **Step 4: Verify GREEN.** `npm run build && npm run check && npm run check:sky`. Expected: all pass. Build output: `/` First Load JS ≤ 130 kB.
- [ ] **Step 5: Commit** `feat(home): animate the CLIP sky (turning globe, reveals, drag, keyboard, pause)`.

### Task 7: Docs, assets and final gates

**Files:**
- Modify: `README.md` ("The CLIP sky" section: how to change photos or captions in `scripts/clip-sky/photos.toml`, re-run `uv run scripts/clip-sky/make_sky.py`, rewrite the note), `public/og.jpg` (regenerate), `screenshots/` (regenerate)

- [ ] **Step 1:** Update the README, then `npm run build`, `npm run og`, `npm run build` again, and `npm run shots`. Expected: the new `og.jpg` shows the band.
- [ ] **Step 2: Gates.**
  - Lighthouse mobile on `/` and `/publications/`: each category ≥ 95.
  - axe on 4 pages in both themes: 0 violations.
  - linkinator on `out/`: only the known pre-launch false positives.
  - `rtk proxy npm test && npm run lint && npx tsc --noEmit && npm run check && npm run check:sky`: all pass.
  - Ledger the scores.
- [ ] **Step 3: Commit** `docs: README for the CLIP sky; regenerate og image and screenshots`.

### Task 8: Reza's order: me first, then the CLIP sky (spec amendment, 2026-12-01)

**Files:**
- Modify:
  - `src/components/home/Hero.tsx`: the identity hero on paper, inside the container. It holds the name as `<h1 id="hero-name">`, the role line, the tagline (serif), the bio Markdown and the links, with the portrait `avatar2.webp` (320×400, `priority`) on the right.
  - `src/components/home/HomePage.tsx`: Hero → SkySection (full width) → the sections.
  - `content/bio.md`: the first sentence no longer repeats the tagline's "I work on".
  - `scripts/check-site.mjs`, `scripts/check-sky.mjs`, `README.md`, `public/og.jpg`.
- Create: `src/components/home/SkySection.tsx`. This is the dark band (`section[data-clip-sky]`, `aria-labelledby="clip-sky-title"`):
  - Left: an `<h2 id="clip-sky-title">` label "CLIP's shared space", the note (Markdown), the model line, and a `<details>` summary "Photos from Unsplash · credits".
  - Right: `ClipSky` wrapping `StillGlobe`.
  - On phones, the text comes first.
- Delete: `src/components/home/Intro.tsx`, `src/components/home/SkyNote.tsx`.

**Interfaces:**
- Consumes: `ClipSky`, `StillGlobe` and `HeroContent` (unchanged), and `modelLabel`.
- Produces: none new.

- [ ] **Step 1: Write the failing checks.**
  - In `check-site.mjs`, assert the order in `out/index.html`: `id="hero-name"` comes before `data-clip-sky`, which comes before the first `data-card="selected"`.
  - In `check-sky.mjs`, scroll the stage into view before each scenario expects motion. On a 390 × 844 phone, the state at load (before scrolling) is `offscreen`, and it becomes `opening` once the stage is scrolled into view.
- [ ] **Step 2: Verify RED.** `npm run build && npm run check && npm run check:sky`. Expected: FAIL on the order check and on the phone's `offscreen` check.
- [ ] **Step 3: Implement** per the Files block.
- [ ] **Step 4: Verify GREEN.**
  - `rtk proxy npm test && npm run lint && npx tsc --noEmit && npm run build && npm run check && npm run check:sky`: all pass.
  - Screenshots at 1280 and 390 px look right.
  - Lighthouse mobile on `/`: ≥ 95 in each category (environment ceiling noted in Task 7).
  - axe on `/`, light and dark: 0 violations.
- [ ] **Step 5:** Regenerate `og.jpg` and the screenshots, then commit `feat(home): me first, then the CLIP sky (Reza's order)`.

### Task 9: Fig. 1 of the research (spec Amendment 2), with the review's sky findings

**Files:**
- Modify:
  - `content/about.toml`: drop `hero.sky`; the selected section gains `figure = "demo/clip-sky.json"` and `lead`.
  - `src/lib/validateContent.ts` (HeroConfig without `sky`) and `src/app/page.tsx` (load the figure for a publications section that names one).
  - `src/components/home/HomePage.tsx` (no band; pass `lead` and the sky to SelectedPublications) and `SelectedPublications.tsx` (render the figure above the cards).
  - `src/components/home/sky/{StillGlobe,drawSky,ClipSky}.tsx|ts`: ink and accent colours from the theme tokens; opening = pull apart, hold, merge; starts at ≥ 55% visible; hover re-checked every frame; no leader to a failed photo; Pause is a plain button (label Pause/Play); `touch-action: pan-y pinch-zoom`; re-measures on a DPR change.
  - `src/lib/sky.ts`: `openingMix` replaces `openingProgress`.
  - `content/demo/clip-sky.json`: an accurate note ("about 30° … about 90° on average").
  - `src/app/globals.css`: drop the `night-*` tokens and `.night-band`.
  - `scripts/check-site.mjs`, `scripts/check-sky.mjs`, `README.md`.
- Create: `src/components/home/ResearchFigure.tsx`. Delete: `src/components/home/SkySection.tsx`.

- [ ] **Step 1: Failing tests.**
  - `sky.test.ts`: `openingMix` is 1 at 0 ms, 0 from 800 to 1400 ms, and 1 from 4000 ms on, never jumping.
  - `check-sky.mjs`:
    - Loading at 1280×800 and waiting 5 s without scrolling still leaves `opening`; scrolling to the figure then plays it.
    - Pause changes its label to Play.
    - `touch-action` is `pan-y pinch-zoom`.
    - The figure sits inside `section[aria-labelledby="selected-research"]`, before the first card.
- [ ] **Step 2: Verify RED.**
- [ ] **Step 3: Implement.** Take screenshots for Reza (light and dark, 1280 and 390 px) before committing.
- [ ] **Step 4: Verify GREEN.** Tests, lint, tsc, build, check, check:sky, and axe on `/` in light and dark.
- [ ] **Step 5:** Regenerate the screenshots, then commit `feat(home): the CLIP sky as Fig. 1 of the research`.
