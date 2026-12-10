import datetime
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "MVolution Partners"
# The public address of the site. Canonical links, the sitemap and structured data all
# use it: change it here (and rebuild) when the site moves to its own domain.
BASE = "https://project-s11wc.vercel.app"
TODAY = datetime.date.today().isoformat()

ORG_ID = BASE + "/#organization"
SITE_ID = BASE + "/#website"

FOUNDERS = {
    "mike": {
        "slug": "mike-weinmann", "name": "Mike Weinmann", "given": "Mike", "family": "Weinmann",
        "title": "Founding Partner, North America", "email": "mike@mvolutionpartners.com",
        "linkedin": "https://www.linkedin.com/in/michael-weinmann-4682106/",
        "schools": ["Johns Hopkins University"],
        "knows": ["Growth capital", "Secured debt financing", "Intellectual property monetization", "Healthcare investing"],
    },
    "vincent": {
        "slug": "vincent-van-heyste", "name": "Vincent Van Heyste", "given": "Vincent", "family": "Van Heyste",
        "title": "Founding Partner, Europe", "email": "vincent@mvolutionpartners.com",
        "linkedin": "https://www.linkedin.com/in/vincent-van-heyste-b09201/",
        "schools": ["London School of Economics and Political Science", "KU Leuven"],
        "knows": ["Growth capital", "Mergers and acquisitions", "Private equity portfolio operations", "Principal investing"],
    },
}


def person_ld(key):
    f = FOUNDERS[key]
    return {
        "@type": "Person",
        "@id": f"{BASE}/{f['slug']}/#person",
        "name": f["name"],
        "givenName": f["given"],
        "familyName": f["family"],
        "jobTitle": f["title"],
        "worksFor": {"@id": ORG_ID},
        "url": f"{BASE}/{f['slug']}/",
        "image": f"{BASE}/assets/images/{key}-colour-1000.webp",
        "email": f"mailto:{f['email']}",
        "sameAs": [f["linkedin"]],
        "alumniOf": [{"@type": "CollegeOrUniversity", "name": n} for n in f["schools"]],
        "knowsAbout": f["knows"],
        "hasCredential": {
            "@type": "EducationalOccupationalCredential",
            "name": "CFA Institute Certificate in ESG Investing",
            "recognizedBy": {"@type": "Organization", "name": "CFA Institute"},
        },
    }


ORG_LD = {
    "@type": "Organization",
    "@id": ORG_ID,
    "name": SITE,
    "alternateName": "MVolution",
    "url": BASE + "/",
    "logo": {"@type": "ImageObject", "url": BASE + "/assets/images/logo-square.png", "width": 512, "height": 512},
    "image": BASE + "/assets/images/og.jpg",
    "description": "Growth capital firm providing up to $100 million in equity and debt financing to companies with significant intellectual property in North America and Europe.",
    "areaServed": [{"@type": "Place", "name": "North America"}, {"@type": "Place", "name": "Europe"}],
    "knowsAbout": ["Growth capital", "Equity financing", "Debt financing", "Intellectual property", "Private investment"],
    "founder": [{"@id": f"{BASE}/{f['slug']}/#person"} for f in FOUNDERS.values()],
    "contactPoint": [
        {"@type": "ContactPoint", "contactType": "Investment enquiries, North America", "email": FOUNDERS["mike"]["email"], "areaServed": "North America", "availableLanguage": "English"},
        {"@type": "ContactPoint", "contactType": "Investment enquiries, Europe", "email": FOUNDERS["vincent"]["email"], "areaServed": "Europe", "availableLanguage": "English"},
    ],
}

WEBSITE_LD = {
    "@type": "WebSite",
    "@id": SITE_ID,
    "url": BASE + "/",
    "name": SITE,
    "description": ORG_LD["description"],
    "publisher": {"@id": ORG_ID},
    "inLanguage": "en",
}


def page_ld(path, title, desc, kind="WebPage", crumbs=None, extra=None, main=None):
    """The structured data for one page: the firm, the site, the page and its trail."""
    url = BASE + path
    page = {
        "@type": kind,
        "@id": url + "#webpage",
        "url": url,
        "name": title,
        "description": desc,
        "isPartOf": {"@id": SITE_ID},
        "about": {"@id": ORG_ID},
        "inLanguage": "en",
        "dateModified": TODAY,
    }
    if main:
        page["mainEntity"] = {"@id": main}
    graph = [ORG_LD, WEBSITE_LD, page]
    if crumbs:
        page["breadcrumb"] = {"@id": url + "#breadcrumb"}
        items = [("Home", BASE + "/")] + crumbs
        graph.append({
            "@type": "BreadcrumbList",
            "@id": url + "#breadcrumb",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)],
        })
    graph += extra or []
    return json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":"))


