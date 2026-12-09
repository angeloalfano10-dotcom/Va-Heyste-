/* ==========================================================================
   MVolution Partners: motion and interaction
   GSAP + ScrollTrigger + SplitText, Lenis for scrolling, figures.js for the
   drawings. Without JavaScript, or with reduced motion, every page is static
   and complete: the figures are already drawn into the HTML.
   ========================================================================== */

(function () {
  'use strict';

  var d = document;
  var w = window;
  var html = d.documentElement;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  var gsap = w.gsap;
  var ScrollTrigger = w.ScrollTrigger;
  var SplitText = w.SplitText;
  var store = (function () { try { return w.sessionStorage; } catch (e) { return null; } })();
  var motion = html.classList.contains('js-motion') && !!(gsap && ScrollTrigger && SplitText);
  var lenis = null;

  function stillMode() {
    motion = false;
    html.className = 'no-motion';
  }
  if (!motion) stillMode();
  w.MV_READY = true;

  var EASE = 'expo.out';

  /* ------------------------------------------------------------------------
     Smooth scrolling
     ------------------------------------------------------------------------ */

  function initLenis() {
    if (!motion || !w.Lenis) return;
    lenis = new w.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.95, autoRaf: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  function hdrHeight() { return parseFloat(getComputedStyle(html).getPropertyValue('--hdr')) || 72; }

  function scrollToTarget(target, opts) {
    opts = opts || {};
    var offset = typeof target === 'number' ? 0 : -hdrHeight();
    if (lenis) {
      lenis.scrollTo(target, {
        offset: opts.offset != null ? opts.offset : offset,
        duration: opts.duration || 1.5,
        easing: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
        immediate: !!opts.immediate,
        force: true
      });
    } else {
      var y = typeof target === 'number' ? target : target.getBoundingClientRect().top + w.scrollY + offset;
      w.scrollTo({ top: y, behavior: opts.immediate ? 'auto' : 'smooth' });
    }
  }

  /* ------------------------------------------------------------------------
     Header and menu
     ------------------------------------------------------------------------ */

  var menuOpen = false;

  function initHeader() {
    var hdr = $('[data-hdr]');
    if (!hdr) return;
    var lastY = 0, hidden = false;
    function update(y) {
      if (menuOpen) return;
      var hide = hidden;
      if (y > 200 && y > lastY + 3) hide = true;
      else if (y < lastY - 3 || y < 200) hide = false;
      if (hide !== hidden) {
        hidden = hide;
        if (motion) gsap.to(hdr, { yPercent: hide ? -101 : 0, duration: hide ? 0.6 : 0.8, ease: hide ? 'power3.inOut' : EASE, overwrite: 'auto' });
        else hdr.style.transform = hide ? 'translateY(-101%)' : '';
      }
      lastY = y;
    }
    if (lenis) lenis.on('scroll', function (l) { update(l.scroll); });
    else w.addEventListener('scroll', function () { update(w.scrollY); }, { passive: true });
  }

  function initMenu() {
    var menu = $('#menu');
    var btn = $('.hdr__menu');
    if (!menu || !btn) return;
    var label = $('.hdr__menu-label', btn);
    var links = $$('a', menu);

    function setOpen(open, after) {
      menuOpen = open;
      html.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      label.textContent = open ? 'Close' : 'Menu';
      if (open) {
        menu.inert = false;
        menu.classList.add('is-open');
        if (lenis) lenis.stop();
        if (motion) {
          gsap.fromTo(menu, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' });
          gsap.fromTo(links, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: EASE, stagger: 0.05, delay: 0.1 });
        }
        links[0].focus({ preventScroll: true });
      } else {
        var done = function () {
          menu.classList.remove('is-open');
          menu.inert = true;
          if (lenis) lenis.start();
          if (typeof after === 'function') after();
        };
        if (motion) gsap.to(menu, { opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: done });
        else done();
        if (typeof after !== 'function') btn.focus({ preventScroll: true });
      }
    }

    btn.addEventListener('click', function () { setOpen(!menuOpen); });
    d.addEventListener('keydown', function (e) {
      if (!menuOpen) return;
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'Tab') {
        var f = [btn].concat(links);
        var i = f.indexOf(d.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    w.MV_menu = { isOpen: function () { return menuOpen; }, close: function (after) { setOpen(false, after); } };
  }

  /* ------------------------------------------------------------------------
     Links: smooth in-page scrolling, a soft fade between pages
     ------------------------------------------------------------------------ */

  function makeWipe() {
    var el = $('.wipe');
    if (!el) {
      el = d.createElement('div');
      el.className = 'wipe';
      el.setAttribute('aria-hidden', 'true');
      d.body.appendChild(el);
    }
    return el;
  }

  function initLinks() {
    var veil = $('.veil');
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (a.target && a.target !== '_self') return;
      var url;
      try { url = new URL(a.href, w.location.href); } catch (err) { return; }
      if (url.origin !== w.location.origin || !/^https?:|^file:/.test(url.protocol)) return;

      var here = w.location.pathname.replace(/index\.html$/, '');
      var there = url.pathname.replace(/index\.html$/, '');
      var menu = w.MV_menu;
      if (here === there) {
        var target = url.hash ? d.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
        if (url.hash && !target) return;
        e.preventDefault();
        var go = function () {
          scrollToTarget(target || 0, { duration: target ? 1.5 : 1.8 });
          if (url.hash && history.replaceState) history.replaceState(null, '', url.hash);
        };
        if (menu && menu.isOpen()) menu.close(go); else go();
        return;
      }
      if (!motion || !veil) return;
      e.preventDefault();
      if (store) store.setItem('mv-leaving', '1');
      var x = e.clientX || w.innerWidth / 2, y = e.clientY || w.innerHeight / 2;
      var r = Math.hypot(Math.max(x, w.innerWidth - x), Math.max(y, w.innerHeight - y));
      var wipe = makeWipe();
      gsap.set(wipe, { width: r * 2, height: r * 2, x: x - r, y: y - r, scale: 0, visibility: 'visible' });
      gsap.to(wipe, { scale: 1, duration: 0.75, ease: 'expo.in', onComplete: function () { w.location.href = url.href; } });
    });

    w.addEventListener('pageshow', function (e) {
      if (!e.persisted || !veil) return;
      if (store) store.removeItem('mv-leaving');
      html.classList.remove('is-arriving');
      if (motion) { gsap.set(veil, { opacity: 0 }); gsap.set('.wipe', { visibility: 'hidden' }); }
    });
  }

  /* ------------------------------------------------------------------------
     Small things: copy an address, accordions, table of contents
     ------------------------------------------------------------------------ */

  function initCopy() {
    $$('[data-copy]').forEach(function (b) {
      var original = b.textContent;
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-copy');
        var done = function () {
          b.textContent = 'Copied';
          b.classList.add('is-done');
          clearTimeout(b._t);
          b._t = setTimeout(function () { b.textContent = original; b.classList.remove('is-done'); }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, done);
        else done();
      });
    });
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
          gsap.fromTo(body, { height: 0 }, { height: 'auto', duration: 0.7, ease: EASE, onComplete: function () { det._busy = false; ScrollTrigger.refresh(); } });
        } else {
          gsap.to(body, { height: 0, duration: 0.5, ease: 'power3.inOut', onComplete: function () {
            det.open = false; det._busy = false; gsap.set(body, { clearProps: 'height' }); ScrollTrigger.refresh();
          } });
        }
      });
    });
  }

  function initToc() {
    var toc = $('[data-toc]');
    if (!toc || !ScrollTrigger) return;
    var links = $$('a', toc);
    links.forEach(function (a) {
      var sec = d.getElementById(a.getAttribute('href').slice(1));
      if (!sec) return;
      ScrollTrigger.create({
        trigger: sec, start: 'top 45%', end: 'bottom 45%',
        onToggle: function (self) { if (self.isActive) links.forEach(function (l) { l.classList.toggle('is-active', l === a); }); }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Text reveals
     ------------------------------------------------------------------------ */

  function initReveals() {
    $$('[data-split]').forEach(function (el) {
      SplitText.create(el, {
        type: 'lines', mask: 'lines', linesClass: 'split-line', autoSplit: true, aria: 'none',
        onSplit: function (self) {
          gsap.set(el, { visibility: 'visible' });
          return gsap.from(self.lines, {
            yPercent: 105, duration: 1.3, ease: EASE, stagger: 0.08,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true }
          });
        }
      });
    });
    ScrollTrigger.batch('[data-fade]', {
      start: 'top 92%', once: true,
      onEnter: function (batch) { gsap.fromTo(batch, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1.1, ease: EASE, stagger: 0.08 }); }
    });
  }

  /* ------------------------------------------------------------------------
     Hero: one orchestrated entrance, then the lines drift apart on scroll
     ------------------------------------------------------------------------ */

  function intro() {
    var veil = $('.veil');
    var tl = gsap.timeline();
    var dots = $$('.hero__title .dot, .phero__title .dot');
    var arriving = html.classList.contains('is-arriving') && veil;
    if (arriving) {
      if (store) store.removeItem('mv-leaving');
      // Measure where the headline's dot will rest before the lines are moved.
      var target = dots[0] ? dots[0].getBoundingClientRect() : null;
      var tx = target ? target.left + target.width / 2 : w.innerWidth / 2;
      var ty = target ? target.top + target.height / 2 : w.innerHeight / 2;
      var tr = target ? target.width / 2 : 0;
      var r = Math.hypot(Math.max(tx, w.innerWidth - tx), Math.max(ty, w.innerHeight - ty));
      var wipe = makeWipe();
      gsap.set(wipe, { width: r * 2, height: r * 2, x: tx - r, y: ty - r, scale: 1, visibility: 'visible' });
      gsap.set(veil, { opacity: 0 });
      html.classList.remove('is-arriving');
      tl.to(wipe, { scale: Math.max(tr / r, 0.001), duration: 1.1, ease: 'expo.inOut' }, 0.05);
      if (!target) tl.set(wipe, { visibility: 'hidden' }, 1.15);
      else gsap.set(dots, { opacity: 0 });
    }
    var lines = $$('.hero__title .line > span, .phero__title .line > span');
    gsap.set(lines, { yPercent: 105, visibility: 'visible' });
    tl.to(lines, { yPercent: 0, duration: 1.6, ease: EASE, stagger: 0.11 }, arriving ? 0.75 : 0.15);
    // The circle waits at the full stop while the words rise to meet it, then hands over.
    if (arriving && dots.length) {
      tl.add(function () { gsap.set(dots, { opacity: 1 }); gsap.set('.wipe', { visibility: 'hidden' }); }, 0.75 + 1.25 + 0.11 * (lines.length - 1));
    }
    // On arrival the shrinking circle becomes the dot; otherwise it pops in.
    if (dots.length && !arriving) tl.fromTo(dots, { scale: 0 }, { scale: 1, duration: 1.1, ease: 'elastic.out(1, 0.55)' }, 1.05);
    var heroPhoto = $('[data-hero-photo]');
    if (heroPhoto) {
      tl.fromTo(heroPhoto, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut' }, arriving ? 0.6 : 0.35)
        .fromTo($('img', heroPhoto), { scale: 1.3 }, { scale: 1, duration: 2.2, ease: EASE }, arriving ? 0.6 : 0.35);
      gsap.to(heroPhoto, { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true } });
    }
    tl.fromTo($$('[data-reveal-hero]'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.2, ease: EASE, stagger: 0.1 }, 0.75);
    tl.add(initReveals, 0.2);

    var hero = $('[data-hero]');
    if (hero) {
      $$('.line', hero).forEach(function (line, i) {
        gsap.to(line, {
          y: -(60 + i * 70), ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     About: the statement resolves while the mountain rises out of the page
     ------------------------------------------------------------------------ */

  function initAbout() {
    var section = $('[data-about]');
    if (!section) return;
    var media = $('[data-about-media]', section);
    var img = $('img', media);
    var statement = $('[data-words]', section);

    var split = SplitText.create(statement, { type: 'words', aria: 'none' });
    // Words deepen to ink as you read. The starting grey still meets AA for large text (3:1).
    gsap.fromTo(split.words, { color: '#8593a8' }, {
      color: '#11284c', ease: 'none', stagger: 0.1,
      scrollTrigger: { trigger: section, start: 'top 40%', end: 'top -40%', scrub: 0.5 }
    });
    gsap.fromTo(media, { yPercent: 22 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'top top', scrub: true }
    });
    gsap.fromTo(img, { scale: 1.18 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom bottom', scrub: true }
    });
  }

  /* ------------------------------------------------------------------------
     Facts and founders
     ------------------------------------------------------------------------ */

  // "$40bn+" counts from $0bn+ to $40bn+, keeping the prefix, suffix and decimals.
  function countUp(el, delay) {
    if (!el || el._counted) return;
    var m = el.textContent.match(/^(\D*)([\d.]+)(.*)$/);
    if (!m) return;
    el._counted = true;
    var target = parseFloat(m[2]);
    var decimals = (m[2].split('.')[1] || '').length;
    var o = { v: 0 };
    el.style.minWidth = el.offsetWidth + 'px';
    el.textContent = m[1] + (0).toFixed(decimals) + m[3];
    gsap.to(o, {
      v: target, duration: 1.8, delay: delay || 0, ease: 'expo.out',
      onUpdate: function () { el.textContent = m[1] + o.v.toFixed(decimals) + m[3]; }
    });
  }

  function initProfileFigures() {
    $$('.figures .stat__num').forEach(function (el) {
      ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: function () { countUp(el, 0.1); } });
    });
  }

  function initCursor() {
    if (!w.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var c = d.createElement('div');
    c.className = 'cursor is-hidden';
    c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<div class="cursor__disc"><span></span></div>';
    d.body.appendChild(c);
    var label = $('span', c);
    var xTo = gsap.quickTo(c, 'x', { duration: 0.45, ease: 'power3' });
    var yTo = gsap.quickTo(c, 'y', { duration: 0.45, ease: 'power3' });
    w.addEventListener('pointermove', function (e) { xTo(e.clientX); yTo(e.clientY); c.classList.remove('is-hidden'); }, { passive: true });
    d.documentElement.addEventListener('pointerleave', function () { c.classList.add('is-hidden'); });
    d.addEventListener('pointerover', function (e) {
      var t = e.target;
      var named = t.closest && t.closest('[data-cursor]');
      var link = t.closest && t.closest('a, button, summary');
      if (named) { label.textContent = named.getAttribute('data-cursor'); c.className = 'cursor is-label'; }
      else c.className = link ? 'cursor is-link' : 'cursor';
    });
  }

  function initFacts() {
    var cards = $$('.facts__cards .stat');
    if (!cards.length) return;
    gsap.set(cards, { opacity: 0, y: 30 });
    ScrollTrigger.batch(cards, {
      start: 'top 88%', once: true,
      onEnter: function (batch) {
        gsap.to(batch, { opacity: 1, y: 0, duration: 1.2, ease: EASE, stagger: 0.12 });
        batch.forEach(function (card, k) { countUp($('.stat__num', card), 0.15 + k * 0.12); });
      }
    });
    gsap.to($$('.facts__cards > :nth-child(even)'), {
      yPercent: -12, ease: 'none',
      scrollTrigger: { trigger: '.facts__cards', start: 'top bottom', end: 'bottom top', scrub: true }
    });
  }

  function initPeople() {
    $$('[data-person]').forEach(function (card) {
      var img = $('.person__photo img', card);
      gsap.set(card, { opacity: 0, y: 40 });
      ScrollTrigger.create({
        trigger: card, start: 'top 85%', once: true,
        onEnter: function () { gsap.to(card, { opacity: 1, y: 0, duration: 1.3, ease: EASE }); }
      });
      gsap.fromTo(img, { yPercent: 6 }, {
        yPercent: -6, ease: 'none',
        scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  }

  // Small shapes on the approach page assemble when they come into view.
  function initGlyphs() {
    $$('[data-glyph]').forEach(function (el) {
      var parts = $$('.glyph i', el);
      gsap.set(parts, { scale: 0, transformOrigin: '50% 100%' });
      ScrollTrigger.create({
        trigger: el, start: 'top 80%', once: true,
        onEnter: function () { gsap.to(parts, { scale: 1, duration: 1.2, ease: 'expo.out', stagger: 0.1 }); }
      });
    });
  }

  /* ------------------------------------------------------------------------
     How we invest: a pinned stage. Flat shapes change form between chapters.
     ------------------------------------------------------------------------ */

  // Each chapter places the same four shapes. u is the size of the composition.
  function shapesFor(i, u) {
    var R = u / 2;
    var br = function (a, b, c, e) { return a + 'px ' + b + 'px ' + c + 'px ' + e + 'px'; };
    var gone = { x: 0, y: 0, width: 0, height: 0, opacity: 0, borderRadius: br(0, 0, 0, 0) };
    if (i === 0) {
      // Equity: a whole, with one quarter drawn out as the stake.
      var off = u * 0.11;
      return [
        { x: -R, y: -R, width: R + 1, height: u, opacity: 1, borderRadius: br(R, 0, 0, R) },
        { x: off, y: -R - off, width: R, height: R, opacity: 1, borderRadius: br(0, R, 0, 0) },
        { x: 0, y: 0, width: R, height: R, opacity: 1, borderRadius: br(0, 0, R, 0) },
        gone
      ];
    }
    if (i === 1) {
      // Debt: a schedule that steps down as it is repaid.
      var bw = u * 0.22, gap = u * 0.06, left = -(bw * 4 + gap * 3) / 2;
      return [1, 0.74, 0.48, 0.22].map(function (h, k) {
        return { x: left + k * (bw + gap), y: R - u * h, width: bw, height: u * h, opacity: 1, borderRadius: br(0, 0, 0, 0) };
      });
    }
    // Working together: two circles, overlapping.
    var c = u * 0.86, cr = c / 2;
    return [
      { x: -c * 0.84, y: -cr, width: c, height: c, opacity: 1, borderRadius: br(cr, cr, cr, cr) },
      { x: -c * 0.16, y: -cr, width: c, height: c, opacity: 1, borderRadius: br(cr, cr, cr, cr) },
      gone,
      gone
    ];
  }

  function initChapters() {
    var root = $('[data-chapters]');
    if (!root) return;
    var stage = $('.chapters__stage', root);
    var band = $('.chapters__band', root);
    var tabs = $$('[data-tab]', root);
    var ghosts = $$('[data-ghost]', root);
    var panels = $$('[data-panel]', root);
    var group = $('.chapters__shapes', root);
    var photoBox = $('.chapters__photos', root);
    var photos = $$('img', photoBox);
    var shapes = $$('i', group);
    var n = panels.length;
    var current = -1;
    var tl = null;
    var unit = 0;
    var measure = function () { unit = photoBox.clientWidth * 0.62; };
    measure();

    gsap.set(ghosts, { xPercent: -50, yPercent: -50, visibility: 'visible' });
    ghosts.forEach(function (g) { gsap.set($$('span > span', g), { yPercent: 110 }); });
    panels.forEach(function (p) { gsap.set(p.children, { opacity: 0 }); });
    gsap.set(band, { yPercent: 100, visibility: 'visible' });
    gsap.set(shapes, { x: 0, y: 0, width: 0, height: 0, opacity: 0 });
    gsap.set(photoBox, { clipPath: 'inset(100% 0% 0% 0%)' });
    photos.forEach(function (ph, k) { gsap.set(ph, { visibility: k === 0 ? 'visible' : 'hidden', clipPath: 'inset(0% 0% 0% 0%)' }); });

    function go(i) {
      if (i === current) return;
      var prev = current;
      var dir = i > prev ? 1 : -1;
      current = i;
      if (tl) tl.kill();
      tabs.forEach(function (t, k) { t.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      panels.forEach(function (p, k) {
        p.classList.toggle('is-active', k === i);
        if (k !== i && k !== prev) { gsap.killTweensOf(p.children); gsap.set(p.children, { opacity: 0 }); }
      });
      ghosts.forEach(function (g, k) {
        if (k !== i && k !== prev) { var sp = $$('span > span', g); gsap.killTweensOf(sp); gsap.set(sp, { yPercent: 110 }); }
      });

      tl = gsap.timeline();
      var cfg = shapesFor(i, unit);
      if (prev === -1) {
        tl.to(photoBox, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, 0);
        tl.fromTo(photos[0], { scale: 1.25 }, { scale: 1, duration: 1.8, ease: EASE }, 0);
        // First appearance: each shape grows from its own centre.
        shapes.forEach(function (el, k) {
          gsap.set(el, Object.assign({}, cfg[k], { scale: 0, transformOrigin: '50% 50%' }));
          tl.to(el, { scale: 1, duration: 1.3, ease: 'expo.out' }, 0.7 + k * 0.08);
        });
      } else {
        tl.fromTo(band, { yPercent: 100 * dir }, { yPercent: -100 * dir, duration: 1.3, ease: 'power3.inOut' }, 0);
        tl.to($$('span > span', ghosts[prev]), { yPercent: -110 * dir, duration: 0.7, ease: 'power3.in', stagger: 0.05 }, 0);
        tl.to(panels[prev].children, { opacity: 0, y: -12 * dir, duration: 0.4, ease: 'power2.in' }, 0);
        // The next photograph wipes in over the last one.
        photos.forEach(function (ph, k) { if (k !== i && k !== prev) gsap.set(ph, { visibility: 'hidden' }); });
        gsap.set(photos[i], { visibility: 'visible', zIndex: 2 });
        gsap.set(photos[prev], { zIndex: 1 });
        tl.fromTo(photos[i], { clipPath: dir > 0 ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)', scale: 1.2 },
          { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.3, ease: 'expo.inOut' }, 0.1);
        tl.set(photos[prev], { visibility: 'hidden' }, 1.45);
        shapes.forEach(function (el, k) {
          var c = cfg[k];
          // A shape that was hidden grows from the middle of where it will sit.
          if (c.opacity && !gsap.getProperty(el, 'opacity')) {
            gsap.set(el, { x: c.x + c.width / 2, y: c.y + c.height / 2, width: 0, height: 0, borderRadius: c.borderRadius });
          }
          tl.to(el, Object.assign({ scale: 1, duration: 1.35, ease: 'expo.inOut' }, c), 0.08 + k * 0.05);
        });
      }
      tl.fromTo($$('span > span', ghosts[i]), { yPercent: 110 * dir }, { yPercent: 0, duration: 1.3, ease: EASE, stagger: 0.07 }, prev === -1 ? 0.2 : 0.5);
      tl.fromTo(panels[i].children, { opacity: 0, y: 20 * dir }, { opacity: 1, y: 0, duration: 1, ease: EASE, stagger: 0.08 }, prev === -1 ? 0.5 : 0.7);
    }

    ScrollTrigger.create({
      trigger: root, start: 'top 60%', once: true,
      onEnter: function () { if (current === -1) go(0); }
    });
    ScrollTrigger.create({
      trigger: root, start: 'top top', end: 'bottom bottom',
      onUpdate: function (self) {
        var p = self.progress * n;
        var idx = clamp(Math.floor(p), 0, n - 1);
        if (idx !== current) go(idx);
        var local = clamp(p - idx, 0, 1);
        gsap.set(group, { y: (0.5 - local) * 36 });
        gsap.set(photos[idx], { yPercent: (0.5 - local) * 6 });
        gsap.set(ghosts[idx], { x: (0.5 - local) * 60 });
      }
    });

    w.addEventListener('resize', function () {
      measure();
      if (current < 0) return;
      shapesFor(current, unit).forEach(function (c, k) { gsap.set(shapes[k], c); });
    });

    function toChapter(k) {
      var top = root.getBoundingClientRect().top + w.scrollY;
      scrollToTarget(top + (root.offsetHeight - w.innerHeight) * ((k + 0.3) / n), { offset: 0, duration: 1.4 });
    }
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { toChapter(k); }); });
    panels.forEach(function (p, k) { p.addEventListener('focusin', function () { if (k !== current) toChapter(k); }); });
  }

  /* ------------------------------------------------------------------------
     Closing: a strip of photographs drifting with the scroll
     ------------------------------------------------------------------------ */

  function initStrip() {
    var strip = $('[data-strip]');
    if (!strip) return;
    var track = $('.strip__track', strip);
    track.innerHTML = track.innerHTML + track.innerHTML;
    var x = 0, half = 0, visible = false;
    var measure = function () { half = track.scrollWidth / 2; };
    measure();
    w.addEventListener('resize', measure);
    w.addEventListener('load', measure);
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(strip);
    gsap.ticker.add(function (t, delta) {
      if (!visible || !half) return;
      var v = lenis ? Math.abs(lenis.velocity) : 0;
      x -= (0.035 + Math.min(v * 0.012, 0.5)) * delta;
      if (x <= -half) x += half;
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    });
  }

  function initBands() {
    $$('[data-band] img').forEach(function (img) {
      gsap.fromTo(img, { yPercent: -12 }, {
        yPercent: 0, ease: 'none',
        scrollTrigger: { trigger: img.parentNode, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  function boot() {
    initMenu();
    initCopy();
    if (!motion) {
      initHeader();
      initLinks();
      return;
    }
    gsap.registerPlugin(ScrollTrigger, SplitText);
    gsap.config({ nullTargetWarn: false });
    initLenis();
    initHeader();
    initLinks();
    initAccordions();
    initToc();
    initAbout();
    initFacts();
    initChapters();
    initPeople();
    initGlyphs();
    initProfileFigures();
    initCursor();
    initStrip();
    initBands();
    intro();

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
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 2000); })]).then(function () {
      try { boot(); } catch (err) {
        if (w.console) console.error(err);
        stillMode();
        if (gsap) gsap.set('[data-fade], [data-split], [data-reveal-hero], .line > span', { clearProps: 'all' });
      }
    });
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
  else start();
})();
