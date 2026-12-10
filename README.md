# MVolution Partners website

A static, hand-built website for MVolution Partners. It has no build step and no framework: plain HTML, one stylesheet and three small scripts. It deploys to Vercel from this branch.

## Preview

```sh
python3 -m http.server 3000
```

Open <http://localhost:3000/>.

## Pages

| Path | Page |
| --- | --- |
| `/` | Home: hero, about the firm, figures, how we invest, founders, contact |
| `/investment-approach/` | Investment fit, equity and debt, working with management |
| `/contact/` | Regional contacts and what to include in a first email |
| `/mike-weinmann/`, `/vincent-van-heyste/` | Biographies |
| `/legal/` | Legal notice: information only, past experience, privacy, image credits (not indexed) |

## Design

- **Palette:** white paper, light grey panels, the brand navy (`#11284c`) as ink, and the logo's cyan (`#36c5f2`) as flat shapes.
- **Type:** Archivo throughout, self-hosted, with its OFL license in `assets/fonts/`.
- **Photography:** Ansel Adams' National Park Service photographs, which are public domain (see `assets/images/photos/SOURCES.md`). They are toned to soft greys.
- **Shapes:** built from the logo's circle, one for each of the three ways the firm invests:
  - Equity: a whole, with one quarter drawn out as the stake.
  - Debt: a repayment schedule that steps down.
  - Working with management: two overlapping circles.

## Motion

GSAP (ScrollTrigger, SplitText) and Lenis, vendored in `assets/js/vendor/`. Everything is in `assets/js/main.js`.

- **Opening:** on a visitor's first page the screen is cyan. The logo's circle shrinks onto the full stop of the headline while the words rise, relax out of a condensed cut and tighten into place. Every page change repeats the idea: the circle grows from the click, then settles into the next page's full stop.
- **Reading:** headings and paragraphs rise line by line out of a mask. The about statement deepens from grey to navy word by word as a mountain photograph opens like a window.
- **Figures:** the numbers roll like an odometer, and divider lines draw themselves across as their row arrives.
- **How we invest:** three ways, one after another, nothing pinned. Each photograph opens from its centre line, the shape assembles over it and the words rise line by line. Only transforms follow the scroll.
- **About:** a pale, grained print of the mountain dissolves into the page on every side while soft clouds drift through it. The statement is there from the start as a faint trace and fills in word by word as you scroll. `tools/make-clouds.py` makes the clouds and the pale print.
- **Founders:** each portrait opens as a circle from its centre. On a mouse it lifts slightly when chosen.
- **Details:** the header hides on the way down and draws your progress along its foot; the menu is drawn down and its links rise from masks. On a mouse, labels roll, buttons pull towards the pointer and a small cyan cursor names the action.
- **Phones:** scrolling is native (the smooth-wheel library is mouse-only). Text is split only at the moment it is revealed and is put back afterwards, so the browser bar sliding in and out can never replay or hide it.
- **Footer:** the name signs off each page, rising letter by letter before the cyan full stop lands. On the homepage the header marks the section being read.
- **Fallbacks:** with reduced motion, or without JavaScript, every page is static and complete. If a motion module ever fails, nothing stays hidden.

## Editing

Pages are generated from one script so the header, menu and footer stay identical:

```sh
python3 tools/build.py
```

Edit `tools/build.py` (copy and structure), then run it to rewrite the HTML files. Copy comes from the firm's published materials and the founders' biographies. Founder portraits are natural-colour circles (`assets/images/<name>-colour-*.webp`) made from the high-resolution originals on the previous website.

## Search

`tools/build.py` also writes `robots.txt`, `sitemap.xml` and `site.webmanifest`, and gives every page a canonical link, social cards and structured data (the firm, the website, each founder, page type and breadcrumbs). All of these use the `BASE` address at the top of the script. **When the site moves to its own domain, change `BASE` there and rebuild**, then submit the new `sitemap.xml` in Google Search Console.
