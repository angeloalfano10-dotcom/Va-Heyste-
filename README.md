# MVolution Partners website

A static, hand-built website for MVolution Partners. It has no build step and no framework: plain HTML, one stylesheet and one script.

## Preview

```sh
python3 -m http.server 3000
```

Open <http://localhost:3000/>. Serve the folder as the site root with directory index support (Netlify, Vercel, S3, any static host). Missing pages fall back to `404.html`.

## Pages

| Path | Page |
| --- | --- |
| `/` | Home: hero, about, figures, investment chapters, founders, regions, contact |
| `/investment-approach/` | Investment fit, equity and debt, working with management, common questions |
| `/contact/` | Regional contacts and what to include in a first email |
| `/mike-weinmann/` | Biography |
| `/vincent-van-heyste/` | Biography |

## Design

The site combines the quiet, structural motion of Tresmares Capital with the editorial warmth of Sequoia:

- **Palette:** cream paper (`#f6f3ec`), the brand navy (`#11284c`) as ink, and the logo's cyan (`#36c5f2`) as the single accent.
- **Type:** Newsreader (display serif), Inter Tight (text), DM Mono (labels). All are self-hosted, and their OFL licenses are in `assets/fonts/`.
- **Graphics:** everything is generated in code, so nothing depends on stock photography:
  - **Terrain:** ridgelines drawn on a canvas, which drift like mist and rise as you scroll.
  - **Chapters:** cyan forms that morph between Equity (a stake drawn out of a whole), Debt (a repayment schedule) and Working together (two overlapping circles). Procedurally grown branch drawings draw themselves as you scroll.
  - **Map:** a dot map of North America and Europe, with the line between them. The dots come from Natural Earth via `tools/build-map.cjs`.
  - **Strokes:** hand-drawn strokes that are slightly different on every visit.

## Motion

Built with GSAP (ScrollTrigger, SplitText) and Lenis smooth scrolling, all vendored in `assets/js/vendor/`.

- A preloader on the first visit of a session, then a navy curtain between pages.
- Masked line reveals on headings, a word-by-word statement, and counting figures with drawn card edges.
- A pinned chapter stage with a passing wipe, morphing forms and growing drawings.
- A custom cursor with labels (Read, Email, Next), magnetic buttons, rolling link labels, and a marquee that follows scroll direction and leans with speed.
- A header that hides on the way down and returns on the way up, a scroll progress hairline, and a back-to-top ring.

**Fallbacks:**

- With reduced motion, or without JavaScript, every page is complete and static. The chapters become three readable columns.
- If the scripts fail to load, a four-second guard in the page head reveals everything.

## Editing content

Each page is a self-contained HTML file; the header, menu and footer are repeated in each. Copy is drawn from the firm's published materials and the founders' biographies. Images in `assets/images/` were prepared from the original website's high-resolution files.

To rebuild the map data:

```sh
npm i --no-save topojson-client d3-geo world-atlas
node tools/build-map.cjs
```
