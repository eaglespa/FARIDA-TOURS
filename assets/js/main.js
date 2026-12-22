/* Farida Tours — main.js. Dark-first theme, hero + card slideshows,
   hardened video players, reveals, counters, mobile menu, FAQ accordion,
   language auto-detect + select, transfers widget, back-to-top,
   currency switcher with currency-aware WhatsApp messages,
   trips filter / search / sort / hash, mini transfer bar. */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  // Escape first-party label strings before they enter innerHTML below:
  // data-i-* attributes are build-generated, but getAttribute() decodes
  // entities, so a translation containing '<' must never become markup.
  var escHtml = function (v) {
    return String(v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;

  /* ---------- theme: dark by default; toggle shows the OTHER theme ---------- */
  var THEME_KEY = 'farida-theme';
  var rootEl = document.documentElement;
  function applyTheme(t) {
    rootEl.setAttribute('data-theme', t);
    $$('.theme-toggle').forEach(function (b) {
      b.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      // In dark mode the key offers Light (moon); in light mode Dark (sun).
      var icon = b.querySelector('.theme-icon');
      if (icon) icon.textContent = t === 'dark' ? '🌙' : '☀️';
      var label = b.querySelector('.theme-label');
      if (label) label.textContent = t === 'dark' ? b.dataset.lightLabel : b.dataset.darkLabel;
    });
  }
  var savedTheme = null;
  try { savedTheme = window.localStorage.getItem(THEME_KEY); } catch (e) {}
  // The page ships dark; only a saved 'light' choice overrides it.
  if (savedTheme === 'dark' || savedTheme === 'light') { applyTheme(savedTheme); }
  $$('.theme-toggle').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = rootEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { window.localStorage.setItem(THEME_KEY, next); } catch (e) {}
    });
  });

  /* ---------- language auto-detect (root index only) + language select ---------- */
  if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
    var params = new URLSearchParams(window.location.search);
    var storedLang = null;
    try { storedLang = window.localStorage.getItem('farida-lang'); } catch (e) {}
    if (!params.has('nolang') && !storedLang) {
      var nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
      var langs = ['ar', 'de', 'ru', 'fr', 'it', 'pl', 'nl', 'es', 'cs'];
      if (langs.indexOf(nav) !== -1) {
        // Remember the choice the redirect made, so the visitor is not
        // bounced again on the next visit to / — the language selector
        // on the target page is the escape hatch (it overwrites this).
        try { window.localStorage.setItem('farida-lang', nav); } catch (e) {}
        window.location.replace('/' + nav + '/');
      }
    }
  }
  var langSelect = $('#langSelect');
  if (langSelect) {
    langSelect.addEventListener('change', function () {
      var url = langSelect.value;
      var code = (url.split('/')[1] || 'en');
      try { window.localStorage.setItem('farida-lang', code); } catch (e) {}
      window.location.href = url;
    });
  }

  /* ---------- hardened video player ---------- */
  // The mp4 file is proven valid; the old loader called play() once and
  // swallowed the rejection. This one retries until the video is really
  // playing (not paused and currentTime advancing), and only hides the
  // element on a real media error.
  function setupVideo(video, opts) {
    var loaded = false, retryTimer = null, retryCount = 0;
    var MAX_RETRIES = 30; // ~60s of trying, then stop and leave the poster
    var shouldPlay = opts.shouldPlay || function () { return true; };
    // enabled may be a boolean or a function re-evaluated on every try
    // (so rotating a phone or resizing re-decides the hero video).
    function isEnabled() {
      if (typeof opts.enabled === 'function') return !!opts.enabled();
      return opts.enabled !== false;
    }
    function isPlaying() {
      return !video.paused && video.currentTime > 0 && !video.ended;
    }
    function load() {
      if (loaded) return;
      var src = video.getAttribute('data-src');
      if (!src) return;
      var s = document.createElement('source');
      s.src = src; s.type = 'video/mp4';
      video.appendChild(s);
      video.load();
      loaded = true;
    }
    function stopRetry() {
      if (retryTimer) { window.clearInterval(retryTimer); retryTimer = null; }
    }
    function scheduleRetry() {
      if (retryTimer || !isEnabled()) return;
      if (retryCount >= MAX_RETRIES) return; // give up, keep the poster
      retryTimer = window.setInterval(function () {
        retryCount++;
        if (isPlaying()) { stopRetry(); return; }
        if (retryCount >= MAX_RETRIES) { stopRetry(); return; }
        tryPlay();
      }, 2000);
    }
    function tryPlay() {
      if (!isEnabled() || reducedMotion || saveData) return;
      if (isPlaying()) { stopRetry(); return; }
      if (!shouldPlay()) return;
      load();
      if (!loaded) return;
      video.muted = true;
      video.setAttribute('autoplay', '');
      var p;
      try { p = video.play(); } catch (e) { p = null; }
      if (p && p.catch) {
        p.catch(function () { scheduleRetry(); });
        // play() may resolve without the video actually starting; the
        // interval above keeps checking isPlaying() until it does.
        scheduleRetry();
      } else if (!isPlaying()) {
        scheduleRetry();
      }
    }
    function pause() { try { video.pause(); } catch (e) {} }
    function onError() {
      // A real media error (bad file / network) — hide it. A rejected
      // play() promise is NOT an error and never hides the video.
      if (video.error) { video.style.display = 'none'; stopRetry(); }
    }
    video.addEventListener('error', onError);
    // User gestures unlock autoplay on most browsers — retry then.
    ['scroll', 'click', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, function () { if (!isPlaying()) tryPlay(); }, { passive: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tryPlay();
    });
    return { tryPlay: tryPlay, pause: pause, isPlaying: isPlaying };
  }
  function heroOnScreen() {
    var hero = $('.hero');
    if (!hero) return false;
    var r = hero.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  /* ---------- hero slideshow: video slide 0 + 7 photos ---------- */
  var heroEl = $('.hero');
  var heroSlides = $$('.hero-slide');
  var heroVideo = $('#heroVideo');
  var heroVideoCtl = null;
  var heroIdx = 0;
  if (heroVideo) {
    // Desktop only (phones get the reef poster on slide 0, no download).
    // Re-evaluated on every try, so rotating a phone re-decides it.
    heroVideoCtl = setupVideo(heroVideo, {
      enabled: function () { return window.innerWidth >= 768; },
      shouldPlay: function () { return heroIdx === 0 && !document.hidden; }
    });
  }
  var nextStop = $('#heroNextStop');
  if (heroEl && heroSlides.length > 1) {
    var dots = $$('.hero-dots button');
    var names = [];
    try { names = JSON.parse(heroEl.getAttribute('data-slide-names') || '[]'); } catch (e) { names = []; }
    var heroTimer = null, heroPaused = false, heroSwapToken = 0;
    function heroShow(n) {
      heroIdx = (n + heroSlides.length) % heroSlides.length;
      heroSlides.forEach(function (s, i) { s.classList.toggle('active', i === heroIdx); });
      dots.forEach(function (d, i) {
        d.classList.toggle('active', i === heroIdx);
        if (i === heroIdx) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
      // Rotator caption: the NEXT stop (the slide coming after this one).
      // Crossfades instead of swapping instantly (skipped for reduced
      // motion; a token keeps rapid clicks from applying out of order).
      if (nextStop && names.length) {
        var nextName = names[(heroIdx + 1) % names.length];
        if (reducedMotion || nextStop.textContent === nextName) {
          nextStop.textContent = nextName;
        } else {
          var swapToken = ++heroSwapToken;
          nextStop.classList.add('swap');
          window.setTimeout(function () {
            if (swapToken !== heroSwapToken) return;
            nextStop.textContent = nextName;
            nextStop.classList.remove('swap');
          }, 250);
        }
      }
      // The video plays only while its slide is showing.
      if (heroVideoCtl) {
        if (heroIdx === 0) heroVideoCtl.tryPlay();
        else heroVideoCtl.pause();
      }
    }
    function heroStart() {
      heroStop();
      heroTimer = window.setInterval(function () { if (!heroPaused) heroShow(heroIdx + 1); }, 6000);
    }
    function heroStop() { if (heroTimer) { window.clearInterval(heroTimer); heroTimer = null; } }
    $$('.hero-arrow').forEach(function (btn) {
      btn.addEventListener('click', function () {
        heroShow(heroIdx + (btn.classList.contains('hero-next-btn') ? 1 : -1));
        heroStart();
      });
    });
    dots.forEach(function (d, i) {
      d.addEventListener('click', function () { heroShow(i); heroStart(); });
    });
    heroEl.addEventListener('mouseenter', function () {
      heroPaused = true;
      if (heroVideoCtl) heroVideoCtl.pause();
    });
    heroEl.addEventListener('mouseleave', function () {
      heroPaused = false;
      if (heroIdx === 0 && heroVideoCtl) heroVideoCtl.tryPlay();
    });
    // Keyboard users get the same pause mouse users get on hover: the
    // slideshow (and its video) stops while focus is anywhere inside
    // the hero, and resumes when focus leaves it.
    heroEl.addEventListener('focusin', function () {
      heroPaused = true;
      if (heroVideoCtl) heroVideoCtl.pause();
    });
    heroEl.addEventListener('focusout', function () {
      heroPaused = false;
      if (heroIdx === 0 && heroVideoCtl) heroVideoCtl.tryPlay();
    });
    // Visible Pause / Play toggle (WCAG 2.2.2): a persistent control,
    // not just a hover/focus side effect.
    var heroPauseBtn = $('#heroPause');
    if (heroPauseBtn) {
      heroPauseBtn.addEventListener('click', function () {
        heroPaused = !heroPaused;
        heroPauseBtn.setAttribute('aria-pressed', heroPaused ? 'true' : 'false');
        heroPauseBtn.setAttribute('aria-label', heroPaused
          ? (heroPauseBtn.getAttribute('data-label-play') || 'Play slideshow')
          : (heroPauseBtn.getAttribute('data-label-pause') || 'Pause slideshow'));
        heroPauseBtn.textContent = heroPaused ? '▶' : '❚❚';
        if (heroPaused) { if (heroVideoCtl) heroVideoCtl.pause(); }
        else if (heroIdx === 0 && heroVideoCtl) heroVideoCtl.tryPlay();
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (heroVideoCtl) heroVideoCtl.pause(); }
      else if (heroIdx === 0 && heroVideoCtl) heroVideoCtl.tryPlay();
    });
    heroShow(0);
    heroStart();
  }

  /* ---------- site video background: whole site below the hero ---------- */
  var siteVideo = $('#siteVideo');
  if (siteVideo) {
    var siteCtl = setupVideo(siteVideo, {
      enabled: true,
      shouldPlay: function () { return !document.hidden && !heroOnScreen(); }
    });
    if ('IntersectionObserver' in window) {
      var heroEl2 = $('.hero');
      if (heroEl2) {
        var io2 = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) siteCtl.pause();
            else siteCtl.tryPlay();
          });
        }, { threshold: 0.12 });
        io2.observe(heroEl2);
      }
    }
    siteCtl.tryPlay();
  }

  /* ---------- currency switcher: dated snapshot rates, never live ----------
     Single source of truth: the rates are rendered by build.py into
     data-fx-* attributes on #currencySelect (same snapshot as the strip).
     The hardcoded values below are only a fallback if the attributes
     are missing (e.g. a hand-built page). */
  var FX = { EUR_EGP: 58.68, USD_EGP: 54.00, GBP_EGP: 70.22 };
  var _cs = document.querySelector('#currencySelect');
  if (_cs) {
    var _fx = function (key, fb) {
      var v = parseFloat(_cs.getAttribute('data-fx-' + key));
      return isFinite(v) && v > 0 ? v : fb;
    };
    FX = {
      EUR_EGP: _fx('eur', FX.EUR_EGP),
      USD_EGP: _fx('usd', FX.USD_EGP),
      GBP_EGP: _fx('gbp', FX.GBP_EGP)
    };
  }
  var CUR_SYM = { EUR: '€', GBP: '£', USD: '$', EGP: 'E£ ' };
  function fmtNum(n) { return Math.round(n).toLocaleString('en-US'); }
  function convert(eur) {
    var cur = window.__faridaCurrency || 'EUR';
    if (cur === 'EUR') return eur;
    if (cur === 'GBP') return eur * FX.EUR_EGP / FX.GBP_EGP;
    if (cur === 'USD') return eur * FX.EUR_EGP / FX.USD_EGP;
    return eur * FX.EUR_EGP;
  }
  function money(eur) {
    var cur = window.__faridaCurrency || 'EUR';
    return CUR_SYM[cur] + fmtNum(convert(eur));
  }
  function moneyAlt(eur) {
    var cur = window.__faridaCurrency || 'EUR';
    if (cur === 'EUR') return '≈ E£ ' + fmtNum(eur * FX.EUR_EGP);
    if (cur === 'EGP') return '≈ €' + eur;
    return '≈ €' + eur + ' · E£ ' + fmtNum(eur * FX.EUR_EGP);
  }
  // Rebuild every "Book on WhatsApp" link in the currently selected
  // currency, so the message price always matches the card price.
  function refreshWaLinks() {
    $$('.wa-book').forEach(function (a) {
      var trip = a.getAttribute('data-wa-trip');
      var eur = parseFloat(a.getAttribute('data-wa-eur'));
      var unit = a.getAttribute('data-wa-unit') || '';
      if (!trip || isNaN(eur)) return;
      var wa = '201031771084';
      var m = (a.getAttribute('href') || '').match(/wa\.me\/(\d+)/);
      if (m) wa = m[1];
      var cur = window.__faridaCurrency || 'EUR';
      // Price is client-side on a static site: mark it for staff
      // verification on WhatsApp, never a confirmed quote.
      var msg = 'Hello Farida Tours!\nI would like to book:\nTrip: ' + trip +
        '\nPrice from: ' + cur + ' ' + fmtNum(convert(eur)) + ' ' + unit +
        ' (to be confirmed by Farida Tours)';
      a.setAttribute('href', 'https://wa.me/' + wa + '?text=' + encodeURIComponent(msg));
    });
  }
  function applyCurrency(cur) {
    window.__faridaCurrency = cur;
    $$('.price-amount[data-eur]').forEach(function (el) {
      el.textContent = money(parseFloat(el.getAttribute('data-eur')));
    });
    $$('.egp[data-eur]').forEach(function (el) {
      el.textContent = moneyAlt(parseFloat(el.getAttribute('data-eur')));
    });
    $$('.price-cell[data-eur]').forEach(function (el) {
      var v = parseFloat(el.getAttribute('data-eur'));
      el.textContent = money(v) + (el.getAttribute('data-est') ? ' *' : '');
    });
    $$('.tbl-cur').forEach(function (el) { el.textContent = CUR_SYM[cur].trim(); });
    refreshWaLinks();
  }
  var currencySelect = $('#currencySelect');
  if (currencySelect) {
    var savedCur = 'EUR';
    try { savedCur = window.localStorage.getItem('farida-currency') || 'EUR'; } catch (e) {}
    if (!CUR_SYM[savedCur]) savedCur = 'EUR';
    currencySelect.value = savedCur;
    applyCurrency(savedCur);
    currencySelect.addEventListener('change', function () {
      var cur = currencySelect.value;
      try { window.localStorage.setItem('farida-currency', cur); } catch (e) {}
      applyCurrency(cur);
      var calcForm = $('#transferCalc');
      if (calcForm) calcForm.dispatchEvent(new Event('change'));
    });
  } else {
    applyCurrency('EUR');
  }
  // Last line of defence: rebuild the link at click time too.
  $$('.wa-book').forEach(function (a) {
    a.addEventListener('click', function () { refreshWaLinks(); });
  });

  /* ---------- trip card slideshows (rewritten) ---------- */
  // Every dot carries its exact slide in data-slide; clicks are delegated
  // on the slideshow box, so a dot can never set the wrong slide and the
  // dots always track the photo shown. Auto-advance updates the dots too.
  $$('.card-slideshow').forEach(function (box) {
    var imgs = $$('img', box);
    if (imgs.length <= 1) return;
    var dots = $$('.cs-dots button', box);
    var i = 0, t = null, isPaused = false, visible = true, lastManual = 0;
    function show(n) {
      i = (n + imgs.length) % imgs.length;
      box.setAttribute('data-slide', String(i));
      imgs.forEach(function (im, k) { im.classList.toggle('active', k === i); });
      dots.forEach(function (d, k) {
        d.classList.toggle('active', k === i);
        if (k === i) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
    }
    // Auto-advance never fires within 1.5s of a manual click, so a tick
    // landing right on a tap cannot fight the user's choice.
    function start() { stop(); t = window.setInterval(function () { if (!isPaused && visible && Date.now() - lastManual >= 1500) show(i + 1); }, 5000); }
    function stop() { if (t) { window.clearInterval(t); t = null; } }
    box.addEventListener('click', function (ev) {
      var dot = ev.target.closest ? ev.target.closest('[data-slide]') : null;
      if (dot && dot.closest('.cs-dots')) {
        stop();
        lastManual = Date.now();
        show(parseInt(dot.getAttribute('data-slide'), 10));
        start();
        return;
      }
      var btn = ev.target.closest ? ev.target.closest('.cs-btn') : null;
      if (btn) {
        stop();
        lastManual = Date.now();
        show(i + (btn.classList.contains('cs-next') ? 1 : -1));
        start();
      }
    });
    box.addEventListener('mouseenter', function () { isPaused = true; });
    box.addEventListener('mouseleave', function () { isPaused = false; });
    box.addEventListener('focusin', function () { isPaused = true; });
    box.addEventListener('focusout', function () { isPaused = false; });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { visible = en.isIntersecting; });
      }, { threshold: 0.05 });
      io.observe(box);
    }
    show(0);
    start();
  });

  /* ---------- scroll reveals (progressive: .reveal is only hidden
     under html.js, so with no JS — or no observer — everything is
     simply visible). Cards inside a grid rise in staggered, so a row
     doesn't pop in all at once. ---------- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('visible');
          io.unobserve(en.target);
          // Once the reveal has played, drop the stagger delay: an
          // inline delay would otherwise also slow later hover
          // transitions on the same element (e.g. the trip-card lift).
          var d = parseInt(en.target.style.transitionDelay, 10) || 0;
          window.setTimeout(function () { en.target.style.transitionDelay = ''; }, 600 + d + 50);
        }
      });
    }, { threshold: 0.12 });
    $$('.reveal').forEach(function (el) {
      var parent = el.parentNode;
      if (parent) {
        var sibs = Array.prototype.filter.call(parent.children, function (c) {
          return c.classList && c.classList.contains('reveal');
        });
        var idx = sibs.indexOf(el);
        if (sibs.length > 1 && idx > 0) el.style.transitionDelay = Math.min(idx * 70, 280) + 'ms';
      }
      io.observe(el);
    });
  } else {
    $$('.reveal').forEach(function (el) { el.classList.add('visible'); });
  }

  /* ---------- stats: final values are in the HTML; gentle fade-in only ----------
     The numbers never count up from 0 — they are rendered with their final
     value and only fade in when scrolled into view. The hidden state is
     applied by JS only, so with no JS (or reduced motion) the numbers are
     simply visible. A 2.5s safety net reveals them even if the observer
     never fires. */
  var counters = $$('.stat .num');
  function revealStat(el) {
    if (el.getAttribute('data-done')) return;
    el.setAttribute('data-done', '1');
    el.style.opacity = '';
    el.style.transform = '';
    el.classList.add('stat-in');
  }
  if (counters.length) {
    if (!reducedMotion) {
      counters.forEach(function (el) {
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
      });
    }
    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { cio.unobserve(en.target); revealStat(en.target); }
        });
      }, { threshold: 0.15 });
      counters.forEach(function (el) { cio.observe(el); });
    } else {
      counters.forEach(revealStat);
    }
    window.setTimeout(function () {
      counters.forEach(revealStat);
    }, 2500);
  }

  /* ---------- mobile menu ---------- */
  var menuBtn = $('.menu-toggle'), nav = $('#mainNav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('a', nav).forEach(function (a) {
      a.addEventListener('click', function () {
        nav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
    // Escape closes the menu and returns focus to the toggle button.
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.focus();
      }
    });
  }

  /* ---------- footer credit card: the studio name is a real button ----------
     Click/Enter/Space toggles the phone-numbers card and updates
     aria-expanded (hover/focus reveal still works via CSS). */
  var creditBtn = $('.credit-name');
  if (creditBtn) {
    creditBtn.addEventListener('click', function () {
      var open = creditBtn.getAttribute('aria-expanded') === 'true';
      creditBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
      var wrap = creditBtn.closest('.credit');
      if (wrap) wrap.classList.toggle('open', !open);
    });
  }

  /* ---------- FAQ accordion ---------- */
  $$('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var ans = document.getElementById(btn.getAttribute('aria-controls'));
      if (!ans) return;
      var isOpen = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
      ans.hidden = isOpen;
    });
  });

  /* ---------- trips filter / search / sort / hash ---------- */
  var filterBtns = $$('.filters button');
  var tripCards = $$('.trip-card[data-category]');
  var tripCardsOrig = tripCards.slice(); // server order, for 'Recommended'
  var searchEl = $('#tripSearch'), sortEl = $('#tripSort'), countEl = $('#tripCount');
  function applyTripsView() {
    if (!tripCards.length) return;
    var active = $('.filters button.active');
    var cat = active ? active.getAttribute('data-filter') : 'all';
    var q = searchEl ? searchEl.value.trim().toLowerCase() : '';
    var sort = sortEl ? sortEl.value : 'rec';
    var shown = 0;
    tripCards.forEach(function (c) {
      var okCat = cat === 'all' || (cat === 'offers' ? c.getAttribute('data-offer') === '1' : c.getAttribute('data-category') === cat);
      var name = (c.querySelector('h2') || c.querySelector('h3') || { textContent: '' }).textContent.toLowerCase();
      var okQ = !q || name.indexOf(q) !== -1;
      var show = okCat && okQ;
      c.classList.toggle('hidden', !show);
      if (show) shown++;
    });
    // Sort by data-price (cheapest / most expensive first); 'rec' puts
    // the cards back in their original server order (the old code left
    // them in whatever order the last sort had put them in).
    var grid = $('.trips-grid');
    if (grid) {
      var visible = tripCards.filter(function (c) { return !c.classList.contains('hidden'); });
      var hidden = tripCards.filter(function (c) { return c.classList.contains('hidden'); });
      if (sort !== 'rec') {
        visible.sort(function (a, b) {
          var pa = parseFloat(a.getAttribute('data-price')) || 0;
          var pb = parseFloat(b.getAttribute('data-price')) || 0;
          return sort === 'low' ? pa - pb : pb - pa;
        });
        visible.concat(hidden).forEach(function (c) { grid.appendChild(c); });
      } else {
        tripCardsOrig.forEach(function (c) { grid.appendChild(c); });
      }
    }
    if (countEl) {
      var fmt = countEl.getAttribute('data-format') || '{n} trips';
      countEl.textContent = fmt.replace('{n}', String(shown));
    }
    var noRes = $('#tripNoResults');
    if (noRes) noRes.hidden = shown !== 0;
  }
  if (filterBtns.length && tripCards.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        applyTripsView();
        try {
          history.replaceState(null, '', '#' + btn.getAttribute('data-filter'));
        } catch (e) {}
      });
    });
    if (searchEl) searchEl.addEventListener('input', applyTripsView);
    if (sortEl) sortEl.addEventListener('change', applyTripsView);
    // A URL hash like /trips/#cairo pre-selects that category
    // (destination tiles and guide "See trips" buttons link here).
    var hash = (window.location.hash || '').replace('#', '');
    var catIds = filterBtns.map(function (b) { return b.getAttribute('data-filter'); });
    if (hash && catIds.indexOf(hash) !== -1) {
      filterBtns.forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-filter') === hash);
      });
    }
    applyTripsView();
  }

  /* ---------- transfer price calculator (#transferCalc) ---------- */
  var calc = $('#transferCalc');
  if (calc) {
    var routesEl = document.getElementById('transferRoutes');
    var routes = [];
    try { routes = JSON.parse(routesEl ? routesEl.textContent : '[]'); } catch (e) { routes = []; }
    var fromEl = $('#tc-from'), toEl = $('#tc-to');
    if (fromEl) fromEl.value = 'Hurghada Airport';
    if (toEl) toEl.value = 'Hurghada Hotels';
    function oneWayPrice(dep, dest, vehicle) {
      var r;
      for (var i = 0; i < routes.length; i++) {
        r = routes[i];
        if (r.from === dep && r.to === dest)
          return { price: r[vehicle], estimated: !!r.estimated };
      }
      for (var j = 0; j < routes.length; j++) {
        r = routes[j];
        if (r.from === dest && r.to === dep)
          return { price: r[vehicle], estimated: !!r.estimated };
      }
      return null;
    }
    function vehicle() {
      var v = calc.querySelector('input[name="vehicle"]:checked');
      return v ? v.value : 'sedan';
    }
    // ROMERO 2026-12-14 vehicle rules: Sedan 1-3, Hiace 1-8, Coaster 1-15.
    var VEH_CAP = { sedan: 3, hiace: 8, coaster: 15 };
    var passEl = $('#tc-passengers');
    function passengerCount() {
      var n = parseInt(passEl ? passEl.value : '2', 10);
      return isNaN(n) || n < 1 ? 1 : n;
    }
    function smallestVehicle(n) {
      return n <= 3 ? 'sedan' : (n <= 8 ? 'hiace' : 'coaster');
    }
    // Auto-select smallest fitting vehicle when passengers change;
    // vehicles too small for the group are disabled (larger upgrade
    // remains selectable). >15: no fixed vehicle, WhatsApp arrange.
    function syncVehicle(forceSmallest) {
      var n = passengerCount();
      $$('input[name="vehicle"]', calc).forEach(function (input) {
        var tooSmall = n > (VEH_CAP[input.value] || 15);
        input.disabled = tooSmall;
        if (input.parentElement) input.parentElement.classList.toggle('veh-disabled', tooSmall);
      });
      var want = smallestVehicle(n);
      if (forceSmallest || n > (VEH_CAP[vehicle()] || 15)) {
        var target = calc.querySelector('input[name="vehicle"][value="' + want + '"]');
        if (target) target.checked = true;
      }
    }
    function tripType() {
      var t = calc.querySelector('input[name="tripType"]:checked');
      return t ? t.value : 'oneway';
    }
    function vehicleLabel() {
      var v = calc.querySelector('input[name="vehicle"]:checked');
      if (!v) return vehicle();
      var n = v.parentElement.querySelector('.veh-name');
      return n ? n.textContent.trim() : v.parentElement.textContent.trim();
    }
    // Live price on every vehicle pill, for the current route (preview
    // design: the pill shows what that vehicle costs on this route).
    function updateVehiclePrices() {
      var dep = fromEl.value, dest = toEl.value;
      $$('.veh-price[data-veh]').forEach(function (el) {
        var f = (dep === dest) ? null : oneWayPrice(dep, dest, el.getAttribute('data-veh'));
        el.textContent = f ? money(f.price) : '—';
      });
    }
    var resultEl = $('#tcResult');
    // Gold flash on the price box, only when the price was recomputed
    // because the user changed something (route / vehicle / trip type /
    // currency) — typing in a date field must not flash it.
    var flashNext = false;
    function flashPrice() {
      if (!flashNext) return;
      flashNext = false;
      var box = resultEl.querySelector('.calc-price');
      if (box && !reducedMotion) {
        box.classList.remove('flash');
        void box.offsetWidth;
        box.classList.add('flash');
      }
    }
    function updatePrice() {
      if (!fromEl || !toEl || !resultEl) return;
      syncVehicle(false);
      var dep = fromEl.value, dest = toEl.value;
      updateVehiclePrices();
      var label = calc.getAttribute('data-i-price') || 'Your price';
      var oneWayL = calc.getAttribute('data-i-oneway') || 'One way';
      var roundL = calc.getAttribute('data-i-roundtrip') || 'Round trip';
      var perVeh = calc.getAttribute('data-i-pervehicle') || 'per vehicle';
      var typeLabel = tripType() === 'roundtrip' ? roundL : oneWayL;
      if (dep === dest) {
        resultEl.innerHTML = '<div class="calc-price"><div><div class="calc-price-label">' + escHtml(label) +
          '</div><div class="calc-price-amount">—</div></div>' +
          '<div class="calc-price-detail">Choose two different places.</div></div>';
        flashPrice();
        return;
      }
      if (passengerCount() > 15) {
        resultEl.innerHTML = '<div class="calc-price"><div><div class="calc-price-label">' + escHtml(label) +
          '</div><div class="calc-price-amount">—</div></div>' +
          '<div class="calc-price-detail">' +
          escHtml(calc.getAttribute('data-i-toomany') || 'For more than 15 passengers, message us on WhatsApp.') +
          '</div></div>';
        flashPrice();
        return;
      }
      var found = oneWayPrice(dep, dest, vehicle());
      if (found === null || found === undefined) {
        resultEl.innerHTML = '<div class="calc-price"><div><div class="calc-price-label">' + escHtml(label) +
          '</div><div class="calc-price-amount">—</div></div>' +
          '<div class="calc-price-detail">No fixed price for this route yet — send it on WhatsApp and we will confirm the price.</div></div>';
        flashPrice();
        return;
      }
      var oneWay = found.price;
      var total = tripType() === 'roundtrip' ? Math.round(oneWay * 2 * 0.9 * 100) / 100 : oneWay;
      var estNote = found.estimated
        ? '<p class="calc-note">Estimated price — confirmed on WhatsApp before booking.</p>' : '';
      resultEl.innerHTML = '<div class="calc-price"><div><div class="calc-price-label">' + escHtml(label) +
        '</div><div class="calc-price-amount">' + money(total) + (found.estimated ? ' *' : '') + '</div></div>' +
        '<div class="calc-price-detail">' + moneyAlt(total) + ' | ' + escHtml(perVeh) + ' · ' + escHtml(typeLabel) + '</div></div>' + estNote +
        (tripType() === 'roundtrip'
          ? '<p class="calc-note">One-way ' + money(oneWay) + ' × 2 − 10% = ' + money(total) + '</p>' : '');
      flashPrice();
    }
    calc.addEventListener('change', function (ev) {
      flashNext = true;
      if (ev.target && ev.target.id === 'tc-passengers') syncVehicle(true);
      updatePrice();
    });
    calc.addEventListener('input', function (ev) {
      if (ev.target && ev.target.id === 'tc-passengers') syncVehicle(true);
      updatePrice();
    });
    updatePrice();
    // Swap From / To.
    var tcSwap = $('#tcSwap');
    if (tcSwap && fromEl && toEl) {
      tcSwap.addEventListener('click', function () {
        var v = fromEl.value;
        fromEl.value = toEl.value;
        toEl.value = v;
        updatePrice();
      });
    }
    calc.addEventListener('submit', function (ev) {
      ev.preventDefault();
      // Native validation first (required date/name/passengers/bags):
      // preventDefault() above bypasses it, so check explicitly.
      if (typeof calc.reportValidity === 'function' && !calc.reportValidity()) return;
      var wa = (calc.getAttribute('data-whatsapp') || '').replace(/\D/g, '');
      var get = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var dep = fromEl ? fromEl.value : '', dest = toEl ? toEl.value : '';
      // Same place both ways is not a route — say so in the price box
      // (aria-live) instead of opening WhatsApp with a nonsense booking.
      if (dep === dest) {
        var sameMsg = calc.getAttribute('data-i-same') || 'Choose two different places.';
        resultEl.innerHTML = '<div class="calc-price"><div><div class="calc-price-label">' +
          escHtml(calc.getAttribute('data-i-price') || 'Your price') +
          '</div><div class="calc-price-amount">—</div></div>' +
          '<div class="calc-price-detail">' + escHtml(sameMsg) + '</div></div>';
        return;
      }
      // A date in the past is not bookable.
      var dateVal = get('tc-date');
      if (dateVal) {
        var today = new Date();
        var todayStr = today.getFullYear() + '-' +
          String(today.getMonth() + 1).padStart(2, '0') + '-' +
          String(today.getDate()).padStart(2, '0');
        if (dateVal < todayStr) {
          var pastMsg = calc.getAttribute('data-i-pastdate') || 'Please choose a date in the future.';
          resultEl.innerHTML = '<div class="calc-price"><div><div class="calc-price-label">' +
            escHtml(calc.getAttribute('data-i-price') || 'Your price') +
            '</div><div class="calc-price-amount">—</div></div>' +
            '<div class="calc-price-detail">' + escHtml(pastMsg) + '</div></div>';
          return;
        }
      }
      syncVehicle(true);
      var tooMany = passengerCount() > 15;
      var found = tooMany ? null : oneWayPrice(dep, dest, vehicle());
      // Clamp quantities sent to WhatsApp to the form ranges
      // (passengers 1-15, bags 0-15); raw typed values must not pass.
      var paxClamped = Math.min(15, passengerCount());
      var bagsRaw = parseInt(get('tc-bags'), 10);
      var bagsClamped = isNaN(bagsRaw) ? 0 : Math.min(15, Math.max(0, bagsRaw));
      // Price is client-side: always staff-verified on WhatsApp.
      var total = found === null ? 'to confirm on WhatsApp'
        : money(tripType() === 'roundtrip' ? Math.round(found.price * 2 * 0.9 * 100) / 100 : found.price)
          + (found.estimated ? ' (estimated — to confirm on WhatsApp)'
                             : ' (to be confirmed by Farida Tours)');
      var lines = [
        'Hello Farida Tours!',
        'I would like to book a transfer:',
        'Route: ' + dep + ' → ' + dest,
        'Trip type: ' + (tripType() === 'roundtrip' ? 'Round trip' : 'One way'),
        'Date: ' + get('tc-date'),
        'Time: ' + (get('tc-time') || '-'),
        'Passengers: ' + paxClamped,
        'Bags: ' + bagsClamped,
        'Vehicle: ' + (tooMany ? 'More than 15 passengers — to arrange on WhatsApp' : vehicleLabel()),
        'Price: ' + total,
        'Flight number: ' + (get('tc-flight') || '-'),
        'Hotel: ' + (get('tc-hotel') || '-'),
        'Name: ' + get('tc-name')
      ];
      window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    });
  }

  /* ---------- mini transfer bar under the hero ---------- */
  var qt = $('#quickTransfer');
  if (qt) {
    var qtFrom = $('#qt-from'), qtTo = $('#qt-to'), qtDate = $('#qt-date'),
        qtPass = $('#qt-passengers'), qtPrice = $('#qtPrice');
    function qtRoutes() {
      var el = document.getElementById('transferRoutes');
      try { return el ? JSON.parse(el.textContent) : []; } catch (e) { return []; }
    }
    function qtUpdate() {
      if (!qtFrom || !qtTo || !qtPrice) return;
      var price = null;
      var rs = qtRoutes();
      var n = parseInt(qtPass ? qtPass.value : '2', 10);
      if (isNaN(n) || n < 1) n = 1;
      var veh = n <= 3 ? 'sedan' : (n <= 8 ? 'hiace' : 'coaster');
      if (n > 15) { qtPrice.textContent = '—'; return; }
      for (var i = 0; i < rs.length; i++) {
        var r = rs[i];
        if (r.from === qtFrom.value && r.to === qtTo.value) { price = r[veh]; break; }
      }
      if (price === null) {
        for (var j = 0; j < rs.length; j++) {
          var r2 = rs[j];
          if (r2.from === qtTo.value && r2.to === qtFrom.value) { price = r2[veh]; break; }
        }
      }
      qtPrice.textContent = price === null ? '—' : money(price);
    }
    if (qtFrom) qtFrom.addEventListener('change', qtUpdate);
    if (qtTo) qtTo.addEventListener('change', qtUpdate);
    if (qtPass) { qtPass.addEventListener('change', qtUpdate); qtPass.addEventListener('input', qtUpdate); }
    var qtSwap = $('#qtSwap');
    if (qtSwap && qtFrom && qtTo) {
      qtSwap.addEventListener('click', function () {
        var v = qtFrom.value;
        qtFrom.value = qtTo.value;
        qtTo.value = v;
        qtUpdate();
      });
    }
    qt.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var tcFrom = $('#tc-from'), tcTo = $('#tc-to'),
          tcDate = $('#tc-date'), tcPass = $('#tc-passengers');
      if (tcFrom && qtFrom) tcFrom.value = qtFrom.value;
      if (tcTo && qtTo) tcTo.value = qtTo.value;
      if (tcDate && qtDate && qtDate.value) tcDate.value = qtDate.value;
      if (tcPass && qtPass) tcPass.value = qtPass.value;
      if (calc) calc.dispatchEvent(new Event('change'));
      var target = document.getElementById('transfer-calculator');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
    qtUpdate();
  }

  /* ---------- popular-route buttons next to the calculator ---------- */
  $$('.route-price').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var from = btn.getAttribute('data-from'), to = btn.getAttribute('data-to');
      var tcFrom = $('#tc-from'), tcTo = $('#tc-to');
      if (tcFrom && from) tcFrom.value = from;
      if (tcTo && to) tcTo.value = to;
      if (calc) calc.dispatchEvent(new Event('change'));
      var form = $('#transferCalc');
      if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  /* ---------- transfer price table: searchable / filterable ---------- */
  var priceSearch = $('#priceSearch');
  var priceTable = $('#priceTable');
  if (priceSearch && priceTable) {
    var rows = $$('tbody tr', priceTable);
    var countEl2 = $('#priceCount');
    function applyFilter() {
      var q = priceSearch.value.trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (tr) {
        var hit = !q || tr.textContent.toLowerCase().indexOf(q) !== -1;
        tr.style.display = hit ? '' : 'none';
        if (hit) shown++;
      });
      if (countEl2) countEl2.textContent = shown + ' of ' + rows.length + ' routes';
    }
    priceSearch.addEventListener('input', applyFilter);
    applyFilter();
  }

  /* ---------- back to top ---------- */
  var btt = $('#backToTop');
  if (btt) {
    var bttHideTimer = null;
    var bttLastY = window.scrollY || 0;
    /* On phones the button must never sit over text while the user
       reads: it appears only while the user scrolls UP (past 600px),
       hides the moment they scroll down, and hides again 1.5s after
       scrolling stops. Desktop behaviour is unchanged. */
    var bttNarrow = function () {
      return window.matchMedia ? window.matchMedia('(max-width: 600px)').matches : false;
    };
    var bttUpdate = function () {
      var y = window.scrollY || 0;
      if (!bttNarrow()) {
        btt.classList.toggle('show', y > 600);
        bttLastY = y;
        return;
      }
      if (y > 600 && y < bttLastY) {
        btt.classList.add('show');
        if (bttHideTimer) window.clearTimeout(bttHideTimer);
        bttHideTimer = window.setTimeout(function () { btt.classList.remove('show'); }, 1500);
      } else {
        if (bttHideTimer) window.clearTimeout(bttHideTimer);
        btt.classList.remove('show');
      }
      bttLastY = y;
    };
    window.addEventListener('scroll', bttUpdate, { passive: true });
    bttUpdate();
    btt.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  /* ---------- thin gold scroll-progress bar at the very top ---------- */
  var progress = $('#scrollProgress');
  if (progress) {
    var ticking = false;
    function updateProgress() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, (window.scrollY || 0) / max)) : 0;
      progress.style.transform = 'scaleX(' + p + ')';
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(updateProgress); }
    }, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  /* ---------- floating WhatsApp button: opens the concierge ----------
     It is a real <a href="https://wa.me/…"> so that without JS it still
     goes to WhatsApp; with JS the click is intercepted and opens the
     concierge instead (same as before). */
  var waFab = $('#waFab');
  if (waFab) {
    waFab.addEventListener('click', function (ev) {
      ev.preventDefault();
      var fab = $('.farida-fab');
      if (fab) fab.click();
      var trip = waFab.getAttribute('data-trip');
      if (trip) {
        setTimeout(function () {
          var inst = window.FaridaConcierge && window.FaridaConcierge.getInstance
            ? window.FaridaConcierge.getInstance() : null;
          if (inst && inst.handleUserText) inst.handleUserText('I want to book ' + trip);
        }, 400);
      }
    });
    /* On phones the floating WhatsApp pill must never sit over prices
       or buttons while the user reads: same scroll-up-only behaviour
       as back-to-top — it appears only while the user scrolls UP
       (past 300px), hides the moment they scroll down, and hides
       again 1.5s after scrolling stops. Desktop behaviour unchanged. */
    var waNarrow = function () {
      return window.matchMedia ? window.matchMedia('(max-width: 600px)').matches : false;
    };
    var waHideTimer = null;
    var waLastY = window.scrollY || 0;
    var waUpdate = function () {
      var y = window.scrollY || 0;
      if (!waNarrow()) {
        waFab.classList.add('show');
        waLastY = y;
        return;
      }
      if (y > 300 && y < waLastY) {
        waFab.classList.add('show');
        if (waHideTimer) window.clearTimeout(waHideTimer);
        waHideTimer = window.setTimeout(function () { waFab.classList.remove('show'); }, 1500);
      } else {
        if (waHideTimer) window.clearTimeout(waHideTimer);
        waFab.classList.remove('show');
      }
      waLastY = y;
    };
    window.addEventListener('scroll', waUpdate, { passive: true });
    waUpdate();
  }
  $$('[data-open-concierge]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var fab = $('.farida-fab');
      if (fab) fab.click();
    });
  });
})();

