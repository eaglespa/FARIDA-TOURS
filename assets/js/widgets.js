/* Farida Tours — widgets.js. Hurghada weather (Open-Meteo, no key) and
   EUR/USD → EGP rates (exchangerate-api, frankfurter.app fallback, no key).
   On any fetch failure a clear "unavailable" state is shown — NEVER a
   made-up rate. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }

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
    fetch('https://api.open-meteo.com/v1/forecast?latitude=27.23&longitude=33.84&current=temperature_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FCairo')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        var c = d && d.current;
        if (!c || typeof c.temperature_2m !== 'number') throw new Error('bad payload');
        var temp = $('#wxTemp'), cond = $('#wxCond'), wind = $('#wxWind'), upd = $('#wxUpdated');
        var tempText = Math.round(c.temperature_2m) + '°C';
        if (temp) temp.textContent = tempText;
        if (cond) cond.textContent = WMO[c.weather_code] || '—';
        if (wind) wind.textContent = Math.round(c.wind_speed_10m) + ' km/h';
        if (upd && c.time) {
          var t = new Date(c.time);
          upd.textContent = isNaN(t) ? c.time : t.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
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
        var stripTemp = $('#wxStripTemp'), stripHiLo = $('#wxStripHiLo');
        if (stripTemp) stripTemp.textContent = tempText;
        if (stripHiLo && hiLo) stripHiLo.textContent = hiLo;
      })
      .catch(function () {
        weatherBox.innerHTML = '<p class="error">' + failMsg + '</p>';
      });
  }

  /* ---------- currency: EUR→EGP and USD→EGP (two separate cards) ---------- */
  var eurBox = $('#fxEurWidget'), usdBox = $('#fxUsdWidget');
  if (eurBox || usdBox) {
    var failFx = 'Exchange rates unavailable right now.';
    var eurEl = $('#fxEur'), usdEl = $('#fxUsd'),
        updEur = $('#fxUpdatedEur'), updUsd = $('#fxUpdatedUsd');
    function render(rates, whenText) {
      if (eurEl && rates.EGP) eurEl.textContent = 'E£ ' + Number(rates.EGP).toFixed(2);
      if (usdEl && rates.USD_EGP) usdEl.textContent = 'E£ ' + Number(rates.USD_EGP).toFixed(2);
      if (updEur && whenText) updEur.textContent = whenText;
      if (updUsd && whenText) updUsd.textContent = whenText;
      // NOTE: price amounts ([data-eur]) are NOT touched here any more.
      // The currency switcher in main.js owns them and converts from the
      // dated 8 Dec 2026 snapshot rates (labelled as a snapshot).
    }
    function showFail() {
      if (eurBox) eurBox.innerHTML = '<p class="error">' + failFx + '</p>';
      if (usdBox) usdBox.innerHTML = '<p class="error">' + failFx + '</p>';
    }
    // Primary: exchangerate-api (base EUR). Fallback: frankfurter.app (base EUR).
    fetch('https://api.exchangerate-api.com/v4/latest/EUR')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.rates || !d.rates.EGP || !d.rates.USD) throw new Error('bad payload');
        var egpPerEur = d.rates.EGP, usdPerEur = d.rates.USD;
        var egpPerUsd = egpPerEur / usdPerEur;
        var when = d.date ? ('Rates for ' + d.date) : '';
        render({ EGP: egpPerEur, USD_EGP: egpPerUsd }, when);
      })
      .catch(function () {
        fetch('https://api.frankfurter.app/latest?from=EUR&to=EGP,USD')
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (d) {
            if (!d || !d.rates || !d.rates.EGP || !d.rates.USD) throw new Error('bad payload');
            var egpPerEur = d.rates.EGP, usdPerEur = d.rates.USD;
            render({ EGP: egpPerEur, USD_EGP: egpPerEur / usdPerEur },
              d.date ? ('Rates for ' + d.date) : '');
          })
          .catch(showFail);
      });
  }
})();
