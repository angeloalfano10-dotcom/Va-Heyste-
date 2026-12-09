/* ==========================================================================
   MVolution Partners: motion and interaction
   GSAP + ScrollTrigger + SplitText for choreography, Lenis for scrolling.
   Every effect has a static fallback: without JS, or with reduced motion,
   the page is complete and readable.
   ========================================================================== */

(function () {
  'use strict';

  var d = document;
  var w = window;
  var html = d.documentElement;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };

  var store = (function () { try { return w.sessionStorage; } catch (e) { return null; } })();
  var finePointer = w.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var gsap = w.gsap;
  var ScrollTrigger = w.ScrollTrigger;
  var SplitText = w.SplitText;
  var motion = html.classList.contains('js-motion') && !!(gsap && ScrollTrigger && SplitText);
  var lenis = null;

  function stillMode() {
    motion = false;
    html.classList.remove('js-motion', 'js-loading', 'is-arriving');
    html.classList.add('no-motion');
  }
  if (!motion) stillMode();
  w.MV_READY = true;

  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ------------------------------------------------------------------------
     Seeded randomness and hand-drawn strokes
     ------------------------------------------------------------------------ */

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Catmull-Rom through points, as cubic Bezier commands.
  function smoothPath(pts) {
    var out = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2] || p2;
      out += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) +
        ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) +
        ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return out;
  }

  // A loop drawn by hand: starts at upper left, overshoots, never quite closes.
  function loopPath(cx, cy, rx, ry, seed) {
    var r = rng(seed);
    var pts = [];
    var start = -Math.PI * 0.78 + r() * 0.3;
    var sweep = Math.PI * 2 + 0.55 + r() * 0.3;
    var ph1 = r() * 6, ph2 = r() * 6;
    var n = 36;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var a = start + sweep * t;
      var drift = 1 + 0.06 * Math.sin(a * 2 + ph1) + 0.03 * Math.sin(a * 3 + ph2) + (t - 0.5) * 0.08;
      pts.push([cx + Math.cos(a) * rx * drift, cy + Math.sin(a) * ry * drift]);
    }
    return smoothPath(pts);
  }

  function underPath(seed) {
    var r = rng(seed);
    var pts = [];
    for (var i = 0; i <= 10; i++) {
      var t = i / 10;
      pts.push([4 + t * 192, 12 + Math.sin(t * Math.PI * 1.2 + r()) * 3 - t * 3 + (r() - 0.5) * 1.6]);
    }
    // A short return flick, like a pen lifting off.
    pts.push([170, 9 + r() * 2], [120, 11 + r() * 2]);
    return smoothPath(pts);
  }

  function prepareScribbles() {
    $$('[data-scribble]').forEach(function (svg, i) {
      var path = $('path', svg);
      if (!path) return;
      var kind = svg.getAttribute('data-scribble');
      var seed = 11 + i * 97 + Math.floor(Math.random() * 1000);
      var dAttr;
      if (kind === 'ellipse') dAttr = loopPath(100, 50, 92, 42, seed);
      else if (kind === 'under') dAttr = underPath(seed);
      else dAttr = loopPath(100, 100, 90, 88, seed);
      path.setAttribute('d', dAttr);
      var len = Math.ceil(path.getTotalLength() * 1.03);
      path.style.strokeDasharray = len + ' ' + (len + 2);
      path.style.strokeDashoffset = motion ? len : 0;
      path._len = len;
    });
  }

  function drawScribble(svg, opts) {
    var path = svg && $('path', svg);
    if (!path || !motion) return null;
    opts = opts || {};
    return gsap.to(path, {
      strokeDashoffset: 0,
      duration: opts.duration || 1.4,
      delay: opts.delay || 0,
      ease: opts.ease || 'power2.inOut'
    });
  }

  /* ------------------------------------------------------------------------
     Smooth scroll
     ------------------------------------------------------------------------ */

  function initLenis() {
    if (!motion || !w.Lenis) return;
    lenis = new w.Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.2,
      autoRaf: false
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  function scrollToTarget(target, opts) {
    opts = opts || {};
    var offset = target === 0 ? 0 : -(parseFloat(getComputedStyle(html).getPropertyValue('--hdr')) || 76) + 1;
    if (lenis) {
      lenis.scrollTo(target, {
        offset: opts.offset != null ? opts.offset : offset,
        duration: opts.duration || 1.6,
        force: true,
        easing: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
        immediate: !!opts.immediate
      });
    } else {
      var y = typeof target === 'number' ? target : target.getBoundingClientRect().top + w.scrollY + offset;
      w.scrollTo({ top: y, behavior: opts.immediate ? 'auto' : 'smooth' });
    }
  }

  /* ------------------------------------------------------------------------
     Cursor
     ------------------------------------------------------------------------ */

  function initCursor() {
    var el = $('.cursor');
    if (!el || !finePointer || !motion) return;
    html.classList.add('has-cursor');
    var dot = $('.cursor__dot', el);
    var ring = $('.cursor__ring', el);
    var label = $('.cursor__label', el);
    var dx = gsap.quickTo(dot, 'x', { duration: 0.18, ease: 'power3' });
    var dy = gsap.quickTo(dot, 'y', { duration: 0.18, ease: 'power3' });
    var rx = gsap.quickTo(ring, 'x', { duration: 0.6, ease: 'power3' });
    var ry = gsap.quickTo(ring, 'y', { duration: 0.6, ease: 'power3' });
    gsap.set([dot, ring], { x: -100, y: -100 });

    w.addEventListener('pointermove', function (e) {
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      el.classList.remove('is-hidden');
    }, { passive: true });
    d.addEventListener('pointerleave', function () { el.classList.add('is-hidden'); });

    d.addEventListener('pointerover', function (e) {
      var t = e.target;
      var labelled = t.closest && t.closest('[data-cursor]');
      var link = t.closest && t.closest('a, button, summary, [role="button"], label');
      var dark = t.closest && t.closest('[data-theme="dark"], .menu, .chapters__wipe');
      el.classList.toggle('is-dark', !!dark);
      if (labelled) {
        label.textContent = labelled.getAttribute('data-cursor');
        el.classList.add('is-label');
        el.classList.remove('is-link');
      } else {
        el.classList.remove('is-label');
        el.classList.toggle('is-link', !!link);
      }
    });
    d.addEventListener('pointerdown', function () { gsap.to(dot, { scale: 0.6, duration: 0.2 }); });
    d.addEventListener('pointerup', function () { gsap.to(dot, { scale: 1, duration: 0.4, ease: 'elastic.out(1, 0.4)', clearProps: 'scale' }); });
  }

  /* ------------------------------------------------------------------------
     Magnetic buttons
     ------------------------------------------------------------------------ */

  function initMagnetic() {
    if (!finePointer || !motion) return;
    $$('[data-magnetic]').forEach(function (el) {
      var inner = $('.roll', el);
      var xTo = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.35)' });
      var yTo = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.35)' });
      var ixTo = inner && gsap.quickTo(inner, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.35)' });
      var iyTo = inner && gsap.quickTo(inner, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.35)' });
      var strength = el.classList.contains('hdr__cta') ? 0.12 : 0.28;
      el.addEventListener('pointermove', function (e) {
        var b = el.getBoundingClientRect();
        var mx = e.clientX - (b.left + b.width / 2);
        var my = e.clientY - (b.top + b.height / 2);
        xTo(mx * strength); yTo(my * strength);
        if (inner) { ixTo(mx * strength * 0.5); iyTo(my * strength * 0.5); }
      });
      el.addEventListener('pointerleave', function () {
        xTo(0); yTo(0);
        if (inner) { ixTo(0); iyTo(0); }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Header: hide on the way down, return on the way up, progress hairline
     ------------------------------------------------------------------------ */

  var menuOpen = false;

  function initHeader() {
    var hdr = $('[data-hdr]');
    var bar = $('.progress');
    var ring = $('.to-top__ring .fill');
    var lastY = 0;
    var hidden = false;
    function update(y, max) {
      if (!hdr) return;
      hdr.classList.toggle('is-scrolled', y > 24);
      if (!menuOpen) {
        var hide = hidden;
        if (y > 240 && y > lastY + 2) hide = true;
        else if (y < lastY - 2 || y < 240) hide = false;
        if (hide !== hidden) {
          hidden = hide;
          if (motion) gsap.to(hdr, { yPercent: hide ? -101 : 0, duration: hide ? 0.7 : 0.9, ease: hide ? 'power3.inOut' : 'expo.out', overwrite: 'auto' });
          else hdr.style.transform = hide ? 'translateY(-101%)' : '';
        }
      }
      lastY = y;
      var p = max > 0 ? clamp(y / max, 0, 1) : 0;
      if (bar) bar.style.transform = 'scaleX(' + p + ')';
      if (ring) ring.style.strokeDashoffset = (113.1 * (1 - p)).toFixed(2);
    }
    if (lenis) lenis.on('scroll', function (l) { update(l.scroll, l.limit); });
    else w.addEventListener('scroll', function () { update(w.scrollY, d.documentElement.scrollHeight - w.innerHeight); }, { passive: true });
    update(w.scrollY, d.documentElement.scrollHeight - w.innerHeight);

    $$('[data-to-top]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        scrollToTarget(0, { duration: 2.2 });
        var skip = $('#main');
        if (skip) skip.focus({ preventScroll: true });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Menu overlay
     ------------------------------------------------------------------------ */

  function initMenu() {
    var menu = $('#menu');
    var openBtn = $('.hdr__menu');
    if (!menu || !openBtn) return;
    var closeBtn = $('.menu__close', menu);
    var links = $$('.menu__link > span, .menu__link small', menu);
    var foot = $('.menu__foot', menu);
    var tl = null;

    function open() {
      if (menuOpen) return;
      menuOpen = true;
      menu.inert = false;
      menu.classList.add('is-open');
      openBtn.setAttribute('aria-expanded', 'true');
      if (lenis) lenis.stop();
      if (motion) {
        if (tl) tl.kill();
        tl = gsap.timeline();
        tl.fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.95, ease: 'expo.inOut' })
          .fromTo(links, { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06 }, 0.45)
          .fromTo(foot, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'expo.out' }, 0.7);
      } else {
        menu.style.clipPath = 'none';
      }
      closeBtn.focus({ preventScroll: true });
    }

    function close(after) {
      if (!menuOpen) return;
      menuOpen = false;
      openBtn.setAttribute('aria-expanded', 'false');
      var done = function () {
        menu.classList.remove('is-open');
        menu.inert = true;
        if (lenis) lenis.start();
        if (typeof after === 'function') after();
      };
      if (motion) {
        if (tl) tl.kill();
        tl = gsap.timeline({ onComplete: done });
        tl.to(links, { yPercent: -110, duration: 0.5, ease: 'power3.in', stagger: 0.03 })
          .to(foot, { autoAlpha: 0, duration: 0.3 }, 0)
          .to(menu, { clipPath: 'inset(0% 0% 0% 100%)', duration: 0.8, ease: 'expo.inOut' }, 0.25);
      } else {
        done();
      }
      if (typeof after !== 'function') openBtn.focus({ preventScroll: true });
    }

    openBtn.addEventListener('click', open);
    closeBtn.addEventListener('click', function () { close(); });
    d.addEventListener('keydown', function (e) {
      if (!menuOpen) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        var f = $$('a, button', menu);
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    w.MV_closeMenu = close;
    w.MV_menuOpen = function () { return menuOpen; };
  }

  /* ------------------------------------------------------------------------
     Links: in-page smooth scroll, and a curtain between pages
     ------------------------------------------------------------------------ */

  function initLinks() {
    var curtain = $('.curtain');
    var mark = $('.curtain__mark');

    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download') || a.hasAttribute('data-to-top')) return;
      var url;
      try { url = new URL(a.href, w.location.href); } catch (err) { return; }
      if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'file:') return;
      if (url.origin !== w.location.origin) return;

      var samePage = url.pathname.replace(/index\.html$/, '') === w.location.pathname.replace(/index\.html$/, '');
      if (samePage && url.hash) {
        var target = d.getElementById(decodeURIComponent(url.hash.slice(1)));
        if (!target) return;
        e.preventDefault();
        var go = function () {
          scrollToTarget(target);
          if (history.replaceState) history.replaceState(null, '', url.hash);
        };
        if (w.MV_menuOpen && w.MV_menuOpen()) w.MV_closeMenu(go); else go();
        return;
      }
      if (samePage && !url.hash) {
        e.preventDefault();
        if (w.MV_menuOpen && w.MV_menuOpen()) w.MV_closeMenu(function () { scrollToTarget(0, { duration: 1.8 }); });
        else scrollToTarget(0, { duration: 1.8 });
        return;
      }
      if (!motion || !curtain) return;

      e.preventDefault();
      if (store) store.setItem('mv-leaving', '1');
      if (lenis) lenis.stop();
      gsap.timeline({ onComplete: function () { w.location.href = url.href; } })
        .set(curtain, { clipPath: 'inset(100% 0% 0% 0%)' })
        .to(curtain, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'expo.inOut' })
        .fromTo(mark, { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'expo.out' }, 0.45);
    });

    // Returning through the back button restores a frozen page; lift the curtain.
    w.addEventListener('pageshow', function (e) {
      if (!e.persisted || !curtain) return;
      if (store) store.removeItem('mv-leaving');
      if (motion) {
        gsap.set(curtain, { clipPath: 'inset(100% 0% 0% 0%)' });
        gsap.set(mark, { autoAlpha: 0 });
      }
      html.classList.remove('is-arriving');
      if (lenis) lenis.start();
    });
  }

  /* ------------------------------------------------------------------------
     Small utilities: copy to clipboard, accordions
     ------------------------------------------------------------------------ */

  function initCopy() {
    $$('[data-copy]').forEach(function (btn) {
      var original = btn.textContent;
      btn.addEventListener('click', function () {
        var value = btn.getAttribute('data-copy');
        var done = function () {
          btn.textContent = 'Copied';
          btn.classList.add('is-done');
          clearTimeout(btn._t);
          btn._t = setTimeout(function () { btn.textContent = original; btn.classList.remove('is-done'); }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(value).then(done, function () { fallbackCopy(value); done(); });
        } else { fallbackCopy(value); done(); }
      });
    });
    function fallbackCopy(v) {
      var t = d.createElement('textarea');
      t.value = v; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      d.body.appendChild(t); t.select();
      try { d.execCommand('copy'); } catch (e) { /* nothing more to try */ }
      d.body.removeChild(t);
    }
  }

  function initAccordions() {
    if (!motion) return;
    $$('.faq details').forEach(function (det) {
      var sum = $('summary', det);
      var body = $('.faq__body', det);
      sum.addEventListener('click', function (e) {
        e.preventDefault();
        if (det._busy) return;
        det._busy = true;
        if (!det.open) {
          det.open = true;
          gsap.fromTo(body, { height: 0, opacity: 0 }, {
            height: 'auto', opacity: 1, duration: 0.8, ease: 'expo.out',
            onComplete: function () { det._busy = false; ScrollTrigger.refresh(); }
          });
        } else {
          gsap.to(body, {
            height: 0, opacity: 0, duration: 0.55, ease: 'power3.inOut',
            onComplete: function () { det.open = false; det._busy = false; gsap.set(body, { clearProps: 'height,opacity' }); ScrollTrigger.refresh(); }
          });
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Text reveals
     ------------------------------------------------------------------------ */

  function initReveals() {
    if (!motion) return;

    $$('[data-split]').forEach(function (el) {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        autoSplit: true,
        onSplit: function (self) {
          gsap.set(el, { visibility: 'visible' });
          return gsap.from(self.lines, {
            yPercent: 108,
            duration: 1.35,
            ease: 'expo.out',
            stagger: 0.085,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true }
          });
        }
      });
    });

    gsap.set('[data-fade]', { y: 34 });
    ScrollTrigger.batch('[data-fade]', {
      start: 'top 92%',
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.09, overwrite: true });
      }
    });

    // Marked words in the closing lines draw their stroke once readable.
    $$('.cta .marked .scribble').forEach(function (svg) {
      ScrollTrigger.create({
        trigger: svg.closest('.cta'),
        start: 'top 62%',
        once: true,
        onEnter: function () { drawScribble(svg, { delay: 0.5, duration: 1.1 }); }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Intro: preloader on the first visit, curtain lift afterwards
     ------------------------------------------------------------------------ */

  function heroIntro(delay) {
    var lines = $$('.hero__line > span');
    var aside = $$('[data-hero-aside]');
    var hdr = $('[data-hdr]');
    var tl = gsap.timeline({ delay: delay || 0 });
    if (hdr) tl.fromTo(hdr, { yPercent: -100, y: 0 }, { yPercent: 0, duration: 1.2, ease: 'expo.out' }, 0.1);
    tl.fromTo(lines, { yPercent: 112, y: 0, rotate: 2.5 }, { yPercent: 0, y: 0, rotate: 0, duration: 1.6, ease: 'expo.out', stagger: 0.12 }, 0);
    tl.fromTo(aside, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, 0.55);
    var heroScribble = $('.hero .scribble, .profile-hero__photo .scribble');
    if (heroScribble) tl.add(drawScribble(heroScribble, { duration: 1.3 }), 0.9);
    tl.add(initReveals, 0.15);
    return tl;
  }

  function runIntro() {
    var loader = $('.loader');
    var curtain = $('.curtain');

    if (html.classList.contains('js-loading') && loader) {
      if (lenis) lenis.stop();
      w.scrollTo(0, 0);
      var count = $('.loader__count span', loader);
      var mark = $('.loader__mark img', loader);
      var ring = $('.loader__ring', loader);
      var num = { v: 0 };
      var tl = gsap.timeline({
        onComplete: function () {
          html.classList.remove('js-loading');
          gsap.set(loader, { display: 'none' });
          if (store) store.setItem('mv-seen', '1');
          if (lenis) lenis.start();
        }
      });
      tl.to(mark, { opacity: 1, scale: 1, duration: 1.2, ease: 'expo.out' }, 0.1)
        .add(drawScribble(ring, { duration: 1.5, ease: 'power2.inOut' }), 0.25)
        .to(num, {
          v: 100, duration: 1.7, ease: 'power2.inOut',
          onUpdate: function () { count.textContent = Math.round(num.v); }
        }, 0)
        .to([count, $('.loader__note', loader)], { yPercent: -40, autoAlpha: 0, duration: 0.6, ease: 'power3.in' }, 1.85)
        .to(loader.querySelector('.loader__mark'), { scale: 0.85, autoAlpha: 0, duration: 0.6, ease: 'power3.in' }, 1.85)
        .to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'expo.inOut' }, 2.2)
        .add(heroIntro(), 2.65);
      return;
    }

    if (html.classList.contains('is-arriving') && curtain) {
      if (store) store.removeItem('mv-leaving');
      gsap.set(curtain, { clipPath: 'inset(0% 0% 0% 0%)' });
      html.classList.remove('is-arriving');
      gsap.timeline()
        .to(curtain, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.05, ease: 'expo.inOut' }, 0.05)
        .add(heroIntro(), 0.45);
      return;
    }

    heroIntro(0.1);
  }

  /* ------------------------------------------------------------------------
     Hero: depth on pointer, drift on scroll
     ------------------------------------------------------------------------ */

  function initHero() {
    var hero = $('[data-hero]');
    if (!hero || !motion) return;
    var lines = $$('.hero__line', hero);
    lines.forEach(function (line) {
      var depth = parseFloat(line.getAttribute('data-depth') || '1');
      gsap.to(line, {
        y: -depth * 110,
        ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
      });
    });
    gsap.to($$('[data-hero-aside]', hero), {
      y: -60, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
    });
    if (!finePointer) return;
    var setters = lines.map(function (line) {
      var inner = line.firstElementChild;
      return { depth: parseFloat(line.getAttribute('data-depth') || '1'), x: gsap.quickTo(inner, 'x', { duration: 1.4, ease: 'power3' }) };
    });
    hero.addEventListener('pointermove', function (e) {
      var nx = e.clientX / w.innerWidth - 0.5;
      setters.forEach(function (s) { s.x(nx * s.depth * 26); });
    });
    hero.addEventListener('pointerleave', function () { setters.forEach(function (s) { s.x(0); }); });
  }

  /* ------------------------------------------------------------------------
     Terrain: ridgelines that drift like mist over a mountain range
     ------------------------------------------------------------------------ */

  function makeNoise(seed) {
    var r = rng(seed);
    var perm = new Uint8Array(512);
    var p = [];
    for (var i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) perm[i] = p[i & 255];
    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    function grad(h, x, y) { var u = (h & 1) ? x : -x; var v = (h & 2) ? y : -y; return (h & 4) ? u + v * 0.5 : u * 0.5 + v; }
    return function (x, y) {
      var X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
      x -= Math.floor(x); y -= Math.floor(y);
      var u = fade(x), v = fade(y);
      var a = perm[X] + Y, b = perm[X + 1] + Y;
      return lerp(lerp(grad(perm[a], x, y), grad(perm[b], x - 1, y), u),
        lerp(grad(perm[a + 1], x, y - 1), grad(perm[b + 1], x - 1, y - 1), u), v);
    };
  }

  function initTerrain() {
    var canvas = $('[data-terrain]');
    if (!canvas) return;
    var section = canvas.closest('[data-about]');
    var ctx = canvas.getContext('2d');
    var noise = makeNoise(7);
    var W = 0, H = 0, dpr = 1;
    var rise = motion ? 0.35 : 1;
    var mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, inside: 0, tin: 0 };
    var running = false;
    var t0 = performance.now();
    var paper = '#f6f3ec';

    function resize() {
      dpr = Math.min(w.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running) draw(0);
    }

    function draw(time) {
      ctx.clearRect(0, 0, W, H);
      var lines = W < 700 ? 30 : 46;
      var step = W < 700 ? 5 : 6;
      var top = H * 0.3, span = H * 0.66;
      var amp = H * 0.4 * rise;
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.inside += (mouse.tin - mouse.inside) * 0.05;
      for (var i = 0; i < lines; i++) {
        var depth = i / (lines - 1);
        var y0 = top + depth * span;
        ctx.beginPath();
        ctx.moveTo(-2, H + 2);
        for (var x = -step; x <= W + step; x += step) {
          var nx = x / W;
          var main = Math.exp(-Math.pow((nx - 0.6 + depth * 0.05) / (0.16 + depth * 0.1), 2));
          var side = 0.55 * Math.exp(-Math.pow((nx - 0.24 - depth * 0.04) / (0.12 + depth * 0.08), 2));
          var env = Math.max(main, side) * (1 - depth * 0.55);
          var n = noise(nx * 3.2 + i * 0.07, i * 0.11 + time * 0.035);
          var fine = noise(nx * 18, i * 0.4 + time * 0.08) * 0.07;
          var bump = mouse.inside * 0.35 * Math.exp(-Math.pow((nx - mouse.x) / 0.08, 2)) * (1 - Math.abs(depth - 0.6));
          var h = (env * (0.62 + 0.5 * n) + fine * (0.4 + env) + bump) * amp;
          ctx.lineTo(x, y0 - Math.max(0, h));
        }
        ctx.lineTo(W + 2, H + 2);
        ctx.closePath();
        ctx.fillStyle = paper;
        ctx.fill();
        ctx.strokeStyle = 'rgba(17, 40, 76,' + (0.08 + depth * 0.34).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // Mist: fade the top and bottom into the paper.
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(246,243,236,1)');
      g.addColorStop(0.22, 'rgba(246,243,236,0)');
      g.addColorStop(0.8, 'rgba(246,243,236,0)');
      g.addColorStop(1, 'rgba(246,243,236,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    function loop() {
      if (!running) return;
      draw((performance.now() - t0) / 1000);
      requestAnimationFrame(loop);
    }

    resize();
    if (w.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    if (!motion) return;

    new IntersectionObserver(function (entries) {
      var vis = entries[0].isIntersecting;
      if (vis && !running) { running = true; requestAnimationFrame(loop); }
      else if (!vis) running = false;
    }).observe(canvas);

    section.addEventListener('pointermove', function (e) {
      var b = canvas.getBoundingClientRect();
      mouse.tx = (e.clientX - b.left) / b.width; mouse.tin = 1;
    });
    section.addEventListener('pointerleave', function () { mouse.tin = 0; });

    // The range rises as the section comes in, and the statement resolves word by word.
    var state = { rise: 0.35 };
    gsap.to(state, {
      rise: 1, ease: 'none',
      onUpdate: function () { rise = state.rise; },
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'top top', scrub: true }
    });

    var statement = $('[data-words]', section);
    if (statement) {
      var split = SplitText.create(statement, { type: 'words', wordsClass: 'word' });
      gsap.fromTo(split.words, { opacity: 0.1, y: 6 }, {
        opacity: 1, y: 0, ease: 'none', stagger: 0.12,
        scrollTrigger: { trigger: section, start: 'top 20%', end: 'bottom 85%', scrub: 0.6 }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Stat cards: drawn edges and counting numbers
     ------------------------------------------------------------------------ */

  function initStats() {
    $$('[data-stat]').forEach(function (card, idx) {
      var edges = $$('.edges i', card);
      var counter = $('[data-count]', card);
      var target = counter ? parseFloat(counter.getAttribute('data-count')) : 0;
      var decimals = counter ? parseInt(counter.getAttribute('data-decimals') || '0', 10) : 0;
      if (!motion) return;
      gsap.set(edges, { scale: 0 });
      gsap.set(edges.filter(function (_, i) { return i % 2 === 0; }), { scaleY: 1 });
      gsap.set(edges.filter(function (_, i) { return i % 2 === 1; }), { scaleX: 1 });
      if (counter) counter.textContent = (0).toFixed(decimals);
      ScrollTrigger.create({
        trigger: card,
        start: 'top 85%',
        once: true,
        onEnter: function () {
          var delay = (idx % 2) * 0.12;
          gsap.to(edges, { scaleX: 1, scaleY: 1, duration: 1.1, ease: 'expo.inOut', stagger: 0.12, delay: delay });
          if (counter) {
            var o = { v: 0 };
            gsap.to(o, {
              v: target, duration: 2.2, ease: 'expo.out', delay: delay + 0.25,
              onUpdate: function () { counter.textContent = o.v.toFixed(decimals); }
            });
          }
        }
      });
    });

    var even = $$('.facts__cards > :nth-child(even)');
    if (motion && even.length) {
      gsap.to(even, {
        yPercent: -14, ease: 'none',
        scrollTrigger: { trigger: '.facts__cards', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Chapters: pinned stage with morphing forms and growing line drawings
     ------------------------------------------------------------------------ */

  function branchSVG(seed, kind) {
    var r = rng(seed);
    var segs = [];
    var buds = [];
    var maxDepth = kind === 1 ? 6 : 7;
    function grow(x, y, ang, len, depth) {
      if (depth > maxDepth || len < 9) {
        buds.push([x, y, 2.5 + r() * 4, depth]);
        return;
      }
      var x2 = x + Math.cos(ang) * len;
      var y2 = y + Math.sin(ang) * len;
      var bend = (r() - 0.5) * len * 0.4;
      var cx = (x + x2) / 2 + Math.cos(ang + Math.PI / 2) * bend;
      var cy = (y + y2) / 2 + Math.sin(ang + Math.PI / 2) * bend;
      segs.push({ depth: depth, d: 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1) });
      if (r() < 0.1 && depth > 2) buds.push([x2, y2, 2 + r() * 3, depth]);
      var spread = kind === 1 ? 1.05 : 0.62;
      var kids = depth < 2 ? 2 : (r() < 0.72 ? 2 : 1);
      for (var k = 0; k < kids; k++) {
        var side = kids === 1 ? (r() - 0.5) : (k === 0 ? -1 : 1);
        var na = ang + side * spread * (0.4 + r() * 0.6);
        if (kind === 1) na += (ang < -Math.PI / 2 ? -0.06 : 0.06);
        grow(x2, y2, na, len * (0.7 + r() * 0.14), depth + 1);
      }
    }
    if (kind === 0) grow(300, 900, -Math.PI / 2 + (r() - 0.5) * 0.1, 190, 0);
    else if (kind === 1) grow(300, 900, -Math.PI / 2, 150, 0);
    else {
      grow(250, 900, -Math.PI / 2 + 0.16, 170, 0);
      grow(350, 900, -Math.PI / 2 - 0.16, 170, 0);
    }
    segs.sort(function (a, b) { return a.depth - b.depth; });
    var svg = '<svg viewBox="0 0 600 900" preserveAspectRatio="xMidYMax meet"><path d="' + segs.map(function (s) { return s.d; }).join('') + '"/>';
    svg += '<g>' + buds.map(function (b) { return '<circle cx="' + b[0].toFixed(1) + '" cy="' + b[1].toFixed(1) + '" r="' + b[2].toFixed(1) + '"/>'; }).join('') + '</g></svg>';
    return svg;
  }

  function shapeConfig(i, u) {
    var R = u / 2;
    var z = function () { return { x: 0, y: 0, width: 0, height: 0, borderRadius: '0px 0px 0px 0px', opacity: 0 }; };
    var br = function (a, b, c, e) { return a + 'px ' + b + 'px ' + c + 'px ' + e + 'px'; };
    if (i === 0) {
      // Equity: a whole, with one stake drawn out of it.
      var off = u * 0.12;
      return [
        { x: -R, y: -R, width: R, height: u, borderRadius: br(R, 0, 0, R), opacity: 1 },
        { x: off, y: -R - off, width: R, height: R, borderRadius: br(0, R, 0, 0), opacity: 1 },
        { x: 0, y: 0, width: R, height: R, borderRadius: br(0, 0, R, 0), opacity: 1 },
        z()
      ];
    }
    if (i === 1) {
      // Debt: a schedule that steps down as it is repaid.
      var bw = u * 0.24, gap = u * 0.06, left = -(bw * 4 + gap * 3) / 2, base = R;
      return [1, 0.74, 0.5, 0.26].map(function (h, k) {
        return { x: left + k * (bw + gap), y: base - u * h, width: bw, height: u * h, borderRadius: br(0, 0, 0, 0), opacity: 1 };
      });
    }
    // Working together: two circles that overlap.
    var c = u * 0.78, cr = c / 2;
    return [
      { x: -c * 0.86, y: -cr, width: c, height: c, borderRadius: br(cr, cr, cr, cr), opacity: 1 },
      { x: -c * 0.14, y: -cr, width: c, height: c, borderRadius: br(cr, cr, cr, cr), opacity: 1 },
      { x: c * 0.8, y: -cr - u * 0.12, width: u * 0.07, height: u * 0.07, borderRadius: br(u, u, u, u), opacity: 1 },
      z()
    ];
  }

  function initChapters() {
    var root = $('[data-chapters]');
    if (!root) return;
    var stage = $('.chapters__stage', root);
    var tabs = $$('[data-chapter-tab]', root);
    var ghosts = $$('[data-ghost]', root);
    var panels = $$('[data-panel]', root);
    var shapes = $$('.shape', root);
    var wipe = $('.chapters__wipe', root);
    var now = $('.chapters__count .now span', root);
    var art = $('[data-branches]', root);
    var n = panels.length;
    var current = -1;
    var unit = 0;
    if (!motion) return;

    art.innerHTML = [0, 1, 2].map(function (k) { return branchSVG(41 + k * 131, k); }).join('');
    var drawings = $$('svg', art).map(function (svg) {
      var path = $('path', svg);
      // getTotalLength runs short on long multi-curve paths; pad so the dash never ends early.
      var len = Math.ceil(path.getTotalLength() * 1.08);
      path.style.strokeDasharray = len + ' ' + len;
      path.style.strokeDashoffset = len;
      gsap.set(svg, { autoAlpha: 0 });
      gsap.set($$('circle', svg), { scale: 0, transformOrigin: '50% 50%' });
      return { svg: svg, path: path, len: len, buds: $$('circle', svg), budsShown: false };
    });

    function measure() {
      unit = Math.min(stage.clientWidth * 0.36, stage.clientHeight * 0.42);
    }
    measure();

    gsap.set(wipe, { yPercent: 100, visibility: 'visible' });
    ghosts.forEach(function (g) { gsap.set($$('i', g), { yPercent: 110 }); gsap.set(g, { autoAlpha: 0, xPercent: -50, yPercent: -50 }); });
    panels.forEach(function (p) { gsap.set($$('.reveal-item', p), { autoAlpha: 0, y: 24 }); });
    shapes.forEach(function (s) { gsap.set(s, { x: 0, y: 0, width: 0, height: 0, opacity: 0 }); });

    var tl = null;
    function go(i, instant) {
      if (i === current) return;
      var prev = current;
      var dir = i > prev ? 1 : -1;
      current = i;
      var dur = instant ? 0 : 1;
      // A fast scroll can skip through chapters: settle everything not involved.
      if (tl) tl.kill();
      panels.forEach(function (p, k) {
        if (k === i || k === prev) return;
        gsap.killTweensOf($$('.reveal-item', p));
        gsap.set($$('.reveal-item', p), { autoAlpha: 0 });
        gsap.killTweensOf($$('i', ghosts[k]));
        gsap.set(ghosts[k], { autoAlpha: 0 });
        gsap.set(drawings[k].svg, { autoAlpha: 0 });
      });
      tl = gsap.timeline();

      tabs.forEach(function (t, k) {
        t.classList.toggle('is-active', k === i);
        t.setAttribute('aria-current', k === i ? 'step' : 'false');
      });
      panels.forEach(function (p, k) { p.classList.toggle('is-active', k === i); });

      if (prev > -1 && !instant) {
        tl.fromTo(wipe, { yPercent: dir > 0 ? 100 : -100 }, { yPercent: dir > 0 ? -100 : 100, duration: 1.35, ease: 'power3.inOut' }, 0);
        tl.to($$('i', ghosts[prev]), { yPercent: dir > 0 ? -110 : 110, duration: 0.7, ease: 'power3.in', stagger: 0.06 }, 0)
          .set(ghosts[prev], { autoAlpha: 0 }, 0.85);
        tl.to($$('.reveal-item', panels[prev]), { autoAlpha: 0, y: -16 * dir, duration: 0.45, ease: 'power2.in', stagger: 0.03 }, 0);
        tl.to(drawings[prev].svg, { autoAlpha: 0, duration: 0.5 }, 0);
      }

      tl.set(ghosts[i], { autoAlpha: 1 }, instant ? 0 : 0.5);
      tl.fromTo($$('i', ghosts[i]), { yPercent: dir > 0 ? 110 : -110 }, { yPercent: 0, duration: 1.3 * (dur || 0.001), ease: 'expo.out', stagger: 0.08 }, instant ? 0 : 0.55);
      tl.to(drawings[i].svg, { autoAlpha: 1, duration: 0.6 }, instant ? 0 : 0.5);
      tl.fromTo($$('.reveal-item', panels[i]), { autoAlpha: 0, y: 24 * dir }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07 }, instant ? 0 : 0.7);

      var cfg = shapeConfig(i, unit);
      shapes.forEach(function (s, k) {
        tl.to(s, Object.assign({ duration: instant ? 0.001 : 1.4, ease: 'expo.inOut' }, cfg[k]), instant ? 0 : 0.1 + k * 0.05);
      });

      if (now) {
        var label = ('0' + (i + 1)).slice(-2);
        if (instant) now.textContent = label;
        else {
          tl.to(now, { yPercent: -100 * dir, duration: 0.35, ease: 'power2.in', onComplete: function () { now.textContent = label; } }, 0.2)
            .fromTo(now, { yPercent: 100 * dir }, { yPercent: 0, duration: 0.6, ease: 'expo.out' }, 0.55);
        }
      }
    }

    var bars = tabs.map(function (t) { return $('.bar i', t); });
    ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      onEnter: function () { if (current === -1) go(0); },
      onUpdate: function (self) {
        var p = self.progress * n;
        var idx = clamp(Math.floor(p), 0, n - 1);
        var local = clamp(p - idx, 0, 1);
        if (idx !== current) go(idx);
        bars.forEach(function (b, k) { b.style.transform = 'scaleX(' + (k < idx ? 1 : k === idx ? local : 0) + ')'; });
        drawings.forEach(function (dr, k) {
          if (k !== idx) return;
          var e = clamp(local * 1.6, 0, 1);
          dr.path.style.strokeDashoffset = (dr.len * (1 - (1 - Math.pow(1 - e, 2)))).toFixed(1);
          var show = local > 0.64;
          if (show !== dr.budsShown) {
            dr.budsShown = show;
            gsap.to(dr.buds, { scale: show ? 1 : 0, duration: show ? 0.7 : 0.3, ease: show ? 'back.out(2.4)' : 'power2.in', stagger: { amount: 0.9, from: 'random' } });
          }
        });
        gsap.set($$('.ghost', root)[idx], { x: (0.5 - local) * 70 });
        gsap.set($('.chapters__shapes', root), { rotate: (local - 0.5) * 6 });
      }
    });

    // Bring the first chapter in while the stage rises into view.
    ScrollTrigger.create({
      trigger: root,
      start: 'top 70%',
      once: true,
      onEnter: function () { if (current === -1) go(0); }
    });

    function scrollToChapter(k) {
      var top = root.getBoundingClientRect().top + w.scrollY;
      var travel = root.offsetHeight - w.innerHeight;
      scrollToTarget(top + travel * ((k + 0.35) / n), { offset: 0, duration: 1.4 });
    }
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { scrollToChapter(k); }); });
    panels.forEach(function (p, k) {
      p.addEventListener('focusin', function () { if (k !== current) scrollToChapter(k); });
    });

    w.addEventListener('resize', function () {
      measure();
      if (current > -1) {
        var cfg = shapeConfig(current, unit);
        shapes.forEach(function (s, k) { gsap.set(s, cfg[k]); });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Map: two regions, one line between them
     ------------------------------------------------------------------------ */

  function initMap() {
    var el = $('[data-map]');
    var data = w.MV_MAP;
    if (!el || !data) return;
    var canvas = $('canvas', el);
    var ctx = canvas.getContext('2d');
    var pins = $$('[data-pin]', el);
    var na = data.markers['north-america'];
    var eu = data.markers.europe;
    var dots = data.dots;
    var count = dots.length / 2;
    var dist = new Float32Array(count);
    var maxDist = 0;
    for (var i = 0; i < count; i++) {
      var x = dots[i * 2], y = dots[i * 2 + 1];
      var dd = Math.min(Math.hypot(x - na[0], y - na[1]), Math.hypot(x - eu[0], y - eu[1]));
      dist[i] = dd;
      if (dd > maxDist) maxDist = dd;
    }
    var state = { reveal: motion ? 0 : 1, arc: motion ? 0 : 1 };
    var mouse = { x: -999, y: -999, tx: -999, ty: -999 };
    var W = 0, H = 0, dpr = 1, scale = 1;
    var running = false;
    var t0 = performance.now();

    if (motion) gsap.set(pins, { translate: 'none', xPercent: -50, yPercent: -100 });
    pins.forEach(function (pin) {
      var m = data.markers[pin.getAttribute('data-pin')];
      pin.style.left = (m[0] / data.w * 100) + '%';
      pin.style.top = (m[1] / data.h * 100) + '%';
      if (!motion) pin.style.opacity = 1;
    });

    function resize() {
      dpr = Math.min(w.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      scale = W / data.w;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      if (!running) draw(0);
    }

    function arcPoint(t) {
      var cx = (na[0] + eu[0]) / 2, cy = Math.min(na[1], eu[1]) - 210;
      var u = 1 - t;
      return [u * u * na[0] + 2 * u * t * cx + t * t * eu[0], u * u * na[1] + 2 * u * t * cy + t * t * eu[1]];
    }

    function draw(time) {
      ctx.clearRect(0, 0, data.w, data.h);
      mouse.x += (mouse.tx - mouse.x) * 0.12;
      mouse.y += (mouse.ty - mouse.y) * 0.12;
      var front = state.reveal * (maxDist + 80);
      for (var i = 0; i < count; i++) {
        var x = dots[i * 2], y = dots[i * 2 + 1];
        var k = clamp((front - dist[i]) / 80, 0, 1);
        if (k <= 0) continue;
        var near = dist[i] < 120 ? 1 - dist[i] / 120 : 0;
        var md = Math.hypot(x - mouse.x, y - mouse.y);
        var lift = md < 70 ? 1 - md / 70 : 0;
        var rad = (1.55 + lift * 1.6) * k;
        ctx.fillStyle = near > 0
          ? 'rgba(' + Math.round(lerp(17, 10, near)) + ',' + Math.round(lerp(40, 127, near)) + ',' + Math.round(lerp(76, 176, near)) + ',' + (0.3 + near * 0.55 + lift * 0.3).toFixed(3) + ')'
          : 'rgba(17,40,76,' + (0.24 + lift * 0.5).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      if (state.arc > 0) {
        ctx.beginPath();
        var steps = 80;
        for (var s = 0; s <= steps * state.arc; s++) {
          var p = arcPoint(s / steps);
          if (s === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
        }
        ctx.strokeStyle = 'rgba(17,40,76,0.75)';
        ctx.lineWidth = 1.4 / scale;
        ctx.setLineDash([5 / scale, 6 / scale]);
        ctx.lineDashOffset = -time * 14 / scale;
        ctx.stroke();
        ctx.setLineDash([]);
        if (state.arc >= 1) {
          var g = arcPoint((time * 0.18) % 1);
          ctx.fillStyle = '#36c5f2';
          ctx.beginPath(); ctx.arc(g[0], g[1], 4.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      [na, eu].forEach(function (m, idx) {
        var pulse = ((time * 0.6 + idx * 0.5) % 1);
        ctx.strokeStyle = 'rgba(54,197,242,' + (1 - pulse).toFixed(3) + ')';
        ctx.lineWidth = 1.5 / scale;
        ctx.beginPath(); ctx.arc(m[0], m[1], 8 + pulse * 26, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#36c5f2';
        ctx.beginPath(); ctx.arc(m[0], m[1], 7 * Math.min(1, state.reveal * 4), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#11284c';
        ctx.beginPath(); ctx.arc(m[0], m[1], 2.4 * Math.min(1, state.reveal * 4), 0, Math.PI * 2); ctx.fill();
      });
    }

    function loop() {
      if (!running) return;
      draw((performance.now() - t0) / 1000);
      requestAnimationFrame(loop);
    }

    resize();
    if (w.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    if (!motion) return;

    new IntersectionObserver(function (entries) {
      var vis = entries[0].isIntersecting;
      if (vis && !running) { running = true; requestAnimationFrame(loop); }
      else if (!vis) running = false;
    }).observe(canvas);

    el.addEventListener('pointermove', function (e) {
      var b = canvas.getBoundingClientRect();
      mouse.tx = (e.clientX - b.left) / scale; mouse.ty = (e.clientY - b.top) / scale;
    });
    el.addEventListener('pointerleave', function () { mouse.tx = -999; mouse.ty = -999; });

    ScrollTrigger.create({
      trigger: el,
      start: 'top 78%',
      once: true,
      onEnter: function () {
        gsap.timeline()
          .to(state, { reveal: 1, duration: 2.6, ease: 'power2.out' })
          .to(state, { arc: 1, duration: 1.6, ease: 'power2.inOut' }, 0.9)
          .fromTo(pins, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'back.out(2)', stagger: 0.15 }, 1.1);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Marquee: drifts on its own, follows the scroll, leans with speed
     ------------------------------------------------------------------------ */

  function initMarquee() {
    var root = $('[data-marquee]');
    if (!root) return;
    var track = $('.marquee__track', root);
    var group = $('.marquee__group', root);
    for (var i = 0; i < 3; i++) track.appendChild(group.cloneNode(true));
    if (!motion) return;
    var x = 0, dir = -1, groupW = group.offsetWidth, sk = 0;
    w.addEventListener('resize', function () { groupW = group.offsetWidth; });
    var visible = false;
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(root);
    gsap.ticker.add(function (time, delta) {
      if (!visible) return;
      var v = lenis ? lenis.velocity : 0;
      if (Math.abs(v) > 0.5) dir = v > 0 ? -1 : 1;
      x += dir * (0.045 + Math.min(Math.abs(v) * 0.012, 0.6)) * delta;
      if (x <= -groupW) x += groupW;
      if (x > 0) x -= groupW;
      sk += (clamp(-v * 0.35, -10, 10) - sk) * 0.08;
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0) skewX(' + sk.toFixed(2) + 'deg)';
    });
  }

  /* ------------------------------------------------------------------------
     Founders: images unveil, rings draw on hover
     ------------------------------------------------------------------------ */

  function initPeople() {
    $$('.person').forEach(function (card) {
      var photo = $('.person__photo', card);
      var img = $('img', photo);
      var ring = $('.person__ring', card);
      if (!motion) return;
      gsap.set(photo, { clipPath: 'inset(100% 0% 0% 0%)' });
      img.style.transition = 'none';
      gsap.set(img, { scale: 1.25, yPercent: 8 });
      gsap.set($('.person__body', card), { autoAlpha: 0, y: 30 });
      ScrollTrigger.create({
        trigger: card,
        start: 'top 82%',
        once: true,
        onEnter: function () {
          gsap.timeline()
            .to(photo, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut' })
            .to(img, { scale: 1, yPercent: 0, duration: 1.8, ease: 'expo.out', clearProps: 'transform', onComplete: function () { img.style.transition = ''; } }, 0.35)
            .to($('.person__body', card), { autoAlpha: 1, y: 0, duration: 1.2, ease: 'expo.out' }, 0.7);
        }
      });
      var path = ring && $('path', ring);
      if (path && finePointer) {
        card.addEventListener('pointerenter', function () { gsap.to(path, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', overwrite: true }); });
        card.addEventListener('pointerleave', function () { gsap.to(path, { strokeDashoffset: path._len, duration: 0.6, ease: 'power2.in', overwrite: true }); });
      }
    });

    if (!motion) return;
    var profilePhoto = $('.profile-hero__photo img');
    if (profilePhoto) {
      gsap.to(profilePhoto, {
        yPercent: 10, rotate: -3, ease: 'none',
        scrollTrigger: { trigger: '.profile-hero', start: 'top top', end: 'bottom top', scrub: true }
      });
    }
    $$('.region img').forEach(function (img) {
      gsap.fromTo(img, { rotate: -10, scale: 0.85 }, {
        rotate: 0, scale: 1, ease: 'none',
        scrollTrigger: { trigger: img, start: 'top bottom', end: 'center 55%', scrub: true }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Reading pages: table of contents follows along
     ------------------------------------------------------------------------ */

  function initToc() {
    var toc = $('[data-toc]');
    if (!toc || !ScrollTrigger) return;
    var links = $$('a', toc);
    links.forEach(function (a) {
      var sec = d.getElementById(a.getAttribute('href').slice(1));
      if (!sec) return;
      ScrollTrigger.create({
        trigger: sec,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: function (self) {
          if (!self.isActive) return;
          links.forEach(function (l) { l.classList.toggle('is-active', l === a); });
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Footer: the wordmark rises letter by letter
     ------------------------------------------------------------------------ */

  function initFooter() {
    var word = $('[data-footer-word]');
    if (!word || !motion) return;
    var letters = $$('span', word);
    gsap.fromTo(letters, { yPercent: 105 }, {
      yPercent: 0, ease: 'none', stagger: 0.06,
      scrollTrigger: { trigger: word, start: 'top bottom', end: 'bottom bottom', scrub: 0.8 }
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  function boot() {
    initMenu();
    initCopy();
    prepareScribbles();
    initMarquee();

    if (!motion) {
      initHeader();
      initLinks();
      initTerrain();
      initMap();
      initStats();
      $$('.marked path, [data-scribble] path').forEach(function (p) { p.style.strokeDashoffset = 0; });
      return;
    }

    gsap.registerPlugin(ScrollTrigger, SplitText);
    gsap.config({ nullTargetWarn: false });
    initLenis();
    initHeader();
    initLinks();
    initCursor();
    initMagnetic();
    initAccordions();
    initHero();
    initTerrain();
    initStats();
    initChapters();
    initMap();
    initPeople();
    initToc();
    initFooter();
    runIntro();

    // Land on a hash from another page once layout has settled.
    if (w.location.hash) {
      var target = d.getElementById(decodeURIComponent(w.location.hash.slice(1)));
      if (target) {
        w.scrollTo(0, 0);
        requestAnimationFrame(function () {
          ScrollTrigger.refresh();
          scrollToTarget(target, { immediate: true });
          ScrollTrigger.update();
        });
      }
    }
    w.addEventListener('load', function () { ScrollTrigger.refresh(); });
  }

  function start() {
    var fonts = d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve();
    var timeout = new Promise(function (res) { setTimeout(res, 2200); });
    Promise.race([fonts, timeout]).then(function () {
      try {
        boot();
      } catch (err) {
        if (w.console) console.error(err);
        stillMode();
        if (gsap) gsap.set('[data-fade], [data-split], .hero__line > span, .reveal-item', { clearProps: 'all' });
      }
    });
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
  else start();
})();
