# abbasireza.github.io

Personal academic website of Reza Abbasi (PhD student, EPFL). A static Next.js site, built and
deployed to GitHub Pages by GitHub Actions on every push to `main`.

The look is **pen on paper**: every page is a printed sheet that was gone over with a blue ballpoint
and a yellow highlighter. The content is in print; the navigation, headings, dates and short notes are
in handwriting in the margin. The design is described in
[`plan/2026-12-04-pen-on-paper.md`](plan/2026-12-04-pen-on-paper.md).

## How to update (in the github.com editor)

Everything you normally change lives in [`content/`](content/). Edit a file on github.com, commit
to `main`, and the site rebuilds in about two minutes.

| To… | Edit |
|---|---|
| Add a paper | [`content/publications.bib`](content/publications.bib): paste the BibTeX entry. Optionally add `abbr = {CVPR}`, `selected = {true}` (homepage), `description = {one-sentence takeaway}`, `arxiv`, `code`, `html` (project page), `award = {Oral}` (written by hand and circled), and `preview = {key.webp}` after uploading a 16:10 image to [`public/papers/`](public/papers/). Workshop papers: `@inproceedings` with `keywords = {workshop}`. A `*` after a surname marks equal contribution. |
| Add news | [`content/news.toml`](content/news.toml): add a `[[news]]` block with `date = "YYYY-MM"` and `content = "…"` (Markdown). Order in the file does not matter; the site shows newest first. |
| Change the bio | [`content/bio.md`](content/bio.md) (shown under your name); tagline and role line in [`content/about.toml`](content/about.toml) (`[hero]`). |
| Highlight words | Put them between `==` and `==`, as in `==vision-language models==`. Works in the tagline, the bio, news and the CV. Plain words only: no links or emphasis inside the marks. |
| Reorder the homepage | [`content/about.toml`](content/about.toml): the `[[sections]]` blocks below the hero appear in file order. In the publications section, `order = "first-author"` shows your first-author papers first (each group newest first); delete that line for plain date order. Either way, a brace in the margin marks the papers you led. |
| Update the CV | [`content/cv.md`](content/cv.md) for the web page. A heading written `### Title · period` (for example `### PhD, EPFL · 2026–present`) gets its period written in the margin. The publication list is built from [`content/publications.bib`](content/publications.bib) and appears at the `<!-- publications -->` line (keep that line), so a new paper shows up on the web CV by itself. The PDF is a snapshot: after adding a paper, regenerate it from the web CV (below), or upload your own file to [`public/assets/pdf/`](public/assets/pdf/) as `Reza_Abbasi_CV.pdf`. The PDF is plain print, without the pen. |
| Projects | [`content/projects.toml`](content/projects.toml): one `[[items]]` block per project (`title`, `subtitle`, `content`, `link`, `tags`). The `subtitle` is the note in the margin. |
| Education | [`content/timeline.toml`](content/timeline.toml). |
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
npm run check        # checks the exported site (privacy, content, files, the look)
```

Generated assets (serve the build first with `npx serve out -l 4173`, then rebuild afterwards):

```bash
npm run cv:pdf       # public/assets/pdf/Reza_Abbasi_CV.pdf from the /cv/ page
npm run og           # public/og.jpg, the link-preview image
npm run shots        # screenshots/ of every page at 360/390/768/1280 px, light and dark
```

## Where the look lives

- [`src/app/`](src/app/): five small stylesheets in plain CSS. `globals.css` holds the colours, the
  print and the pen; `sheet.css` the sheet and its margin; `pages.css` and `subpages.css` the pages;
  `print.css` the CV on paper. The site follows the visitor's light or dark setting; there is no button.
- [`src/components/pen/Marks.tsx`](src/components/pen/Marks.tsx): the pen strokes (underline, circle,
  brace, arrow), drawn as SVG paths.
- Fonts: STIX Two Text for print and Reenie Beanie for the pen, downloaded at build time and served
  from this site.

## Deployment and rollback

- **Settings › Pages › Source** must be **GitHub Actions**. Workflow:
  [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) (pull requests are built and
  checked but not deployed).
- **Rollback:** set Source to *Deploy from a branch* → `gh-pages`, which still holds the previous
  al-folio site; the old sources are tagged `al-folio-archive`.

## Credits

Based on [PRISM](https://github.com/xyjoey/PRISM) (MIT), xyjoey/PRISM@f2748db, heavily modified.
Design notes and implementation plans are in [`plan/`](plan/).