def pcircle(p, who, alt="", sizes="(max-width: 860px) 86vw, 34vw", eager=False, cls="pcircle"):
    """A founder as a circle, in natural colour on the site's soft grey."""
    load = 'fetchpriority="high"' if eager else 'loading="lazy" decoding="async"'

    def one(tone, role, a):
        src = f"{p}assets/images/{who}-{tone}"
        return (f'<img class="pcircle__{role}" src="{src}-1000.webp" srcset="{src}-520.webp 520w, {src}-1000.webp 1000w" '
                f'sizes="{sizes}" width="1000" height="1000" alt="{a}" {load}>')

    return f'<span class="{cls}">{one("colour", "img", alt)}</span>'


def write(rel, html):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        f.write(html)
    print("wrote", rel)


def head(p, title, desc, page, path="/", ld=None, robots="index, follow, max-image-preview:large, max-snippet:-1"):
    return f"""<!doctype html>
<html lang="en" class="no-motion">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta name="robots" content="{robots}">
  <link rel="canonical" href="{BASE}{path}">
  <meta name="theme-color" content="#ffffff">
  <meta name="author" content="{SITE}">
  <meta property="og:type" content="{'profile' if page == 'profile' else 'website'}">
  <meta property="og:site_name" content="{SITE}">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="{BASE}{path}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:image" content="{BASE}/assets/images/og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="MVolution Partners: growth capital for companies built on intellectual property">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{title}">
  <meta name="twitter:description" content="{desc}">
  <meta name="twitter:image" content="{BASE}/assets/images/og.jpg">
  <link rel="icon" href="{p}assets/images/favicon.png" type="image/png">
  <link rel="apple-touch-icon" href="{p}assets/images/apple-touch-icon.png">
  <link rel="manifest" href="{p}site.webmanifest">{'' if not ld else chr(10) + '  <script type="application/ld+json">' + ld + '</script>'}
  <link rel="preload" href="{p}assets/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="{p}assets/css/main.css">
  <script>
    (function (d, w) {{
      var h = d.documentElement, s = null;
      try {{ s = w.sessionStorage; }} catch (e) {{}}
      if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      h.className = 'js-motion';
      if (s && (s.getItem('mv-leaving') || (!s.getItem('mv-seen') && !w.location.hash))) h.classList.add('is-arriving');
      w.setTimeout(function () {{
        if (!w.MV_READY) h.className = 'no-motion';
      }}, 4000);
    }})(document, window);
  </script>
  <script src="{p}assets/js/vendor/gsap.min.js" defer></script>
  <script src="{p}assets/js/vendor/ScrollTrigger.min.js" defer></script>
  <script src="{p}assets/js/vendor/SplitText.min.js" defer></script>
  <script src="{p}assets/js/vendor/lenis.min.js" defer></script>
  <script src="{p}assets/js/main.js" defer></script>
</head>
<body id="top" data-page="{page}">
  <a class="skip" href="#main">Skip to content</a>
  <div class="veil" aria-hidden="true"></div>
"""


def chrome(p, page):
    def cur(name):
        return ' aria-current="page"' if page == name else ""

    return f"""
  <header class="hdr" data-hdr>
    <a class="hdr__brand" href="{p}" aria-label="MVolution Partners, home">
      <img src="{p}assets/images/logo-320.webp" srcset="{p}assets/images/logo-320.webp 320w, {p}assets/images/logo.webp 720w" sizes="150px" width="720" height="222" alt="MVolution Partners">
    </a>
    <nav class="hdr__nav" aria-label="Main">
      <a href="{p}#about">About</a>
      <a href="{p}investment-approach/"{cur('approach')}>Investment approach</a>
      <a href="{p}#founders">Founders</a>
      <a href="{p}contact/"{cur('contact')}>Contact</a>
    </nav>
    <div class="hdr__end">
      <a class="hdr__cta" href="{p}contact/">Discuss financing</a>
      <button class="hdr__menu" type="button" aria-expanded="false" aria-controls="menu">
        <span class="hdr__menu-label">Menu</span><span class="burger" aria-hidden="true"><i></i><i></i></span>
      </button>
    </div>
    <span class="hdr__progress" aria-hidden="true"></span>
  </header>

  <div class="menu" id="menu" role="dialog" aria-modal="true" aria-label="Menu" inert>
    <nav class="menu__links" aria-label="Site">
      <a href="{p}"><span>Home</span></a>
      <a href="{p}investment-approach/"><span>Investment approach</span></a>
      <a href="{p}#founders"><span>Founders</span></a>
      <a href="{p}contact/"><span>Contact</span></a>
    </nav>
    <div class="menu__foot">
      <p>North America<br><a href="mailto:mike@mvolutionpartners.com">mike@mvolutionpartners.com</a></p>
      <p>Europe<br><a href="mailto:vincent@mvolutionpartners.com">vincent@mvolutionpartners.com</a></p>
    </div>
  </div>
"""


