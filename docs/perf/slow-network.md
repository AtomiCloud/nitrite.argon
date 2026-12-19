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

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s          | TBT ms         | CLS             | KB              | JS KB         | Req         |
| --------- | ------------- | ------------- | ------------- | --------------- | -------------- | --------------- | --------------- | ------------- | ----------- |
| landing   | 1.8 → **1.7** | 1.8 → **1.7** | 5.1 → **4.6** | 11.1 → **10.7** | 1244 → **956** | 0.00 → **0.00** | 1128 → **1032** | 269 → **273** | 48 → **49** |
| faq       | 1.8 → **1.8** | 1.8 → **1.8** | 7.2 → **7.3** | 7.3 → **7.4**   | 220 → **311**  | 0.05 → **0.02** | 1110 → **1048** | 267 → **271** | 45 → **47** |
| sign-in   | 2.9 → **3.4** | 2.4 → **2.2** | 6.0 → **5.5** | 5.9 → **5.4**   | 380 → **491**  | 0.00 → **0.00** | 778 → **556**   | 305 → **297** | 46 → **48** |
| schedules | 2.7 → **2.5** | 1.9 → **1.6** | 5.3 → **4.6** | 5.3 → **4.5**   | 295 → **252**  | 0.00 → **0.00** | 768 → **560**   | 305 → **297** | 46 → **48** |
| trips     | 2.0 → **1.8** | 1.4 → **1.3** | 2.9 → **2.5** | 4.5 → **6.4**   | 603 → **565**  | 0.00 → **0.02** | 910 → **657**   | 359 → **349** | 84 → **85** |
| booking   | 2.6 → **2.1** | 1.8 → **1.8** | 5.1 → **5.4** | 5.1 → **6.0**   | 276 → **685**  | 0.02 → **0.02** | 687 → **535**   | 295 → **282** | 40 → **40** |
| checkout  | 2.3 → **2.0** | 1.9 → **1.6** | 5.5 → **4.8** | 5.5 → **4.6**   | 378 → **256**  | 0.00 → **0.00** | 727 → **580**   | 333 → **324** | 37 → **39** |
| wallet    | 1.9 → **1.8** | 1.9 → **1.6** | 5.5 → **4.7** | 5.5 → **4.6**   | 429 → **268**  | 0.00 → **0.00** | 718 → **539**   | 314 → **283** | 52 → **52** |
| account   | 2.0 → **1.7** | 1.9 → **1.6** | 5.2 → **4.6** | 5.4 → **4.6**   | 426 → **234**  | 0.01 → **0.01** | 663 → **586**   | 274 → **262** | 36 → **37** |

**Slow 3G · phone · cold** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s        | TTI~ s          | TBT ms          | CLS             | KB              | JS KB         | Req         |
| --------- | ------------- | ------------- | --------------- | --------------- | --------------- | --------------- | --------------- | ------------- | ----------- |
| landing   | 7.4 → **5.5** | 5.5 → **5.5** | 23.3 → **22.8** | 38.0 → **35.8** | 2060 → **1271** | 0.00 → **0.00** | 1287 → **1149** | 269 → **273** | 51 → **52** |
| faq       | 6.1 → **5.4** | 6.1 → **5.4** | 24.9 → **24.6** | 25.0 → **25.1** | 210 → **315**   | 0.05 → **0.02** | 1110 → **1047** | 267 → **271** | 45 → **47** |
| sign-in   | 8.9 → **8.5** | 8.1 → **7.5** | 19.6 → **17.9** | 19.4 → **17.8** | 420 → **576**   | 0.00 → **0.00** | 768 → **555**   | 305 → **297** | 46 → **48** |
| schedules | 6.9 → **6.1** | 6.1 → **5.2** | 17.6 → **15.4** | 17.4 → **19.9** | 327 → **226**   | 0.00 → **0.00** | 768 → **557**   | 305 → **297** | 46 → **48** |
| trips     | 5.7 → **5.0** | 4.0 → **4.1** | 9.4 → **7.6**   | 14.1 → **11.1** | 564 → **221**   | 0.02 → **0.02** | 897 → **645**   | 359 → **349** | 84 → **85** |
| booking   | 9.4 → **6.3** | 6.2 → **5.9** | 17.1 → **16.1** | 17.0 → **19.7** | 346 → **351**   | 0.02 → **0.02** | 688 → **536**   | 295 → **282** | 40 → **40** |
| checkout  | 6.4 → **5.6** | 6.1 → **5.2** | 18.7 → **15.8** | 18.5 → **15.6** | 276 → **303**   | 0.03 → **0.00** | 727 → **575**   | 333 → **324** | 37 → **39** |
| wallet    | 6.6 → **5.6** | 6.2 → **5.4** | 17.4 → **15.7** | 17.3 → **18.6** | 226 → **253**   | 0.00 → **0.00** | 707 → **542**   | 314 → **283** | 52 → **52** |
| account   | 6.2 → **5.4** | 6.1 → **5.4** | 16.8 → **15.3** | 16.9 → **15.3** | 397 → **433**   | 0.01 → **0.01** | 676 → **581**   | 274 → **262** | 36 → **37** |

