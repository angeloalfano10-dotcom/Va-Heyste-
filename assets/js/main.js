/* ==========================================================================
   MVolution Partners: motion and interaction
   GSAP + ScrollTrigger + SplitText for the choreography; Lenis smooths the
   wheel on desktop only (phones keep their native scrolling).

   Without JavaScript, or with reduced motion, every page is static and complete.
   Each module runs on its own, so one failing cannot take the others down.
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
  var mouse = !!(w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches);
  // Phones and tablets get no cursor, and a different page transition: nothing follows a finger.
  var touch = !mouse || !!(w.matchMedia && w.matchMedia('(any-pointer: coarse)').matches && !w.matchMedia('(any-hover: hover)').matches);
  var lenis = null;
  var EASE = 'expo.out';

  function stillMode() {
    motion = false;
    html.className = 'no-motion';
  }
  if (!motion) stillMode();
  w.MV_READY = true;

  // Run a module on its own. If it fails, show everything instead of leaving content hidden.
  function safe(name, fn) {
    try { fn(); } catch (err) {
      if (w.console) console.error('[' + name + ']', err);
      html.classList.add('motion-fallback');
    }
  }

  /* ------------------------------------------------------------------------
     Scrolling
     ------------------------------------------------------------------------ */

  // How fast, and which way, the page is moving. Read by the strip and the progress line.
  var scroll = { y: 0, vel: 0, dir: 1 };

  function initScroll() {
    if (!motion) return;
    ScrollTrigger.config({ ignoreMobileResize: true, limitCallbacks: true });
    // The wheel is smoothed with a mouse only. On phones native scrolling is smoother
    // than anything we can add, and it keeps the browser bar and the pinned sections in step.
    if (mouse && w.Lenis) {
      lenis = new w.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.95, autoRaf: false });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
    gsap.ticker.add(function () {
      var y = w.scrollY, dy = y - scroll.y;
      scroll.y = y;
      scroll.vel += (Math.abs(dy) - scroll.vel) * 0.12;
      if (dy) scroll.dir = dy > 0 ? 1 : -1;
    });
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
      var y = typeof target === 'number' ? target : target.getBoundingClientRect().top + w.scrollY + (opts.offset != null ? opts.offset : offset);
      w.scrollTo({ top: y, behavior: opts.immediate ? 'auto' : 'smooth' });
    }
  }

  /* ------------------------------------------------------------------------
     Header: hides on the way down, returns on the way up, draws your progress
     ------------------------------------------------------------------------ */

  var menuOpen = false;

  function initHeader() {
    var hdr = $('[data-hdr]');
    if (!hdr) return;
    var lastY = w.scrollY, hidden = false, ticking = false;

    function update() {
      ticking = false;
      var y = w.scrollY;
      var max = Math.max(1, d.documentElement.scrollHeight - w.innerHeight);
      hdr.style.setProperty('--prog', clamp(y / max, 0, 1).toFixed(4));
      if (menuOpen) { lastY = y; return; }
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
    w.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------------
     Menu: the page is drawn down, then the links rise out of their masks
     ------------------------------------------------------------------------ */

  function initMenu() {
    var menu = $('#menu');
    var btn = $('.hdr__menu');
    if (!menu || !btn) return;
    var label = $('.hdr__menu-label', btn);
    var links = $$('.menu__links a', menu);
    var spans = $$('.menu__links a > span', menu);
    var foot = $('.menu__foot', menu);

    function setOpen(open, after) {
      menuOpen = open;
      html.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      label.textContent = open ? 'Close' : 'Menu';
      if (motion) gsap.killTweensOf([menu, foot].concat(spans));
      if (open) {
        menu.inert = false;
        menu.classList.add('is-open');
        if (lenis) lenis.stop();
        if (motion) {
          gsap.fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'expo.inOut' });
          gsap.fromTo(spans, { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: EASE, stagger: 0.06, delay: 0.35 });
          gsap.fromTo(foot, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8, ease: EASE, delay: 0.6 });
        }
        links[0].focus({ preventScroll: true });
      } else {
        var done = function () {
          menu.classList.remove('is-open');
          menu.inert = true;
          if (lenis) lenis.start();
          if (typeof after === 'function') after();
        };
        if (motion) {
          gsap.to(spans, { yPercent: -110, duration: 0.45, ease: 'power3.in', stagger: 0.03 });
          gsap.to(foot, { opacity: 0, duration: 0.25 });
          gsap.to(menu, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.7, ease: 'expo.inOut', delay: 0.18, onComplete: done });
        } else done();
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
     Links: smooth in-page scrolling; between pages, the logo's circle carries you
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
      var leave = function () { w.location.href = url.href; };
      if (touch) {
        // On a touch screen the colour rises from the bottom edge, like a page being lifted.
        gsap.set(veil, { backgroundColor: '#36c5f2', opacity: 1, clipPath: 'inset(100% 0% 0% 0%)' });
        gsap.to(veil, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'expo.inOut', onComplete: leave });
      } else {
        var x = e.clientX || w.innerWidth / 2, y = e.clientY || w.innerHeight / 2;
        var r = Math.hypot(Math.max(x, w.innerWidth - x), Math.max(y, w.innerHeight - y));
        var wipe = makeWipe();
        gsap.set(wipe, { width: r * 2, height: r * 2, x: x - r, y: y - r, scale: 0, visibility: 'visible' });
        gsap.to(wipe, { scale: 1, duration: 0.75, ease: 'expo.in', onComplete: leave });
      }
      // Never strand a visitor on a blue screen if the animation is interrupted.
      setTimeout(leave, 1600);
    });

    // Safari restores pages from its back-forward cache: clear any leftover cover.
    w.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      if (store) store.removeItem('mv-leaving');
      html.classList.remove('is-arriving');
      if (motion) { gsap.set(veil, { opacity: 0, clearProps: 'clipPath,backgroundColor' }); gsap.set('.wipe', { visibility: 'hidden' }); }
    });
  }

  /* ------------------------------------------------------------------------
     Small things: copy an address, accordions, contents list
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
    if (!toc) return;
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
     Text and figures
     ------------------------------------------------------------------------ */

  // Headings and paragraphs rise out of a mask, line by line, when they arrive.
  // The text is split at that moment (the width is settled and nothing is listening to
  // resizes), then put back exactly as it was, so it reflows normally afterwards.
  function revealLines(el, opts) {
    opts = opts || {};
    ScrollTrigger.create({
      trigger: el, start: opts.start || 'top 88%', once: true,
      onEnter: function () {
        var split = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'split-line' });
        gsap.set(split.lines, { yPercent: 105 });
        gsap.set(el, { opacity: 1 });
        gsap.to(split.lines, {
          yPercent: 0, duration: opts.duration || 1.3, ease: EASE, stagger: opts.stagger || 0.08,
          onComplete: function () { split.revert(); }
        });
      }
    });
  }

  function initReveals() {
    $$('[data-split]').forEach(function (el) { revealLines(el); });
    $$('[data-lines]').forEach(function (el) { revealLines(el, { duration: 1.1, stagger: 0.05, start: 'top 90%' }); });
    ScrollTrigger.batch('[data-fade]', {
      start: 'top 92%', once: true,
      onEnter: function (batch) { gsap.fromTo(batch, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1.1, ease: EASE, stagger: 0.08 }); }
    });
  }

  // Figures roll like an odometer: every digit is a column that turns to its number.
  function rollNumber(el, delay) {
    if (!el || el._rolled) return;
    var text = el.textContent;
    var m = text.match(/^(\D*)(\d[\d.,]*)(.*)$/);
    if (!m) return;
    el._rolled = true;
    var cells = [];
    for (var n = 0; n < 20; n++) cells.push('<i>' + (n % 10) + '</i>');
    var cols = '';
    m[2].split('').forEach(function (ch) {
      if (/\d/.test(ch)) cols += '<span class="rd"><i class="rd__ph">' + ch + '</i><span class="rd__stack">' + cells.join('') + '</span></span>';
      else cols += ch;
    });
    el.innerHTML = '<span class="sr-only">' + text + '</span><span aria-hidden="true">' + m[1] + cols + m[3] + '</span>';
    var stacks = $$('.rd__stack', el);
    stacks.forEach(function (stack, k) {
      var digit = parseInt(stack.previousSibling.textContent, 10);
      var last = stacks.length - 1 - k;
      gsap.fromTo(stack, { yPercent: 0 }, {
        yPercent: -(10 + digit) * 5, duration: 1.5 + last * 0.22, delay: (delay || 0) + k * 0.05, ease: 'expo.out'
      });
    });
  }

  function initStats() {
    var cards = $$('.facts__cards .stat');
    if (cards.length) {
      gsap.set(cards, { opacity: 0, y: 30 });
      ScrollTrigger.batch(cards, {
        start: 'top 88%', once: true,
        onEnter: function (batch) {
          gsap.to(batch, { opacity: 1, y: 0, duration: 1.2, ease: EASE, stagger: 0.12 });
          batch.forEach(function (card, k) { rollNumber($('.stat__num', card), 0.2 + k * 0.12); });
        }
      });
      gsap.to($$('.facts__cards > :nth-child(even)'), {
        yPercent: -12, ease: 'none',
        scrollTrigger: { trigger: '.facts__cards', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
    $$('.figures .stat__num').forEach(function (el) {
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: function () { rollNumber(el, 0.1); } });
    });
  }

  /* ------------------------------------------------------------------------
     Opening: the circle settles into the headline's full stop while the words
     rise, relax out of a condensed cut and tighten into place
     ------------------------------------------------------------------------ */

  function intro() {
    var veil = $('.veil');
    var tl = gsap.timeline();
    var dots = $$('.hero__title .dot, .phero__title .dot');
    var arriving = html.classList.contains('is-arriving') && !!veil;
    var lines = $$('.hero__title .line > span, .phero__title .line > span');
    var profile = $('.profile__photo');
    var heroPhoto = $('[data-hero-photo]');
    var late = arriving ? 0.75 : 0.15;

    if (store) { store.setItem('mv-seen', '1'); store.removeItem('mv-leaving'); }

    if (arriving) {
      // Measure where the full stop will rest before the lines are moved.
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
      if (target) gsap.set(dots, { opacity: 0 });
      else tl.set(wipe, { visibility: 'hidden' }, 1.15);
    }

    gsap.set(lines, { yPercent: 105, opacity: 1 });
    tl.fromTo(lines,
      { yPercent: 105, fontStretch: '74%', letterSpacing: '0.012em' },
      { yPercent: 0, fontStretch: '100%', letterSpacing: '-0.06em', duration: 1.7, ease: EASE, stagger: 0.11, clearProps: 'fontStretch,letterSpacing' },
      late);
    // The waiting circle hands over to the real full stop once the words have settled.
    if (arriving && dots.length) {
      tl.add(function () { gsap.set(dots, { opacity: 1 }); gsap.set('.wipe', { visibility: 'hidden' }); }, late + 1.7 + 0.11 * (lines.length - 1) - 0.1);
    }
    if (dots.length && !arriving) tl.fromTo(dots, { scale: 0 }, { scale: 1, duration: 1.1, ease: 'elastic.out(1, 0.55)' }, 1.05);

    if (heroPhoto) {
      tl.fromTo(heroPhoto, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut' }, arriving ? 0.6 : 0.35)
        .fromTo($('img', heroPhoto), { scale: 1.3 }, { scale: 1, duration: 2.2, ease: EASE }, arriving ? 0.6 : 0.35);
      gsap.to(heroPhoto, { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true } });
    }
    if (profile) {
      gsap.set(profile, { opacity: 1, clipPath: 'circle(0% at 50% 50%)' });
      tl.to(profile, { clipPath: 'circle(72% at 50% 50%)', duration: 1.6, ease: 'expo.inOut', clearProps: 'clipPath' }, late + 0.2);
    }
    tl.fromTo($$('[data-reveal-hero]').filter(function (el) { return el !== profile; }),
      { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.2, ease: EASE, stagger: 0.1 }, late + 0.5);

    var hero = $('[data-hero]');
    if (hero) {
      $$('.line', hero).forEach(function (line, i) {
        gsap.to(line, {
          y: -(60 + i * 70), ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
        });
      });
    }
    return arriving ? 1.7 : 0.35;
  }

  /* ------------------------------------------------------------------------
     About: the statement resolves while the mountain opens like a window
     ------------------------------------------------------------------------ */

  function initAbout() {
    var section = $('[data-about]');
    if (!section) return;
    var media = $('[data-about-media]', section);
    var img = $('img', media);
    var statement = $('[data-words]', section);
    var kicker = $('[data-about-kicker]', section);
    var clouds = {};
    $$('[data-cloud]', section).forEach(function (el) { clouds[el.getAttribute('data-cloud')] = el; });

    // The statement writes itself in word by word, each word lifting out of a soft blur.
    var split = SplitText.create(statement, { type: 'words', wordsClass: 'w' });
    var blur = mouse ? 'blur(7px)' : 'blur(0px)';
    gsap.set(split.words, { opacity: 0, y: 26, filter: blur });
    gsap.set(statement, { opacity: 1 });
    gsap.set(kicker, { opacity: 0, y: 12 });
    ScrollTrigger.create({
      trigger: statement, start: 'top 84%', once: true,
      onEnter: function () {
        gsap.timeline()
          .to(kicker, { opacity: 1, y: 0, duration: 1, ease: EASE })
          .to(split.words, {
            opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.25, ease: EASE, stagger: 0.055,
            clearProps: 'filter'
          }, 0.12);
      }
    });
    var side = w.innerWidth < 860 ? 9 : 20;
    gsap.fromTo(media, { yPercent: 22, clipPath: 'inset(0% ' + side + '% 0% ' + side + '%)' }, {
      yPercent: 0, clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'top top', scrub: true }
    });
    gsap.fromTo(img, { scale: 1.18 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom bottom', scrub: true }
    });

    // Clouds drift on their own (CSS); scrolling also slides each bank sideways at its own pace.
    var travel = w.innerWidth < 860 ? 22 : 12;
    var run = { trigger: section, start: 'top bottom', end: 'bottom bottom', scrub: 0.8 };
    if (clouds.far) gsap.fromTo(clouds.far, { xPercent: travel * -0.6 }, { xPercent: travel * 0.6, ease: 'none', scrollTrigger: run });
    if (clouds.near) gsap.fromTo(clouds.near, { xPercent: travel * 0.9, yPercent: 10 }, { xPercent: travel * -0.9, yPercent: -4, ease: 'none', scrollTrigger: run });
    if (clouds.sky) gsap.fromTo(clouds.sky, { xPercent: travel * 0.5 }, { xPercent: travel * -0.5, ease: 'none', scrollTrigger: run });
  }

  /* ------------------------------------------------------------------------
     Founders: each portrait opens as a circle from its centre
     ------------------------------------------------------------------------ */

  function initPeople() {
    $$('[data-person]').forEach(function (card) {
      var circle = $('.pcircle', card);
      var photo = $('.pcircle__img', card);
      var words = $$('.person__text > *', card);
      gsap.set(circle, { clipPath: 'circle(0% at 50% 50%)' });
      gsap.set(photo, { scale: 1.22 });
      gsap.set(words, { opacity: 0, y: 22 });
      ScrollTrigger.create({
        trigger: card, start: 'top 80%', once: true,
        onEnter: function () {
          gsap.timeline()
            .to(circle, { clipPath: 'circle(72% at 50% 50%)', duration: 1.6, ease: 'expo.inOut', clearProps: 'clipPath' })
            .to(photo, { scale: 1, duration: 2, ease: EASE }, 0.1)
            .to(words, { opacity: 1, y: 0, duration: 1.1, ease: EASE, stagger: 0.08 }, 0.7);
        }
      });
    });
    $$('.region .pcircle, .next .pcircle').forEach(function (c) {
      gsap.set(c, { clipPath: 'circle(0% at 50% 50%)' });
      ScrollTrigger.create({
        trigger: c, start: 'top 92%', once: true,
        onEnter: function () { gsap.to(c, { clipPath: 'circle(72% at 50% 50%)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath' }); }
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
     How we invest: a pinned stage. The picture, the shape and the words change
     together. On a phone the stage is a column that fits whatever height it has.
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
    // Working with management: two circles, overlapping.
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
    var band = $('.chapters__band', root);
    var tabs = $$('[data-tab]', root);
    var ghosts = $$('[data-ghost]', root);
    var ghostWords = ghosts.map(function (g) { return $$('span > span', g); });
    var panels = $$('[data-panel]', root);
    var photoBox = $('.chapters__photos', root);
    var frames = $$('.cp', photoBox);
    var pics = frames.map(function (f) { return $('img', f); });
    // Decode every photograph now, so a chapter change never waits on a picture.
    pics.forEach(function (im) { if (im.decode) im.decode().catch(function () {}); });
    var group = $('.chapters__shapes', root);
    var shapes = $$('i', group);
    var n = panels.length;
    var current = -1;
    var tl = null;
    var unit = 0;
    var measure = function () { unit = photoBox.clientWidth * 0.62; };
    measure();

    gsap.set(ghosts, { xPercent: -50, yPercent: -50, visibility: 'visible' });
    ghostWords.forEach(function (s) { gsap.set(s, { yPercent: 110 }); });
    panels.forEach(function (p) { gsap.set(p.children, { opacity: 0 }); });
    gsap.set(band, { yPercent: 100, visibility: 'visible' });
    gsap.set(shapes, { x: 0, y: 0, width: 0, height: 0, opacity: 0 });
    gsap.set(photoBox, { clipPath: 'inset(100% 0% 0% 0%)' });
    frames.forEach(function (f, k) { gsap.set(f, { visibility: k === 0 ? 'visible' : 'hidden', clipPath: 'inset(0% 0% 0% 0%)', zIndex: k === 0 ? 2 : 1 }); });

    // A fast flick can ask for the next chapter mid-transition. Finish the last one first,
    // so every change starts from a clean, complete state instead of a half-drawn one.
    function settle() {
      var t = tl;
      tl = null;
      if (t) { t.progress(1); t.kill(); }
    }

    function go(i) {
      if (i === current) return;
      settle();
      var prev = current;
      var dir = i > prev ? 1 : -1;
      current = i;
      tabs.forEach(function (t, k) { t.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      panels.forEach(function (p, k) {
        p.classList.toggle('is-active', k === i);
        if (k !== i && k !== prev) { gsap.killTweensOf(p.children); gsap.set(p.children, { opacity: 0 }); }
      });
      ghostWords.forEach(function (s, k) {
        if (k !== i && k !== prev) { gsap.killTweensOf(s); gsap.set(s, { yPercent: 110 }); }
      });

      var timeline = tl = gsap.timeline({ onComplete: function () { if (tl === timeline) tl = null; } });
      var cfg = shapesFor(i, unit);
      if (prev === -1) {
        timeline.to(photoBox, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, 0);
        timeline.fromTo(pics[0], { scale: 1.25 }, { scale: 1, duration: 1.8, ease: EASE }, 0);
        shapes.forEach(function (el, k) {
          gsap.set(el, Object.assign({}, cfg[k], { scale: 0, transformOrigin: '50% 50%' }));
          timeline.to(el, { scale: 1, duration: 1.3, ease: 'expo.out' }, 0.7 + k * 0.08);
        });
      } else {
        timeline.fromTo(band, { yPercent: 100 * dir }, { yPercent: -100 * dir, duration: 1.3, ease: 'power3.inOut' }, 0);
        timeline.to(ghostWords[prev], { yPercent: -110 * dir, duration: 0.7, ease: 'power3.in', stagger: 0.05 }, 0);
        timeline.to(panels[prev].children, { opacity: 0, y: -12 * dir, duration: 0.4, ease: 'power2.in' }, 0);
        // The next photograph wipes in over the last one.
        frames.forEach(function (f, k) { if (k !== i && k !== prev) gsap.set(f, { visibility: 'hidden' }); });
        gsap.set(frames[i], { visibility: 'visible', zIndex: 2 });
        gsap.set(frames[prev], { zIndex: 1 });
        timeline.fromTo(frames[i], { clipPath: dir > 0 ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut' }, 0.1);
        timeline.fromTo(pics[i], { scale: 1.22 }, { scale: 1, duration: 1.6, ease: EASE }, 0.1);
        timeline.set(frames[prev], { visibility: 'hidden' }, 1.45);
        shapes.forEach(function (el, k) {
          var c = cfg[k];
          // A shape that was hidden grows from the middle of where it will sit.
          if (c.opacity && !gsap.getProperty(el, 'opacity')) {
            gsap.set(el, { x: c.x + c.width / 2, y: c.y + c.height / 2, width: 0, height: 0, borderRadius: c.borderRadius });
          }
          timeline.to(el, Object.assign({ scale: 1, duration: 1.35, ease: 'expo.inOut' }, c), 0.08 + k * 0.05);
        });
      }
      timeline.fromTo(ghostWords[i], { yPercent: 110 * dir }, { yPercent: 0, duration: 1.3, ease: EASE, stagger: 0.07 }, prev === -1 ? 0.2 : 0.5);
      timeline.fromTo(panels[i].children, { opacity: 0, y: 20 * dir }, { opacity: 1, y: 0, duration: 1, ease: EASE, stagger: 0.08 }, prev === -1 ? 0.5 : 0.7);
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
        tabs.forEach(function (t, k) { t.style.setProperty('--p', k < idx ? 1 : k === idx ? local.toFixed(3) : 0); });
        gsap.set(group, { y: (0.5 - local) * 36 });
        gsap.set(pics[idx], { yPercent: (0.5 - local) * 6 });
        gsap.set(ghostWords[idx], { x: (0.5 - local) * 60 });
      }
    });

    // The picture's size follows the room it is given. On a phone that changes when the
    // browser bar slides away, so the shapes follow it; nothing else is listening to resizes.
    if (w.ResizeObserver) {
      var seen = photoBox.clientWidth;
      new ResizeObserver(function () {
        var cw = photoBox.clientWidth;
        if (Math.abs(cw - seen) < 2) return;
        seen = cw;
        measure();
        if (current > -1 && !tl) shapesFor(current, unit).forEach(function (c, k) { gsap.set(shapes[k], c); });
      }).observe(photoBox);
    }

    function toChapter(k) {
      var top = root.getBoundingClientRect().top + w.scrollY;
      scrollToTarget(top + (root.offsetHeight - w.innerHeight) * ((k + 0.3) / n), { offset: 0, duration: 1.4 });
    }
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { toChapter(k); }); });
    panels.forEach(function (p, k) { p.addEventListener('focusin', function () { if (k !== current) toChapter(k); }); });
  }

  /* ------------------------------------------------------------------------
     Closing: a strip of photographs that drifts, and leans into the scroll
     ------------------------------------------------------------------------ */

  function initStrip() {
    var strip = $('[data-strip]');
    if (!strip) return;
    var track = $('.strip__track', strip);
    track.innerHTML = track.innerHTML + track.innerHTML;
    var x = 0, half = 0, visible = false, lean = 0;
    var measure = function () { half = track.scrollWidth / 2; };
    measure();
    w.addEventListener('load', measure);
    if (w.ResizeObserver) new ResizeObserver(measure).observe(track);
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(strip);
    gsap.ticker.add(function (t, delta) {
      if (!visible || !half) return;
      x -= (0.035 + Math.min(scroll.vel * 0.012, 0.5)) * delta;
      if (x <= -half) x += half;
      lean += (clamp(scroll.vel * scroll.dir * -0.12, -4, 4) - lean) * 0.08;
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0) skewX(' + lean.toFixed(2) + 'deg)';
    });
  }

  function initBands() {
    $$('[data-band]').forEach(function (band) {
      var img = $('img', band);
      gsap.fromTo(band, { clipPath: 'inset(16% 14% 16% 14%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
        scrollTrigger: { trigger: band, start: 'top 95%', end: 'top 25%', scrub: true }
      });
      gsap.fromTo(img, { yPercent: -12 }, {
        yPercent: 0, ease: 'none',
        scrollTrigger: { trigger: band, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  }

  function initRules() {
    var rows = $$('.timeline li, .faq details, .include__list > div, .region');
    if (!rows.length) return;
    gsap.set(rows, { '--rw': '0%' });
    ScrollTrigger.batch(rows, {
      start: 'top 94%', once: true,
      onEnter: function (batch) { gsap.to(batch, { '--rw': '100%', duration: 1.5, ease: 'expo.inOut', stagger: 0.1 }); }
    });
  }

  /* ------------------------------------------------------------------------
     Pointer details (mouse only): rolling labels, magnetic buttons, the cursor
     ------------------------------------------------------------------------ */

  function initPointer() {
    if (!mouse) return;

    $$('.hdr__nav a, .hdr__cta, .btn > span').forEach(function (el) {
      var text = el.textContent.trim();
      el.innerHTML = '<span class="roll"><span class="roll__in" data-text="' + text.replace(/"/g, '&quot;') + '">' + text + '</span></span>';
    });

    $$('.btn, .hdr__cta').forEach(function (el) {
      var xTo = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
      var yTo = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
      var pull = el.classList.contains('hdr__cta') ? 0.08 : 0.24;
      el.addEventListener('pointermove', function (e) {
        var b = el.getBoundingClientRect();
        xTo((e.clientX - (b.left + b.width / 2)) * pull);
        yTo((e.clientY - (b.top + b.height / 2)) * pull * 1.3);
      });
      el.addEventListener('pointerleave', function () { xTo(0); yTo(0); });
    });

    var c = d.createElement('div');
    c.className = 'cursor is-hidden';
    c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<div class="cursor__disc"><span></span></div>';
    d.body.appendChild(c);
    var label = $('span', c);
    var cx = gsap.quickTo(c, 'x', { duration: 0.45, ease: 'power3' });
    var cy = gsap.quickTo(c, 'y', { duration: 0.45, ease: 'power3' });
    w.addEventListener('pointermove', function (e) { cx(e.clientX); cy(e.clientY); c.classList.remove('is-hidden'); }, { passive: true });
    d.documentElement.addEventListener('pointerleave', function () { c.classList.add('is-hidden'); });
    d.addEventListener('pointerover', function (e) {
      var t = e.target;
      var named = t.closest && t.closest('[data-cursor]');
      var link = t.closest && t.closest('a, button, summary');
      if (named) { label.textContent = named.getAttribute('data-cursor'); c.className = 'cursor is-label'; }
      else c.className = link ? 'cursor is-link' : 'cursor';
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  function boot() {
    safe('menu', initMenu);
    safe('copy', initCopy);
    if (!motion) {
      safe('header', initHeader);
      safe('links', initLinks);
      return;
    }
    gsap.registerPlugin(ScrollTrigger, SplitText);
    gsap.config({ nullTargetWarn: false });
    safe('scroll', initScroll);
    safe('header', initHeader);
    safe('links', initLinks);
    safe('accordions', initAccordions);
    safe('contents', initToc);
    safe('about', initAbout);
    safe('stats', initStats);
    safe('chapters', initChapters);
    safe('people', initPeople);
    safe('glyphs', initGlyphs);
    safe('strip', initStrip);
    safe('bands', initBands);
    safe('rules', initRules);
    safe('pointer', initPointer);
    var wait = 0.35;
    safe('intro', function () { wait = intro(); });
    // Reveals begin once the opening has cleared, so they happen where they can be seen.
    gsap.delayedCall(wait, function () { safe('reveals', initReveals); });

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
        html.classList.add('motion-fallback');
      }
    });
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
  else start();
})();
