# Plan: Redesign abbasireza.github.io (PRISM fork, editorial look, CLIP binding demo)

## Context

Reza is a first-year PhD student at EPFL (VILAB, advised by Amir Zamir, since Sep 2026) working on
multimodal representation learning. The current site is an al-folio (Jekyll) clone of another
person's site: demo posts/projects/news still in place, another person's PDFs in `assets/pdf/`, a
bio that ends at the Sharif MSc, and a `papers.bib` with duplicate keys and crossed metadata. Reza
dislikes the look and asked for a literature review of templates, a pick, and a new design.
Primary audience: **internship / industry research hosts**. Reza edits the site in the github.com
web UI, so "edit one file in the browser → auto-deploy" must keep working, and a bad edit must
never take the live site down.

## Decisions (from Reza unless marked "my call")

| Topic | Decision |
|---|---|
| Look | **Editorial portfolio**: warm paper tones, serif headline, 2-col highlight cards with figures + one-line takeaways, EPFL-red accent, dark mode |
| Build | **Fork PRISM** (xyjoey/PRISM, Next.js static export, MIT) |
| Signature | **CLIP binding demo**: interactive toggle over real CLIP scores precomputed offline; no model runs in the browser. (The "photo through modalities" hover is already Roman Bachmann's signature at VILAB.) |
| Headline | "Multimodal representation learning at EPFL." |
| Role line | "PhD student at EPFL, advised by Amir Zamir (VILAB)" |
| Sections | Home (hero, selected research, demo, news, timeline) · Publications · Projects · CV (web + PDF). No blog; teaching lives in CV |
| Contact | `reza.abbasi@epfl.ch` only, obfuscated in HTML; Gmail removed |
| Availability line | none |
| Sep 2024 – Sep 2026 | nothing shown; timeline goes Sharif → EPFL |
| News | starts with "Started PhD at EPFL (Sep 2026)" + verified 2023–2025 milestones |
| Unpublished VILAB video paper | left off. My call: **not committed anywhere**; the repo is public, so a `hidden` flag would still expose an unpublished VILAB paper's title and authors. Added when public |
| CV PDF | My call: regenerate from the new web CV (A4 print stylesheet, Playwright `page.pdf()`) and serve it from the CV button and the old URL `/assets/pdf/Reza_Abbasi_CV.pdf`. The current PDF shows Gmail, lists the unpublished paper, swaps dental venues and predates EPFL. Reza can replace it with an updated LaTeX CV anytime |
| Selected papers | CVPR'25, ECCV'24, TMLR'24, ECAI'24 (my call) |
| GPA | MSc 4.00/4.00 shown, BSc omitted (my call) |
| Demo images | flat-shaded shapes drawn with Python (Pillow) |

Approaches considered: custom Astro (my original recommendation: lightest, ~50 KB), PRISM fork
(Reza's pick: modern base, BibTeX-driven, React, heavier), no-build Barron page (no BibTeX
automation). PRISM's weak spots are handled below (weight, stale deps, parser gaps, silent errors).

## PRISM facts that drive the work (read 2026-12-01; repo pushed 2026-05-13, v1.3.3)

- Content in `content/` (`config.toml`, `about.toml`, `bio.md`, `news.toml`, `publications.toml` +
  `publications.bib`, `awards/services/teaching.toml` card pages, `cv.toml` + `cv.md`);
  `content_zh/` is a Chinese mirror. Loaded by `src/lib/config.ts` and `src/lib/content.ts`
  (the `.bib` is read with `fs`; the `.bib` webpack rule in `next.config.ts` looks unused).
- `getTomlContent` **catches TOML parse errors and returns null**: a typo silently empties a
  section or drops a page, and still deploys.
- Homepage grid is hard-coded (profile left, sections right) in
  `src/components/home/HomePageClient.tsx`; section types: markdown | publications | list.
- Parser `src/lib/bibtexParser.ts` (bibtex-parse-js) + `src/lib/bibtexInline.ts` (raw LaTeX →
  title nodes). Reads `selected`, `preview`, `description`, `code`, `doi`, `url`, `keywords`…;
  ignores `abbr`, `pdf`, `award`; trailing `*` = corresponding author (†), which **conflicts with
  Reza's `*` equal-contribution marks**; LaTeX accents not converted; homepage cards show no
  previews. A `workshop` publication type exists.
- Theming: CSS tokens in `src/app/globals.css` (gold accent) plus hard-coded `bg-white`,
  `text-white`, `bg-red-50`, `#ffffff`. Font is **hot-linked from the template author's domain**
  (`jialeliu.com`) and preloaded in `src/app/layout.tsx`.
- framer-motion in Navigation, ThemeToggle, Profile, PublicationsList, SelectedPublications.
- `next.config.ts`: `output: 'export'`, `trailingSlash: true`, `images.unoptimized`; next pinned
  **15.3.3** (that line ended at 15.3.9 in Jan 2026; 15.5.x still gets backports), react ^19,
  Tailwind v4, Node ≥22.
- `.github/workflows/deploy.yml`: `workflow_dispatch` only, `actions/deploy-pages@v4` on `./out`.
- Like button stores to localStorage key `jiale-website-user-liked` (template author's).

## Design spec — editorial portfolio

- **Home**: header (name wordmark · Publications · Projects · CV · theme toggle) → hero (headline,
  role line, 2–3 sentence bio, labelled links Email · CV · Scholar · GitHub · LinkedIn, photo
  right) → **Selected research** (2-col cards: Figure-1 teaser, venue badge, title, one-line
  takeaway, paper · code · BibTeX) → **CLIP binding demo** → **News** (latest 5, rest in a
  disclosure) → education strip (EPFL → Sharif → IUT) → footer ("Last updated <build date>",
  "Built on PRISM").
- **Type**: self-hosted variable fonts. Starting pairing: Source Serif 4 (headline) · Source Sans 3
  (body) · IBM Plex Mono (venues, dates); final pick in the frontend-design pass, shown to Reza.
- **Colour tokens**: light paper `#F7F4EE`, ink `#17160F`, muted `#5E5B53`, rule `#E3DED3`, accent
  EPFL Groseille `#B51F1F` (6.6:1 on white); dark bg `#111214`, ink `#ECEAE4`, accent `#FF6B5E`
  (≈6.8:1). Pure EPFL Rouge `#FF0000` only for large marks.
- **Motion**: CSS only, calm; `prefers-reduced-motion` respected. No-flash dark mode (PRISM's inline
  bootstrap script), default follows OS.
- Mobile-first: 16px gutters, cards stack to 1 column < 720px, no horizontal scroll.

## Content

### Publications (reconciled: Google Scholar, fetched with Reza's permission, vs bib vs CV)

| Paper | Venue to show | Bib fix |
|---|---|---|
| CLIP Under the Microscope | CVPR 2025 | unique key; selected |
| Deciphering the Role of Representation Disentanglement | ECCV 2024 | unique key; selected |
| GABInsight | ECAI 2024 | selected |
| Attention Overlap … Entity Missing | TMLR 2024 | selected |
| AI for detection of external cervical resorption | J. Endodontics 50(2):144–153.e2, 2024 | — |
| A hierarchical DL approach … canine-induced root resorption (Pirayesh et al.) | BMC Oral Health 24(1):982, 2024 | wrong title in current entry |
| Deep learning for dentomaxillofacial CBCT image quality enhancement: A pilot study (Nazari et al.) | Imaging Science in Dentistry 55(3):271, 2025 | old title; was "under review" |
| Analyzing CLIP's Performance Limitations in Multi-Object Scenarios | ECCV 2024 Workshop EVAL-FoMo | unique key; workshop |
| Language Plays a Pivotal Role … of CLIP | ICCV 2023 Workshop OOD-CV, **Oral** (verified on arXiv 2403.18525 + ood-cv.org/2023) | unique key; year 2023 (bib says 2024); `award = {Oral}`; workshop |
| Spuriosity Rankings for Free | ICML 2023 SCIS workshop | workshop; **verify authors + `*` marks against the paper PDF** (Scholar/bib: 6 authors; CV: 7, adds Haji Mohammad Rezaie, different co-first marks); if unclear, ask Reza at review |

Entry types: `@inproceedings` for conferences, `@article` for journals, PRISM's `workshop` type for
the three workshop papers (verify which field PRISM keys it on), so Conference / Journal / Workshop
stay separate as today. Add `abbr`, `description` (takeaway), `arxiv`/`pdf`/`doi`/`code` (by
title on arXiv/Crossref/GitHub; arXiv API returned 429 to a burst, so query one at a time ≥3 s
apart), `preview` (Figure 1 crops from arXiv PDFs via `pdftoppm`, WebP ≤120 KB).

### Other content

- `config.toml`: name, "PhD Student", EPFL, Lausanne; Scholar `B_lX57gAAAAJ`, GitHub `abbasiReza`,
  LinkedIn `reza-abbasi-sut`; email as above; i18n off; likes off.
- `bio.md` draft: "I'm a PhD student at EPFL, advised by Amir Zamir in the Visual Intelligence and
  Learning Lab (VILAB). I work on multimodal representation learning: models that learn a shared
  representation from many modalities and can move between them. Before EPFL I did my MSc at
  Sharif University of Technology with Mohammad Hossein Rohban and Mahdieh Soleymani Baghshah,
  studying where vision-language models like CLIP break on compositional and multi-object scenes
  (CVPR 2025, ECCV 2024)."
- `news.toml`: Sep 2026 PhD start; CVPR 2025 acceptance; Sep 2024 MSc (4.00/4.00); ECCV 2024
  acceptance; ECAI 2024; TMLR 2024; EVAL-FoMo 2024; OOD-CV 2023 oral. Dates verified by title from
  OpenReview/arXiv/venue sites.
- `projects.toml` (card page): Histopathology retrieval with CLIP, Composed image retrieval with
  CLIP, CLIP evaluation on compositional OOD; repo URLs from Reza's public GitHub repos (confirm).
- `cv.md`: education, research experience (Rohban lab, Soleymani Baghshah lab, dental-AI
  collaboration), teaching (Sharif AI & ML TA, IUT DB lab), research-relevant skills, link to
  publications; PDF button; A4 print stylesheet (also used to regenerate the PDF).
- Photo: `assets/img/prof_pic.jpg` → optimized WebP + JPEG fallback (also OG image source).
- SEO: title/description, Open Graph + Twitter card, JSON-LD `Person` (affiliation EPFL, sameAs
  Scholar/GitHub/LinkedIn), `sitemap.xml`, `robots.txt`.

## CLIP binding demo

- `scripts/binding-demo/draw_shapes.py` (Pillow) renders 2–3 two-object scenes (e.g. red cube +
  blue sphere) → `public/demo/*.webp`.
- `scripts/binding-demo/compute_scores.py` (uv inline deps: open_clip_torch, torch, pillow) scores
  the correct caption vs the attribute-swapped caption with OpenAI CLIP ViT-L/14 → writes
  `content/demo/binding.json` (model, pretrained tag, date, per-example cosine + 2-way softmax).
- Honesty rule: compute first, then write the copy to match the real numbers; name the model, say
  "one example", link the ECCV'24 / CVPR'25 papers.
- `src/components/home/BindingDemo.tsx` (`'use client'`): image, two captions, score bars, "swap
  colours" button, example picker; keyboard-operable, `aria-live` scores, reduced-motion safe.
  Registered as a new `demo` section type in `about.toml`.

## Implementation steps (branch `redesign`; Conventional Commits; nothing pushed without Reza's go)

0. Copy this plan to `plan/2026-12-01-site-redesign.md` (Reza's `/plan` convention) on the branch.
1. **Safety**: `git tag al-folio-archive main`; `git switch -c redesign`.
2. **Import PRISM** at a pinned commit (SHA recorded in README): remove al-folio files
   (`_config.yml`, `_includes/ _layouts/ _sass/ _plugins/ _posts/ _projects/ _news/ _pages/
   _data/ bin/`, Gemfile*, Docker*, `.devcontainer/`, `lighthouse_results/`, `readme_preview/`,
   docs) and **all** old workflows (al-folio `deploy.yml` → gh-pages, GitHub-starter `jekyll.yml`
   → deploy-pages on every push, axe/broken-links/lighthouse/prettier/docker), the other person's
   PDFs and demo images; copy PRISM in; delete `content_zh/`, `*_cn.md`.
3. **Dependencies**: next → latest 15.5.x, react/react-dom → latest 19.x patch, eslint-config-next
   to match (confirm versions on npm); delete the dead `.bib` webpack rule after confirming nothing
   imports `.bib`; `npm audit` clean for prod deps. (Future Next 16 move: `next build` uses Turbopack
   and fails while a `webpack` config exists; `next lint` is removed, so run
   `npx @next/codemod next-lint-to-eslint-cli .`. Both verified in the Next 16 upgrade guide.)
4. **Parser**: keep bibtex-parse-js. Add a LaTeX-accent → Unicode table to `bibtexInline.ts`
   (`\' \` \^ \" \~ \u \v \c \H \k`, `{\ss}`, `{\o}`…, tested on e.g. `O{\u{g}}uzhan`). Read
   `abbr`, `pdf`, `arxiv`, `html`, `award`, `video`; `*` = equal contribution (+ legend), PRISM's
   †/# markers off. The build fails with a readable message on missing title/year/venue or a missing
   preview file. (Not swapping to `@retorquere/bibtex-parser`: it is WASM and ESM-only, needs
   `initSync` in Next's build, sentence-cases titles, and returns converted text that
   `bibtexInline.ts` doesn't expect.)
5. **Content validation**: make `getTomlContent` throw on parse errors (file + message) and check
   required fields for config/news/projects/cv, so a typo fails the build and the live site stays
   as it was.
6. **Strip & slim**: remove framer-motion (CSS replacements for the expanding panels), the like
   button (+ its zustand store if unused elsewhere), the language toggle, and the hot-linked font +
   preload.
7. **Design system**: tokens and fonts in `globals.css`/`layout.tsx`; replace hard-coded colours;
   container widths.
8. **Homepage**: rewrite `HomePageClient.tsx`/`Profile.tsx`/`SelectedPublications.tsx`/`News.tsx`
   for the editorial flow; add `demo` and `timeline` section types; client-side email assembly with
   a `<noscript>` "[at]" fallback.
9. **Pages**: restyle `PublicationsList.tsx` (year groups, venue badges, Conference / Journal /
   Workshop chips, BibTeX copy); extend `CardPage` with `link`/`repo`/`image` for Projects; CV text
   page + print CSS; nav = Publications · Projects · CV; restyle 404 and footer.
10. **Content**: all `content/` files per the Content section; teasers; photo; SEO metadata; then
    regenerate the CV PDF from `/cv/` into `public/assets/pdf/Reza_Abbasi_CV.pdf`.
11. **Demo**: draw shapes, run the score script, write the copy, build the component.
12. **Deploy**: PRISM's workflow with `push` on `main`, `npm ci`, plus a build-only
    `pull_request` job, so the first Linux build runs on the PR and catches missing Linux builds of
    lightningcss / Tailwind oxide in a macOS-made lockfile; add `public/.nojekyll`.
    **Cutover** (Reza, after reviewing the PR): check Settings › Pages › Source. The repo has both a
    gh-pages pusher and an Actions deployer, and the Pages API needs auth, so git can't tell which
    is live. If it is "GitHub Actions", merging deploys; if "Deploy from a branch", switch it to
    GitHub Actions and re-run the workflow. **Rollback**: set Source to "Deploy from a branch:
    gh-pages", which still holds the Dec 2025 al-folio build (`5eded7a`).
13. **README**: "How to update" (add a paper, add news, swap the CV PDF, edit the bio) for the
    github.com web editor.

On approval: superpowers:writing-plans breaks these steps into tasks; frontend-design drives the
visual pass; webapp-testing drives verification.

## Verification

- `npm run lint` and `npm run build` pass; a deliberately broken bib entry and a broken
  `news.toml` each fail the build with a clear message (then reverted).
- The PR's build-only job is green on Linux before merge.
- Serve `out/` locally; Playwright screenshots of `/`, `/publications/`, `/projects/`, `/cv/`, 404 at
  390/768/1280 px in light and dark; no console errors, no horizontal scroll. Reza reviews the
  screenshots before anything is pushed.
- Content assertions: 10 papers listed under Conference / Journal / Workshop; venues match the
  table; own name highlighted; equal-contribution legend shown; 4 selected cards with teasers;
  The unpublished paper's title appears nowhere in the repo or `out/` (checked by hash); EPFL email absent from raw HTML.
- Demo: displayed numbers equal `binding.json`; works by keyboard; reduced motion honoured.
- Lighthouse mobile ≥95 (Performance, Accessibility, Best Practices, SEO) on `/` and
  `/publications/`; homepage first-load JS ≤ ~130 KB gz; axe: 0 serious issues; link check over
  `out/` passes; `/publications/` and `/assets/pdf/Reza_Abbasi_CV.pdf` resolve, and the PDF is the
  regenerated one (EPFL email, no Gmail, no unpublished paper).
- After cutover: Actions deploy green; live smoke test; edit `news.toml` on github.com and confirm
  it appears after the workflow.

## Open items for Reza

- Approve the bio wording and paper takeaways at screenshot review.
- At cutover: check the Pages Source setting (one click).
- Optional, anytime: upload an updated LaTeX CV PDF to replace the regenerated one.

## Appendix — literature review summary

- Templates: al-folio v1.2 (same look by design, fragile Ruby build), Academic Pages (generic),
  Hugo Blox (breaking changes, paid AI upsell), Quarto (generic), Barron (no build, no dark mode,
  most-cloned), minimal-light (plain, zero-maintenance), PRISM (modern, BibTeX-driven, ~260 KB,
  stalled since May 2026), Astro themes (young, single maintainer).
- Exemplars: jonbarron.info, timothybrooks.com, keunhong.com, holynski.org,
  rohitgirdhar.github.io, lucasb.eyer.be. Patterns: 5-second identity, 3–6 highlights then full
  list, poster-first lazy teasers, one-line takeaways, one font pair, no-flash dark mode, one
  research-tied touch, visible freshness. Anti-patterns: template defaults and demo content, stale
  bios, walls of text, icon-only links, dead CDNs, broken old URLs.
- VILAB: 12 reachable sites = 5 Barron, 6 custom, 1 al-folio; best is roman-bachmann.github.io
  (multimodal photo video on hover). Lab site uses Lato + blue `#4381C1`; EPFL Rouge `#FF0000`,
  Groseille `#B51F1F`.
