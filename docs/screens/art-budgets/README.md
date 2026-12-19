# Painted art on slow connections

A cold phone landing visit fetched **191 KB of images**, down from about 760 KB. The 300 KB limit includes the favicon, logos, nearby posters and the hero animation. All six hero poster files are unchanged.

## Compare the paintings

**Left is before. Right is after.** The lossless WebP sheets show Chromium screenshots at CSS size. The phone used 390 × 844 at 3× density and the desktop used 1440 × 900 at 1×. Compare the eyes and whiskers, the train lettering and the transition into the section background.

| View           | Posters and seal poses        | Motion, frame zero                          |
| -------------- | ----------------------------- | ------------------------------------------- |
| Phone, light   | [390 light](390-light.webp)   | [390 light canvas](motion-390-light.webp)   |
| Phone, dark    | [390 dark](390-dark.webp)     | [390 dark canvas](motion-390-dark.webp)     |
| Desktop, light | [1440 light](1440-light.webp) | [1440 light canvas](motion-1440-light.webp) |
| Desktop, dark  | [1440 dark](1440-dark.webp)   | [1440 dark canvas](motion-1440-dark.webp)   |

The poster sheets show all eight scenes with reduced motion, then the two small seals from the facts and FAQ sections. The canvas sheets use the production painter at the same instant for the hero, first step and “Why” section. The page backgrounds, artboard, animation paths and fade are unchanged.

### Phone detail at native density

[Light](native-390-light.webp) and [dark](native-390-dark.webp) crops preserve every device pixel. Each pair shows 420 × 310 pixels without resizing. The first five rows follow the step posters in order. The last two show the rail, water and face from the animated hero at frame zero.

## Cold loads

These are local production builds of `439cdb4d` and this change, with mock sign-in for Trips and Booking. Each value is a median of three cold Chromium loads with DevTools Slow 4G and 4× CPU throttling. LCP measures when the largest visible element painted. Small timing differences are within run-to-run variation.

| Page             | Before LCP | After LCP | Before images | After images |
| ---------------- | ---------: | --------: | ------------: | -----------: |
| Landing, phone   |     1.97 s |    1.94 s |       ~760 KB |    190,895 B |
| Landing, desktop |     2.05 s |    1.96 s |       ~724 KB |    193,606 B |
| Trips, phone     |     2.12 s |    1.87 s |             — |            — |
| Booking, phone   |     2.28 s |    2.10 s |             — |            — |

The landing and booking measurements use `scripts/perf/measure.mjs`. The old harness grouped the favicon under “Other”, so the before totals add the favicon from the request log. The updated gate includes it directly. On Trips the old favicon request stayed open past the harness cutoff. The Trips row uses a separate browser LCP observer on both builds with the same throttling and a visible booking card. No incomplete transfer was used as a byte total.

## Largest file at each size

Sizes are exact file bytes. Each column reports the largest file in that group, which can be a different painting after encoding.

| Art                   | Before (B) | After (B) | Limit (B) |
| --------------------- | ---------: | --------: | --------: |
| icon.png              |    355,374 |     5,976 |     6,000 |
| apple-icon.png        |     50,476 |    19,448 |    20,000 |
| Seal poses · 360w     |     62,316 |    19,739 |    20,000 |
| Seal poses · 720w     |    134,596 |    39,116 |    40,000 |
| Seal poses · 1080w    |    237,844 |    58,571 |    60,000 |
| Scene posters · 480w  |     21,380 |    12,000 |    12,000 |
| Scene posters · 960w  |     53,768 |    24,966 |    25,000 |
| Scene posters · 1088w |     64,278 |    29,972 |    30,000 |
| Step art · 480w       |     58,198 |    24,582 |    25,000 |
| Step art · 960w       |    167,778 |    59,721 |    60,000 |
| Hero poster · 480w    |      9,853 |     9,853 |    12,000 |
| Hero poster · 1008w   |     21,564 |    21,564 |    25,000 |
| Hero poster · 1200w   |     32,838 |    32,838 |    35,000 |
| FAQ                   |     12,496 |    11,604 |    12,000 |
| Single motion layer   |    123,124 |    39,498 |    40,000 |

## Motion downloads per scene

Shared layers count in full for every scene that uses them.

| Art   | Before (B) | After (B) | Limit (B) |
| ----- | ---------: | --------: | --------: |
| hero  |    244,686 |   114,637 |   120,000 |
| pick  |    193,612 |   113,204 |   120,000 |
| relax |    149,692 |    86,312 |   120,000 |
| watch |    196,284 |   117,830 |   120,000 |
| catch |    177,098 |   114,598 |   120,000 |
| inbox |    193,080 |   113,486 |   120,000 |
| why   |    233,438 |   114,873 |   120,000 |
| cta   |    202,102 |   117,713 |   120,000 |

## Recheck

- Run `pnpm exec vitest run src/components/brand/seal-assets.test.ts src/features/account/landing/landing-scenes/paint.test.ts` to check the files, dimensions and scene totals.
- Run `pnpm exec playwright test tests/e2e/landing-art.spec.ts tests/e2e/seal-motion.spec.ts` to check loading, network changes, fallback and motion.
- Run `scripts/ci/perf.sh` for the [production budget gate](../../perf/slow-network.md#ci-budgets). Set `PERF_DETAIL=1` for request logs.
- For a new export, use the development shell for `avifenc` (libavif 1.4.2), Node and Bun. Set `PW_CHROMIUM_PATH` for a system browser. Run `node scripts/brand/draw-crossing.mjs`, then `node scripts/brand/draw-seal.mjs`, then `node scripts/brand/render-landing.mjs`. Check the rail with `node scripts/brand/render-landing.mjs --check-rail`. The source scenery lives under `design/painted-seal/layers`.
- These posters and step images were encoded from the previous release’s decoded frame zero to avoid a second lossy pass through the new layers. Future exports render the current layers. The hero and social cards only regenerate with `--include-hero`. Review new crops and change the filename suffix before shipping altered art.