/* Transfer van video: pause for reduced-motion / save-data, play only on screen */
(function(){
  var v=document.querySelector('.transfer-video'); if(!v) return;
  /* Video ships as base64 text (GitHub text push); decode to a blob URL.
     Poster photo shows until ready / if fetch fails. */
  (function(){
    if((window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)||(navigator.connection&&navigator.connection.saveData)) return;
    var canWebm=v.canPlayType&&v.canPlayType('video/webm');
    var src=canWebm?v.getAttribute('data-video-webm'):v.getAttribute('data-video-mp4');
    if(!src||!window.fetch||!window.atob) return;
    fetch(src).then(function(r){return r.text();}).then(function(t){
      var bin=atob(t.replace(/\s/g,''));var bytes=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      v.src=URL.createObjectURL(new Blob([bytes],{type:canWebm?'video/webm':'video/mp4'}));
      if(!reduced&&!saveData){var p=v.play();if(p&&p.catch)p.catch(function(){});}
    }).catch(function(){});
  })();
  var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData=navigator.connection&&navigator.connection.saveData;
  if(reduced||saveData){v.removeAttribute('autoplay');v.pause();return;}
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){es.forEach(function(e){
      if(e.isIntersecting&&!document.hidden){var p=v.play();if(p&&p.catch)p.catch(function(){});}
      else v.pause();
    });},{threshold:.15}).observe(v);
  }
})();

/* Balloon photos ship as base64 text (GitHub text push); decode to data URL.
   CSP allows img-src data: and connect-src 'self'. */
(function(){
  document.querySelectorAll('img[data-b64-photo]').forEach(function(img){
    fetch(img.getAttribute('data-b64-photo')).then(function(r){return r.text();})
      .then(function(t){ img.src='data:image/jpeg;base64,'+t.replace(/\s/g,''); })
      .catch(function(){});
  });
})();
