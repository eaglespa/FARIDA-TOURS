// Farida Tours — Google Reviews auto-fetch (Cloudflare Pages Function).
// Route: GET /api/reviews
// Env (Cloudflare Pages > Settings > Environment variables, server-only):
//   GOOGLE_PLACES_API_KEY  — Places API key, NEVER in browser/repo
//   GOOGLE_PLACE_ID        — Farida Tours Place ID (ROMERO provides later)
// Until both are set this returns honest empty state; the page then shows
// "coming soon" / last-saved fallback JSON. No fake reviews, ever.
// Cache: edge cache 6h so Google quota/cost stays tiny.
export async function onRequestGet(context) {
  const { env, request } = context;
  const json = (obj, status = 200, cache = "public, max-age=300") =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache, "x-content-type-options": "nosniff" },
    });
  const empty = { rating: null, reviewCount: null, reviews: [], source: "not-configured" };
  if (!env.GOOGLE_PLACES_API_KEY || !env.GOOGLE_PLACE_ID) return json(empty);

  const cache = caches.default;
  const cacheKey = new Request(new URL("/api/reviews", request.url).toString());
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  try {
    const url = "https://places.googleapis.com/v1/places/" + encodeURIComponent(env.GOOGLE_PLACE_ID);
    const res = await fetch(url, {
      headers: {
        "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri",
      },
    });
    if (!res.ok) return json({ ...empty, source: "google-error" });
    const d = await res.json();
    const reviews = (d.reviews || []).slice(0, 5).map((r) => ({
      author: (r.authorAttribution && r.authorAttribution.displayName) || "",
      rating: r.rating || null,
      text: (r.text && r.text.text) || (r.originalText && r.originalText.text) || "",
      relativeTime: r.relativePublishTimeDescription || "",
      publishTime: r.publishTime || "",
    })).filter((r) => r.text);
    const out = json({
      rating: d.rating ?? null,
      reviewCount: d.userRatingCount ?? null,
      reviews,
      googleMapsUri: d.googleMapsUri || "",
      source: "google-places",
      fetchedAt: new Date().toISOString(),
    }, 200, "public, max-age=21600");
    context.waitUntil(cache.put(cacheKey, out.clone()));
    return out;
  } catch (e) {
    return json({ ...empty, source: "fetch-failed" });
  }
}
