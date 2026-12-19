# Slow-network performance

The site has to load fast on a slow phone network too. This page holds how we measure it, the numbers before and
after the first pass (PR #78), the budgets CI enforces, and the art budgets for the landing paintings.

## How we measure

`scripts/perf/measure.mjs` (Playwright + Chrome DevTools Protocol):

- **Network**: DevTools presets. Slow 4G = 562.5 ms RTT, 1.44 Mbps down, 675 kbps up. Slow 3G = 2 s RTT, 400 kbps.
- **CPU**: 4x slowdown. **Viewports**: phone 390×844 @3x (touch), desktop 1440×900 @1x.
- **Cold** = fresh browser cache. **Warm** = the same page again after one unthrottled visit (a returning visitor).
- **Metrics**: FCP, LCP, CLS, TBT (long tasks after FCP), **TTI~** (a proxy: the later of DOM ready and the end of the
  last long task), **Usable** (the page's main control is on screen, enabled, not covered by anything, _and_ hydrated, so a
  tap does something; e.g. the hero search button, the date picker on Book, the price bar on checkout, the first FAQ
  question), bytes on the wire, JS bytes, requests.

Signed-in pages need a viewer, so the local runs use a **production bundle built with `PERF_BUILD=1`** (the real
minified build, plus the mock sign-in the E2E suite uses) against the mock zinc:

```bash
scripts/perf/build.sh          # PERF_BUILD=1 next build
scripts/perf/serve.sh &        # standalone server :3200 + mock zinc :9202
node scripts/perf/measure.mjs --pages landing,schedules --networks slow4g --viewports phone --caches cold --runs 3
```

`PERF_BUILD` is inlined at build time (`next.config.ts` → `ARGON_PERF_BUILD`), so the Docker image (built without it)
carries the literal `''` and nothing at runtime can switch mock sign-in on.

Caveats: one run per case on a shared, busy machine (load ~60 on 32 cores), so single numbers move by ±10–20 %; bytes
and request counts are exact. DevTools throttling adds latency per request, not per connection, so it is kinder than a
real radio for many small files. Local runs are HTTP/1.1 (6 connections per host); staging is HTTP/2.

## What we found (before)

1. **Every page shipped every translation catalog to the browser** (legal pages, admin, invoices…: 156 K characters
   inline in the HTML, ~37 KB gzipped) although browser components use a fraction of it.
2. **The calendar library** (react-day-picker + date-fns, ~30 KB gzipped) loaded on landing, Book and checkout before
   anyone opened a calendar.
3. **Geist Mono was preloaded on every page** (70 KB) for ids and trace codes few pages show.
4. **The loader seal** in every `loading.tsx` was a _high-priority_ 78 KB fetch on phones (its `sizes` said 128px,
   so a 3x phone took the 720w file), even when the placeholder never showed. On trips it was the LCP element.
5. **Nothing but `/_next/static` was cacheable**: `public/brand/**` and the app icons were `max-age=0`, so a returning
   visitor re-asked for every picture, and the 71 KB favicon had no validator at all (full re-download every visit).
6. **Full zod** (~32 KB gzipped) shipped to Book, trips, checkout and account for a few form checks.
7. **Landing on Slow 3G**: the page is _painted_ at ~5.5 s but not _usable_ until ~22 s. Chrome widens its lazy-load
   margin to ~2500 px on slow connections, so six step posters (52–61 KB each) and two seal poses start downloading
   with the JS; a 1 KB late-discovered chunk React needs to hydrate (the error boundary) then waits ~13 s behind them.
   The hero motion layers (226 KB) follow. This is art, see [Art budgets](#art-budgets).
8. **Font swap shifted the page**: the brand fonts came from plain `@font-face` CSS with a system fallback of a
   different size, found only once the CSS had loaded; they arrived ~1.2 s after first paint and the swap moved
   text (GitHub's runner: CLS 0.13 on landing and FAQ). Now preloaded (61 KB), they arrive with the CSS, before text
   is drawn: first paint ~0.15 s later, no shift. Bricolage (the headings) is also `font-display: optional`: when
   it misses the first frame (a cold Slow 4G visit) headings stay in the fallback for that page (Arial or a clone where the device has one, else Figtree) instead of reflowing the
   hero later; normal networks and every later page get Bricolage.
9. The Logto hosted sign-in page (staging) is 625 KB / 396 KB JS and takes 6 s (Slow 4G) to 18 s (Slow 3G) to paint.
   Not our code; we now preconnect to it.

## What changed (PR #78)

| Fix                                                                                                                                           | Where                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Browser gets only the message namespaces its components use (customers vs staff)                                                              | `src/i18n/client-messages.ts`, guard test walks the import graph     |
| Calendar grid in its own chunk, fetched on idle after `load` or when a picker is touched                                                      | `src/components/ui/date-picker.tsx`, `date-panel.tsx`                |
| Geist Mono not preloaded; Figtree/Bricolage preloaded through `next/font` (in before first paint), with metric-matched fallback faces         | `src/app/fonts.ts`, `fallback-fonts.css`                             |
| Browser-side validation on `zod/mini`                                                                                                         | `problem.ts`, purchase/money/register schemas                        |
| `Cache-Control` for `/brand/*` (1 h fresh, 30 d stale-while-revalidate) and icons (1 d)                                                       | `next.config.ts`                                                     |
| Loader seal: `sizes` matches the drawn width, no high fetch priority; Facts and booking seals sized right (booking's is its LCP, so priority) | `loading-seal.tsx`, `landing-sections.tsx`                           |
| Checkout loads its data and the saved card in parallel                                                                                        | `src/app/bookings/purchase/page.tsx`                                 |
| Preconnect to Logto for signed-out visitors                                                                                                   | `src/app/layout.tsx`                                                 |
| CI budget gate                                                                                                                                | `scripts/ci/perf.sh`, `scripts/perf/budgets.json`, `⚡reusable-perf` |

Already fine, left alone: `/_next/static` is `immutable`; HTML and assets are gzip-compressed by Next; images use
`srcset`/`sizes` with `fetchpriority=high` only on the landing hero poster; pages are server-rendered with
`loading.tsx` skeletons (no client data waterfalls on customer pages); Next prefetches visible links after hydration;
no unused dependencies.

## Numbers

Local production bundle (`PERF_BUILD`), one load per case; "before" is `main` at 1.20.0, "after" is this PR.
Landing and FAQ here are loaded signed in (the gate below loads them signed out).

**Slow 4G · phone · cold** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s         | TBT ms          | CLS             | KB              | JS KB         | Req         |
| --------- | ------------- | ------------- | ------------- | -------------- | --------------- | --------------- | --------------- | ------------- | ----------- |
| landing   | 1.8 → **2.0** | 1.8 → **2.0** | 5.1 → **4.7** | 11.1 → **9.9** | 1244 → **1151** | 0.00 → **0.00** | 1128 → **1041** | 269 → **273** | 48 → **49** |
| faq       | 1.8 → **2.0** | 1.8 → **1.8** | 7.2 → **6.7** | 7.3 → **7.0**  | 220 → **260**   | 0.05 → **0.00** | 1110 → **982**  | 267 → **271** | 45 → **46** |
| sign-in   | 2.9 → **2.4** | 2.4 → **2.3** | 6.0 → **4.8** | 5.9 → **4.7**  | 380 → **261**   | 0.00 → **0.00** | 778 → **555**   | 305 → **297** | 46 → **48** |
| schedules | 2.7 → **1.9** | 1.9 → **1.8** | 5.3 → **4.4** | 5.3 → **4.3**  | 295 → **243**   | 0.00 → **0.00** | 768 → **561**   | 305 → **297** | 46 → **48** |
| trips     | 2.0 → **1.8** | 1.4 → **1.3** | 2.9 → **2.2** | 4.5 → **3.3**  | 603 → **220**   | 0.00 → **0.02** | 910 → **654**   | 359 → **349** | 84 → **85** |
| booking   | 2.6 → **2.0** | 1.8 → **1.8** | 5.1 → **4.5** | 5.1 → **4.4**  | 276 → **127**   | 0.02 → **0.02** | 687 → **538**   | 295 → **282** | 40 → **40** |
| checkout  | 2.3 → **2.3** | 1.9 → **1.9** | 5.5 → **5.4** | 5.5 → **5.3**  | 378 → **411**   | 0.00 → **0.00** | 727 → **580**   | 333 → **324** | 37 → **39** |
| wallet    | 1.9 → **1.8** | 1.9 → **1.7** | 5.5 → **4.3** | 5.5 → **4.2**  | 429 → **112**   | 0.00 → **0.00** | 718 → **554**   | 314 → **283** | 52 → **52** |
| account   | 2.0 → **1.9** | 1.9 → **1.8** | 5.2 → **4.3** | 5.4 → **4.1**  | 426 → **199**   | 0.01 → **0.00** | 663 → **590**   | 274 → **262** | 36 → **37** |

**Slow 3G · phone · cold** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s        | TTI~ s          | TBT ms         | CLS             | KB              | JS KB         | Req         |
| --------- | ------------- | ------------- | --------------- | --------------- | -------------- | --------------- | --------------- | ------------- | ----------- |
| landing   | 7.4 → **6.7** | 5.5 → **5.9** | 23.3 → **22.3** | 38.0 → **35.4** | 2060 → **987** | 0.00 → **0.00** | 1287 → **1161** | 269 → **273** | 51 → **52** |
| faq       | 6.1 → **5.9** | 6.1 → **5.9** | 24.9 → **23.8** | 25.0 → **24.0** | 210 → **113**  | 0.05 → **0.00** | 1110 → **983**  | 267 → **271** | 45 → **46** |
| sign-in   | 8.9 → **7.9** | 8.1 → **7.9** | 19.6 → **16.3** | 19.4 → **16.2** | 420 → **146**  | 0.00 → **0.00** | 768 → **555**   | 305 → **297** | 46 → **47** |
| schedules | 6.9 → **6.0** | 6.1 → **5.9** | 17.6 → **14.3** | 17.4 → **14.3** | 327 → **218**  | 0.00 → **0.00** | 768 → **555**   | 305 → **297** | 46 → **47** |
| trips     | 5.7 → **5.0** | 4.0 → **4.0** | 9.4 → **7.6**   | 14.1 → **11.1** | 564 → **232**  | 0.02 → **0.02** | 897 → **657**   | 359 → **349** | 84 → **85** |
| booking   | 9.4 → **6.9** | 6.2 → **6.1** | 17.1 → **14.8** | 17.0 → **14.7** | 346 → **129**  | 0.02 → **0.02** | 688 → **538**   | 295 → **282** | 40 → **40** |
| checkout  | 6.4 → **6.3** | 6.1 → **5.9** | 18.7 → **15.7** | 18.5 → **15.6** | 276 → **288**  | 0.03 → **0.00** | 727 → **579**   | 333 → **324** | 37 → **39** |
| wallet    | 6.6 → **6.0** | 6.2 → **5.9** | 17.4 → **14.5** | 17.3 → **14.5** | 226 → **143**  | 0.00 → **0.00** | 707 → **546**   | 314 → **283** | 52 → **52** |
| account   | 6.2 → **6.0** | 6.1 → **5.9** | 16.8 → **14.8** | 16.9 → **13.5** | 397 → **129**  | 0.01 → **0.00** | 676 → **593**   | 274 → **262** | 36 → **37** |

**Slow 4G · phone · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s        | TBT ms          | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | ------------- | --------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 1.2 → **0.7** | 0.7 → **0.7** | 1.3 → **1.2** | 6.0 → **5.5** | 1031 → **1119** | 0.00 → **0.00** | 346 → **244** | 0 → **0** | 48 → **49** |
| faq       | 1.2 → **0.7** | 0.7 → **0.7** | 1.4 → **1.1** | 1.6 → **1.0** | 14 → **0**      | 0.00 → **0.00** | 330 → **237** | 0 → **0** | 45 → **46** |
| sign-in   | 2.2 → **1.5** | 1.3 → **1.4** | 2.0 → **1.8** | 1.8 → **1.5** | 33 → **3**      | 0.00 → **0.00** | 220 → **54**  | 0 → **0** | 46 → **48** |
| schedules | 1.6 → **0.9** | 0.7 → **0.7** | 1.5 → **1.3** | 1.4 → **0.9** | 16 → **10**     | 0.00 → **0.00** | 215 → **56**  | 0 → **0** | 46 → **48** |
| trips     | 1.6 → **1.3** | 0.9 → **0.8** | 2.2 → **1.7** | 3.3 → **2.9** | 527 → **252**   | 0.00 → **0.00** | 227 → **95**  | 0 → **0** | 81 → **82** |
| booking   | 1.2 → **1.2** | 0.7 → **0.7** | 1.2 → **1.4** | 1.0 → **1.9** | 0 → **62**      | 0.02 → **0.00** | 143 → **50**  | 0 → **0** | 40 → **40** |
| checkout  | 1.2 → **1.4** | 0.7 → **0.7** | 1.3 → **1.7** | 1.1 → **1.3** | 6 → **153**     | 0.00 → **0.00** | 145 → **47**  | 0 → **0** | 37 → **39** |
| wallet    | 1.0 → **0.8** | 0.9 → **0.8** | 1.2 → **1.1** | 1.0 → **0.9** | 0 → **2**       | 0.00 → **0.00** | 156 → **56**  | 0 → **0** | 52 → **52** |
| account   | 0.9 → **0.9** | 0.8 → **0.7** | 1.5 → **1.1** | 1.4 → **0.9** | 5 → **0**       | 0.00 → **0.00** | 147 → **52**  | 0 → **0** | 36 → **37** |

**Slow 4G · desktop · cold** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s        | TBT ms        | CLS             | KB             | JS KB         | Req         |
| --------- | ------------- | ------------- | ------------- | ------------- | ------------- | --------------- | -------------- | ------------- | ----------- |
| landing   | 1.9 → **2.0** | 1.7 → **1.8** | 4.9 → **4.5** | 9.5 → **8.2** | 393 → **509** | 0.00 → **0.00** | 1022 → **938** | 269 → **273** | 48 → **49** |
| faq       | 1.9 → **1.9** | 1.8 → **1.8** | 6.3 → **5.9** | 6.5 → **6.1** | 338 → **158** | 0.01 → **0.00** | 969 → **874**  | 267 → **271** | 46 → **47** |
| sign-in   | 2.5 → **2.4** | 2.4 → **2.3** | 5.7 → **5.0** | 5.6 → **4.8** | 289 → **163** | 0.01 → **0.00** | 760 → **589**  | 305 → **297** | 49 → **51** |
| schedules | 2.3 → **1.8** | 1.9 → **1.8** | 5.2 → **4.5** | 5.1 → **4.3** | 450 → **253** | 0.00 → **0.00** | 759 → **588**  | 305 → **297** | 49 → **51** |
| trips     | 1.9 → **1.7** | 1.2 → **1.1** | 2.6 → **2.2** | 4.5 → **3.6** | 566 → **263** | 0.00 → **0.00** | 894 → **693**  | 359 → **349** | 90 → **91** |
| booking   | 2.3 → **2.2** | 1.8 → **1.8** | 5.4 → **4.8** | 6.3 → **4.7** | 309 → **188** | 0.03 → **0.03** | 688 → **569**  | 295 → **282** | 42 → **42** |
| checkout  | 2.4 → **2.2** | 1.8 → **1.8** | — → **5.0**   | 5.2 → **4.8** | 447 → **291** | 0.09 → **0.09** | 788 → **615**  | 333 → **324** | 53 → **47** |
| wallet    | 2.4 → **2.9** | 1.9 → **1.8** | 5.1 → **4.6** | 5.1 → **4.5** | 383 → **172** | 0.02 → **0.00** | 707 → **584**  | 314 → **283** | 53 → **53** |
| account   | 2.8 → **4.2** | 2.0 → **1.7** | 5.1 → **4.6** | 5.3 → **4.7** | 526 → **372** | 0.18 → **0.00** | 664 → **620**  | 274 → **262** | 38 → **39** |

In short: on the app pages time to usable is ~10–25 % shorter and the first load 12–30 % lighter; a returning
visitor downloads 50–80 % less (cacheable art and icons, and the HTML no longer carries every catalog). Landing and FAQ
paint ~0.2 s later (LCP 1.8 → 2.0 s, still under 2.5 s): the brand fonts are now preloaded so they are in before text
is drawn, which removed the font-swap layout shift (CLS 0.13 on the CI runner). JS KB on landing/FAQ reads +4 KB
because the window now includes the calendar chunk fetched on idle _after_ the page is usable. Single runs on a busy
machine: differences under ~15 % in the time columns are noise; the byte columns are exact. Measured before the
paintings PR (#77) merged; its art changes the landing image bytes, not the code paths above.

<details><summary>All cases (Slow 3G warm, desktop)</summary>

**Slow 4G · desktop · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s        | TBT ms        | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | ------------- | ------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 1.3 → **0.9** | 0.8 → **0.7** | 1.4 → **1.3** | 3.0 → **1.3** | 61 → **9**    | 0.01 → **0.00** | 264 → **160** | 0 → **0** | 48 → **49** |
| faq       | 1.2 → **0.7** | 0.8 → **0.7** | 1.6 → **1.1** | 2.1 → **1.2** | 84 → **21**   | 0.01 → **0.00** | 311 → **215** | 0 → **0** | 46 → **47** |
| sign-in   | 2.3 → **1.4** | 1.3 → **1.2** | 2.3 → **1.7** | 2.0 → **1.4** | 74 → **3**    | 0.00 → **0.00** | 221 → **90**  | 0 → **0** | 49 → **51** |
| schedules | 1.0 → **0.9** | 0.9 → **0.8** | 1.7 → **1.2** | 1.5 → **1.0** | 92 → **5**    | 0.00 → **0.00** | 228 → **54**  | 0 → **0** | 49 → **51** |
| trips     | 1.5 → **1.4** | 0.8 → **0.7** | 2.0 → **1.6** | 3.2 → **3.2** | 551 → **328** | 0.00 → **0.00** | 229 → **104** | 0 → **0** | 90 → **91** |
| booking   | 1.3 → **0.8** | 1.0 → **0.7** | 1.7 → **1.1** | 1.7 → **0.9** | 36 → **0**    | 0.00 → **0.00** | 149 → **49**  | 0 → **0** | 42 → **42** |
| checkout  | 0.9 → **1.5** | 0.7 → **0.7** | — → **1.5**   | 1.3 → **1.1** | 43 → **10**   | 0.00 → **0.00** | 222 → **51**  | 0 → **0** | 53 → **47** |
| wallet    | 1.3 → **0.9** | 0.9 → **0.7** | 1.3 → **1.1** | 1.0 → **0.9** | 0 → **0**     | 0.00 → **0.05** | 152 → **58**  | 0 → **0** | 53 → **53** |
| account   | 1.4 → **1.5** | 0.8 → **0.7** | 1.3 → **1.5** | 1.2 → **0.8** | 3 → **0**     | 0.18 → **0.18** | 152 → **55**  | 0 → **0** | 38 → **39** |

**Slow 3G · phone · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s          | TBT ms          | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | --------------- | --------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 4.1 → **2.2** | 2.2 → **2.2** | 4.0 → **3.5** | 20.2 → **17.9** | 1084 → **3800** | 0.00 → **0.00** | 489 → **353** | 0 → **0** | 51 → **52** |
| faq       | 4.1 → **2.3** | 2.2 → **2.2** | 4.2 → **3.6** | 4.4 → **3.9**   | 17 → **42**     | 0.00 → **0.00** | 330 → **237** | 0 → **0** | 45 → **46** |
| sign-in   | 5.1 → **5.2** | 4.2 → **4.2** | 5.8 → **5.3** | 5.8 → **5.0**   | 73 → **7**      | 0.00 → **0.00** | 154 → **54**  | 0 → **0** | 45 → **48** |
| schedules | 3.6 → **2.4** | 2.2 → **2.2** | 4.0 → **3.3** | 3.8 → **2.9**   | 35 → **0**      | 0.00 → **0.00** | 150 → **52**  | 0 → **0** | 45 → **48** |
| trips     | 2.8 → **2.9** | 2.7 → **2.3** | 4.6 → **3.7** | 8.9 → **7.8**   | 357 → **138**   | 0.02 → **0.00** | 233 → **101** | 0 → **0** | 82 → **85** |
| booking   | 4.2 → **2.4** | 2.2 → **2.2** | 3.8 → **3.0** | 3.5 → **2.8**   | 35 → **0**      | 0.00 → **0.02** | 143 → **49**  | 0 → **0** | 40 → **40** |
| checkout  | 3.6 → **2.7** | 2.2 → **2.2** | 3.7 → **3.2** | 3.5 → **2.9**   | 0 → **21**      | 0.00 → **0.00** | 151 → **48**  | 0 → **0** | 37 → **39** |
| wallet    | 2.3 → **2.3** | 2.2 → **2.2** | 3.6 → **3.0** | 3.5 → **2.8**   | 0 → **0**       | 0.00 → **0.00** | 154 → **61**  | 0 → **0** | 52 → **52** |
| account   | 3.1 → **2.4** | 2.3 → **2.2** | 3.7 → **3.0** | 3.5 → **2.8**   | 0 → **0**       | 0.00 → **0.00** | 141 → **88**  | 0 → **0** | 36 → **37** |

**Slow 3G · desktop · cold** (before → **after**)

| Page      | LCP s          | FCP s         | Usable s        | TTI~ s          | TBT ms        | CLS             | KB              | JS KB         | Req         |
| --------- | -------------- | ------------- | --------------- | --------------- | ------------- | --------------- | --------------- | ------------- | ----------- |
| landing   | 6.9 → **6.7**  | 5.5 → **5.6** | 21.1 → **19.8** | 31.8 → **31.4** | 179 → **499** | 0.00 → **0.00** | 1162 → **1079** | 269 → **273** | 52 → **53** |
| faq       | 5.5 → **5.9**  | 5.5 → **5.9** | 22.3 → **22.2** | 22.6 → **22.4** | 340 → **165** | 0.02 → **0.00** | 956 → **869**   | 267 → **271** | 46 → **47** |
| sign-in   | 9.0 → **8.8**  | 8.1 → **7.9** | 18.7 → **17.2** | 24.7 → **17.1** | 356 → **138** | 0.01 → **0.00** | 697 → **590**   | 305 → **297** | 48 → **50** |
| schedules | 7.1 → **6.0**  | 6.2 → **5.9** | 16.8 → **14.8** | 16.7 → **14.6** | 434 → **230** | 0.01 → **0.00** | 707 → **589**   | 305 → **297** | 48 → **50** |
| trips     | 4.4 → **3.6**  | 2.8 → **2.4** | 7.9 → **5.9**   | 17.3 → **9.5**  | 775 → **472** | 0.01 → **0.01** | 832 → **691**   | 359 → **349** | 89 → **90** |
| booking   | 6.6 → **7.0**  | 6.2 → **6.1** | 17.1 → **15.1** | 21.1 → **15.0** | 396 → **129** | 0.03 → **0.00** | 682 → **570**   | 295 → **282** | 42 → **42** |
| checkout  | 6.5 → **6.3**  | 6.1 → **5.9** | — → **17.1**    | 18.2 → **17.0** | 427 → **274** | 0.09 → **0.09** | 803 → **615**   | 333 → **324** | 53 → **47** |
| wallet    | 6.5 → **10.2** | 6.3 → **5.9** | 17.4 → **16.0** | 17.4 → **15.9** | 280 → **211** | 0.00 → **0.00** | 706 → **584**   | 314 → **283** | 53 → **53** |
| account   | 6.3 → **11.2** | 6.2 → **5.9** | 15.9 → **16.2** | 15.8 → **16.0** | 255 → **171** | 0.18 → **0.00** | 665 → **620**   | 274 → **262** | 38 → **39** |

**Slow 3G · desktop · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s          | TBT ms        | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | --------------- | ------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 4.2 → **2.4** | 2.2 → **2.3** | 4.2 → **3.6** | 17.6 → **11.9** | 70 → **53**   | 0.00 → **0.02** | 396 → **302** | 0 → **0** | 52 → **53** |
| faq       | 2.2 → **2.3** | 2.2 → **2.2** | 4.3 → **3.5** | 4.6 → **3.7**   | 92 → **39**   | 0.00 → **0.02** | 306 → **213** | 0 → **0** | 46 → **47** |
| sign-in   | 5.6 → **5.1** | 4.3 → **4.2** | 6.0 → **5.2** | 5.8 → **5.0**   | 65 → **55**   | 0.00 → **0.00** | 150 → **57**  | 0 → **0** | 48 → **51** |
| schedules | 2.4 → **2.4** | 2.2 → **2.2** | 4.0 → **3.2** | 3.9 → **2.9**   | 141 → **6**   | 0.00 → **0.00** | 153 → **51**  | 0 → **0** | 48 → **51** |
| trips     | 3.5 → **2.8** | 2.4 → **2.3** | 4.2 → **3.7** | 8.3 → **7.7**   | 568 → **220** | 0.00 → **0.00** | 220 → **99**  | 0 → **0** | 88 → **91** |
| booking   | 4.1 → **2.4** | 2.2 → **2.2** | 3.7 → **3.0** | 3.5 → **2.8**   | 0 → **0**     | 0.03 → **0.03** | 143 → **51**  | 0 → **0** | 42 → **42** |
| checkout  | 3.6 → **2.7** | 2.2 → **2.3** | — → **3.1**   | 26.1 → **2.9**  | 23 → **0**    | 0.09 → **0.16** | 293 → **54**  | 0 → **0** | 53 → **47** |
| wallet    | 4.1 → **2.4** | 2.4 → **2.2** | 3.8 → **3.0** | 3.7 → **2.8**   | 115 → **0**   | 0.05 → **0.05** | 157 → **58**  | 0 → **0** | 53 → **53** |
| account   | 4.3 → **2.4** | 2.1 → **2.2** | 3.7 → **3.0** | 3.6 → **2.8**   | 17 → **0**    | 0.18 → **0.18** | 152 → **50**  | 0 → **0** | 38 → **39** |

</details>

**Staging (before; public pages only, real HTTP/2 + gzip).** Signed-in pages need an account there, so they were
measured locally only. `sign-in` on staging ends on Logto's hosted page (its own 625 KB, 396 KB of JS):

| Page    | Case           | LCP s | FCP s | Usable s       | KB   | JS KB |
| ------- | -------------- | ----- | ----- | -------------- | ---- | ----- |
| landing | slow4g phone   | 3.4   | 3.4   | 5.0            | 1059 | 267   |
| landing | slow4g desktop | 2.4   | 2.4   | 5.3            | 1012 | 267   |
| landing | slow3g phone   | 6.4   | 6.4   | 23.7           | 1277 | 267   |
| landing | slow3g desktop | 10.8  | 10.8  | 15.1           | 1152 | 267   |
| faq     | slow4g phone   | 3.5   | 3.5   | 5.1            | 1101 | 266   |
| faq     | slow4g desktop | 3.4   | 3.4   | 5.0            | 947  | 266   |
| faq     | slow3g phone   | 11.1  | 11.1  | 15.6           | 1101 | 266   |
| faq     | slow3g desktop | 10.9  | 10.9  | 15.4           | 947  | 266   |
| sign-in | slow4g phone   | 6.1   | 6.1   | — (Logto page) | 625  | 396   |
| sign-in | slow4g desktop | 6.3   | 6.3   | — (Logto page) | 625  | 396   |
| sign-in | slow3g phone   | 18.3  | 18.3  | — (Logto page) | 625  | 396   |
| sign-in | slow3g desktop | 18.2  | 18.2  | — (Logto page) | 625  | 396   |

## CI budgets

`scripts/ci/perf.sh` (job **Performance Budget**) builds the `PERF_BUILD` bundle, serves it against the mock zinc
(signed-in pages) plus a second instance with no sign-in (landing, FAQ), and loads each case 3 times on **Slow 4G +
4x CPU, cold cache**. The median must stay within `scripts/perf/budgets.json`; a load that ends on the wrong URL, an
error page, never gets its main control usable or leaves a page request unfinished is retried, then fails the job.
Before that, `scripts/perf/lazy-calendar.mjs` checks on the same build that the calendar stays out of the first load
and that a picker opened before it arrives keeps focus and works once it does (`next dev`, which the E2E suite uses,
loads that chunk with the page, so only a production build can show this).

| Page             | LCP ≤ | Usable ≤ | CLS ≤ | JS ≤   | Transfer ≤ | GitHub runner (first run) |
| ---------------- | ----- | -------- | ----- | ------ | ---------- | ------------------------- |
| Landing, phone   | 2.5 s | 6.0 s    | 0.1   | 295 KB | 1100 KB    | LCP 1.6 s, usable 4.4 s   |
| Landing, desktop | 2.5 s | 6.0 s    | 0.1   | 295 KB | 1050 KB    | LCP 1.6 s, usable 4.4 s   |
| FAQ, phone       | 2.5 s | 8.5 s    | 0.1   | 295 KB | 1150 KB    | LCP 1.6 s, usable 6.9 s   |
| Book, phone      | 3.0 s | 6.0 s    | 0.1   | 320 KB | 650 KB     | LCP 1.6 s, usable 4.4 s   |
| Book, desktop    | 3.0 s | 6.0 s    | 0.1   | 320 KB | 680 KB     | LCP 1.6 s, usable 4.4 s   |
| Trips, phone     | 2.5 s | 4.0 s    | 0.1   | 375 KB | 750 KB     | LCP 1.2 s, usable 1.7 s   |
| Booking, phone   | 3.0 s | 6.0 s    | 0.1   | 305 KB | 680 KB     | LCP 1.6 s, usable 4.5 s   |
| Checkout, phone  | 3.0 s | 6.0 s    | 0.1   | 350 KB | 680 KB     | LCP 1.6 s, usable 4.5 s   |
| Account, phone   | 2.5 s | 6.0 s    | 0.1   | 285 KB | 680 KB     | LCP 1.6 s, usable 4.3 s   |

How they were picked: times are the measured median plus ~35 % (runner noise; LCP never above Google's 2.5 s "good"
line where we already meet it), JS is today plus ~8 % (bytes are exact, so this is the line that catches a new heavy
dependency), transfer is today plus ~15 % (it includes art, so it also holds the art budgets below). CLS ≤ 0.1 is
Google's "good". To move a budget, change `budgets.json` in the same PR and say why.

## Art budgets

For the paintings work (`feat/painted-everywhere`). Phones are the tight case: at 3x density they take the
**largest** `srcset` file, and on a slow connection Chrome starts every lazy image within ~2500 px of the screen
together with the page's JS. Sizes are the file on the wire.

| Asset                                                        | Budget (each)                                | Today                                                |
| ------------------------------------------------------------ | -------------------------------------------- | ---------------------------------------------------- |
| `src/app/icon.png` (favicon, every cold visit)               | **96×96 palette PNG ≤ 6 KB**                 | 512 px, 355 KB since #77 ✗                           |
| `src/app/apple-icon.png` (opaque RGB, 180×180)               | ≤ 20 KB                                      | 50 KB since #77 ✗                                    |
| Hero poster (the landing LCP) `landing/hero/poster-*.avif`   | 480w ≤ 12 KB · 1008w ≤ 25 KB · 1200w ≤ 35 KB | 10 / 22 / 34 KB ✓                                    |
| Scene posters below the fold `landing/{scene}/poster-*.avif` | 480w ≤ 12 KB · 960w ≤ 25 KB · 1088w ≤ 30 KB  | ~20 / 45–51 / 52–61 KB ✗                             |
| Motion layers, per scene, all files together                 | **≤ 120 KB**, no single layer > 40 KB        | hero 226 KB; `seal.webp` 122 KB, `why.webp` 123 KB ✗ |
| Seal poses `seal/{pose}-*.webp`                              | 360w ≤ 20 KB · 720w ≤ 40 KB · 1080w ≤ 60 KB  | 60 / 132 / 233 KB since #77 (was 37 / 78 / 122) ✗    |
| Step art `step{n}-*.webp`                                    | 480w ≤ 25 KB · 960w ≤ 60 KB                  | 51–57 / 140–160 KB ✗                                 |
| FAQ illustrations (WIP `public/brand/faq/*.webp`)            | ≤ 12 KB, lazy                                | 9–12 KB ✓                                            |
| **All images fetched by a cold Slow 4G phone landing load**  | **≤ 300 KB**                                 | ~530 KB                                              |

And three loading rules for `landing-scene.tsx` (scene components are the paintings work's, so not changed here):

1. Start the motion layers only after the `load` event and an idle callback, never during the first load.
2. Skip motion entirely (keep the poster) when `navigator.connection?.saveData` is on or `effectiveType` is
   `slow-2g` / `2g` / `3g`.
3. Give below-the-fold posters their `src` only when they come within ~1 screen (an IntersectionObserver), instead of
   native `loading="lazy"` (whose slow-network margin is ~2500 px, which pulls all six in during the first load).

A repainted file under `public/brand` keeps its name, so browsers may keep the old one for up to an hour (then they
refresh it in the background); give a repaint a new file name when it must show at once.

## Next steps (not in this PR)

- **Brotli at the ingress**: Next only gzips; Brotli would cut JS/HTML another ~15–20 %. Infra change.
- **Landing motion**: start the painted layers only after `load` + idle, and skip them on Save-Data / 2g / 3g
  (`landing-scene.tsx`, owned by the paintings work).
- **Logto sign-in page**: 396 KB of JS on the hosted page; a lighter Logto theme would help the sign-in step most.