**Slow 4G · phone · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s        | TBT ms          | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | ------------- | --------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 1.2 → **1.3** | 0.7 → **1.3** | 1.3 → **2.1** | 6.0 → **5.9** | 1031 → **1024** | 0.00 → **0.00** | 346 → **238** | 0 → **0** | 48 → **49** |
| faq       | 1.2 → **1.0** | 0.7 → **1.0** | 1.4 → **1.9** | 1.6 → **1.6** | 14 → **132**    | 0.00 → **0.00** | 330 → **228** | 0 → **0** | 45 → **47** |
| sign-in   | 2.2 → **1.9** | 1.3 → **1.3** | 2.0 → **2.0** | 1.8 → **1.5** | 33 → **0**      | 0.00 → **0.00** | 220 → **47**  | 0 → **0** | 46 → **48** |
| schedules | 1.6 → **0.8** | 0.7 → **0.7** | 1.5 → **1.3** | 1.4 → **0.9** | 16 → **0**      | 0.00 → **0.00** | 215 → **50**  | 0 → **0** | 46 → **48** |
| trips     | 1.6 → **0.9** | 0.9 → **0.7** | 2.2 → **1.6** | 3.3 → **3.4** | 527 → **244**   | 0.00 → **0.02** | 227 → **96**  | 0 → **0** | 81 → **85** |
| booking   | 1.2 → **1.0** | 0.7 → **0.9** | 1.2 → **1.5** | 1.0 → **2.5** | 0 → **36**      | 0.02 → **0.02** | 143 → **54**  | 0 → **0** | 40 → **40** |
| checkout  | 1.2 → **0.8** | 0.7 → **0.7** | 1.3 → **1.3** | 1.1 → **1.0** | 6 → **29**      | 0.00 → **0.00** | 145 → **49**  | 0 → **0** | 37 → **39** |
| wallet    | 1.0 → **0.9** | 0.9 → **0.7** | 1.2 → **1.4** | 1.0 → **1.2** | 0 → **3**       | 0.00 → **0.00** | 156 → **50**  | 0 → **0** | 52 → **52** |
| account   | 0.9 → **0.9** | 0.8 → **0.8** | 1.5 → **1.2** | 1.4 → **0.9** | 5 → **0**       | 0.00 → **0.00** | 147 → **47**  | 0 → **0** | 36 → **37** |

**Slow 4G · desktop · cold** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s        | TBT ms         | CLS             | KB             | JS KB         | Req         |
| --------- | ------------- | ------------- | ------------- | ------------- | -------------- | --------------- | -------------- | ------------- | ----------- |
| landing   | 1.9 → **1.7** | 1.7 → **1.7** | 4.9 → **4.5** | 9.5 → **8.2** | 393 → **433**  | 0.00 → **0.00** | 1022 → **928** | 269 → **273** | 48 → **49** |
| faq       | 1.9 → **1.7** | 1.8 → **1.7** | 6.3 → **7.2** | 6.5 → **7.2** | 338 → **882**  | 0.01 → **0.01** | 969 → **932**  | 267 → **271** | 46 → **48** |
| sign-in   | 2.5 → **3.9** | 2.4 → **2.3** | 5.7 → **5.7** | 5.6 → **6.3** | 289 → **1074** | 0.01 → **0.00** | 760 → **583**  | 305 → **297** | 49 → **51** |
| schedules | 2.3 → **3.0** | 1.9 → **2.0** | 5.2 → **4.7** | 5.1 → **4.6** | 450 → **504**  | 0.00 → **0.00** | 759 → **588**  | 305 → **297** | 49 → **51** |
| trips     | 1.9 → **2.1** | 1.2 → **1.2** | 2.6 → **2.6** | 4.5 → **4.8** | 566 → **1028** | 0.00 → **0.01** | 894 → **701**  | 359 → **349** | 90 → **91** |
| booking   | 2.3 → **2.5** | 1.8 → **2.0** | 5.4 → **5.4** | 6.3 → **6.2** | 309 → **535**  | 0.03 → **0.03** | 688 → **563**  | 295 → **282** | 42 → **42** |
| checkout  | 2.4 → **2.5** | 1.8 → **2.2** | — → **5.6**   | 5.2 → **5.4** | 447 → **515**  | 0.09 → **0.09** | 788 → **608**  | 333 → **324** | 53 → **47** |
| wallet    | 2.4 → **3.4** | 1.9 → **1.9** | 5.1 → **5.0** | 5.1 → **4.9** | 383 → **397**  | 0.02 → **0.06** | 707 → **574**  | 314 → **283** | 53 → **53** |
| account   | 2.8 → **2.8** | 2.0 → **1.7** | 5.1 → **5.0** | 5.3 → **4.8** | 526 → **398**  | 0.18 → **0.18** | 664 → **616**  | 274 → **262** | 38 → **39** |

