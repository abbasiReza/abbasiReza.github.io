# Pen on paper: the handmade redesign (2026-12-04)

Replaces the look described in `2026-12-01-site-redesign.md`. Content, pages and the editing workflow
stay; every component and the whole stylesheet are rewritten.

## Why

Reza, two days after launch: the site looks "too much Claude style" and should look handmade. The tells
of the old look were a cream page, a serif with tiny capital-letter mono labels, pills and chips,
hairline rules everywhere, a sticky blurred header and perfectly even spacing.

## The idea

Every page is a printed sheet that Reza went over with a blue ballpoint and a yellow highlighter.

| Layer | Carries | Looks like |
|---|---|---|
| Print | All content: name, prose, paper titles, authors, venues | STIX Two Text, black on white |
| Pen | Navigation, section headings, dates, short notes, marks | Reenie Beanie and hand-drawn SVG strokes, ink blue |
| Highlighter | Phrases Reza marks, link hover, the search match | Yellow marker stroke |
| Paper | The sheet itself | White, a red margin rule, photos and figures as tilted prints, the portrait taped on |

Rules that keep it from turning into a costume:

- The pen never writes content. A visitor who ignores every pen mark still reads a complete, formal page.
- Every pen mark means something: where you are (a circle), what a block is (a heading), when (a date),
  which papers are first-author (a brace), an award (a circled word).
- No pills, chips, cards, capital-letter labels, icons, sticky header or theme button.

## Goals

- Reads as made by a person. Nothing from the old look survives.
- The formal register of the text is untouched (no contractions, "Prof." titles, first person).
- Reza keeps editing `content/` on github.com exactly as before; the deploy checks keep guarding it.
- Works from 360 px to wide screens, in light and dark, without JavaScript for reading.

## Non-goals

- No change of framework (stays the PRISM fork on Next.js), pages, or content wording.
- No homepage teaser or demo.
- No new content fields beyond the highlight marks described below.

## Anti-goals

- A cute notebook: doodles, stickers, emoji, comic handwriting.
- Handwriting used for anything a visitor must read to understand the page.
- The CV PDF carrying pen marks. It is forwarded inside companies and stays a clean typeset document.

## Approaches considered

Shown to Reza as three real homepage sketches (`temp/directions/`, not committed).

| | Approach | Trade-off |
|---|---|---|
| A | Plain page: white, system sans, blue links, thumbnails | Safest and most official; looks like many other pages |
| **B** | **Pen on paper** | **The only one where a hand is visible; needs discipline to stay adult** |
| C | Typeset like a LaTeX preprint | Memorable; a joke repeated on every page |

Reza picked **B** on 2026-12-04.

## What Reza saw and approved (the homepage sketch)

- Left margin, right-aligned, in handwriting: the navigation. A red rule separates margin from text.
- Name in print with a pen underline; role line; tagline with two highlighted phrases; bio; plain links.
- Portrait as a taped, slightly tilted print at the top right.
- Handwritten section headings ("Selected research", "News", "Education").
- Papers: figure as a small tilted print, then title, authors, venue and links, one-sentence takeaway.
  A brace in the margin groups the first-author papers, labelled "first author".
- News and education: the date in the margin in handwriting, the entry in print.
- "last updated" in handwriting at the bottom.

## Decisions left to the builder (Claude's calls)

Structure
- All four navigation items show in the margin on every page; the current page is circled in pen.
- Subpages carry a small printed "Reza Abbasi" link above the title. Titles (h1) are printed and
  pen-underlined on every page; h2 headings are handwritten.
- The footer is only the handwritten "last updated" line. The PRISM credit stays in the README.

Publications page
- Year in the margin in handwriting; entries in print without figures.
- The type filter is a handwritten row of words with the active one circled. The search field is a
  fill-in line labelled "find:", and what the visitor types appears in handwriting.
- An award ("Oral") is a circled handwritten word after the venue.

Projects page
- The project's subtitle is the margin note; title, text and a plain comma-separated tag line in print.

CV page
- In `### Title · period` headings the period (after the last " · ") moves into the margin in
  handwriting. In print and in the PDF it returns to the line, and nothing is handwritten.

Highlighter
- New, optional syntax in Reza's own text: `==words==` in the tagline, bio, news and Markdown pages
  draws the highlighter over those words. The tagline ships with the two phrases from the sketch.

Colour and type
- Light: paper `#fff`, text `#161616`, ink `#2a3d9a`, margin rule `#efb1ad`, highlighter `rgb(255 232 70)`.
- Dark follows the visitor's system setting, with no button: the same sheet at night (near-black paper,
  pale gel-pen ink, a dimmed highlighter). Prints keep their white border.
- Fonts are downloaded at build time and served from the site, as before.

Motion
- One moment only, on load: the underline under the name draws itself and the highlighter sweeps across
  its phrases. Off under `prefers-reduced-motion`.

Small screens (under 760 px)
- The margin folds away: navigation becomes a handwritten row at the top, dates sit above their entries,
  the brace becomes a handwritten label. The red rule stays as a thin line at the left edge.

Engineering
- Hand-written plain CSS in five small files (`globals`, `sheet`, `pages`, `subpages`, `print`). Tailwind
  and the icon and theme packages are removed once nothing uses them.
- The hooks the deploy checks read (`id="hero-name"`, section heading ids, `data-card`, `data-pub`,
  `data-cv-pub`, the "* Equal contribution" legend) are kept. As built, `scripts/check-site.mjs` ignores
  `==`, and gained three checks of the new look: every page has the margin navigation and the pen
  filter, each page is circled as the current one, and the tagline's marked phrases are highlighted.
  An award is now checked on its own entry.
- The i18n plumbing stays, as decided on 2026-12-01.
- The favicon, the link-preview image and the CV PDF are regenerated in the new look.

## Offered for later, not built

- Reza's real handwriting for the pen layer: about fifteen words on paper, photographed and traced.
- A `note` Reza can attach to a paper or a news item, written in the margin.