def footer(p):
    return f"""
  <footer class="ftr">
    <p class="ftr__mark" aria-hidden="true" data-mark><span>MVolution</span><span class="dot"></span></p>
    <div class="ftr__inner">
      <nav class="ftr__links" aria-label="Footer">
        <a href="{p}investment-approach/">Investment approach</a>
        <a href="{p}#founders">Founders</a>
        <a href="{p}contact/">Contact</a>
        <a href="https://www.linkedin.com/in/michael-weinmann-4682106/" rel="noopener">Mike Weinmann on LinkedIn</a>
        <a href="https://www.linkedin.com/in/vincent-van-heyste-b09201/" rel="noopener">Vincent Van Heyste on LinkedIn</a>
        <a href="{p}legal/">Legal notice</a>
      </nav>
      <p class="ftr__legal">&copy; 2026 MVolution Partners. Remote-first, investing in North America and Europe.</p>
    </div>
  </footer>
</body>
</html>
"""


def lines(words, cls="line"):
    return "".join(f'<span class="{cls}"><span>{w}</span></span>' for w in words)


def ulink(href, text, extra=""):
    return f'<a class="ulink" href="{href}"{extra}>{text}</a>'


def btn(href, text):
    return f'<a class="btn" href="{href}"><span>{text}</span></a>'


# ---------------------------------------------------------------------------
# Home
# ---------------------------------------------------------------------------

ways = [
    {
        "id": "equity", "name": "Equity", "photo": "fern", "glyph": "equity",
        "text": "Capital in exchange for an ownership stake. We look at what the new capital will fund and how the investment affects existing owners.",
    },
    {
        "id": "debt", "name": "Debt", "photo": "strata", "glyph": "debt",
        "text": "Capital with a repayment obligation, shaped around your cash flow, your existing borrowing and the timing of your plan.",
    },
    {
        "id": "working-together", "name": "Working with management", "photo": "river", "glyph": "together",
        "text": "Beyond the capital, we work with management on operating performance, commercial strategy and sustainability. The priorities depend on the business.",
    },
]
GLYPH = {"equity": 3, "debt": 4, "together": 2}


def way(i, w, p="./"):
    parts = "<i></i>" * GLYPH[w["glyph"]]
    ph = f'{p}assets/images/photos/{w["photo"]}'
    return f"""
        <article class="way" id="{w['id']}" aria-labelledby="{w['id']}-title" data-way>
          <figure class="way__fig" aria-hidden="true">
            <span class="way__frame"><img src="{ph}-1200.webp" srcset="{ph}-700.webp 700w, {ph}-1200.webp 1200w" sizes="(max-width: 860px) 92vw, 40vw" alt="" loading="lazy" decoding="async"></span>
            <span class="glyph glyph--{w['glyph']}">{parts}</span>
          </figure>
          <div class="way__text">
            <p class="way__num" data-fade>0{i + 1}</p>
            <h3 id="{w['id']}-title" data-split>{w['name']}</h3>
            <p data-lines>{w['text']}</p>
          </div>
        </article>"""