In short: on the app pages time to usable is ~10–20 % shorter, LCP ~10–30 % shorter and the first load 12–30 %
lighter; a returning visitor downloads 50–80 % less (cacheable art and icons, and the HTML no longer carries every
catalog). JS KB on landing/FAQ reads +4 KB because the measurement window now includes the calendar chunk fetched on
idle _after_ the page is usable. Single runs on a busy machine: differences under ~15 % in the time columns are noise
(e.g. booking "usable"); the byte columns are exact.

<details><summary>All cases (Slow 3G warm, desktop)</summary>

**Slow 4G · desktop · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s        | TBT ms        | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | ------------- | ------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 1.3 → **0.9** | 0.8 → **0.9** | 1.4 → **1.1** | 3.0 → **5.0** | 61 → **163**  | 0.01 → **0.00** | 264 → **172** | 0 → **0** | 48 → **49** |
| faq       | 1.2 → **0.9** | 0.8 → **0.9** | 1.6 → **1.5** | 2.1 → **4.0** | 84 → **132**  | 0.01 → **0.00** | 311 → **217** | 0 → **0** | 46 → **48** |
| sign-in   | 2.3 → **2.4** | 1.3 → **1.5** | 2.3 → **2.2** | 2.0 → **2.0** | 74 → **69**   | 0.00 → **0.00** | 221 → **56**  | 0 → **0** | 49 → **51** |
| schedules | 1.0 → **0.9** | 0.9 → **0.7** | 1.7 → **1.5** | 1.5 → **1.3** | 92 → **146**  | 0.00 → **0.00** | 228 → **48**  | 0 → **0** | 49 → **51** |
| trips     | 1.5 → **1.4** | 0.8 → **0.9** | 2.0 → **1.9** | 3.2 → **5.9** | 551 → **468** | 0.00 → **0.00** | 229 → **99**  | 0 → **0** | 90 → **89** |
| booking   | 1.3 → **1.2** | 1.0 → **1.0** | 1.7 → **1.7** | 1.7 → **3.9** | 36 → **96**   | 0.00 → **0.00** | 149 → **43**  | 0 → **0** | 42 → **42** |
| checkout  | 0.9 → **1.5** | 0.7 → **0.8** | — → **1.6**   | 1.3 → **1.4** | 43 → **42**   | 0.00 → **0.09** | 222 → **45**  | 0 → **0** | 53 → **47** |
| wallet    | 1.3 → **1.3** | 0.9 → **1.0** | 1.3 → **1.8** | 1.0 → **1.5** | 0 → **20**    | 0.00 → **0.00** | 152 → **62**  | 0 → **0** | 53 → **53** |
| account   | 1.4 → **1.0** | 0.8 → **0.8** | 1.3 → **1.3** | 1.2 → **1.2** | 3 → **14**    | 0.18 → **0.00** | 152 → **44**  | 0 → **0** | 38 → **39** |

