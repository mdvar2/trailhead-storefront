# Lighthouse on Oxygen

Lighthouse 12.8.2, mobile (simulated slow 4G, 4× CPU), performance only, in a Chrome window with a fresh
profile, signed in to Shopify so the private Oxygen deployments open. Lighthouse clears the site's storage
before each run and keeps the sign-in cookie. Each page ran three times on each version, alternating, so
both saw the same network. The middle score is the one reported.

- **Before:** production, deployment #6409231 (`main`, c23043a).
- **After:** the preview of this branch, deployment for 7f8d837.

## Result

| Page | Before: 3 runs | Before: middle | After: 3 runs | After: middle |
| --- | --- | --- | --- | --- |
| Home `/` | 92, 92, 93 | **92** | 93, 93, 93 | **93** |
| Collection `/collections/camping` | 93, 91, 90 | **91** | 91, 93, 91 | **91** |
| Product `/products/sleeping-bag-5-c` | 89, 92, 91 | **91** | 92, 90, 92 | **92** |

Reports for each middle run: `docs/evidence/14.4/lighthouse-{before,after}-{home,collection,product}-middle.png`.

## What Lighthouse showed, and what was fixed

On production, every page had a first paint of about 2.5 s, low blocking time (60–130 ms) and server
responses that swung between 280 ms and 2.2 s. The product page's "Reduce initial server response time"
insight estimated 1,270 ms of savings.

Nothing was cached. In Hydrogen 2026.10 a Storefront API query is cached only when it passes `cache`,
and none of ours did, so every page view waited on the Storefront API. The product query also failed on
every request: it asks for `quantityAvailable`, which needs the "Read inventory of products and their
variants" permission (Hydrogen › Storefront API, now ticked), and Hydrogen never caches a response with
errors. The same failure had hidden the "Only N left in stock" message.

The fix: `app/lib/catalog-cache.ts`, passed to the layout, home, collection and product queries; fresh
for 60 seconds, then stale-while-revalidate for an hour. The cart and customer queries stay uncached.

## Every run

| Page | Version | Run | Score | Server response | FCP | LCP | TBT | Speed Index |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| home | before | 1 | 92 | 1533 ms | 2.5 s | 2.5 s | 130 ms | 3.5 s |
| home | before | 2 | 92 | 350 ms | 2.6 s | 2.6 s | 120 ms | 2.6 s |
| home | before | 3 | 93 | 1517 ms | 2.5 s | 2.5 s | 60 ms | 3.4 s |
| home | after | 1 | 93 | 52 ms | 2.5 s | 2.5 s | 130 ms | 2.5 s |
| home | after | 2 | 93 | 1308 ms | 2.6 s | 2.6 s | 60 ms | 3.2 s |
| home | after | 3 | 93 | 257 ms | 2.5 s | 2.5 s | 110 ms | 2.5 s |
| collection | before | 1 | 93 | 278 ms | 2.5 s | 2.5 s | 70 ms | 2.5 s |
| collection | before | 2 | 91 | 1873 ms | 2.5 s | 2.7 s | 80 ms | 4.0 s |
| collection | before | 3 | 90 | 278 ms | 2.5 s | 3.0 s | 130 ms | 2.5 s |
| collection | after | 1 | 91 | 923 ms | 2.8 s | 2.8 s | 70 ms | 2.8 s |
| collection | after | 2 | 93 | 461 ms | 2.5 s | 2.5 s | 70 ms | 2.5 s |
| collection | after | 3 | 91 | 914 ms | 2.5 s | 2.8 s | 120 ms | 2.5 s |
| product | before | 1 | 89 | 1728 ms | 2.5 s | 3.0 s | 80 ms | 3.9 s |
| product | before | 2 | 92 | 282 ms | 2.5 s | 2.7 s | 80 ms | 2.5 s |
| product | before | 3 | 91 | 2182 ms | 2.6 s | 2.6 s | 80 ms | 4.5 s |
| product | after | 1 | 92 | 233 ms | 2.7 s | 2.7 s | 60 ms | 2.7 s |
| product | after | 2 | 90 | 1080 ms | 2.5 s | 3.0 s | 110 ms | 2.9 s |
| product | after | 3 | 92 | 250 ms | 2.5 s | 2.7 s | 100 ms | 2.5 s |

Server response after the fix: 52–461 ms on 6 of 9 runs; the other three (914–1,308 ms) missed
Oxygen's cache. The score moves little because on Lighthouse's simulated mobile network a first paint
of ~2.5 s is mostly the page and its scripts downloading, not the server.

## Tried first and taken out: the stylesheet first in `<head>`

Lighthouse names one render-blocking stylesheet. Moving it ahead of Shopify's scripts changed nothing on
Oxygen (middles 93 → 92, 91 → 93, 93 → 91), so it was reverted. Those runs:

| Page | Version | Run | Score | Server response | FCP | LCP | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| home | main | 1 | 94 | 499 ms | 2.3 s | 2.5 s | 90 ms |
| home | main | 2 | 93 | 303 ms | 2.5 s | 2.5 s | 80 ms |
| home | main | 3 | 92 | 1557 ms | 2.6 s | 2.6 s | 80 ms |
| home | stylesheet first | 1 | 91 | 2393 ms | 2.5 s | 2.5 s | 60 ms |
| home | stylesheet first | 2 | 93 | 320 ms | 2.5 s | 2.5 s | 110 ms |
| home | stylesheet first | 3 | 92 | 1563 ms | 2.5 s | 2.5 s | 70 ms |
| collection | main | 1 | 91 | 353 ms | 2.5 s | 2.5 s | 200 ms |
| collection | main | 2 | 91 | 2023 ms | 2.6 s | 2.6 s | 60 ms |
| collection | main | 3 | 92 | 282 ms | 2.6 s | 2.6 s | 140 ms |
| collection | stylesheet first | 1 | 97 | 296 ms | 1.7 s | 2.0 s | 150 ms |
| collection | stylesheet first | 2 | 92 | 1728 ms | 2.5 s | 2.5 s | 70 ms |
| collection | stylesheet first | 3 | 93 | 344 ms | 2.5 s | 2.5 s | 70 ms |
| product | main | 1 | 89 | 1764 ms | 2.5 s | 3.0 s | 90 ms |
| product | main | 2 | 97 | 288 ms | 1.8 s | 2.1 s | 110 ms |
| product | main | 3 | 93 | 1370 ms | 2.5 s | 2.5 s | 50 ms |
| product | stylesheet first | 1 | 91 | 1349 ms | 2.7 s | 2.7 s | 80 ms |
| product | stylesheet first | 2 | 93 | 311 ms | 2.6 s | 2.6 s | 70 ms |
| product | stylesheet first | 3 | 91 | 2398 ms | 2.4 s | 2.4 s | 70 ms |
