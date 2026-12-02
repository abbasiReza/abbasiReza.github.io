# CLIP Playground Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the homepage binding demo with "Try it: train a tiny CLIP": CLIP's contrastive objective training two small heads live in the browser on frozen CLIP ViT-L/14 features of 8 image–caption pairs.

**Architecture:** Offline Python precomputes features and images. A pure TypeScript module implements the forward pass, symmetric InfoNCE, analytic gradients and Adam (tested against finite differences). A client island renders the unit-circle space, the similarity heatmap and controls; it runs only when the visitor presses Train or Step.

**Tech Stack:** Next.js 15.5 server components + one client island, TypeScript, Vitest, Python via `uv` (open_clip_torch, torch, pillow).

**Spec:** `plan/2026-12-01-clip-playground.md` (and the site spec `plan/2026-12-01-site-redesign.md`)

## Global Constraints

- No ML library in the browser bundle; homepage First Load JS stays ≤130 kB; Lighthouse mobile stays ≥95 (nothing runs before the visitor acts).
- CLIP objective exactly: logits = Z_img Z_txtᵀ / τ on L2-normalised embeddings; loss = mean of the row-wise and column-wise cross-entropy with the diagonal as targets. Default τ = 0.07 (CLIP's initial value).
- Data: 8 pairs, 4 colours × 3 shapes, each colour twice; captions `a {colour} {shape}`; features 7-D per modality from separate PCAs of frozen OpenAI CLIP ViT-L/14 embeddings.
- `note` is hand-written after the data exists and must not claim more than a toy demonstration; the build fails while it is empty.
- Python follows Reza's rules (type hints, docstrings, logging, argparse, seeds, ruff-clean); TypeScript has no new dependencies.

## Review Focus

1. **Very low or very high τ** (slider ends 0.02 and 1.0): the loss and softmax must stay finite (no `Infinity`/`NaN`), via a max-subtracted log-sum-exp. Test: Task 16 `stays finite at extreme temperatures`.
2. **Leaving the page mid-training** (scrolling away, switching tabs): the loop must stop using CPU. Check: Task 17 browser step (off-screen pause).
3. **Pressing Train repeatedly or Reset while running**: no duplicated animation loops, and the step counter must keep counting single steps. Check: Task 17 browser step (double-click Train, then Reset).
4. **Keyboard and screen-reader users**: every control reachable and labelled; the live region reports loss when training pauses or stops, not every frame. Check: Task 17 browser step.
5. **Feature-dimension mismatch in a hand-edited JSON**: the build fails with the file and pair named. Test: Task 15 `rejects features of the wrong length`.

---

### Task 15: Playground data and its validator

**Files:**
- Create: `scripts/clip-playground/make_data.py`, `content/demo/clip-playground.json`, `public/demo/clip/<id>.webp` (8), `src/lib/clipPlayground.ts`, `src/lib/__tests__/clipPlayground.test.ts`, `src/lib/__tests__/fixtures/public/demo/clip/pair.webp`

**Interfaces:**
- Produces:
  - `interface PlaygroundPair { id: string; image: string; caption: string; colour: string; imageFeatures: number[]; textFeatures: number[] }` (`colour` = `#rrggbb`).
  - `interface ClipPlaygroundData { model: string; pretrained: string; created: string; env: Record<string, string>; featureDim: number; pairs: PlaygroundPair[]; note: string }`.
  - `validateClipPlayground(data: unknown, file: string, publicDir?: string): ClipPlaygroundData`, which throws `ContentError` (`content/<file>: <path>: <problem>`). It rejects: fewer than 2 or more than 12 pairs; a feature array whose length ≠ `featureDim` or that holds a non-finite number; an `image` outside `/demo/` or missing under `publicDir`; a `colour` that isn't `#rrggbb`; an empty `note`.
  - `make_data.py --out-images public/demo/clip --out content/demo/clip-playground.json --dim 7 --seed 0` writes 160×160 WebP images and the JSON with `note: ""`.

- [ ] **Step 1: Write the failing tests:** a valid fixture round-trips (`toEqual`). Errors: one pair → `/at least 2/`; `imageFeatures` of length 6 when `featureDim` is 7 → `/pairs\[0\]\.imageFeatures/`; a feature `"x"` → `/finite number/`; a missing image → `/not found/`; colour `red` → `/colour/`; an empty note → `/note/`.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/clipPlayground.test.ts`. Expected: FAIL. Implement it until PASS.
- [ ] **Step 3:** Write `make_data.py`. Drawing reuses the shading approach from `scripts/binding-demo/draw_shapes.py` (single object, centred). Embeddings come from ViT-L-14/openai on CPU, L2-normalised. For each modality separately: centre it, take the SVD, keep the top 7 components, and whiten (unit variance). Round to 4 decimals. Run it (`uv run …`), then `uvx ruff check` and `uvx ruff format --check`. Expected: 8 images, JSON with 8 pairs of 7-D features.
- [ ] **Step 4:** Write `note` by hand. It covers what is real (CLIP's objective, frozen ViT-L/14 features), what is toy (8 pairs, 7-D inputs, linear heads, a 2-D space), CLIP's actual scale (400M pairs, batches of 32,768, temperature learned from 0.07) and a link to the CLIP paper (https://arxiv.org/abs/2103.00020).
- [ ] **Step 5:** Commit `feat(playground): CLIP features for 8 image–caption pairs and a validator`.

### Task 16: Contrastive training math

**Files:**
- Create: `src/lib/contrastive.ts`, `src/lib/__tests__/contrastive.test.ts`

**Interfaces:**
- Produces (all pure; inputs never mutated):
  - `type Matrix = number[][]`; `interface Heads { image: Matrix; text: Matrix }`, each `featureDim × 2`; `interface Batch { image: Matrix; text: Matrix }`, each `N × featureDim`.
  - `createRng(seed: number): () => number` (mulberry32, values in [0, 1)).
  - `initHeads(featureDim: number, seed: number, scale = 0.5): Heads` (Gaussian via Box–Muller).
  - `forward(heads: Heads, batch: Batch, temperature: number): { imageEmbeddings: Matrix; textEmbeddings: Matrix; similarity: Matrix; loss: number }`. `similarity` holds cosines (N×N); `loss` is the symmetric cross-entropy of `similarity / temperature`.
  - `lossAndGradients(heads: Heads, batch: Batch, temperature: number): { loss: number; gradients: Heads }`, analytic. dL/dS = (P − I + Q − I) / 2N, with P the row softmax and Q the column softmax. It back-propagates through the projection and through z = e/‖e‖ via (I − z zᵀ)/‖e‖.
  - `interface AdamState { m: Heads; v: Heads; t: number }`; `createAdam(heads: Heads): AdamState`.
  - `trainStep(heads: Heads, state: AdamState, batch: Batch, temperature: number, learningRate = 0.05): { heads: Heads; state: AdamState; loss: number }` (Adam with β1 0.9, β2 0.999, ε 1e-8).

- [ ] **Step 1: Write the failing tests:**
  - `createRng is deterministic`: same seed gives the same first three values; seeds 1 and 2 differ.
  - `forward returns unit embeddings and cosines`: every embedding has norm 1 (6 dp), and `similarity[i][j]` equals the dot product.
  - `loss is log N when every similarity is equal`: identical feature rows, N = 4 → `loss ≈ Math.log(4)` (6 dp).
  - `loss is near zero for aligned, orthogonal pairs`: D = 2, both features `[[1,0],[0,1]]`, identity heads, τ = 0.1 → `loss < 1e-4`.
  - `analytic gradients match finite differences`: seeded heads and batch (D = 3, N = 4, τ = 0.2), central differences with ε = 1e-5; every gradient entry within 1e-6 absolute.
  - `stays finite at extreme temperatures`: τ = 0.02 and τ = 1.0 → loss and every gradient entry finite.
  - `training lowers the loss and lights up the diagonal`: seeded random batch (N = 8, D = 7), 300 `trainStep`s at τ = 0.07. Final loss < 0.25 × initial, and mean diagonal cosine > mean off-diagonal cosine + 0.5.
  - `trainStep does not mutate its inputs`: snapshot via `structuredClone`, compare after the step.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/contrastive.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement per Interfaces, using a max-subtracted log-sum-exp for both softmaxes.
- [ ] **Step 4:** Run the file, then `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(playground): tested contrastive (InfoNCE) training core`.

### Task 17: The playground component; remove the binding demo

**Files:**
- Create: `src/components/home/ClipPlayground.tsx`
- Modify: `src/components/home/HomePage.tsx`, `src/app/page.tsx`, `content/about.toml`, `scripts/check-site.mjs`, `README.md`
- Delete: `src/components/home/BindingDemo.tsx`, `src/lib/bindingDemo.ts`, `src/lib/__tests__/bindingDemo.test.ts`, `src/lib/__tests__/fixtures/public/demo/scene.webp`, `content/demo/binding.json`, `public/demo/scene-*.webp`, `scripts/binding-demo/`

**Interfaces:**
- Consumes: `ClipPlaygroundData`, `validateClipPlayground` (Task 15); `initHeads`, `createAdam`, `trainStep`, `forward` (Task 16).
- Produces:
  - `ClipPlayground({ data, title = 'Try it: train a tiny CLIP', note }: { data: ClipPlaygroundData; title?: string; note: ReactNode })`, a client component. Its root is `<section data-clip-playground aria-labelledby="clip-playground">`. Constants: `STEPS_PER_FRAME = 3`, `MAX_STEPS = 600`, `LEARNING_RATE = 0.05`, `DEFAULT_TEMPERATURE = 0.07`; τ slider on a log scale over [0.02, 1.0]; Reset re-initialises with seed + 1.
  - Layout:
    - a unit-circle SVG (`role="img"`, `aria-label` summary): image markers are squares and caption markers circles, both in the pair's colour, with a dashed line between partners;
    - an 8×8 similarity table (rows = image thumbnails, columns = short captions), cells shaded by row softmax, diagonal outlined, each cell holding an sr-only value;
    - controls: Train/Pause (`aria-pressed`), Step, Reset, labelled τ range input with its value;
    - mono step and loss readouts, an `aria-hidden` loss sparkline, and a polite live region that speaks only on pause, stop or reset.
  - The loop uses `requestAnimationFrame` with a single active loop; an IntersectionObserver pauses it off-screen; it stops at `MAX_STEPS`.
  - `SectionConfig.type` `'demo'` is renamed `'playground'` (`playground?: ClipPlaygroundData`). `about.toml` gets the section id `playground`, type `playground`, title `Try it: train a tiny CLIP`, source `demo/clip-playground.json`, in the binding demo's place. The note renders on the server as Markdown, as before.
  - check-site: replace the `role="meter"` assertion with `data-clip-playground`; keep the `ViT-L/14` credit check; add a check that no file contains `binding.json`.

- [ ] **Step 1:** Update check-site first. Run `npm run build && npm run check`. Expected: FAIL (no `data-clip-playground`).
- [ ] **Step 2:** Implement the component and wiring, delete the binding demo, update README's demo paragraph.
- [ ] **Step 3:** Run `npm test && npm run lint && npm run build && npm run check`. Expected: PASS; homepage First Load JS ≤ 130 kB.
- [ ] **Step 4: Browser check** (Playwright on the served build, light and dark, 390 and 1280 px):
  - Train runs and then stops at step 600 with loss < 25% of its start.
  - Step moves exactly one step; double-clicking Train still advances ≤ 3 steps per frame (single loop).
  - Reset returns to step 0; changing τ updates the label.
  - Scrolling the section off-screen pauses training; everything is keyboard-operable.
  - No console errors, no horizontal overflow. Lighthouse mobile on `/` stays ≥95 in all four categories.
- [ ] **Step 5:** Commit `feat(playground): train a tiny CLIP live on the homepage; remove the binding demo`.
