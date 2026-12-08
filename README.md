# Farida Tours — Website

Hurghada day trips, tours and airport transfers. White design with a dark-theme
key, 10 languages with auto-detect, weather and currency widgets, and the
Farida AI concierge that prepares bookings for WhatsApp.

## What's in this repo

This repo holds the **built static website** — open `index.html` or serve the
folder with any static host (Vercel, Cloudflare Pages, Hostinger). No build
step is needed to deploy it.

- `index.html` — homepage (English). Other languages live in `ar/`, `cs/`,
  `de/`, `es/`, `fr/`, `it/`, `nl/`, `pl/`, `ru/` — 47 pages each.
- `trips/` — all 38 trips, one page per trip.
- `transfers/` — transfer calculator + full price table (306 routes, 18 places).
- `guides/` — travel guides. `about/`, `faq/`, `contact/` — company pages.
- `assets/photos/` — photos. `assets/video/` — Egypt reef video.
  `assets/data/knowledge.json` — trips, transfers and FAQs for the concierge.
- `sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt` — SEO / AI search.

## Editing from GitHub

You can edit text and prices right here on GitHub — open a page, press the
pencil, change the words, commit. Transfer prices live in the table on
`transfers/index.html` (and in the embedded data on that page). Trip prices
live on each trip's page.

The site is generated from source by `build.py` (kept with Muse). If a page
is regenerated, edits made directly to that page are replaced — so tell Muse
about lasting changes and they go into the source too.

## Still draft — do not treat as final

- **Trip prices are draft** (from a reference site). Farida's real trips and
  prices still need confirming.
- **Transfer prices marked `*` are estimated** (return-trip, same-city or
  equivalent-route fills). Farida to confirm.
- **WhatsApp number is a placeholder** (`+20 100 000 0000`). Replace it with
  Farida's real number before launch.
- **Photos are free stock stand-ins**, not Farida's own boats, buses or team.
  Replace them with Farida's real photos before commercial use.
- Free cancellation (24h) and 60 minutes free waiting at the airport are
  promises Farida must confirm before they are advertised as fact.