p = "./"
HOME_TITLE = "MVolution Partners | Growth capital for companies built on IP"
HOME_DESC = "MVolution Partners provides up to $100 million in equity and debt financing to companies with significant intellectual property in North America and Europe."
home = head(p, HOME_TITLE, HOME_DESC, "home", "/",
            page_ld("/", HOME_TITLE, HOME_DESC, extra=[person_ld("mike"), person_ld("vincent")])) + chrome(p, "home") + f"""
  <main id="main" tabindex="-1">
    <section class="hero" aria-labelledby="hero-title" data-hero>
      <h1 class="hero__title" id="hero-title" aria-label="Growth built on IP.">{lines(["Growth", "built on", "IP<span class='dot' aria-hidden='true'></span>"])}</h1>
      <figure class="hero__photo" aria-hidden="true" data-hero-photo><img src="assets/images/photos/summit-tall-700.webp" srcset="assets/images/photos/summit-tall-700.webp 700w, assets/images/photos/summit-tall-1200.webp 1200w" sizes="(max-width: 860px) 60vw, 26vw" width="1200" height="1500" alt="" fetchpriority="high"></figure>
      <div class="hero__aside" data-reveal-hero>
        <p>Equity and debt financing of up to $100&nbsp;million for companies with significant intellectual property in North America and Europe.</p>
        {ulink(p + "investment-approach/", "Investment approach")}
      </div>
      <p class="hero__scroll" data-reveal-hero><span class="cue" aria-hidden="true"></span>Scroll</p>
    </section>

    <section class="about" id="about" aria-labelledby="about-title" data-about>
      <div class="about__sticky">
        <div class="about__sky" aria-hidden="true"><span class="cloudwrap" data-cloud="sky"><span class="cloud cloud--sky"></span></span></div>
        <p class="kicker" data-about-kicker>About MVolution</p>
        <h2 class="statement" id="about-title" data-words>A growth capital firm for companies where intellectual property is central to what they sell and how they compete.</h2>
        <figure class="about__media" aria-hidden="true" data-about-media>
          <img class="" src="assets/images/photos/mist-pale-1920.webp" srcset="assets/images/photos/mist-pale-1100.webp 1100w, assets/images/photos/mist-pale-1920.webp 1920w" sizes="100vw" alt="" loading="lazy" decoding="async">
          <span class="cloudwrap cloudwrap--far" data-cloud="far"><span class="cloud cloud--far"></span></span>
          <span class="cloudwrap cloudwrap--near" data-cloud="near"><span class="cloud cloud--near"></span></span>
        </figure>
      </div>
    </section>

    <section class="facts" aria-label="The firm in figures">
      <div class="facts__copy">
        <p data-split>Founded by former Morgan Stanley colleagues Mike Weinmann and Vincent Van Heyste, MVolution invests alongside management teams on both sides of the Atlantic and works remotely by design.</p>
        <span data-fade>{ulink("#founders", "Meet the founders")}</span>
      </div>
      <div class="facts__cards">
        <article class="stat" data-stat><p class="stat__num" data-roll>$100m</p><p class="stat__label">Maximum investment per company</p></article>
        <article class="stat" data-stat><p class="stat__num" data-roll>$4bn</p><p class="stat__label">Principal investments the founders have been involved in</p></article>
        <article class="stat" data-stat><p class="stat__num" data-roll>$40bn+</p><p class="stat__label">Capital markets and M&amp;A transactions advised on</p></article>
        <article class="stat" data-stat><p class="stat__num" data-roll>80+</p><p class="stat__label">Companies that have raised capital with the founders</p></article>
      </div>
    </section>

    <section class="approach" id="approach" aria-labelledby="approach-title">
      <div class="intro">
        <p class="kicker" data-fade>How we invest</p>
        <h2 class="statement statement--md" id="approach-title" data-split>Equity or debt, shaped around what you want to fund, when you need it and how you&rsquo;re financed today.</h2>
      </div>
      <div class="ways">{"".join(way(i, w) for i, w in enumerate(ways))}
      </div>
      <p class="ways__more" data-fade>{ulink("investment-approach/", "Our investment approach")}</p>
    </section>

    <section class="founders" id="founders" aria-labelledby="founders-title">
      <div class="intro">
        <p class="kicker">Founding partners</p>
        <h2 class="statement statement--md" id="founders-title" data-split>Two founders with decades in principal investing, capital markets and M&amp;A.</h2>
      </div>
      <div class="founders__grid">
        <a class="person" href="mike-weinmann/" data-person data-cursor="Read">
          <div class="person__photo">{pcircle("", "mike")}</div>
          <div class="person__text">
            <h3>Mike Weinmann</h3>
            <p>Founding partner, North America. Formerly a partner and investment committee member at CRG, and in secured financing and IP monetization at Morgan Stanley.</p>
            <span class="ulink">Read biography</span>
          </div>
        </a>
        <a class="person" href="vincent-van-heyste/" data-person data-cursor="Read">
          <div class="person__photo">{pcircle("", "vincent")}</div>
          <div class="person__text">
            <h3>Vincent Van Heyste</h3>
            <p>Founding partner, Europe. Formerly a managing director in European M&amp;A at Morgan Stanley, and head of portfolio operations across 25 companies at HgCapital.</p>
            <span class="ulink">Read biography</span>
          </div>
        </a>
      </div>
      <a class="credential" href="https://www.cfainstitute.org/programs/sustainable-investing-certificate" rel="noopener" data-fade>
        <img src="assets/images/esg.webp" width="228" height="228" alt="" loading="lazy" decoding="async">
        <span>Both founding partners hold the CFA Institute Certificate in ESG Investing.</span>
      </a>
    </section>

    <section class="close" id="contact" aria-labelledby="close-title">
      <h2 class="statement" id="close-title" data-split>Tell us what you want to fund next.</h2>
      <span data-fade>{btn("contact/", "Contact a founding partner")}</span>
      <div class="strip" aria-hidden="true" data-strip><div class="strip__track"><figure class="strip__item"><img class="" src="assets/images/photos/peak-700.webp" srcset="assets/images/photos/peak-700.webp 700w, assets/images/photos/peak-700.webp 700w" sizes="(max-width: 860px) 40vw, 16vw" alt="" loading="lazy" decoding="async"></figure><figure class="strip__item"><img class="" src="assets/images/photos/lake-700.webp" srcset="assets/images/photos/lake-700.webp 700w, assets/images/photos/lake-700.webp 700w" sizes="(max-width: 860px) 40vw, 16vw" alt="" loading="lazy" decoding="async"></figure><figure class="strip__item"><img class="" src="assets/images/photos/leaves-700.webp" srcset="assets/images/photos/leaves-700.webp 700w, assets/images/photos/leaves-700.webp 700w" sizes="(max-width: 860px) 40vw, 16vw" alt="" loading="lazy" decoding="async"></figure><figure class="strip__item"><img class="" src="assets/images/photos/face-700.webp" srcset="assets/images/photos/face-700.webp 700w, assets/images/photos/face-700.webp 700w" sizes="(max-width: 860px) 40vw, 16vw" alt="" loading="lazy" decoding="async"></figure></div></div>
      <div class="close__contacts">
        <p data-lines><span>North America</span>Mike Weinmann<br><a class="ulink" href="mailto:mike@mvolutionpartners.com">mike@mvolutionpartners.com</a></p>
        <p data-lines><span>Europe</span>Vincent Van Heyste<br><a class="ulink" href="mailto:vincent@mvolutionpartners.com">vincent@mvolutionpartners.com</a></p>
      </div>
    </section>
  </main>
""" + footer(p)
write("index.html", home)


