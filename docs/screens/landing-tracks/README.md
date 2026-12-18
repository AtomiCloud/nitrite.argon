# Railway crossings

This folder preserves the round 8 crossing study. See the [current paintings and motion checks](../landing-sgmy/README.md) for the artwork now on the page.

The [hero](loop/hero.webp) now shows the bridge curving to shore. Follow the gold face of each pier down to the broken reflection below it. [Watch](loop/watch.webp) and [Catch](loop/catch.webp) use the nearer spans of the same bridge painting. The sea moves below the piers. The [closing station](loop/cta.webp) is a control. The train is parked on the tiled platform behind the waterfront railing.

## Screenshots

Chromium captured the signed-out production page at 2× device density with reduced motion. Each pair links to the full viewport and a 2× enlargement of the waterline. The booking box clears the bottom of the viewport by 13 CSS pixels on both the 390 × 844 and 360 × 740 phones. See the shorter phone in [light](page/light-360-hero.webp) and [dark](page/dark-360-hero.webp).

| Scene | 390 light                                                                  | 390 dark                                                                 | 1440 light                                                                   | 1440 dark                                                                  |
| ----- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| hero  | [Page](page/light-390-hero.webp) · [Crop](waterline/light-390-hero.webp)   | [Page](page/dark-390-hero.webp) · [Crop](waterline/dark-390-hero.webp)   | [Page](page/light-1440-hero.webp) · [Crop](waterline/light-1440-hero.webp)   | [Page](page/dark-1440-hero.webp) · [Crop](waterline/dark-1440-hero.webp)   |
| watch | [Page](page/light-390-watch.webp) · [Crop](waterline/light-390-watch.webp) | [Page](page/dark-390-watch.webp) · [Crop](waterline/dark-390-watch.webp) | [Page](page/light-1440-watch.webp) · [Crop](waterline/light-1440-watch.webp) | [Page](page/dark-1440-watch.webp) · [Crop](waterline/dark-1440-watch.webp) |
| catch | [Page](page/light-390-catch.webp) · [Crop](waterline/light-390-catch.webp) | [Page](page/dark-390-catch.webp) · [Crop](waterline/dark-390-catch.webp) | [Page](page/light-1440-catch.webp) · [Crop](waterline/light-1440-catch.webp) | [Page](page/dark-1440-catch.webp) · [Crop](waterline/dark-1440-catch.webp) |
| cta   | [Page](page/light-390-cta.webp) · [Crop](waterline/light-390-cta.webp)     | [Page](page/dark-390-cta.webp) · [Crop](waterline/dark-390-cta.webp)     | [Page](page/light-1440-cta.webp) · [Crop](waterline/light-1440-cta.webp)     | [Page](page/dark-1440-cta.webp) · [Crop](waterline/dark-1440-cta.webp)     |

## Motion and loading

The [current strips](../landing-sgmy/strips/) run left to right in pairs. They sample frames 0, 18, 38, 55, 75, 92, 95, 112, 131 and 149 of each five-second loop. The renderer separately compares frame 150 with frame 0 to check the join.

Run `node scripts/brand/render-landing.mjs --check-rail` with Chromium available. It compares deck and pier pixels in all 150 frames of each crossing and checks for motion in the train and open water. Set `PW_CHROMIUM_PATH` to select a system browser.

The first frame supplies the stills. The loading order and responsive sizes are unchanged. Each hero poster is smaller than its counterpart on main at ed535033.

| Width | Main bytes | New bytes |
| ----: | ---------: | --------: |
|   480 |     11,836 |    11,566 |
|   600 |     16,185 |    16,169 |
|   672 |     18,665 |    18,452 |
|   960 |     30,004 |    29,781 |
|  1008 |     25,349 |    25,296 |
|  1200 |     40,368 |    40,318 |
