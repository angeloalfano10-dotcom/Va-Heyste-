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
    // Every reveal must still happen when a jump (a link to #founders, say) passes it entirely.
    ScrollTrigger.config({ ignoreMobileResize: true });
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
      hdr.classList.toggle('is-top', y < 12);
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

  // On the homepage the header marks the section being read.
  function initSpy() {
    if (d.body.getAttribute('data-page') !== 'home' || !w.IntersectionObserver) return;
    var pairs = $$('.hdr__nav a[href*="#"]').map(function (a) {
      return [a, d.getElementById(a.getAttribute('href').split('#')[1])];
    }).filter(function (x) { return x[1]; });
    if (!pairs.length) return;
    var io = new IntersectionObserver(function () {
      var line = w.innerHeight * 0.4, on = null;
      pairs.forEach(function (x) {
        var r = x[1].getBoundingClientRect();
        if (r.top <= line && r.bottom > line) on = x[0];
      });
      pairs.forEach(function (x) { x[0].classList.toggle('is-active', x[0] === on); });
    }, { rootMargin: '-40% 0px -59% 0px' });
    pairs.forEach(function (x) { io.observe(x[1]); });
  }

  // The footer signs off: the name rises letter by letter, then the full stop lands.
  function initMark() {
    var mark = $('[data-mark]');
    if (!mark) return;
    var word = mark.firstElementChild;
    var dot = $('.dot', mark);
    var split = SplitText.create(word, { type: 'chars' });
    gsap.set(split.chars, { yPercent: 105 });
    gsap.set(dot, { scale: 0 });
    ScrollTrigger.create({
      trigger: mark, start: 'top 92%', once: true,
      onEnter: function () {
        gsap.to(split.chars, { yPercent: 0, duration: 1.5, ease: EASE, stagger: 0.045 });
        gsap.to(dot, { scale: 1, duration: 1.2, ease: 'elastic.out(1, 0.55)', delay: 0.75 });
        // Once it has risen, a breath runs through the name from left to right.
        var sweep = { x: 0 };
        gsap.to(sweep, {
          x: 1, duration: 2, ease: 'power2.inOut', delay: 1.1,
          onStart: measure,
          onUpdate: function () { var r = mark.getBoundingClientRect(); point(r.left + r.width * (sweep.x * 1.2 - 0.1)); },
          onComplete: release
        });
      }
    });

    // The letters nearest the pointer widen on the font's own width axis and the others give
    // way, so the name keeps its length. Nothing is scaled: the type itself breathes.
    var chars = split.chars, n = chars.length;
    var cur = chars.map(function () { return 100; }), goal = cur.slice();
    var centres = [], widths = [], total = 0, idle = true;
    function measure() {
      total = 0;
      chars.forEach(function (c, i) {
        var r = c.getBoundingClientRect();
        // Width at the regular setting, so the balance below holds whatever is in motion.
        widths[i] = r.width / ((cur[i] || 100) / 100);
        centres[i] = r.left + r.width / 2;
        total += widths[i];
      });
    }
    function point(x) {
      if (!centres.length) measure();
      var reach = mark.clientWidth / n * 1.3, mean = 0, bumps = [];
      for (var i = 0; i < n; i++) { var t = (x - centres[i]) / reach; bumps[i] = Math.exp(-t * t); mean += bumps[i] * widths[i]; }
      mean /= total;
      // Weighted by each letter's width, so what the near letters gain the far ones give back.
      for (var j = 0; j < n; j++) goal[j] = 100 + 24 * (bumps[j] - mean);
      wake();
    }
    function release() { for (var i = 0; i < n; i++) goal[i] = 100; wake(); }
    function step() {
      var moving = false;
      for (var i = 0; i < n; i++) {
        var nv = cur[i] + (goal[i] - cur[i]) * 0.12;
        if (Math.abs(nv - goal[i]) < 0.05) nv = goal[i]; else moving = true;
        if (nv !== cur[i]) { cur[i] = nv; chars[i].style.fontStretch = nv.toFixed(2) + '%'; }
      }
      if (!moving) { gsap.ticker.remove(step); idle = true; }
    }
    function wake() { if (idle) { idle = false; gsap.ticker.add(step); } }
    w.addEventListener('resize', function () { centres = []; });
    mark.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') measure(); });
    mark.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') point(e.clientX); });
    mark.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') release(); });
    mark.addEventListener('touchstart', function (e) { measure(); point(e.touches[0].clientX); }, { passive: true });
    mark.addEventListener('touchmove', function (e) { point(e.touches[0].clientX); }, { passive: true });
    mark.addEventListener('touchend', release, { passive: true });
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
      gsap.set(cards, { '--draw': 0 });
      gsap.set($$('.stat__num, .stat__label', $('.facts__cards')), { opacity: 0, y: 24 });
      ScrollTrigger.batch(cards, {
        start: 'top 90%', once: true,
        onEnter: function (batch) {
          gsap.to(batch, { '--draw': 1, duration: 1.4, ease: 'expo.inOut', stagger: 0.12 });
          batch.forEach(function (card, k) {
            gsap.to($$('.stat__num, .stat__label', card), { opacity: 1, y: 0, duration: 1.2, ease: EASE, stagger: 0.08, delay: 0.25 + k * 0.12, clearProps: 'transform,opacity' });
            rollNumber($('.stat__num', card), 0.3 + k * 0.12);
          });
        }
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
    var first = arriving && html.classList.contains('is-first');
    var lines = $$('.hero__title .line > span, .phero__title .line > span');
    var profile = $('.profile__photo');
    var stage = $$('.opening__stage .about__media, .opening__stage .about__sky');
    var follow = null;
    var lead = 0;

    if (store) { store.setItem('mv-seen', '1'); store.removeItem('mv-leaving'); }

    if (arriving) {
      // Measure where the full stop will rest before the lines are moved.
      var target = dots[0] ? dots[0].getBoundingClientRect() : null;
      var tx = target ? target.left + target.width / 2 : w.innerWidth / 2;
      var ty = target ? target.top + target.height / 2 : w.innerHeight / 2;
      var tr = target ? target.width / 2 : 0;
      var r = Math.hypot(Math.max(tx, w.innerWidth - tx), Math.max(ty, w.innerHeight - ty));
      var wipe = makeWipe();

      if (first) {
        // A first visit opens on the logo's circle alone, in the middle of a white page.
        // It takes a breath, floods the screen, and then lands as the headline's full stop.
        var cx = w.innerWidth / 2, cy = w.innerHeight / 2, R = Math.hypot(cx, cy);
        gsap.set(veil, { backgroundColor: '#ffffff', opacity: 1 });
        gsap.set(wipe, { width: R * 2, height: R * 2, x: cx - R, y: cy - R, scale: 9 / R, visibility: 'visible' });
        html.classList.remove('is-first');
        tl.to(wipe, { scale: 15 / R, duration: 0.55, ease: 'power3.inOut' }, 0.05)
          .to(wipe, { scale: 1, duration: 0.85, ease: 'expo.inOut' }, 0.5)
          // The screen is all cyan now: move the circle onto the full stop without a trace.
          .set(wipe, { width: r * 2, height: r * 2, x: tx - r, y: ty - r, scale: 1 }, 1.35)
          .set(veil, { opacity: 0, clearProps: 'backgroundColor' }, 1.35);
        lead = 1.35;
      } else {
        gsap.set(wipe, { width: r * 2, height: r * 2, x: tx - r, y: ty - r, scale: 1, visibility: 'visible' });
        gsap.set(veil, { opacity: 0 });
      }
      html.classList.remove('is-arriving');
      tl.to(wipe, { scale: Math.max(tr / r, 0.001), duration: 1.1, ease: 'expo.inOut' }, lead + 0.05);
      if (target) {
        gsap.set(dots, { opacity: 0 });
        // The circle sits on the screen, the full stop on the page. If the visitor scrolls
        // before the words settle, keep the circle on the full stop: follow the scroll and
        // the headline's own drift every frame until the real full stop takes over.
        var startY = w.scrollY;
        var dotLine = dots[0].closest('.line');
        follow = function () {
          var drift = dotLine ? gsap.getProperty(dotLine, 'y') : 0;
          gsap.set(wipe, { y: ty - r + (startY - w.scrollY) + drift });
        };
        tl.add(function () { gsap.ticker.add(follow); }, lead);
      } else tl.set(wipe, { visibility: 'hidden' }, lead + 1.15);
    }

    var late = arriving ? lead + 0.55 : 0.15;
    gsap.set(lines, { yPercent: 105, opacity: 1 });
    tl.fromTo(lines,
      { yPercent: 105, fontStretch: '74%', letterSpacing: '0.012em' },
      { yPercent: 0, fontStretch: '100%', letterSpacing: '-0.06em', duration: 1.7, ease: EASE, stagger: 0.11, clearProps: 'fontStretch,letterSpacing' },
      late);
    // The waiting circle hands over to the real full stop once the words have settled.
    if (arriving && dots.length) {
      tl.add(function () {
        if (follow) gsap.ticker.remove(follow);
        gsap.set(dots, { opacity: 1 });
        gsap.set('.wipe', { visibility: 'hidden' });
      }, late + 1.7 + 0.11 * (lines.length - 1) - 0.1);
    }
    if (dots.length && !arriving) tl.fromTo(dots, { scale: 0 }, { scale: 1, duration: 1.1, ease: 'elastic.out(1, 0.55)' }, 1.05);

    // The mountain and its mist rise into the page behind the headline.
    if (stage.length) {
      // y is zeroed too: the stylesheet's starting offset would otherwise be read in as pixels and kept.
      tl.fromTo(stage, { y: 0, yPercent: 7 }, { y: 0, yPercent: 0, duration: 2.6, ease: EASE, stagger: 0.15 }, Math.max(0, late - 0.25));
    }
    if (profile) {
      gsap.set(profile, { opacity: 1, clipPath: 'circle(0% at 50% 50%)' });
      tl.to(profile, { clipPath: 'circle(72% at 50% 50%)', duration: 1.6, ease: 'expo.inOut', clearProps: 'clipPath' }, late + 0.2);
    }
    tl.fromTo($$('[data-reveal-hero]').filter(function (el) { return el !== profile; }),
      { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.2, ease: EASE, stagger: 0.1 }, late + 0.5);

    var hero = $('[data-hero]');
    if (hero) {
      // As the page moves on, the headline lifts away line by line, each at its own pace,
      // and the words beside it step back, leaving the mountain to the statement.
      $$('.line', hero).forEach(function (line, i) {
        gsap.to(line, {
          y: -(90 + i * 110), ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
        });
      });
      // The word "growth" grows: its letters widen on the font's own width axis.
      var grow = $('.grow', hero);
      if (grow) {
        gsap.fromTo(grow, { fontStretch: '100%' }, {
          fontStretch: (mouse ? 125 : 112) + '%', ease: 'none', immediateRender: false,
          scrollTrigger: { trigger: hero, start: 'top top', end: '70% top', scrub: true }
        });
      }
      gsap.fromTo($$('.hero__aside > *, .hero__scroll > *', hero), { opacity: 1, y: 0 }, {
        opacity: 0, y: -40, ease: 'none', immediateRender: false,
        scrollTrigger: { trigger: hero, start: 'top top', end: '55% top', scrub: true }
      });
    }
    return arriving ? lead + 1.7 : 0.35;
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

    // The statement is there from the start as a faint trace and fills in word by word as
    // it passes over the mountain, so the line reads at the pace you move. Opacity only.
    var split = SplitText.create(statement, { type: 'words', wordsClass: 'w' });
    gsap.set(statement, { opacity: 1 });
    gsap.fromTo(kicker, { opacity: 0, y: 12 }, {
      opacity: 1, y: 0, duration: 1, ease: EASE,
      scrollTrigger: { trigger: statement, start: 'top 94%', once: true }
    });
    // Off screen the words are simply not drawn; they appear as a faint trace when the line
    // comes into view and fill from there.
    gsap.set(split.words, { opacity: 0 });
    var fill = gsap.fromTo(split.words, { opacity: 0.13 }, {
      opacity: 1, ease: 'none', stagger: 0.1, immediateRender: false,
      scrollTrigger: { trigger: statement, start: 'top 86%', end: 'top 38%', scrub: 0.5 }
    });
    ScrollTrigger.create({
      trigger: statement, start: 'top bottom',
      onEnter: function () { if (!fill.progress()) gsap.set(split.words, { opacity: 0.13 }); },
      onLeaveBack: function () { gsap.set(split.words, { opacity: 0 }); }
    });

    // The view settles from a slight zoom as the page moves over it. A transform only.
    gsap.fromTo(img, { scale: 1.14 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: true }
    });

    // The drawn clouds (used when the live mist is not) drift on their own and slide with the scroll.
    var travel = 10;
    var run = { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.8 };
    if (clouds.far) gsap.fromTo(clouds.far, { xPercent: travel * -0.6 }, { xPercent: travel * 0.6, ease: 'none', scrollTrigger: run });
    if (clouds.near) gsap.fromTo(clouds.near, { xPercent: travel * 0.9, yPercent: 8 }, { xPercent: travel * -0.9, yPercent: -4, ease: 'none', scrollTrigger: run });
    if (clouds.sky) gsap.fromTo(clouds.sky, { xPercent: travel * 0.5 }, { xPercent: travel * -0.5, ease: 'none', scrollTrigger: run });
  }

  /* ------------------------------------------------------------------------
     The mist. A living fog over the mountain, drawn by the graphics card: it drifts
     with the wind, moves faster while you scroll, lifts as the statement is read,
     and parts wherever the pointer or a finger passes before slowly closing again.
     It draws at low resolution (fog is soft), only while it is on screen, and steps
     aside for the drawn cloud layers if WebGL is missing or the device struggles.
     ------------------------------------------------------------------------ */

  var MIST_VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var MIST_FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 v;',
    'uniform float uAspect;',
    'uniform float uWind;',
    'uniform float uLift;',
    'uniform float uRad;',
    'uniform vec3 uPts[20];',
    'uniform float uDens;',
    'float hash(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 w=f*f*(3.-2.*f);',
    '  return mix(mix(hash(i),hash(i+vec2(1.,0.)),w.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),w.x),w.y);}',
    'float fbm(vec2 p){float s=0.,a=.5;for(int k=0;k<5;k++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}',
    'void main(){',
    '  vec2 p=vec2(v.x*uAspect,v.y);',
    '  float t=uWind;',
    // a far sheet of haze lying between the peaks
    '  float far=fbm(p*vec2(1.2,2.4)+vec2(t*.35,0.));',
    // near billows, warped so they curl as they travel
    '  vec2 q=vec2(fbm(p*1.25+vec2(t*.55,0.)),fbm(p*1.25+vec2(3.1,7.4)-vec2(t*.2,0.)));',
    '  float near=fbm(p*1.9+q*1.7+vec2(t,0.));',
    '  float low=smoothstep(.98,.08,v.y);',
    '  float band=exp(-pow((v.y-.58)/.2,2.));',
    '  float body=smoothstep(.5,.95,near+low*.3-.2)*(.3+.45*low);',
    '  float haze=smoothstep(.52,.86,far)*band*.28;',
    '  float dens=clamp(body+haze*(1.-body),0.,1.)*(1.-uLift*.5)*uDens;',
    // the mist fades out towards every edge of its own, whatever the browser does with masks
    '  dens*=smoothstep(1.,.6,v.y)*smoothstep(0.,.22,v.y)*smoothstep(0.,.14,v.x)*smoothstep(1.,.86,v.x);',
    // where the pointer has passed, the mist opens, with soft and ragged edges
    '  float open=0.;',
    '  for(int k=0;k<20;k++){vec3 c=uPts[k];vec2 d=(v-c.xy)*vec2(uAspect,1.);open+=c.z*exp(-dot(d,d)/(uRad*uRad));}',
    '  open=smoothstep(.12,1.,open+(near-.5)*.55);',
    '  float a=dens*(1.-open*.94);',
    // light from above: billow tops white, undersides a touch of cool grey
    '  float under=smoothstep(.5,.95,near)*(.35+.65*low);',
    '  vec3 col=mix(vec3(1.),vec3(.86,.885,.915),under*.55);',
    '  gl_FragColor=vec4(col*a,a);',
    '}'
  ].join('\n');

  function initMist() {
    var section = $('[data-about]');
    var media = section && $('[data-about-media]', section);
    if (!media || !w.WebGLRenderingContext) return;

    var canvas = d.createElement('canvas');
    canvas.className = 'mist';
    canvas.setAttribute('aria-hidden', 'true');
    var gl = canvas.getContext('webgl', {
      alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
      powerPreference: 'low-power', preserveDrawingBuffer: false
    });
    if (!gl) return;

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    var prog = gl.createProgram();
    try {
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, MIST_VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, MIST_FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (err) {
      if (w.console) console.warn('[mist] drawn clouds instead:', err);
      return;
    }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uAspect', 'uWind', 'uLift', 'uRad', 'uPts', 'uDens'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    media.appendChild(canvas);
    // The drawn banks hand over to the live mist with a cross-fade, never a swap.
    var banks = $$('.about__media .cloudwrap', section);
    gsap.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: 1.4, ease: 'power2.inOut' });
    gsap.to(banks, { opacity: 0, duration: 1.4, ease: 'power2.inOut', onComplete: function () { section.classList.add('has-mist'); } });

    // Size: about half the screen's pixels. Fog has no hard edges, so nobody sees the difference.
    var scale = mouse ? 0.5 : 0.42, aspect = 1;
    function size() {
      var cw = media.clientWidth, ch = media.clientHeight;
      if (!cw || !ch) return;
      canvas.width = Math.max(2, Math.round(cw * scale));
      canvas.height = Math.max(2, Math.round(ch * scale));
      aspect = cw / ch;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    size();
    if (w.ResizeObserver) new ResizeObserver(size).observe(media);

    // The trail: a soft brush follows the pointer and leaves openings that close over time.
    var N = 20, LIFE = 2.8;
    var pts = new Float32Array(N * 3), born = new Float32Array(N).fill(-99), px = new Float32Array(N), py = new Float32Array(N);
    var head = 0, now = 0;
    var target = null, brush = null;
    function aim(cx, cy) {
      var r = media.getBoundingClientRect();
      if (!r.width || !r.height) return;
      target = { x: (cx - r.left) / r.width, y: 1 - (cy - r.top) / r.height };
      if (!brush) brush = { x: target.x, y: target.y, lx: -9, ly: -9 };
    }
    function rest() { target = null; brush = null; }
    section.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') aim(e.clientX, e.clientY); }, { passive: true });
    section.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') rest(); });
    // A finger clears the mist as it scrolls the page through it.
    section.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (t) aim(t.clientX, t.clientY); }, { passive: true });
    section.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (t) aim(t.clientX, t.clientY); }, { passive: true });
    section.addEventListener('touchend', rest, { passive: true });

    // The mist lifts while the statement is read.
    var lift = 0;
    ScrollTrigger.create({
      trigger: $('[data-words]', section) || section, start: 'top 86%', end: 'top 38%',
      onUpdate: function (self) { lift = self.progress; }
    });

    var visible = false;
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }, { rootMargin: '80px 0px' }).observe(section);

    var wind = Math.random() * 40, slow = 0, frames = 0, spent = 0;
    function tick(time, delta) {
      if (!visible || d.hidden) return;
      var dt = Math.min(delta, 50) / 1000;
      now += dt;
      // A steady breeze, quickened by scrolling.
      wind += dt * (0.045 + Math.min(scroll.vel, 60) * 0.0028);

      if (target && brush) {
        brush.x += (target.x - brush.x) * 0.22;
        brush.y += (target.y - brush.y) * 0.22;
        var dx = (brush.x - brush.lx) * aspect, dy = brush.y - brush.ly;
        if (dx * dx + dy * dy > 0.0002) {
          px[head] = brush.x; py[head] = brush.y; born[head] = now;
          head = (head + 1) % N;
          brush.lx = brush.x; brush.ly = brush.y;
        }
      }
      for (var k = 0; k < N; k++) {
        var age = now - born[k];
        var s = age < 0 || age > LIFE ? 0 : Math.min(1, age / 0.18) * Math.pow(1 - age / LIFE, 1.6);
        pts[k * 3] = px[k]; pts[k * 3 + 1] = py[k]; pts[k * 3 + 2] = s;
      }

      gl.uniform1f(U.uAspect, aspect);
      gl.uniform1f(U.uWind, wind);
      gl.uniform1f(U.uLift, lift);
      gl.uniform1f(U.uRad, mouse ? 0.13 : 0.17);
      gl.uniform1f(U.uDens, aspect < 1.2 ? 0.5 : 0.6);
      gl.uniform3fv(U.uPts, pts);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // If the device struggles, draw fewer pixels; if it still struggles, hand back to the drawn clouds.
      // One-off stalls (a tab switch, a screenshot) say nothing about the device; skip them.
      if (frames < 90 && delta < 120) {
        frames++;
        spent += delta;
        if (frames === 90 && spent / frames > 26) {
          slow++;
          if (slow > 1 || scale <= 0.3) return stop();
          scale = 0.3; size(); frames = 0; spent = 0;
        }
      }
    }
    function stop() {
      gsap.ticker.remove(tick);
      section.classList.remove('has-mist');
      gsap.to(banks, { opacity: 1, duration: 0.8 });
      gsap.to(canvas, { opacity: 0, duration: 0.8, onComplete: function () { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); } });
    }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stop(); });
    gsap.ticker.add(tick);
  }

  /* ------------------------------------------------------------------------
     Small things that answer you back
     ------------------------------------------------------------------------ */

  // Each way of investing acts out its idea once it has assembled, and again on hover:
  // the stake is drawn out, the debt steps down as it is repaid, the two circles meet.
  function storyFor(way) {
    var glyph = $('.glyph', way);
    if (!glyph) return null;
    var parts = $$('i', glyph);
    return function () {
      if (way._story && way._story.isActive()) return;
      var tl = gsap.timeline();
      if (glyph.classList.contains('glyph--equity')) {
        tl.to(parts[1], { xPercent: 16, yPercent: -16, duration: 0.8, ease: 'expo.out' })
          .to(parts[1], { xPercent: 0, yPercent: 0, duration: 1.2, ease: 'expo.inOut' }, 0.9);
      } else if (glyph.classList.contains('glyph--debt')) {
        tl.to(parts, { scaleY: 0.78, transformOrigin: '50% 100%', duration: 0.45, ease: 'power3.in', stagger: 0.08 })
          .to(parts, { scaleY: 1, duration: 1.1, ease: 'elastic.out(1, 0.55)', stagger: 0.08 }, 0.42);
      } else {
        tl.to(parts[0], { xPercent: 22, duration: 0.9, ease: 'expo.inOut' })
          .to(parts[1], { xPercent: -22, duration: 0.9, ease: 'expo.inOut' }, 0)
          .to(parts, { xPercent: 0, duration: 1.2, ease: 'expo.inOut' }, 1.15);
      }
      way._story = tl;
    };
  }

  // Figures roll once more when the pointer rests on them.
  function reroll(el) {
    $$('.rd__stack', el).forEach(function (stack, k, all) {
      var digit = parseInt(stack.previousSibling.textContent, 10);
      gsap.fromTo(stack, { yPercent: -digit * 5 }, {
        yPercent: -(10 + digit) * 5, duration: 1 + (all.length - 1 - k) * 0.12, ease: 'expo.out', overwrite: true
      });
    });
  }

  function initDetails() {
    // Pictures fade in as they arrive instead of appearing all at once.
    $$('img[loading="lazy"]').forEach(function (img) {
      var show = function () { img.classList.add('is-in'); };
      if (img.complete && img.naturalWidth) show();
      else { img.addEventListener('load', show, { once: true }); img.addEventListener('error', show, { once: true }); }
    });

    if (!mouse) return;

    // The hero photograph and the headline sit at different depths under the pointer.
    var heroPhoto = $('.opening__stage [data-about-media] img');
    var heroLines = $$('.hero__title .line');
    if (heroPhoto && heroLines.length) {
      var hx = gsap.quickTo(heroPhoto, 'x', { duration: 1.4, ease: 'power3' });
      var hy = gsap.quickTo(heroPhoto, 'y', { duration: 1.4, ease: 'power3' });
      var lx = heroLines.map(function (l) { return gsap.quickTo(l, 'x', { duration: 1.6, ease: 'power3' }); });
      var hero = $('.opening');
      hero.addEventListener('pointermove', function (e) {
        var cx = e.clientX / w.innerWidth - 0.5, cy = e.clientY / w.innerHeight - 0.5;
        hx(cx * -18); hy(cy * -12);
        lx.forEach(function (f, i) { f(cx * (6 + i * 4)); });
      });
      hero.addEventListener('pointerleave', function () { hx(0); hy(0); lx.forEach(function (f) { f(0); }); });
    }

    // Founders' portraits lean a little towards the pointer.
    $$('[data-person]').forEach(function (card) {
      var ph = $('.person__photo', card);
      var px = gsap.quickTo(ph, 'x', { duration: 1, ease: 'power3' });
      var py = gsap.quickTo(ph, 'y', { duration: 1, ease: 'power3' });
      card.addEventListener('pointermove', function (e) {
        var r = ph.getBoundingClientRect();
        px((e.clientX - (r.left + r.width / 2)) * 0.04);
        py((e.clientY - (r.top + r.height / 2)) * 0.04);
      });
      card.addEventListener('pointerleave', function () { px(0); py(0); });
    });

    // Figures roll again on hover.
    $$('.stat').forEach(function (card) {
      card.addEventListener('pointerenter', function () { var n = $('.stat__num', card); if (n && n._rolled) reroll(n); });
    });
  }

  /* ------------------------------------------------------------------------
     The Atlantic. North America and Europe as dots, with day and night as they are
     right now, and an arc between the two regions that a small dot keeps crossing.
     ------------------------------------------------------------------------ */

  function sunNow() {
    var n = new Date();
    var day = (n.getTime() - Date.UTC(n.getUTCFullYear(), 0, 0)) / 864e5;
    var hours = n.getUTCHours() + n.getUTCMinutes() / 60;
    return {
      decl: 23.44 * Math.sin((2 * Math.PI / 365) * (day - 81)) * Math.PI / 180,
      lon: -15 * (hours - 12)
    };
  }
  function daylight(lat, lon, s) {
    var la = lat * Math.PI / 180, h = (lon - s.lon) * Math.PI / 180;
    var el = Math.sin(la) * Math.sin(s.decl) + Math.cos(la) * Math.cos(s.decl) * Math.cos(h);
    var t = clamp((el + 0.1) / 0.2, 0, 1);          // twilight: about six degrees either side
    return t * t * (3 - 2 * t);
  }

  function initAtlas() {
    var fig = $('[data-atlas]');
    if (!fig) return;
    var box = $('.atlas__map', fig), canvas = $('canvas', box), ctx = canvas.getContext && canvas.getContext('2d');
    var flight = $('.atlas__flight', fig), live = $('.atlas__live', fig);
    if (!ctx) return;
    var data = null, cells = [], hubs = null, W = 0, H = 0, dpr = Math.min(w.devicePixelRatio || 1, 2);
    var rev = { p: motion ? 0 : 1 }, flying = null, visible = false, wanted = false;

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function size() {
      W = box.clientWidth; H = box.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    var shade = null;
    function light() {
      var s = sunNow();
      for (var i = 0; i < cells.length; i++) cells[i].day = daylight(cells[i].lat, cells[i].lon, s);
      // The night, as a tiny image: one pixel per dot, faded at the map's edges.
      var C = data.cols, R = data.rows;
      shade = shade || d.createElement('canvas');
      shade.width = C; shade.height = R;
      var sx = shade.getContext('2d'), im = sx.createImageData(C, R);
      for (var j = 0; j < cells.length; j++) {
        var c = cells[j], ex = Math.min(c.x, 1 - c.x) / 0.1, ey = Math.min(c.y, 1 - c.y) / 0.16;
        var edge = clamp(Math.min(ex, ey), 0, 1);
        edge = edge * edge * (3 - 2 * edge);
        im.data[j * 4] = 17; im.data[j * 4 + 1] = 40; im.data[j * 4 + 2] = 76;
        im.data[j * 4 + 3] = Math.round((1 - c.day) * edge * 0.075 * 255);
      }
      sx.putImageData(im, 0, 0);
      var n = new Date();
      if (live) live.textContent = 'Day and night, live · ' + pad(n.getUTCHours()) + ':' + pad(n.getUTCMinutes()) + ' UTC';
    }
    function prepare(j) {
      data = j;
      var v = j.view, C = j.cols, R = j.rows, na = j.hubs.na, eu = j.hubs.eu, ar = C / R;
      hubs = j.hubs;
      for (var i = 0; i < j.cells.length; i++) {
        var c = i % C, r = (i / C) | 0, x = (c + 0.5) / C, y = (r + 0.5) / R;
        cells.push({
          x: x, y: y, k: j.cells.charAt(i),
          lon: v.lon0 + (c + 0.5) * v.step / v.k, lat: v.lat1 - (r + 0.5) * v.step,
          d: Math.min(Math.hypot((x - na[0]) * ar, y - na[1]), Math.hypot((x - eu[0]) * ar, y - eu[1])),
          day: 1
        });
      }
      light();
      size();
      draw(rev.p);
      if (wanted) play();
    }
    function curve(t) {
      var a = hubs.na, b = hubs.eu;
      var cx = (a[0] + b[0]) / 2, cy = Math.min(a[1], b[1]) - 0.34;
      var u = 1 - t;
      return [(u * u * a[0] + 2 * u * t * cx + t * t * b[0]) * W, (u * u * a[1] + 2 * u * t * cy + t * t * b[1]) * H];
    }
    function draw(p) {
      if (!data || !W) return;
      ctx.clearRect(0, 0, W, H);
      var step = W / data.cols, TAU = Math.PI * 2;
      // The night side: one soft shade, a pixel per dot scaled up smoothly, fading out
      // towards the edges of the map so it never draws a box.
      if (shade) {
        ctx.globalAlpha = clamp(p * 1.4 - 0.2, 0, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(shade, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#11284c';
      // The land: the two regions in ink, the rest in a pale grey; dimmer where it is night.
      for (var k = 0; k < cells.length; k++) {
        var e = cells[k];
        if (e.k === '.') continue;
        var g = clamp((p * 1.6 - e.d) / 0.35, 0, 1);
        if (!g) continue;
        g = 1 - Math.pow(1 - g, 3);
        var ours = e.k !== 'l';
        ctx.globalAlpha = ours ? 0.34 + 0.46 * e.day : 0.08 + 0.06 * e.day;
        ctx.beginPath(); ctx.arc(e.x * W, e.y * H, step * (ours ? 0.3 : 0.26) * g, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // A fine line drops from each region to its founder's name.
      var drop = clamp((p - 0.45) / 0.4, 0, 1);
      if (drop) {
        ctx.strokeStyle = 'rgba(17,40,76,0.35)';
        ctx.lineWidth = 1;
        ['na', 'eu'].forEach(function (key) {
          var hx = Math.round(hubs[key][0] * W) + 0.5, hy = hubs[key][1] * H;
          ctx.beginPath(); ctx.moveTo(hx, hy + 8); ctx.lineTo(hx, hy + 8 + (H - hy - 8) * drop); ctx.stroke();
        });
      }
      // The arc across the Atlantic.
      var arc = clamp((p - 0.5) / 0.5, 0, 1);
      if (arc) {
        ctx.strokeStyle = '#36c5f2';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        var n = Math.max(2, Math.round(80 * arc));
        for (var s = 0; s <= n; s++) {
          var pt = curve(arc * s / n);
          if (s) ctx.lineTo(pt[0], pt[1]); else ctx.moveTo(pt[0], pt[1]);
        }
        ctx.stroke();
      }
    }
    function fly() {
      if (!motion || flying || !flight) return;
      var f = { t: 0 };
      gsap.set(flight, { opacity: 1 });
      flying = gsap.to(f, {
        t: 1, duration: 4.8, ease: 'sine.inOut', repeat: -1, yoyo: true, repeatDelay: 0.9,
        onUpdate: function () { var pt = curve(f.t); flight.style.transform = 'translate3d(' + pt[0].toFixed(1) + 'px,' + pt[1].toFixed(1) + 'px,0)'; }
      });
      if (!visible) flying.pause();
    }
    function play() {
      if (!data) { wanted = true; return; }
      if (!motion) { draw(1); return; }
      gsap.to(rev, { p: 1, duration: 2.6, ease: 'power2.out', onUpdate: function () { draw(rev.p); }, onComplete: fly });
    }

    // Load the map shortly before it is needed; draw it when it arrives.
    var src = fig.getAttribute('data-atlas');
    var loaded = false;
    var load = function () {
      if (loaded) return;
      loaded = true;
      fetch(src).then(function (r) { return r.json(); }).then(prepare).catch(function () {});
    };
    if (w.IntersectionObserver) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (en[0].intersectionRatio > 0 || visible) load();
        if (flying) { if (visible) flying.resume(); else flying.pause(); }
      }, { rootMargin: '600px 0px' }).observe(fig);
    } else load();

    if (motion) {
      ScrollTrigger.create({ trigger: box, start: 'top 82%', once: true, onEnter: play });
    } else wanted = true;

    if (w.ResizeObserver) new ResizeObserver(function () { size(); draw(rev.p); }).observe(box);
    setInterval(function () { if (data) { light(); draw(rev.p); } }, 60000);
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
     How we invest: each way opens once as it arrives. Only transforms follow the
     scroll; the one clip plays once and is then cleared.
     ------------------------------------------------------------------------ */

  function initWays() {
    $$('[data-way]').forEach(function (way) {
      var frame = $('.way__frame', way);
      var img = $$('.way__pic', frame);
      var parts = $$('.glyph i', way);
      var story = storyFor(way);
      gsap.set(frame, { clipPath: 'inset(50% 0% 50% 0%)' });
      gsap.set(img, { scale: 1.25 });
      gsap.set(parts, { scale: 0, transformOrigin: '50% 100%' });
      ScrollTrigger.create({
        trigger: way, start: 'top 75%', once: true,
        onEnter: function () {
          gsap.timeline()
            .to(frame, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath' })
            .to(img, { scale: 1, duration: 2.1, ease: EASE }, 0)
            .to(parts, { scale: 1, duration: 1.2, ease: 'expo.out', stagger: 0.1 }, 0.75)
            .add(function () {
              way._ready = true;
              if (story) story();
            }, 2.1);
        }
      });
      gsap.fromTo(img, { yPercent: -4 }, {
        yPercent: 4, ease: 'none',
        scrollTrigger: { trigger: way, start: 'top bottom', end: 'bottom top', scrub: true }
      });
      if (mouse && story) $('.way__fig', way).addEventListener('pointerenter', function () { if (way._ready) story(); });
    });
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
      var mist = t.closest && t.closest('.has-mist');
      if (named) { label.textContent = named.getAttribute('data-cursor'); c.className = 'cursor is-label'; }
      else if (link) c.className = 'cursor is-link';
      else c.className = mist ? 'cursor is-lens' : 'cursor';
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  function boot() {
    safe('menu', initMenu);
    safe('copy', initCopy);
    safe('spy', initSpy);
    if (!motion) {
      safe('atlas', initAtlas);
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
    safe('ways', initWays);
    safe('people', initPeople);
    safe('glyphs', initGlyphs);
    safe('strip', initStrip);
    safe('bands', initBands);
    safe('rules', initRules);
    safe('mark', initMark);
    safe('atlas', initAtlas);
    safe('details', initDetails);
    safe('pointer', initPointer);
    var wait = 0.35;
    safe('intro', function () { wait = intro(); });
    // Reveals begin once the opening has cleared, so they happen where they can be seen.
    gsap.delayedCall(wait, function () { safe('reveals', initReveals); });
    // The mist is prepared in a quiet moment after the opening, so it never costs a frame.
    var mist = function () { try { initMist(); } catch (err) { if (w.console) console.warn('[mist]', err); } };
    gsap.delayedCall(wait + 0.4, function () {
      if (w.requestIdleCallback) w.requestIdleCallback(mist, { timeout: 1200 }); else mist();
    });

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
