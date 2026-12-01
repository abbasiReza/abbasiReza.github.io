# abbasireza.github.io

Personal academic website of Reza Abbasi (PhD student, EPFL). A static Next.js site, built and
deployed to GitHub Pages by GitHub Actions on every push to `main`.

## How to update (in the github.com editor)

Everything you normally change lives in [`content/`](content/). Edit a file on github.com, commit
to `main`, and the site rebuilds in about two minutes.

| To… | Edit |
|---|---|
| Add a paper | [`content/publications.bib`](content/publications.bib): paste the BibTeX entry. Optionally add `abbr = {CVPR}`, `selected = {true}` (homepage), `description = {one-sentence takeaway}`, `arxiv`, `code`, `html` (project page), `award = {Oral}`, and `preview = {key.webp}` after uploading a 16:10 image to [`public/papers/`](public/papers/). Workshop papers: `@inproceedings` with `keywords = {workshop}`. A `*` after a surname marks equal contribution. |
| Add news | [`content/news.toml`](content/news.toml): add a `[[news]]` block with `date = "YYYY-MM"` and `content = "…"` (Markdown). Order in the file does not matter; the site shows newest first. |
| Change the bio | [`content/bio.md`](content/bio.md) (shown under your name); tagline and role line in [`content/about.toml`](content/about.toml) (`[hero]`). |
| Fig. 1, the CLIP sky | The sentence beside it: `lead` in the `selected` section of [`content/about.toml`](content/about.toml) (Markdown). The note under it: `note` in [`content/demo/clip-sky.json`](content/demo/clip-sky.json) (Markdown); keep its two angles ("about 30°", "about 90°", in any order), which a test checks against the data. Changing the photos or captions needs a local run (below). |
| Update the CV | [`content/cv.md`](content/cv.md) for the web page. To replace the PDF, upload your own file to [`public/assets/pdf/`](public/assets/pdf/) as `Reza_Abbasi_CV.pdf`, or regenerate it from the web CV (below). |
| Projects | [`content/projects.toml`](content/projects.toml): one `[[items]]` block per project (`title`, `subtitle`, `content`, `link`, `tags`). |
| Education strip | [`content/timeline.toml`](content/timeline.toml). |
| Links and email | [`content/config.toml`](content/config.toml) (`[social]`). The email is never written into the pages as plain text. |

**If a build fails**, nothing is published: the live site stays as it was. Open the *Actions* tab;
the failing step names the file and the problem, for example
`content/news.toml (line 12, column 9): …` or `content/publications.bib: entry "abbasi2025clip": missing year`.

## Run it locally

```bash
npm ci
npm run dev          # http://localhost:3000, live reload
npm test             # unit tests (Vitest)
npm run build        # static export to out/
npm run check        # checks the exported site (privacy, content, files)
```

Generated assets (serve the build first with `npx serve out -l 4173`, then rebuild afterwards):

```bash
npm run cv:pdf       # public/assets/pdf/Reza_Abbasi_CV.pdf from the /cv/ page
npm run og           # public/og.jpg, the link-preview image
npm run shots        # screenshots/ of every page at 390/768/1280 px, light and dark
npm run check:sky    # browser check of Fig. 1, the CLIP sky (opening, turning, reveals, pause, no-JS, theme)
```

### The CLIP sky

Fig. 1, the globe that opens Selected research on the homepage, shows 48 photos and their captions as
stars on a sphere, placed by OpenAI CLIP ViT-L/14. It is drawn in the page's own ink, so it follows the
light and dark themes. The browser only draws it; the positions are computed offline with Python via
[uv](https://docs.astral.sh/uv/):

```bash
uv run scripts/clip-sky/make_sky.py   # content/demo/clip-sky.json and public/sky/*.webp
```

To change the sky, edit [`scripts/clip-sky/photos.toml`](scripts/clip-sky/photos.toml) (keep 48
entries) and re-run the script. Each entry is a Lorem Picsum photo (`picsum`, `author`,
`unsplash`) or one of your own (`file = "path/to/photo.jpg"` and `author`), with a hand-written
`caption`. The script keeps the existing `note`; if the photos change, `npm test` tells you the new
angles to put in it. The sphere math is unit-tested in `src/lib/sky.ts`.

## Deployment and rollback

- **Settings › Pages › Source** must be **GitHub Actions**. Workflow:
  [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) (pull requests are built and
  checked but not deployed).
- **Rollback:** set Source to *Deploy from a branch* → `gh-pages`, which still holds the previous
  al-folio site; the old sources are tagged `al-folio-archive`.

## Credits

Based on [PRISM](https://github.com/xyjoey/PRISM) (MIT), xyjoey/PRISM@f2748db, heavily modified.
Design notes and the implementation plan are in [`plan/`](plan/).