# ---------------------------------------------------------------------------
# Interior pages
# ---------------------------------------------------------------------------

p = "../"


def band(name, p="../"):
    return f'<figure class="band" aria-hidden="true" data-band><img src="{p}assets/images/photos/{name}-1920.webp" srcset="{p}assets/images/photos/{name}-1100.webp 1100w, {p}assets/images/photos/{name}-1920.webp 1920w" sizes="100vw" alt="" loading="lazy" decoding="async"></figure>'


def page_hero(title_lines, intro, extra=""):
    return f"""
    <section class="phero" aria-labelledby="page-title" data-hero>
      <h1 class="phero__title" id="page-title">{lines(title_lines)}</h1>
      <div class="phero__aside" data-reveal-hero>
        <p>{intro}</p>
        {extra}
      </div>
    </section>"""


eq_small = '<div class="glyph glyph--equity"><i></i><i></i><i></i></div>'
debt_small = '<div class="glyph glyph--debt"><i></i><i></i><i></i><i></i></div>'
tog_small = '<div class="glyph glyph--together"><i></i><i></i></div>'

AP_TITLE = "Investment approach: equity and debt up to $100m | MVolution Partners"
AP_DESC = "How MVolution Partners invests: up to $100 million in equity or debt for companies with significant intellectual property, and hands-on work with management."
approach = head(p, AP_TITLE, AP_DESC, "approach", "/investment-approach/",
                page_ld("/investment-approach/", AP_TITLE, AP_DESC, crumbs=[("Investment approach", BASE + "/investment-approach/")])) + chrome(p, "approach") + f"""
  <main id="main" tabindex="-1">{page_hero(["How we", "invest<span class='dot' aria-hidden='true'></span>"], "Up to $100&nbsp;million in growth capital for companies with significant intellectual property in North America and Europe. We consider both equity and debt.", ulink("../contact/", "Contact a founding partner"))}
    {band("lake-band")}

    <div class="reading">
      <nav class="toc" aria-label="On this page" data-toc>
        <a href="#investment-fit">Investment fit</a>
        <a href="#financing">Equity and debt</a>
        <a href="#working-together">Working with management</a>
      </nav>
      <div class="reading__body">
        <section class="chapter" id="investment-fit" aria-labelledby="fit-title">
          <h2 id="fit-title" data-split>Where intellectual property drives the business</h2>
          <p data-lines>We focus on businesses with significant intellectual property assets. To understand an opportunity, we look at how the company uses those assets and how the financing would support the next stage of growth.</p>
          <p data-lines>A useful introduction explains what the company sells, the role of its IP, and what management plans to do with new capital. It helps to describe the milestones the business is working toward and what it needs to reach them.</p>
        </section>

        <section class="chapter" id="financing" aria-labelledby="financing-title">
          <h2 id="financing-title" data-split>Two ways to fund growth</h2>
          <p data-lines>Both structures can fund growth, but they affect ownership and cash flow differently. We consider the use of proceeds, existing financing, and how the business expects to fund its plans over time.</p>
          <div class="compare">
            <figure class="compare__item" data-fade>
              <div class="compare__fig" data-glyph>{eq_small}</div>
              <figcaption><h3>Equity</h3><p>Capital in exchange for an ownership interest. The discussion covers what the new capital will fund and how the investment affects existing owners.</p></figcaption>
            </figure>
            <figure class="compare__item" data-fade>
              <div class="compare__fig" data-glyph>{debt_small}</div>
              <figcaption><h3>Debt</h3><p>Capital with a repayment obligation. Cash flow, existing borrowing, and the timing of the growth plan help frame the discussion.</p></figcaption>
            </figure>
          </div>
        </section>

        <section class="chapter" id="working-together" aria-labelledby="together-title">
          <h2 id="together-title" data-split>More than financing</h2>
          <div class="chapter__fig compare__fig" data-glyph>{tog_small}</div>
          <p data-lines>We work with portfolio companies on operations, strategy, and sustainability. The priorities depend on the business. For one management team, the discussion might center on operating performance. For another, it might be pricing or sales execution.</p>
          <p data-lines>Both founding partners hold the CFA Institute Certificate in ESG Investing. Sustainability is part of the work alongside commercial and operating priorities.</p>
          <span data-fade>{ulink("../#founders", "Meet the founding partners")}</span>
        </section>
      </div>
    </div>

    <section class="close close--short" aria-labelledby="close-title">
      <h2 class="statement" id="close-title" data-split>Tell us what you want to fund next.</h2>
      <span data-fade>{btn("../contact/", "Contact a founding partner")}</span>
    </section>
  </main>
""" + footer(p)
write("investment-approach/index.html", approach)


