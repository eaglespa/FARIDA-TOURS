# Farida Tours — SEO Snippets for the Build Agent

Canonical base: `https://farida-tours.vercel.app` — interim host until a real domain is bought (2026-12-14 audit: this file previously named a different business's domain — never use it). Update the base everywhere (sitemap.xml, robots.txt, llms.txt, llms-full.txt, JSON-LD, hreflang, canonical tags) when the real domain lands.

Languages: `en` (root `/`), `ar` (`/ar/`), `de` (`/de/`), `ru` (`/ru/`), `fr` (`/fr/`), `it` (`/it/`), `pl` (`/pl/`), `nl` (`/nl/`), `es` (`/es/`), `cs` (`/cs/`).

All values below are in English. Translators handle the other 9 languages; do NOT machine-translate the JSON-LD `name`/`description` placeholders — translate them properly.

> No phone, email or street address exists for Farida Tours yet (see `data/site.json`: all `null`, marked TODO). Do NOT invent one. The WhatsApp number is `+201031771084` (Farida real number, ROMERO 2026-12-12; applied locally 2026-12-14, not deployed until ROMERO approves).

---

## (a) Home page — TravelAgency JSON-LD

Embed on the home page of every language (translate `description` and `name` only if the brand name is translated — it is not; keep `Farida Tours`).

```json
{
  "@context": "https://schema.org",
  "@type": "TravelAgency",
  "name": "Farida Tours",
  "description": "Day trips, tours and private transfers from Hurghada, Egypt — Red Sea islands, Cairo, Luxor, Aswan, Marsa Alam and desert safaris. Hurghada, handled.",
  "url": "https://farida-tours.vercel.app/",
  "areaServed": {
    "@type": "City",
    "name": "Hurghada",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Hurghada",
      "addressCountry": "EG"
    }
  },
  "priceRange": "€€",
  "contactPoint": {
    "@type": "ContactPoint",
    "contactType": "customer service",
    "availableLanguage": ["en", "ar", "de", "ru", "fr", "it", "pl", "nl", "es", "cs"]
  }
}
```

Notes:
- `contactPoint.telephone` is the real WhatsApp number +201031771084 (ROMERO 2026-12-12). No email or street address is published — do not invent either.
- No `address`, `geo`, `openingHours`, `aggregateRating` or reviews in schema: none are published, so none may be invented.
- `priceRange` is an estimate from the trip list (€15–€800); keep as shown.

---

## (b) Trip pages — TouristTrip JSON-LD template

Embed on every `/trips/<slug>/` page in every language, replacing the `{placeholders}` with that trip's data from `data/trips.json`.

```json
{
  "@context": "https://schema.org",
  "@type": "TouristTrip",
  "name": "{name}",
  "description": "{description}",
  "url": "https://farida-tours.vercel.app/trips/{slug}/",
  "touristType": "Tourist",
  "itinerary": {
    "@type": "ItemList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "{highlight 1}" },
      { "@type": "ListItem", "position": 2, "name": "{highlight 2}" },
      { "@type": "ListItem", "position": 3, "name": "{highlight 3}" }
    ]
  },
  "offers": {
    "@type": "Offer",
    "priceCurrency": "EUR",
    "price": "{price}",
    "priceSpecification": {
      "@type": "PriceSpecification",
      "priceCurrency": "EUR",
      "price": "{price}",
      "description": "From price — {priceUnit}"
    },
    "availability": "https://schema.org/InStock",
    "url": "https://farida-tours.vercel.app/trips/{slug}/"
  },
  "provider": {
    "@type": "TravelAgency",
    "name": "Farida Tours",
    "url": "https://farida-tours.vercel.app/"
  }
}
```

Placeholder rules:
- `{name}` — trip `title` from `data/trips.json`, translated.
- `{description}` — trip `description` from `data/trips.json`, translated.
- `{slug}` — trip `slug` (same in all languages).
- `{price}` — `priceFrom` number only (e.g. `25`, `300`). No currency symbol inside `price`.
- `{priceUnit}` — `per person` if `priceUnit` is `person`, `per car` if it is `car`. If `priceNote` is set (e.g. `per car, up to 3 persons`, or `€10 / €15 / €20 depending on pickup area`), append it to the `priceSpecification.description`, e.g. `From price — per person. €10 / €15 / €20 depending on pickup area`.
- `{highlight N}` — the trip's `highlights` array, in order (all trips have exactly 3).
- Duration: `data/trips.json` has no ISO-8601 duration field (durations are free text like `7–8 hours`, `1 day`, `3 days / 2 nights`; trip `t01` has no duration at all). Do NOT invent an ISO duration. If the build agent adds one, it must map the free text by hand and leave `t01` without a duration until ROMERO confirms it.
- `offers.price` is the **from** price; the word "from" is conveyed by the `priceSpecification.description`.

---

## (c) FAQ page — FAQPage JSON-LD

Embed on the `/faq/` page of every language, with the 8 Q&As from `data/faq.json`, translated. English source text:

```json
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How do I book a trip?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Pick a trip on the site and tap the WhatsApp button. Tell us the trip, the date and how many people are coming, and we will confirm your booking on WhatsApp."
      }
    },
    {
      "@type": "Question",
      "name": "Is hotel pickup included?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. Every trip includes pickup from your hotel in the Hurghada area. Tell us your hotel name when you book on WhatsApp."
      }
    },
    {
      "@type": "Question",
      "name": "Can I cancel for free?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. You can cancel free of charge up to 48 hours before the trip starts. This is the Farida Tours cancellation policy."
      }
    },
    {
      "@type": "Question",
      "name": "How do I pay?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "You pay on the day of your trip, in cash or by card. Payment details are confirmed when you book."
      }
    },
    {
      "@type": "Question",
      "name": "Which languages do you speak?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Our team speaks English, Arabic, German, Russian and more. Tell us your language when you book on WhatsApp and we will do our best to match you with the right guide."
      }
    },
    {
      "@type": "Question",
      "name": "Can children join the trips?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes, children are welcome on most trips. Tell us the ages of your children when you book on WhatsApp and we will advise you on the best trip for your family."
      }
    },
    {
      "@type": "Question",
      "name": "What should I bring?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Bring sun protection, a hat, swimwear and a towel for sea trips, and comfortable shoes for city and temple trips. We will tell you exactly what to bring for your trip when you book."
      }
    },
    {
      "@type": "Question",
      "name": "Do you offer airport transfers?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. We run private transfers from Hurghada Airport to hotels in Hurghada, Makadi Bay, Sahl Hasheesh, El Gouna and Safaga, between cities, and between hotels. Send your route, date, time and flight number on WhatsApp and we will confirm the price."
      }
    }
  ]
}
```

Note: the "How do I pay?" answer is a placeholder policy — ROMERO must confirm payment options before launch (see `data/faq.json` note). Update the JSON-LD if the answer changes.

---

## (d) Transfer prices — JSON-LD price note (exact rule for the build agent)

**Transfer prices are per vehicle, not per person.** Every transfer price in `transfers.json` (177 routes, sedan / Hiace / coaster, EUR, one-way) covers the whole vehicle and everyone travelling in it. Any JSON-LD, meta description, page copy or price calculator that shows a transfer price MUST say "per vehicle" (or "per car") — never "per person". Do NOT reuse the trip-page `TouristTrip` template's `per person` wording for transfers.

Rules for any transfer `Offer` / price display the build agent adds:
- `priceCurrency`: `EUR`; `price`: the one-way route price for the chosen vehicle; `priceSpecification.description`: e.g. `One-way price per vehicle — sedan` (or Hiace / coaster).
- Round trip: `one-way price × 2 × 0.9` (double minus 10%) — e.g. €15 one-way = €27 round trip. If a round-trip price is shown, label it as the round-trip price, not the one-way price.
- Do NOT "fix" the one known oddity: Hurghada Airport → Hurghada Hotels coaster €15 is cheaper than Hiace €18. That is the sourced price; show it as-is.
- "Hurghada", "Hurghada City" and "Hurghada Hotels" are three separate places — do not merge them in prices, JSON-LD or page copy.
- Source of truth for transfer prices: root `transfers.json` (177 routes, verified 2026-12-08, see `data/transfers-report.md`). ⚠️ The build's old `data/transfers.json` still holds 17 routes with `null` prices ("price confirmed on WhatsApp") — the build agent must wire the new `transfers.json` into the transfers page/calculator before the published prices can appear on the site. Until then, `llms.txt` / `llms-full.txt` are the only places carrying the 177-route prices.

## (e) Guide pages

Three guide pages exist in `data/guides.json` (English source text; translators handle the other 9 languages). URL patterns, in every language:

- `/guides/hurghada-airport-transfer-guide/` — "Hurghada Airport Transfer Guide"
- `/guides/giftun-vs-orange-bay/` — "Giftun Island vs Orange Bay"
- `/guides/best-time-to-visit-hurghada/` — "Best Time to Visit Hurghada"

Guide pages carry no `TouristTrip` JSON-LD (they are not trips). If the build agent adds structured data, use `Article` with the guide title and URL, and do NOT attach trip `offers` prices to a guide page. The airport-transfer guide may link to the transfers page and quote transfer prices per vehicle (see (d) above); the Giftun vs Orange Bay guide may quote the Orange Bay trip from-price (€30 per person) — that price is per person, unlike transfer prices.

---

## Meta title / description patterns (English)

Titles: keep ≤ 60 characters where possible. Descriptions: keep ≤ 160 characters. `{...}` = per-page value. Other languages: translators adapt these patterns, keeping the same structure.

| Page type | Title pattern | Description pattern |
|---|---|---|
| Home | `Farida Tours — Hurghada Day Trips, Tours & Transfers` | `Day trips, tours and private transfers from Hurghada, Egypt — Red Sea islands, Cairo, Luxor, Aswan, Marsa Alam and desert safaris. Book on WhatsApp. Hurghada, handled.` |
| Trips index | `All Trips from Hurghada — Farida Tours` | `Browse all 38 Farida Tours trips from Hurghada: Red Sea islands, Cairo, Luxor, Aswan, Marsa Alam, desert safaris and Hurghada city tours. Prices from €15. Book on WhatsApp.` |
| Trip page | `{Trip title} — Farida Tours` | `{Trip short description} From €{price} {per person/per car}. Hotel pickup included. Book on WhatsApp.` |
| Transfers | `Hurghada Airport Transfers & Private Transfers — Farida Tours` | `Private transfers from Hurghada Airport from €15 per vehicle — sedan, Hiace or coaster. Fixed prices for 177 routes across Egypt. Book on WhatsApp.` |
| Guide: Airport Transfer | `Hurghada Airport Transfer Guide — Farida Tours` | `How to get from Hurghada Airport to your hotel: private transfers from €15 per vehicle, meeting your driver, flight delays and round-trip savings.` |
| Guide: Giftun vs Orange Bay | `Giftun Island vs Orange Bay — Farida Tours` | `Orange Bay is a beach on Giftun Island. How the two differ, what a day looks like, and which one to choose — from €30 per person.` |
| Guide: Best Time to Visit | `Best Time to Visit Hurghada — Farida Tours` | `Hurghada is warm all year, but the seasons differ. When to come for the warmest sea, the mildest weather and the quietest beaches.` |
| About | `About Farida Tours — Hurghada Travel & Tourism` | `Farida Tours is a Hurghada travel and tourism company running day trips, tours and private transfers across Egypt. Hurghada, handled.` |
| FAQ | `Frequently Asked Questions — Farida Tours` | `How to book, hotel pickup, free cancellation, payment, languages, children and transfers — answers to the most common Farida Tours questions.` |
| Contact | `Contact Farida Tours — Book on WhatsApp` | `Contact Farida Tours in Hurghada to book a trip or transfer. Message us on WhatsApp with your trip, date and number of people.` |
| 404 | `Page Not Found — Farida Tours` | `This page does not exist. Find a trip or transfer from Hurghada with Farida Tours.` |

Open Graph (all pages): `og:site_name` = `Farida Tours`; `og:type` = `website` (home/index/static pages) or `article` (trip pages — confirm with the build agent's template choice); `og:title` = the page title; `og:description` = the meta description; `og:url` = the page's canonical URL; `og:locale` = the page language; `og:image` = the page's hero/OG image (see checklist).

Canonical: every page's canonical is its own URL on `https://farida-tours.vercel.app` (with language prefix for non-English pages). English home canonical is `https://farida-tours.vercel.app/`.

---

## Build-agent verification checklist

- [ ] One `<h1>` per page, unique per page, matching the page topic (trip title on trip pages).
- [ ] `hreflang` alternate links present on every page for all 10 languages + `x-default` pointing at the English URL — exactly as listed in `sitemap.xml`.
- [ ] Canonical tag on every page, self-referencing, on `https://farida-tours.vercel.app`.
- [ ] OG image exists and loads for every page (home, trips index, each trip page, transfers, about, faq, contact). Do not ship a page with a missing or broken `og:image`. TODO: confirm which image file is the OG image — no OG image has been chosen yet.
- [ ] Meta title ≤ 60 chars and meta description ≤ 160 chars per language (check after translation).
- [ ] JSON-LD from this file embedded: TravelAgency on home, TouristTrip on every trip page, FAQPage on the FAQ page. Validate each block with a JSON parser and Google's Rich Results Test before launch.
- [ ] `robots.txt`, `sitemap.xml`, `llms.txt` and `llms-full.txt` served from the site root.
- [ ] Sitemap URL count = 470 (47 pages × 10 languages: 1 home + 1 trips index + 38 trips + transfers + about + faq + contact + 3 guides). Every trip slug from `data/trips.json` and every guide slug from `data/guides.json` appears in all 10 languages. ⚠️ The sitemap must be re-verified against the generated site: the build agent regenerates pages separately, so after the build, re-count the sitemap against the actual generated pages and confirm every sitemap URL has a matching generated file (and vice versa) before launch.
- [ ] Guide pages exist at `/guides/<slug>/` in all 10 languages, with the meta patterns in the table above, canonical + hreflang as for other pages, and `Article` JSON-LD only (no trip `offers`).
- [ ] Transfer prices shown per vehicle (never per person) wherever they appear — see section (d). Round-trip price = one-way × 2 × 0.9, labelled as round trip.
- [ ] No invented phone, email or address anywhere; WhatsApp placeholder replaced with the real number before launch.
- [ ] `/404.html` exists (single file, no language variants) and returns a real 404 status.
- [ ] Language switcher links to the same page in the other 9 languages (not always to the home page).
- [ ] `lang` attribute and `dir="rtl"` on Arabic pages; `dir="ltr"` elsewhere.
- [ ] Prices shown as "from €X" and matching `data/trips.json`; transfer prices match root `transfers.json` (177 routes) once the build agent wires it in — until then the transfers page still says "price confirmed on WhatsApp" (old `data/transfers.json`), which is a known gap, not a content error in the llms files.
- [ ] Domain TODO: interim host `farida-tours.vercel.app` — update the canonical base everywhere once a real domain is bought. Never use the similarly named different business's domain.
