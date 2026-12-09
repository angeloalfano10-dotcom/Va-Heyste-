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
| `/investment-approach/` | Investment fit, equity and debt, working with management, common questions |
| `/contact/` | Regional contacts and what to include in a first email |
| `/mike-weinmann/`, `/vincent-van-heyste/` | Biographies |

## Design

- **Palette:** white paper, light grey panels, the brand navy (`#11284c`) as ink, and the logo's cyan (`#36c5f2`) as flat shapes.
- **Type:** Archivo throughout, self-hosted, with its OFL license in `assets/fonts/`.
- **Photography:** Ansel Adams' National Park Service photographs, which are public domain (see `assets/images/photos/SOURCES.md`). They are toned to soft greys.
- **Shapes:** built from the logo's circle. They change form as you scroll through the three ways the firm invests:
  - Equity: a whole, with one quarter drawn out as the stake.
  - Debt: a repayment schedule that steps down.
  - Working with management: two overlapping circles.

## Motion

GSAP (ScrollTrigger, SplitText) and Lenis, vendored in `assets/js/vendor/`.

- Each page opens with its headline rising line by line.
- On the homepage:
  - The about statement resolves word by word as the mountain photograph rises out of the page.
  - The "How we invest" stage is pinned. Its photograph wipes, its shapes change and its terms update for each chapter.
  - A strip of photographs drifts in the closing section and speeds up with your scroll.
- Between pages, the logo's cyan circle grows from the point you clicked to fill the screen. It then shrinks into the cyan full stop of the next page's headline as the words rise to meet it.
- Every page title ends in that cyan dot. The figures count up, and on desktop a small cyan circle follows the pointer and names the action over founder cards.
- With reduced motion, or without JavaScript, every page is static and complete.

## Editing

Each page is a self-contained HTML file; the header and footer are repeated in each. Copy comes from the firm's published materials and the founders' biographies.