**Slow 3G · phone · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s          | TBT ms          | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | --------------- | --------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 4.1 → **2.4** | 2.2 → **2.4** | 4.0 → **3.8** | 20.2 → **17.9** | 1084 → **5177** | 0.00 → **0.00** | 489 → **346** | 0 → **0** | 51 → **52** |
| faq       | 4.1 → **2.4** | 2.2 → **2.4** | 4.2 → **3.7** | 4.4 → **4.0**   | 17 → **23**     | 0.00 → **0.00** | 330 → **244** | 0 → **0** | 45 → **47** |
| sign-in   | 5.1 → **4.7** | 4.2 → **4.3** | 5.8 → **5.6** | 5.8 → **5.5**   | 73 → **47**     | 0.00 → **0.00** | 154 → **47**  | 0 → **0** | 45 → **48** |
| schedules | 3.6 → **3.5** | 2.2 → **2.5** | 4.0 → **3.8** | 3.8 → **3.7**   | 35 → **170**    | 0.00 → **0.00** | 150 → **50**  | 0 → **0** | 45 → **48** |
| trips     | 2.8 → **3.0** | 2.7 → **2.2** | 4.6 → **3.6** | 8.9 → **7.7**   | 357 → **367**   | 0.02 → **0.00** | 233 → **87**  | 0 → **0** | 82 → **82** |
| booking   | 4.2 → **2.5** | 2.2 → **2.5** | 3.8 → **3.1** | 3.5 → **7.0**   | 35 → **20**     | 0.00 → **0.02** | 143 → **56**  | 0 → **0** | 40 → **40** |
| checkout  | 3.6 → **2.8** | 2.2 → **2.3** | 3.7 → **3.5** | 3.5 → **3.6**   | 0 → **89**      | 0.00 → **0.00** | 151 → **45**  | 0 → **0** | 37 → **39** |
| wallet    | 2.3 → **2.5** | 2.2 → **2.4** | 3.6 → **3.1** | 3.5 → **3.0**   | 0 → **19**      | 0.00 → **0.00** | 154 → **52**  | 0 → **0** | 52 → **52** |
| account   | 3.1 → **3.3** | 2.3 → **2.3** | 3.7 → **3.4** | 3.5 → **3.2**   | 0 → **117**     | 0.00 → **0.00** | 141 → **48**  | 0 → **0** | 36 → **37** |

**Slow 3G · desktop · cold** (before → **after**)

| Page      | LCP s          | FCP s         | Usable s        | TTI~ s          | TBT ms        | CLS             | KB              | JS KB         | Req         |
| --------- | -------------- | ------------- | --------------- | --------------- | ------------- | --------------- | --------------- | ------------- | ----------- |
| landing   | 6.9 → **5.3**  | 5.5 → **5.3** | 21.1 → **21.8** | 31.8 → **34.2** | 179 → **765** | 0.00 → **0.00** | 1162 → **1065** | 269 → **273** | 52 → **53** |
| faq       | 5.5 → **5.3**  | 5.5 → **5.3** | 22.3 → **22.2** | 22.6 → **22.6** | 340 → **730** | 0.02 → **0.02** | 956 → **932**   | 267 → **271** | 46 → **48** |
| sign-in   | 9.0 → **8.3**  | 8.1 → **7.3** | 18.7 → **17.6** | 24.7 → **17.5** | 356 → **412** | 0.01 → **0.00** | 697 → **583**   | 305 → **297** | 48 → **51** |
| schedules | 7.1 → **6.5**  | 6.2 → **5.5** | 16.8 → **15.9** | 16.7 → **15.7** | 434 → **506** | 0.01 → **0.00** | 707 → **585**   | 305 → **297** | 48 → **51** |
| trips     | 4.4 → **3.0**  | 2.8 → **2.4** | 7.9 → **5.8**   | 17.3 → **11.4** | 775 → **747** | 0.01 → **0.00** | 832 → **688**   | 359 → **349** | 89 → **90** |
| booking   | 6.6 → **6.3**  | 6.2 → **5.9** | 17.1 → **16.5** | 21.1 → **18.6** | 396 → **506** | 0.03 → **0.00** | 682 → **567**   | 295 → **282** | 42 → **42** |
| checkout  | 6.5 → **5.8**  | 6.1 → **5.3** | — → **16.9**    | 18.2 → **17.2** | 427 → **625** | 0.09 → **0.09** | 803 → **617**   | 333 → **324** | 53 → **47** |
| wallet    | 6.5 → **10.7** | 6.3 → **5.4** | 17.4 → **16.1** | 17.4 → **16.1** | 280 → **477** | 0.00 → **0.00** | 706 → **575**   | 314 → **283** | 53 → **53** |
| account   | 6.3 → **6.4**  | 6.2 → **5.4** | 15.9 → **16.6** | 15.8 → **16.7** | 255 → **861** | 0.18 → **0.18** | 665 → **621**   | 274 → **262** | 38 → **39** |

