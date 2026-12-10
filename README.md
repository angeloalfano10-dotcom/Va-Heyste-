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
| `/contact/` | Regional contacts |
| `/mike-weinmann/`, `/vincent-van-heyste/` | Biographies |
| `/legal/` | Legal notice: information only, past experience, privacy, image credits (not indexed) |

## Design

- **Palette:** white paper, light grey panels, the brand navy (`#11284c`) as ink, and the logo's cyan (`#36c5f2`) as flat shapes.
- **Type:** Archivo throughout, self-hosted, with its OFL license in `assets/fonts/`.
- **Photography:** Ansel Adams' National Park Service photographs, which are public domain (see `assets/images/photos/SOURCES.md`), in greyscale. The opening uses a high-key print of a single summit (Sinopah, above Two Medicine Lake), mirrored so it stands to the right of the headline. It comes in three widths (1100, 1500, 1920); phones at 3x take the 1500, half the bytes of the 1920.

## Motion

GSAP (ScrollTrigger, SplitText) and Lenis, vendored in `assets/js/vendor/`. Everything is in `assets/js/main.js`.

- **Opening:** one scene. A large headline sits over the high-key summit, full bleed (`tools/make-pale.py` makes the print). As you scroll, the view flies in towards the peak and its cloud while the headline's lines part to either side and fade (the word "growth" widening as it goes); the statement then fills in word by word against the summit itself. A first visit opens on the logo's circle alone on a white page; it breathes, floods the screen and lands as the headline's full stop.
- **Reading:** headings and paragraphs rise line by line out of a mask. The about statement deepens from grey to navy word by word as a mountain photograph opens like a window.
- **The Atlantic:** in the closing section, North America and Europe as a dot map with day and night as they are right now (from the sun's real position, refreshed every minute). A cyan arc joins the two regions and a small dot keeps crossing it; each founder's contact hangs from a line under their continent. `tools/make-map.py` builds `assets/data/atlantic.json` from Natural Earth (public domain, kept in `tools/data/`).
- **Figures:** the numbers roll like an odometer, and divider lines draw themselves across as their row arrives.
- **How we invest:** equity, debt and shared success side by side as one triptych of photographs (they are alternatives, not steps, so they read across rather than down a numbered list). Each photograph opens as it arrives and drifts slightly with the scroll; on a mouse, the photograph you point at comes forward and the others step back.
- **Statements:** every section's statement fills in word by word as it passes up the screen, the same rhythm throughout.
- **Founders:** Mike arrives from the left (North America) and Vincent from the right (Europe), each opening as a circle.
- **Figures:** large numerals on fine rules that draw across as each row arrives; the digits turn like counter wheels.
- **Founders:** each portrait opens as a circle from its centre. On a mouse it lifts slightly when chosen.
- **Details:** the header hides on the way down and draws your progress along its foot; the menu is drawn down and its links rise from masks. On a mouse, labels roll, buttons pull towards the pointer and a small cyan cursor names the action.
- **Phones:** scrolling is native (the smooth-wheel library is mouse-only). Text is split only at the moment it is revealed and is put back afterwards, so the browser bar sliding in and out can never replay or hide it.
- **Footer:** the name signs off each page, rising letter by letter before the cyan full stop lands; a breath then runs through it, and afterwards the letters nearest the pointer (or a finger) widen on the font's own width axis while the others give way, so the name keeps its length.
- **Small answers:** figures roll like counter wheels and roll again on hover; the opening's photograph, headline and the founders' portraits drift slightly with the pointer; pictures fade in as they arrive. On the homepage the header marks the section being read.
- **Fallbacks:** with reduced motion, or without JavaScript, every page is static and complete. If a motion module ever fails, nothing stays hidden.

## Editing

Pages are generated from one script so the header, menu and footer stay identical:

```sh
python3 tools/build.py
```

Edit `tools/build.py` (copy and structure), then run it to rewrite the HTML files. **Also run it after any change to `assets/css/main.css` or `assets/js/main.js`:** the pages load them as `main.css?v=<fingerprint>`, and browsers keep each fingerprinted copy for a year (`vercel.json`), so a returning visitor only sees an edit once a rebuild has given it a new fingerprint. Photographs and the map data are kept for a day and refreshed in the background. All copy and figures come only from the firm's previous website (mvolutionpartners.com): the home page and the two founders' biographies. Nothing is added that is not there. Founder portraits are natural-colour circles (`assets/images/<name>-colour-*.webp`) made from the high-resolution originals on the previous website.

## Search

`tools/build.py` also writes `robots.txt`, `sitemap.xml` and `site.webmanifest`, and gives every page a canonical link, social cards and structured data (the firm, the website, each founder, page type and breadcrumbs). All of these use the `BASE` address at the top of the script. **When the site moves to its own domain, change `BASE` there and rebuild**, then submit the new `sitemap.xml` in Google Search Console.
