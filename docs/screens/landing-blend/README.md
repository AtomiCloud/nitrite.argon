# Landing paintings in light and dark mode

Each page capture is a lossless browser screenshot at twice the CSS resolution. Each edge crop keeps all four sides together with 12 CSS pixels of the surrounding page. The captures show the reduced-motion posters. The same renderer fades the landscape before painting the seal in each frame.

| Scene | 390 light                                                               | 390 dark                                                              | 1440 light                                                                | 1440 dark                                                               | Motion                   |
| ----- | ----------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------ |
| hero  | [Page](page/light-390-hero.webp) · [Edges](edges/light-390-hero.webp)   | [Page](page/dark-390-hero.webp) · [Edges](edges/dark-390-hero.webp)   | [Page](page/light-1440-hero.webp) · [Edges](edges/light-1440-hero.webp)   | [Page](page/dark-1440-hero.webp) · [Edges](edges/dark-1440-hero.webp)   | [Strip](rail/hero.webp)  |
| pick  | [Page](page/light-390-pick.webp) · [Edges](edges/light-390-pick.webp)   | [Page](page/dark-390-pick.webp) · [Edges](edges/dark-390-pick.webp)   | [Page](page/light-1440-pick.webp) · [Edges](edges/light-1440-pick.webp)   | [Page](page/dark-1440-pick.webp) · [Edges](edges/dark-1440-pick.webp)   | [Strip](rail/pick.webp)  |
| relax | [Page](page/light-390-relax.webp) · [Edges](edges/light-390-relax.webp) | [Page](page/dark-390-relax.webp) · [Edges](edges/dark-390-relax.webp) | [Page](page/light-1440-relax.webp) · [Edges](edges/light-1440-relax.webp) | [Page](page/dark-1440-relax.webp) · [Edges](edges/dark-1440-relax.webp) | No visible rail          |
| watch | [Page](page/light-390-watch.webp) · [Edges](edges/light-390-watch.webp) | [Page](page/dark-390-watch.webp) · [Edges](edges/dark-390-watch.webp) | [Page](page/light-1440-watch.webp) · [Edges](edges/light-1440-watch.webp) | [Page](page/dark-1440-watch.webp) · [Edges](edges/dark-1440-watch.webp) | [Strip](rail/watch.webp) |
| catch | [Page](page/light-390-catch.webp) · [Edges](edges/light-390-catch.webp) | [Page](page/dark-390-catch.webp) · [Edges](edges/dark-390-catch.webp) | [Page](page/light-1440-catch.webp) · [Edges](edges/light-1440-catch.webp) | [Page](page/dark-1440-catch.webp) · [Edges](edges/dark-1440-catch.webp) | [Strip](rail/catch.webp) |
| inbox | [Page](page/light-390-inbox.webp) · [Edges](edges/light-390-inbox.webp) | [Page](page/dark-390-inbox.webp) · [Edges](edges/dark-390-inbox.webp) | [Page](page/light-1440-inbox.webp) · [Edges](edges/light-1440-inbox.webp) | [Page](page/dark-1440-inbox.webp) · [Edges](edges/dark-1440-inbox.webp) | [Strip](rail/inbox.webp) |
| why   | [Page](page/light-390-why.webp) · [Edges](edges/light-390-why.webp)     | [Page](page/dark-390-why.webp) · [Edges](edges/dark-390-why.webp)     | [Page](page/light-1440-why.webp) · [Edges](edges/light-1440-why.webp)     | [Page](page/dark-1440-why.webp) · [Edges](edges/dark-1440-why.webp)     | [Strip](rail/why.webp)   |
| cta   | [Page](page/light-390-cta.webp) · [Edges](edges/light-390-cta.webp)     | [Page](page/dark-390-cta.webp) · [Edges](edges/dark-390-cta.webp)     | [Page](page/light-1440-cta.webp) · [Edges](edges/light-1440-cta.webp)     | [Page](page/dark-1440-cta.webp) · [Edges](edges/dark-1440-cta.webp)     | [Strip](rail/cta.webp)   |

## What to look for

- At 360, 390, 768, 1440 and 1920 CSS pixels, every pixel on the outside row and column of each painting matched the computed background of its section in both themes for stills and live animation. These include paper, navy and coral.
- The booking box ends 13 px above the fold on both signed-out phones. See the 360 × 740 [light](page/light-360-hero.webp) and [dark](page/dark-360-hero.webp) captures alongside the 390 × 844 hero above.
- The strips show unscaled crops of the 1536 × 1024 canvas. Read down from frame 0 to 150 at 25-frame intervals. Compare a support with the edges of the crop. The carriages and water move independently in Hero, Watch and Catch. The station trains stay parked.
- Run `bun scripts/brand/render-landing.mjs --check-rail` with Chromium available to compare the pier pixels across all 150 frames and verify motion in both the train and water. Set `PW_CHROMIUM_PATH` to use a system browser.

## Hero loading

The poster generator renders each scene’s first frame to transparent AVIF. The WebP layers for motion still load only after the poster decodes. Regenerate just the stills with `bun scripts/brand/render-landing.mjs --posters-only`.

| Hero slot        |         Main | With transparent scenery |
| ---------------- | -----------: | -----------------------: |
| 600 CSS px at 1× | 33,956 bytes |             16,185 bytes |
| 336 CSS px at 2× | 33,956 bytes |             18,665 bytes |
| 336 CSS px at 3× | 30,443 bytes |             25,349 bytes |
| 600 CSS px at 2× | 82,970 bytes |             40,368 bytes |
