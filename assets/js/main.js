/* Farida Tours — main.js. Theme, hero + card slideshows, reveals, counters,
   mobile menu, FAQ accordion, language auto-detect, transfers widget,
   back-to-top, hero video loader, rotating trip names, trips filter. */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- theme: sun/moon key, saved in localStorage ---------- */
  var THEME_KEY = 'farida-theme';
  var rootEl = document.documentElement;
  function applyTheme(t) {
    rootEl.setAttribute('data-theme', t);
    $$('.theme-toggle').forEach(function (b) {
      b.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      var icon = b.querySelector('.theme-icon');
      if (icon) icon.textContent = t === 'dark' ? '☀️' : '🌙';
      var label = b.querySelector('.theme-label');
      if (label) label.textContent = t === 'dark' ? b.dataset.darkLabel : b.dataset.lightLabel;
    });
  }
  var savedTheme = null;
  try { savedTheme = window.localStorage.getItem(THEME_KEY); } catch (e) {}
  if (savedTheme === 'dark' || savedTheme === 'light') { applyTheme(savedTheme); }
  else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) { applyTheme('dark'); }
  $$('.theme-toggle').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = rootEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { window.localStorage.setItem(THEME_KEY, next); } catch (e) {}
    });
  });

  /* ---------- language auto-detect (root index only) ---------- */
  // Redirects only when: on the English root (/), no stored preference,
  // browser language matches a non-EN site language, and no ?nolang.
  if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
    var params = new URLSearchParams(window.location.search);
    var storedLang = null;
    try { storedLang = window.localStorage.getItem('farida-lang'); } catch (e) {}
    if (!params.has('nolang') && !storedLang) {
      var nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
      var langs = ['ar', 'de', 'ru', 'fr', 'it', 'pl', 'nl', 'es', 'cs'];
      if (langs.indexOf(nav) !== -1) { window.location.replace('/' + nav + '/'); }
    }
  }
  // Remember an explicit language choice (clicking a switcher link).
  $$('.lang-switch a').forEach(function (a) {
    a.addEventListener('click', function () {
      try { window.localStorage.setItem('farida-lang', a.getAttribute('hreflang') || 'en'); } catch (e) {}
    });
  });

  /* ---------- hero video: desktop + motion OK only ---------- */
  var heroVideo = $('#heroVideo');
  if (heroVideo) {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (window.innerWidth >= 768 && !reduced) {
      var src = heroVideo.getAttribute('data-src');
      if (src) {
        var source = document.createElement('source');
        source.src = src; source.type = 'video/mp4';
        heroVideo.appendChild(source);
        heroVideo.load();
        var p = heroVideo.play();
        if (p && p.catch) p.catch(function () { /* autoplay blocked: poster still shows */ });
      }
    }
    // Pause the video while the visitor hovers the hero (like the slideshow).
    var hero = $('.hero');
    if (hero) {
      hero.addEventListener('mouseenter', function () { try { heroVideo.pause(); } catch (e) {} });
      hero.addEventListener('mouseleave', function () {
        if (heroVideo.querySelector('source')) { var pr = heroVideo.play(); if (pr && pr.catch) pr.catch(function () {}); }
      });
    }
  }

  /* ---------- hero slideshow: 6s/slide, dots + arrows, pause on hover ---------- */
  var heroEl = $('.hero');
  var slides = $$('.hero-slide');
  var rotator = $('#heroRotatorName');
  if (heroEl && slides.length > 1) {
    var idx = 0, timer = null, paused = false;
    var dots = $$('.hero-dots button');
    var names = [];
    try { names = JSON.parse(heroEl.getAttribute('data-trip-names') || '[]'); } catch (e) { names = []; }
    function show(n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('active', i === idx); });
      dots.forEach(function (d, i) { d.classList.toggle('active', i === idx); });
      if (rotator && names.length) rotator.textContent = names[idx % names.length];
    }
    function start() { stop(); timer = window.setInterval(function () { if (!paused) show(idx + 1); }, 6000); }
    function stop() { if (timer) { window.clearInterval(timer); timer = null; } }
    $$('.hero-nav').forEach(function (btn) {
      btn.addEventListener('click', function () {
        show(idx + (btn.classList.contains('hero-next') ? 1 : -1)); start();
      });
    });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { show(i); start(); }); });
    heroEl.addEventListener('mouseenter', function () { paused = true; });
    heroEl.addEventListener('mouseleave', function () { paused = false; });
    document.addEventListener('visibilitychange', function () { paused = document.hidden; });
    show(0); start();
  } else if (rotator && slides.length === 1) {
    try { var n1 = JSON.parse(heroEl.getAttribute('data-trip-names') || '[]'); if (n1.length) rotator.textContent = n1[0]; } catch (e) {}
  }

  /* ---------- trip card slideshows: auto-play, arrows, dots, pause on hover ---------- */
  $$('.card-slideshow').forEach(function (box) {
    var imgs = $$('img', box);
    if (imgs.length <= 1) return;
    var i = 0, t = null, isPaused = false;
    var dotWrap = $('.cs-dots', box);
    var dots = dotWrap ? $$('button', dotWrap) : [];
    function show(n) {
      i = (n + imgs.length) % imgs.length;
      imgs.forEach(function (im, k) { im.classList.toggle('active', k === i); });
      dots.forEach(function (d, k) { d.classList.toggle('active', k === i); });
    }
    function start() { stop(); t = window.setInterval(function () { if (!isPaused) show(i + 1); }, 5000); }
    function stop() { if (t) { window.clearInterval(t); t = null; } }
    $$('.cs-btn', box).forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        show(i + (btn.classList.contains('cs-next') ? 1 : -1)); start();
      });
    });
    dots.forEach(function (d, k) { d.addEventListener('click', function () { show(k); start(); }); });
    box.addEventListener('mouseenter', function () { isPaused = true; });
    box.addEventListener('mouseleave', function () { isPaused = false; });
    show(0); start();
  });

  /* ---------- scroll reveals ---------- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    $$('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    $$('.reveal').forEach(function (el) { el.classList.add('visible'); });
  }

  /* ---------- animated counters ---------- */
  var counters = $$('[data-count]');
  function runCounter(el) {
    if (el.getAttribute('data-done')) return;
    el.setAttribute('data-done', '1');
    var target = parseInt(el.getAttribute('data-count'), 10) || 0;
    var start = null, dur = 1100;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 2);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) window.requestAnimationFrame(step);
      else el.textContent = String(target);
    }
    window.requestAnimationFrame(step);
  }
  if (counters.length) {
    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { cio.unobserve(en.target); runCounter(en.target); }
        });
      }, { threshold: 0.15 });
      counters.forEach(function (el) { cio.observe(el); });
    } else {
      counters.forEach(runCounter);
    }
    /* Safety net: never leave a counter stuck at 0 — if the observer
       never fires for any reason, fill the number in anyway. */
    window.setTimeout(function () {
      counters.forEach(function (el) {
        if (el.textContent === '0') runCounter(el);
      });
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
      a.addEventListener('click', function () { nav.classList.remove('open'); });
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

  /* ---------- trips index filter (7 categories) ---------- */
  var filterBtns = $$('.filters button');
  var cards = $$('.trip-card[data-category]');
  if (filterBtns.length && cards.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterBtns.forEach(function (b) { b.classList.remove('active'); btn.classList.add('active'); });
        var cat = btn.getAttribute('data-filter');
        cards.forEach(function (c) {
          c.classList.toggle('hidden', cat !== 'all' && c.getAttribute('data-category') !== cat);
        });
      });
    });
  }

  /* ---------- transfer price calculator (#transferCalc) ---------- */
  // Prices come from the embedded #transferRoutes JSON (root transfers.json,
  // one-way EUR per vehicle). Round trip = double minus 10%.
  // A listed price is valid in both directions; exact direction first.
  var calc = $('#transferCalc');
  if (calc) {
    var routesEl = document.getElementById('transferRoutes');
    var routes = [];
    try { routes = JSON.parse(routesEl ? routesEl.textContent : '[]'); } catch (e) { routes = []; }
    var fromEl = $('#tc-from'), toEl = $('#tc-to');
    // Sensible defaults: airport -> hotels.
    if (fromEl) fromEl.value = 'Hurghada Airport';
    if (toEl) toEl.value = 'Hurghada Hotels';
    function oneWayPrice(dep, dest, vehicle) {
      // Returns { price, estimated } or null. Estimated = filled gap price
      // (mirror / same-city zone / analogy), confirmed on WhatsApp.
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
    function tripType() {
      var t = calc.querySelector('input[name="tripType"]:checked');
      return t ? t.value : 'oneway';
    }
    function vehicleLabel() {
      var v = calc.querySelector('input[name="vehicle"]:checked');
      return v ? v.parentElement.textContent.trim() : vehicle();
    }
    var resultEl = $('#tcResult');
    function updatePrice() {
      if (!fromEl || !toEl || !resultEl) return;
      var dep = fromEl.value, dest = toEl.value;
      if (dep === dest) {
        resultEl.innerHTML = '<p class="muted">Choose two different places.</p>';
        return;
      }
      var found = oneWayPrice(dep, dest, vehicle());
      if (found === null || found === undefined) {
        resultEl.innerHTML = '<p class="muted">No fixed price for this route yet — send it on WhatsApp and we will confirm the price.</p>';
        return;
      }
      var oneWay = found.price;
      var estNote = found.estimated
        ? ' <span class="muted">Estimated price — confirmed on WhatsApp before booking.</span>' : '';
      var total = tripType() === 'roundtrip' ? Math.round(oneWay * 2 * 0.9 * 100) / 100 : oneWay;
      var typeLabel = tripType() === 'roundtrip' ? 'Round trip' : 'One way';
      resultEl.innerHTML = '<p class="price-big">Your price: <strong>€' + total + '</strong>' + (found.estimated ? ' *' : '') + ' ' +
        '<span class="muted">(' + typeLabel + ', ' + vehicleLabel() + ', per vehicle)</span></p>' + estNote +
        (tripType() === 'roundtrip'
          ? '<p class="muted">One-way €' + oneWay + ' × 2 − 10% = €' + total + '</p>' : '');
    }
    calc.addEventListener('change', updatePrice);
    calc.addEventListener('input', updatePrice);
    updatePrice();
    calc.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var wa = calc.getAttribute('data-whatsapp') || '';
      var get = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var dep = fromEl ? fromEl.value : '', dest = toEl ? toEl.value : '';
      var found = oneWayPrice(dep, dest, vehicle());
      var total = found === null ? 'to confirm on WhatsApp'
        : '€' + (tripType() === 'roundtrip' ? Math.round(found.price * 2 * 0.9 * 100) / 100 : found.price)
          + (found.estimated ? ' (estimated — to confirm on WhatsApp)' : '');
      var lines = [
        'Hello Farida Tours!',
        'I would like to book a transfer:',
        'Route: ' + dep + ' → ' + dest,
        'Trip type: ' + (tripType() === 'roundtrip' ? 'Round trip' : 'One way'),
        'Date: ' + get('tc-date'),
        'Time: ' + (get('tc-time') || '-'),
        'Passengers: ' + get('tc-passengers'),
        'Bags: ' + get('tc-bags'),
        'Vehicle: ' + vehicleLabel(),
        'Price: ' + total,
        'Flight number: ' + (get('tc-flight') || '-'),
        'Hotel: ' + (get('tc-hotel') || '-'),
        'Name: ' + get('tc-name')
      ];
      window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(lines.join('\n')), '_blank');
    });
  }

  /* ---------- transfer price table: searchable / filterable ---------- */
  var priceSearch = $('#priceSearch');
  var priceTable = $('#priceTable');
  if (priceSearch && priceTable) {
    var rows = $$('tbody tr', priceTable);
    var countEl = $('#priceCount');
    function applyFilter() {
      var q = priceSearch.value.trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (tr) {
        var hit = !q || tr.textContent.toLowerCase().indexOf(q) !== -1;
        tr.style.display = hit ? '' : 'none';
        if (hit) shown++;
      });
      if (countEl) countEl.textContent = shown + ' of ' + rows.length + ' routes';
    }
    priceSearch.addEventListener('input', applyFilter);
    applyFilter();
  }

  /* ---------- back to top ---------- */
  var btt = $('#backToTop');
  if (btt) {
    window.addEventListener('scroll', function () {
      btt.classList.toggle('show', window.scrollY > 600);
    }, { passive: true });
    btt.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
})();