def contact_row(cid, region, name, email, img, bio):
    return f"""
        <article class="region" id="{cid}" data-fade>
          {pcircle("../", img, "", "120px", False, "pcircle region__photo")}
          <div class="region__text">
            <h2>{region}</h2>
            <p>{name}, founding partner</p>
          </div>
          <div class="region__actions">
            <a class="region__mail" href="mailto:{email}">{email}</a>
            <div class="region__links">
              <button class="copy" type="button" data-copy="{email}">Copy address</button>
              {ulink('../' + bio + '/', 'Read biography')}
            </div>
          </div>
        </article>"""


CT_TITLE = "Contact the founding partners | MVolution Partners"
CT_DESC = "Contact the MVolution Partners founding partner for your region: Mike Weinmann for North America, Vincent Van Heyste for Europe."
contact = head(p, CT_TITLE, CT_DESC, "contact", "/contact/",
               page_ld("/contact/", CT_TITLE, CT_DESC, "ContactPage", crumbs=[("Contact", BASE + "/contact/")])) + chrome(p, "contact") + f"""
  <main id="main" tabindex="-1">{page_hero(["Start a", "conversation<span class='dot' aria-hidden='true'></span>"], "Send a brief introduction to the founding partner who covers your region. MVolution is remote-first and works with companies across North America and Europe.")}

    <section class="regions" aria-label="Regional contacts">{contact_row('north-america', 'North America', 'Mike Weinmann', 'mike@mvolutionpartners.com', 'mike', 'mike-weinmann')}{contact_row('europe', 'Europe', 'Vincent Van Heyste', 'vincent@mvolutionpartners.com', 'vincent', 'vincent-van-heyste')}
    </section>

    <section class="include" id="first-email" aria-labelledby="email-title">
      <div class="include__head">
        <h2 id="email-title" data-split>What to include in a first email</h2>
        <p data-lines>A short, plain-language note gives us a starting point for the financing discussion.</p>
      </div>
      <dl class="include__list">
        <div data-fade><dt>The company</dt><dd>Where you operate, what you sell, and who buys it.</dd></div>
        <div data-fade><dt>The intellectual property</dt><dd>What the business relies on and how it contributes to your product, service, or market position.</dd></div>
        <div data-fade><dt>The financing need</dt><dd>What the capital would fund, the rough amount and timing if you know them, and what the business would aim to achieve.</dd></div>
      </dl>
    </section>
  </main>
""" + footer(p)
write("contact/index.html", contact)


def profile(first, last, img, email, linkedin, region, figures, timeline, sections, other):
    full = f"{first} {last}"
    figs = "".join(f'<article class="stat" data-stat><p class="stat__num" data-roll>{n}</p><p class="stat__label">{l}</p></article>' for n, l in figures)
    tl = "".join(f'<li data-fade><span>{when}</span><div><strong>{what}</strong><p>{desc}</p></div></li>' for when, what, desc in timeline)
    secs = ""
    for sid, title, paras in sections:
        body = "".join(f"<p data-lines>{x}</p>" for x in paras)
        extra = f'<div class="figures">{figs}</div><ol class="timeline">{tl}</ol>' if sid == "experience" else ""
        secs += f"""
        <section class="chapter" id="{sid}" aria-labelledby="{sid}-title">
          <h2 id="{sid}-title" data-split>{title}</h2>
          {extra}{body}
        </section>"""
    o_name, o_slug, o_img = other
    slug = full.lower().replace(" ", "-")
    title = f"{full}, Founding Partner, {region} | MVolution Partners"
    desc = f"{full}, founding partner of MVolution Partners covering {region}: experience in growth capital and principal investing, education and contact details."
    pid = f"{BASE}/{slug}/#person"
    return head(p, title, desc, "profile", f"/{slug}/",
                page_ld(f"/{slug}/", title, desc, "ProfilePage", crumbs=[(full, f"{BASE}/{slug}/")], extra=[person_ld(img)], main=pid)) + chrome(p, "profile") + f"""
  <main id="main" tabindex="-1">
    <section class="profile" aria-labelledby="page-title" data-hero>
      <h1 class="phero__title" id="page-title">{lines([first, last])}</h1>
      <div class="profile__photo" data-reveal-hero>{pcircle("../", img, "Portrait of " + full, "(max-width: 860px) 86vw, 34vw", True)}</div>
      <div class="profile__meta" data-reveal-hero>
        <p>Founding partner, {region}</p>
        <p>{ulink('mailto:' + email, email)}</p>
        <p>{ulink(linkedin, 'LinkedIn', ' rel="noopener"')}</p>
      </div>
    </section>

    <div class="reading">
      <nav class="toc" aria-label="In this biography" data-toc>
        <a href="#experience">Experience</a>
        <a href="#education">Education</a>
        <a href="#interests">Interests</a>
      </nav>
      <div class="reading__body">{secs}
        <a class="credential" href="https://www.cfainstitute.org/programs/sustainable-investing-certificate" rel="noopener" data-fade>
          <img src="../assets/images/esg.webp" width="228" height="228" alt="" loading="lazy" decoding="async">
          <span>CFA Institute Certificate in ESG Investing</span>
        </a>
      </div>
    </div>

    <a class="next" href="../{o_slug}/">
      <span class="next__label">Other founding partner</span>
      <span class="next__name">{o_name}</span>
      {pcircle("../", o_img, "", "(max-width: 860px) 30vw, 160px", False, "pcircle next__photo")}
    </a>
  </main>
""" + footer(p)


