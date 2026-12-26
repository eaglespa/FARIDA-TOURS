/* Farida Google Reviews: QR + auto-fetch. Config in data attributes
   rendered by build.py from data/google-reviews.json (single place).
   Empty review URL = honest coming-soon, no fake QR/reviews. */
(function () {
  "use strict";
  var box = document.querySelector("[data-google-reviews]");
  if (!box) return;
  var reviewUrl = box.getAttribute("data-review-url") || "";
  var qrSlot = box.querySelector(".gr-qr-slot");
  if (reviewUrl && qrSlot && window.qrcode) {
    try {
      var qr = window.qrcode(0, "M");
      qr.addData(reviewUrl);
      qr.make();
      qrSlot.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
      var svg = qrSlot.querySelector("svg");
      if (svg) { svg.setAttribute("role", "img"); svg.setAttribute("aria-label", box.getAttribute("data-scan-label") || "QR"); }
    } catch (e) { /* link button below still works */ }
  }
  var list = box.querySelector(".gr-list");
  var summary = box.querySelector(".gr-summary");
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
  function stars(n) { var s = ""; for (var i = 1; i <= 5; i++) s += i <= Math.round(n || 0) ? "★" : "☆"; return s; }
  function render(data) {
    if (!data || !data.reviews || !data.reviews.length) return; // keep native cards + embed
    if (data.source === "last-saved") return; // server-rendered native cards already show these
    if (summary && data.rating) {
      summary.hidden = false;
      summary.innerHTML = "<b>" + esc(Number(data.rating).toFixed(1)) + "</b> <span class=\"gr-stars\" aria-hidden=\"true\">" + stars(data.rating) + "</span>" +
        (data.reviewCount ? " <span>(" + esc(data.reviewCount) + ")</span>" : "");
    }
    var cards = list.querySelector(".gr-cards");
    if (!cards) { cards = document.createElement("div"); cards.className = "gr-cards"; list.insertBefore(cards, list.firstChild); }
    cards.innerHTML = data.reviews.slice(0, 5).map(function (r) {
      return "<article class=\"gr-card\"><div class=\"gr-stars\" aria-hidden=\"true\">" + stars(r.rating) + "</div>" +
        "<p>" + esc(r.text) + "</p><footer><b>" + esc(r.author) + "</b>" +
        (r.relativeTime ? " · <span>" + esc(r.relativeTime) + "</span>" : "") + "</footer></article>";
    }).join("");
  }
  var endpoint = box.getAttribute("data-endpoint") || "/api/reviews";
  var fallback = box.getAttribute("data-fallback") || "/assets/data/reviews.json";
  fetch(endpoint, { headers: { accept: "application/json" } })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
    .then(function (d) { if (d && d.reviews && d.reviews.length) render(d); else return fetch(fallback).then(function (r) { return r.json(); }).then(render); })
    .catch(function () { fetch(fallback).then(function (r) { return r.json(); }).then(render).catch(function () {}); });
})();