**Slow 3G · desktop · warm** (before → **after**)

| Page      | LCP s         | FCP s         | Usable s      | TTI~ s          | TBT ms        | CLS             | KB            | JS KB     | Req         |
| --------- | ------------- | ------------- | ------------- | --------------- | ------------- | --------------- | ------------- | --------- | ----------- |
| landing   | 4.2 → **2.3** | 2.2 → **2.3** | 4.2 → **3.5** | 17.6 → **16.7** | 70 → **875**  | 0.00 → **0.02** | 396 → **299** | 0 → **0** | 52 → **53** |
| faq       | 2.2 → **2.4** | 2.2 → **2.4** | 4.3 → **3.6** | 4.6 → **3.7**   | 92 → **59**   | 0.00 → **0.00** | 306 → **204** | 0 → **0** | 46 → **48** |
| sign-in   | 5.6 → **5.3** | 4.3 → **4.2** | 6.0 → **5.5** | 5.8 → **5.3**   | 65 → **119**  | 0.00 → **0.00** | 150 → **50**  | 0 → **0** | 48 → **51** |
| schedules | 2.4 → **3.2** | 2.2 → **2.4** | 4.0 → **3.6** | 3.9 → **3.5**   | 141 → **176** | 0.00 → **0.00** | 153 → **51**  | 0 → **0** | 48 → **51** |
| trips     | 3.5 → **2.9** | 2.4 → **2.4** | 4.2 → **3.6** | 8.3 → **7.8**   | 568 → **328** | 0.00 → **0.01** | 220 → **94**  | 0 → **0** | 88 → **91** |
| booking   | 4.1 → **2.5** | 2.2 → **2.4** | 3.7 → **3.1** | 3.5 → **3.0**   | 0 → **9**     | 0.03 → **0.00** | 143 → **44**  | 0 → **0** | 42 → **42** |
| checkout  | 3.6 → **2.7** | 2.2 → **2.3** | — → **3.4**   | 26.1 → **3.2**  | 23 → **77**   | 0.09 → **0.09** | 293 → **53**  | 0 → **0** | 53 → **47** |
| wallet    | 4.1 → **2.4** | 2.4 → **2.2** | 3.8 → **3.2** | 3.7 → **3.1**   | 115 → **10**  | 0.05 → **0.05** | 157 → **48**  | 0 → **0** | 53 → **53** |
| account   | 4.3 → **2.7** | 2.1 → **2.2** | 3.7 → **3.3** | 3.6 → **3.1**   | 17 → **30**   | 0.18 → **0.18** | 152 → **49**  | 0 → **0** | 38 → **39** |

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

| Asset                                                        | Budget (each)                                | Today                                       |
| ------------------------------------------------------------ | -------------------------------------------- | ------------------------------------------- |
| `src/app/icon.png` (favicon, every cold visit)               | **96×96 palette PNG ≤ 6 KB**                 | 512 px, 71 KB (WIP branch: 355 KB ✗)        |
| `src/app/apple-icon.png` (opaque RGB, 180×180)               | ≤ 20 KB                                      | 20 KB ✓                                     |
| Hero poster (the landing LCP) `landing/hero/poster-*.avif`   | 480w ≤ 12 KB · 1008w ≤ 25 KB · 1200w ≤ 35 KB | 10 / 22 / 34 KB ✓                           |
| Scene posters below the fold `landing/{scene}/poster-*.avif` | 480w ≤ 12 KB · 960w ≤ 25 KB · 1088w ≤ 30 KB  | ~20 / 45–51 / 52–61 KB ✗                    |
| Motion layers, per scene, all files together                 | **≤ 120 KB**, no single layer > 40 KB        | hero 226 KB, `seal.webp` 103 KB (WIP 122) ✗ |
| Seal poses `seal/{pose}-*.webp`                              | 360w ≤ 20 KB · 720w ≤ 40 KB · 1080w ≤ 60 KB  | 37 / 78 / 122 KB ✗                          |
| Step art `step{n}-*.webp`                                    | 480w ≤ 25 KB · 960w ≤ 60 KB                  | 51–57 / 140–160 KB ✗                        |
| FAQ illustrations (WIP `public/brand/faq/*.webp`)            | ≤ 12 KB, lazy                                | 9–12 KB ✓                                   |
| **All images fetched by a cold Slow 4G phone landing load**  | **≤ 300 KB**                                 | ~530 KB                                     |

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