write("mike-weinmann/index.html", profile(
    "Mike", "Weinmann", "mike", "mike@mvolutionpartners.com", "https://www.linkedin.com/in/michael-weinmann-4682106/", "North America",
    [("$3.6bn", "Principal investments"), ("$24bn", "Debt and equity financings closed"), ("80+", "Companies that raised capital with Mike")],
    [("2009&ndash;2020", "CRG, partner", "Investment committee member at a healthcare growth capital firm that invested $4 billion across more than 60 companies."),
     ("Before 2009", "Morgan Stanley, Global Capital Markets", "Secured debt financings and IP monetizations in healthcare, technology and transportation."),
     ("1999", "Johns Hopkins University", "BS in Chemical Engineering, first in a class of 770.")],
    [("experience", "Experience", [
        "Mike has 23 years of experience managing private investment funds and providing capital to innovative companies. Over the course of his career, more than 80 companies have raised capital working with Mike as a principal investor or advisor. In total, Mike has been involved in $3.6 billion of principal investments, closed $24 billion of debt and equity financings, and advised on $10 billion of M&amp;A transactions.",
        "From 2009 to 2020, Mike was a partner and investment committee member of CRG, a healthcare investment firm that provides growth capital to commercial-stage healthcare companies. During Mike&rsquo;s tenure, CRG invested $4 billion in capital across more than 60 portfolio companies, raised three long-term private funds, and completed the first-ever securitization transactions backed by a portfolio of long-term senior loans to growth stage healthcare companies.",
        "Prior to CRG, Mike worked in Morgan Stanley&rsquo;s Global Capital Markets division, specializing in secured debt financings and intellectual property monetizations related to the healthcare, technology, and transportation industries. Mike collaborated with Vincent on multiple projects during their time at Morgan Stanley."]),
     ("education", "Education", [
        "Mike earned a Bachelor of Science in Chemical Engineering in 1999 from The Johns Hopkins University, graduating first in his class of 770. Mike holds the CFA Institute Certificate in ESG Investing."]),
     ("interests", "Interests", [
        "Mike spent his early years in Michigan before moving to Germany and graduating from the International School of D&uuml;sseldorf, where he met his wife Tamara. Together, they have lived in both the United States and Europe while raising three children. Mike is passionate about racquet and water sports, as well as endurance athletics, and has completed seven Ironman triathlons."])],
    ("Vincent Van Heyste", "vincent-van-heyste", "vincent")))

write("vincent-van-heyste/index.html", profile(
    "Vincent", "Van Heyste", "vincent", "vincent@mvolutionpartners.com", "https://www.linkedin.com/in/vincent-van-heyste-b09201/", "Europe",
    [("$1.5bn+", "Principal investments managed"), ("$10bn+", "M&amp;A and capital markets transactions"), ("25", "Portfolio companies overseen at HgCapital")],
    [("1998&ndash;2012", "Morgan Stanley, managing director", "European M&amp;A in London and New York, Principal Investments and Enterprise Risk Management."),
     ("2012&ndash;2014", "HgCapital, COO of the portfolio team", "Led a team of seven overseeing 25 portfolio companies with &pound;2.5 billion in total sales."),
     ("Before MVolution", "Seychelles", "Family businesses in airline catering and property development, and three years as a non-executive director of Nouvobanq.")],
    [("experience", "Experience", [
        "Vincent has 24 years of experience in finance as an investor, board member, and advisor in Europe and the US. He has managed more than $1.5 billion of principal investments and been responsible for over $10 billion of combined M&amp;A and capital markets transactions.",
        "Vincent spent 14 years at Morgan Stanley in London and New York, starting in 1998 and most recently serving as a Managing Director in European M&amp;A. He spent over three years investing a $1.5 billion illiquid portfolio in Morgan Stanley Principal Investments and was part of Enterprise Risk Management.",
        "From 2012 to 2014, Vincent was COO of the portfolio team at HgCapital, a European software-focused mid-market private equity firm, leading a team of seven overseeing 25 portfolio companies with &pound;2.5 billion in total sales.",
        "Before founding MVolution, Vincent managed family businesses in airline catering and property development in Seychelles. He also spent three years as a non-executive director and member of the risk and credit committee of Nouvobanq, the largest bank in Seychelles."]),
     ("education", "Education", [
        "Vincent earned an MSc in International Accounting and Finance from the London School of Economics in 1998, and graduated cum laude as Commercieel Ingenieur from KU Leuven in 1997. He holds the CFA Institute Certificate in ESG Investing."]),
     ("interests", "Interests", [
        "Vincent grew up in Belgium and moved to London in 1997, where he met his wife Georgia. They have two children. He is a keen skier and keeps fit with running, cycling, and water skiing."])],
    ("Mike Weinmann", "mike-weinmann", "mike")))

