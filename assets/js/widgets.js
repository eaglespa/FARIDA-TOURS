/* Farida Tours — widgets.js. Hurghada weather (Open-Meteo, no key) and
   EUR/USD → EGP rates (exchangerate-api, frankfurter.app fallback, no key).
   On any fetch failure a clear "unavailable" state is shown — NEVER a
   made-up rate. Auto-refresh every 30 minutes (ROMERO 2026-12-14) +
   on tab return if stale; fetches use cache:'no-store'. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function escHtml(v) {
    return String(v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- weather ---------- */
  var WMO = {
    0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Foggy', 48: 'Foggy', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Drizzle',
    61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow',
    73: 'Snow', 75: 'Heavy snow', 80: 'Light showers', 81: 'Showers',
    82: 'Heavy showers', 85: 'Snow showers', 95: 'Thunderstorm'
  };
  var weatherBox = $('#weatherWidget');
  if (weatherBox) {
    var failMsg = weatherBox.getAttribute('data-fail') || 'Weather unavailable right now.';
    // Translated WMO descriptions come from build.py (data-wmo JSON on
    // the widget); the English map below is only the fallback.
    var wmoMap = WMO;
    try {
      var wmoAttr = weatherBox.getAttribute('data-wmo');
      if (wmoAttr) {
        var parsed = JSON.parse(wmoAttr);
        if (parsed && typeof parsed === 'object') wmoMap = parsed;
      }
    } catch (e) { /* keep the English fallback */ }
    var stripTemp = $('#wxStripTemp'), stripHiLo = $('#wxStripHiLo');
    function weatherFail() {
      weatherBox.innerHTML = '<p class="error">' + escHtml(failMsg) + '</p>';
      // The utility strip must not sit empty on failure either.
      if (stripTemp) stripTemp.textContent = '—';
      if (stripHiLo) stripHiLo.textContent = '—';
    }
    var wxLoaded = false, wxLast = 0;
    function loadWeather() {
    var wxCtl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var wxTimer = null;
    if (wxCtl) wxTimer = setTimeout(function () { try { wxCtl.abort(); } catch (e) {} }, 8000);
    fetch('https://api.open-meteo.com/v1/forecast?latitude=27.23&longitude=33.84&current=temperature_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FCairo',
        wxCtl ? { signal: wxCtl.signal, cache: 'no-store' } : { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (wxTimer) clearTimeout(wxTimer);
        var c = d && d.current;
        if (!c || typeof c.temperature_2m !== 'number') throw new Error('bad payload');
        var temp = $('#wxTemp'), cond = $('#wxCond'), wind = $('#wxWind'), upd = $('#wxUpdated');
        var tempText = Math.round(c.temperature_2m) + '°C';
        if (temp) temp.textContent = tempText;
        if (cond) cond.textContent = wmoMap[c.weather_code] || WMO[c.weather_code] || '—';
        if (wind) wind.textContent = Math.round(c.wind_speed_10m) + ' km/h';
        if (upd && c.time) {
          // Open-Meteo returns Cairo wall-clock time with no offset:
          // format it explicitly in Africa/Cairo, never as the
          // visitor's local time.
          var t = new Date(c.time.replace(' ', 'T'));
          upd.textContent = isNaN(t) ? c.time : t.toLocaleString(undefined, {
            timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short'
          });
        }
        // Live high / low for today (daily forecast, Africa/Cairo).
        var hiLo = null;
        if (d.daily && d.daily.temperature_2m_max && d.daily.temperature_2m_min) {
          var hi = d.daily.temperature_2m_max[0], lo = d.daily.temperature_2m_min[0];
          if (typeof hi === 'number' && typeof lo === 'number') {
            var hlEl = $('#wxHighLow');
            var hiLbl = hlEl ? (hlEl.getAttribute('data-high') || 'High') : 'High';
            var loLbl = hlEl ? (hlEl.getAttribute('data-low') || 'Low') : 'Low';
            hiLo = hiLbl + ' ' + Math.round(hi) + '° / ' + loLbl + ' ' + Math.round(lo) + '°';
            if (hlEl) hlEl.textContent = hiLo;
          }
        }
        // Utility-strip mini weather (header): same live values.
        if (stripTemp) stripTemp.textContent = tempText;
        if (stripHiLo && hiLo) stripHiLo.textContent = hiLo;
        wxLoaded = true; wxLast = Date.now();
      })
      .catch(function () {
        if (wxTimer) clearTimeout(wxTimer);
        if (!wxLoaded) weatherFail(); /* refresh failure keeps last good values */
      });
    }
    loadWeather();
    setInterval(loadWeather, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Date.now() - wxLast >= 30 * 60 * 1000) loadWeather();
    });
  }

  /* ---------- currency: EUR→EGP and USD→EGP (two separate cards) ----------
     The header ticker shows the SAME live rates as these cards. The static
     HTML keeps the 8 Dec 2026 snapshot in the ticker (labelled "Snapshot")
     as the fallback; it is replaced only once a live fetch succeeds, and
     the strip label switches to the translated "Live rates" at the same
     moment. On any fetch failure the snapshot values and label stay put —
     never a made-up rate. */
  var eurBox = $('#fxEurWidget'), usdBox = $('#fxUsdWidget');
  var stripEur = $('#fxStripEur'), stripUsd = $('#fxStripUsd'), stripGbp = $('#fxStripGbp');
  var curNote = document.querySelector('.currency-note');
  if (eurBox || usdBox || stripEur) {
    var failFx = (eurBox && eurBox.getAttribute('data-fail')) ||
      (usdBox && usdBox.getAttribute('data-fail')) ||
      'Exchange rates unavailable right now.';
    var eurEl = $('#fxEur'), usdEl = $('#fxUsd'),
        updEur = $('#fxUpdatedEur'), updUsd = $('#fxUpdatedUsd');
    // "Rates for {date}" in the page language (data-rates-for on the card).
    var ratesForTpl = (eurBox && eurBox.getAttribute('data-rates-for')) ||
      (usdBox && usdBox.getAttribute('data-rates-for')) || 'Rates for {date}';
    function ratesFor(date) {
      return ratesForTpl.replace('{date}', date);
    }
    function fetchWithTimeout(url, ms) {
      if (typeof AbortController === 'undefined') return fetch(url, { cache: 'no-store' });
      var ctl = new AbortController();
      var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 8000);
      return fetch(url, { signal: ctl.signal, cache: 'no-store' }).then(function (r) {
        clearTimeout(timer);
        return r;
      }, function (err) {
        clearTimeout(timer);
        throw err;
      });
    }
    function render(rates, whenText) {
      // A non-numeric truthy rate used to render "E£ NaN" — validate
      // with Number.isFinite() and fall through to the failure state.
      var egp = Number(rates.EGP), usd = Number(rates.USD_EGP), gbp = Number(rates.GBP_EGP);
      if (!isFinite(egp) || egp <= 0) throw new Error('bad EGP rate');
      if (eurEl && rates.EGP) eurEl.textContent = 'E£ ' + egp.toFixed(2);
      if (usdEl && isFinite(usd) && usd > 0) usdEl.textContent = 'E£ ' + usd.toFixed(2);
      if (updEur && whenText) updEur.textContent = whenText;
      if (updUsd && whenText) updUsd.textContent = whenText;
      // Header ticker: same live rates as the cards.
      if (stripEur) stripEur.textContent = 'E£ ' + egp.toFixed(2);
      if (stripUsd && isFinite(usd) && usd > 0) stripUsd.textContent = 'E£ ' + usd.toFixed(2);
      if (stripGbp && isFinite(gbp) && gbp > 0) stripGbp.textContent = 'E£ ' + gbp.toFixed(2);
      if (curNote) {
        var liveLabel = curNote.getAttribute('data-live');
        if (liveLabel) curNote.textContent = liveLabel;
      }
      // NOTE: price amounts ([data-eur]) are NOT touched here any more.
      // The currency switcher in main.js owns them and converts from the
      // dated 8 Dec 2026 snapshot rates (labelled as a snapshot).
      fxLoaded = true; fxLast = Date.now();
    }
    var fxLoaded = false, fxLast = 0;
    function showFail() {
      if (fxLoaded) return; /* refresh failure keeps last good rates */
      if (eurBox) eurBox.innerHTML = '<p class="error">' + escHtml(failFx) + '</p>';
      if (usdBox) usdBox.innerHTML = '<p class="error">' + escHtml(failFx) + '</p>';
      // Ticker keeps its snapshot values and snapshot label: do nothing.
    }
    // Primary: exchangerate-api (base EUR). Fallback: frankfurter.app (base EUR).
    function loadFx() {
    fetchWithTimeout('https://api.exchangerate-api.com/v4/latest/EUR')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.rates || !d.rates.EGP || !d.rates.USD || !d.rates.GBP) throw new Error('bad payload');
        var egpPerEur = d.rates.EGP, usdPerEur = d.rates.USD, gbpPerEur = d.rates.GBP;
        var egpPerUsd = egpPerEur / usdPerEur;
        var egpPerGbp = egpPerEur / gbpPerEur;
        var when = d.date ? ratesFor(d.date) : '';
        render({ EGP: egpPerEur, USD_EGP: egpPerUsd, GBP_EGP: egpPerGbp }, when);
      })
      .catch(function () {
        fetchWithTimeout('https://api.frankfurter.app/latest?from=EUR&to=EGP,USD,GBP')
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (d) {
            if (!d || !d.rates || !d.rates.EGP || !d.rates.USD || !d.rates.GBP) throw new Error('bad payload');
            var egpPerEur = d.rates.EGP, usdPerEur = d.rates.USD, gbpPerEur = d.rates.GBP;
            render({ EGP: egpPerEur, USD_EGP: egpPerEur / usdPerEur, GBP_EGP: egpPerEur / gbpPerEur },
              d.date ? ratesFor(d.date) : '');
          })
          .catch(showFail);
      });
    }
    loadFx();
    setInterval(loadFx, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Date.now() - fxLast >= 30 * 60 * 1000) loadFx();
    });
  }
})();
