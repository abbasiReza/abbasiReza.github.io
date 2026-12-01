# Design: "Train a tiny CLIP" playground (replaces the binding-problem demo)

Approved by Reza on 2026-12-01 (picked from three concepts: train a tiny CLIP live / explorable
shared space / anatomy diagram).

## Intent

Reza is drawn to CLIP as a whole (two encoders, one shared space, contrastive training), not
only to one failure mode. The homepage's signature section should let a visitor *watch*
contrastive learning happen: press Train and see CLIP's objective pull matched image–caption
pairs together while pushing everything else apart.

## Goals

- Real CLIP objective: symmetric cross-entropy (InfoNCE) over the image × text cosine-similarity
  matrix divided by a temperature τ, exactly as in CLIP, trained live in the browser.
- Real inputs: frozen OpenAI CLIP ViT-L/14 features of 8 single-object images and their captions,
  precomputed offline.
- Shows structure: two separate encoder heads (image, text) mapping into one shared 2-D space
  (a unit circle, because embeddings are L2-normalised).
- Shows training: similarity matrix whose diagonal lights up, falling loss curve, step counter,
  temperature slider (CLIP's initial τ = 0.07 marked).
- Honest framing: "CLIP's objective at toy scale"; credits the model and states what is real.

## Non-goals / anti-goals

- No model inference in the browser; no ML library in the bundle.
- No claim that this reproduces CLIP's training (CLIP trained full encoders on 400M pairs with
  batches of 32,768).
- Must not hurt load performance: nothing runs until the visitor presses Train or Step.

## Design

- **Data (offline, Python + uv):** `scripts/clip-playground/make_data.py` renders 8 single-object
  scenes (4 colours × 3 shapes, each colour twice, so captions share words) and computes
  normalised CLIP ViT-L/14 image and text embeddings. Each modality is reduced with its own PCA
  to 7 dimensions (separate coordinate systems, so alignment must be learned). Writes
  `content/demo/clip-playground.json` (pairs with image path, caption, 7-D image and text
  features; model and environment info; a hand-written `note`) and images to
  `public/demo/clip/`.
- **Math (TypeScript, tested):** `src/lib/contrastive.ts`: seeded init of two 7×2 linear heads,
  forward pass (project → L2-normalise → logits = Z_img Z_txtᵀ / τ), symmetric cross-entropy,
  analytic gradients through the normalisation (checked against finite differences), Adam.
- **Component:** `ClipPlayground` client island: unit-circle plot (image squares and caption dots
  in the object's colour, dashed lines between matched pairs), 8×8 similarity heatmap with
  diagonal outlined, controls (Train/Pause, Step, Reset, τ slider on a log scale), step and loss
  readouts with a sparkline. Training animates with requestAnimationFrame, a few steps per frame,
  stops at a step cap, pauses when off-screen. Accessible: labelled controls, keyboard operable,
  a live region announcing loss when training pauses or stops.
- **Copy:** a hand-written note (rendered on the server from Markdown) explaining what is real
  and what is toy, with CLIP's real scale and a link to the CLIP paper.
- **Removed:** the binding demo (component, validator, data, 12 scene images, scripts).

## Calls made by Claude (not discussed)

- Separate per-modality PCA to 7-D; 8 pairs; 2-D shared space; Adam; default τ = 0.07.
- Section title "Try it: train a tiny CLIP"; placement where the binding demo was.