LG_TITLE = "Legal notice | MVolution Partners"
LG_DESC = "Legal notice, privacy and image credits for the MVolution Partners website."
legal = head(p, LG_TITLE, LG_DESC, "legal", "/legal/",
             page_ld("/legal/", LG_TITLE, LG_DESC, crumbs=[("Legal notice", BASE + "/legal/")]), "noindex, follow") + chrome(p, "legal") + f"""
  <main id="main" tabindex="-1">{page_hero(["Legal", "notice<span class='dot' aria-hidden='true'></span>"], "The terms that apply to this website, how we treat the information you send us, and where our photographs come from.")}

    <div class="reading reading--legal">
      <nav class="toc" aria-label="On this page" data-toc>
        <a href="#information">Information only</a>
        <a href="#experience">Past experience</a>
        <a href="#privacy">Privacy</a>
        <a href="#credits">Image credits</a>
      </nav>
      <div class="reading__body">
        <section class="chapter" id="information" aria-labelledby="information-title">
          <h2 id="information-title" data-split>Information only</h2>
          <p data-lines>This website describes MVolution Partners and its founding partners. It is not an offer to sell, or a solicitation of an offer to buy, any security or financial product, and it is not investment, legal or tax advice. Any financing is subject to due diligence, agreed documentation and approval.</p>
        </section>
        <section class="chapter" id="experience" aria-labelledby="experience-title">
          <h2 id="experience-title" data-split>Past experience</h2>
          <p data-lines>Figures that describe the founding partners&rsquo; experience relate to their roles at previous firms. They are not results of MVolution Partners and do not indicate future results.</p>
        </section>
        <section class="chapter" id="privacy" aria-labelledby="privacy-title">
          <h2 id="privacy-title" data-split>Privacy</h2>
          <p data-lines>This website sets no cookies and uses no analytics or advertising trackers. Our hosting provider, Vercel, processes standard server logs, such as IP addresses, to deliver and protect the site.</p>
          <p data-lines>When you email us, we use your message and contact details to reply and to consider a possible financing. To ask about, correct or delete information you have sent, write to the partner you contacted: <a href="mailto:mike@mvolutionpartners.com">mike@mvolutionpartners.com</a> or <a href="mailto:vincent@mvolutionpartners.com">vincent@mvolutionpartners.com</a>.</p>
        </section>
        <section class="chapter" id="credits" aria-labelledby="credits-title">
          <h2 id="credits-title" data-split>Image credits</h2>
          <p data-lines>Landscape photographs by Ansel Adams, from the U.S. National Archives and Records Administration, in the public domain. Cloud textures are original to this website.</p>
        </section>
      </div>
    </div>
  </main>
""" + footer(p)
write("legal/index.html", legal)

lost = head("/", "Page not found | MVolution Partners", "This page could not be found.", "lost", "/404.html", None, "noindex, follow") + chrome("/", "lost") + f"""
  <main id="main" tabindex="-1">{page_hero(["Page not", "found<span class='dot' aria-hidden='true'></span>"], "The page you were looking for doesn&rsquo;t exist or has moved.", btn("/", "Back to the homepage"))}
  </main>
""" + footer("/")
write("404.html", lost)


# ---------------------------------------------------------------------------
# Files for search engines and devices
# ---------------------------------------------------------------------------

write("robots.txt", f"""User-agent: *
Allow: /

Sitemap: {BASE}/sitemap.xml
""")

PAGES = [
    ("/", "1.0", []),
    ("/investment-approach/", "0.8", []),
    ("/mike-weinmann/", "0.7", [("mike", "Mike Weinmann, Founding Partner, North America")]),
    ("/vincent-van-heyste/", "0.7", [("vincent", "Vincent Van Heyste, Founding Partner, Europe")]),
    ("/contact/", "0.8", []),
]
urls = ""
for path, prio, imgs in PAGES:
    pics = "".join(f"""
    <image:image><image:loc>{BASE}/assets/images/{k}-colour-1000.webp</image:loc></image:image>""" for k, t in imgs)
    urls += f"""
  <url>
    <loc>{BASE}{path}</loc>
    <lastmod>{TODAY}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>{prio}</priority>{pics}
  </url>"""
write("sitemap.xml", f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">{urls}
</urlset>
""")

write("site.webmanifest", json.dumps({
    "name": SITE,
    "short_name": "MVolution",
    "description": ORG_LD["description"],
    "start_url": "/",
    "display": "browser",
    "background_color": "#ffffff",
    "theme_color": "#ffffff",
    "icons": [
        {"src": "/assets/images/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "/assets/images/icon-512.png", "sizes": "512x512", "type": "image/png"},
    ],
}, indent=2) + "\n")
