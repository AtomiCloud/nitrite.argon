# Larger Hero with complete generated artwork

The Hero keeps the complete generated seal layers and animations while using more of the available space. At 1280×900, its measured CSS box grows from 416×277.33 to 560×373.33. At 390×844, it grows from 208×138.66 to 336×224.

The phone art slot now depends on the viewport and reserved navigation height. Station names reserve two lines so fallback fonts cannot change the ticket height. A late font swap can re-wrap the words without moving the seal or booking ticket. The ticket stays pinned below the words and above the fixed navigation. The delayed-font regression keeps a total CLS limit of 0.05 and at most 0.5 CSS pixels of seal/ticket movement; the existing 0.1 loading limit is retained.

## Page evidence

![Phone before and after](side-by-side.png)

[Full desktop comparison](desktop-before-after.png), [after source and screenshot hashes](after-manifest.json), [independent five-case visual PASS](visual-review.md).

The before screenshots use the complete generated artwork from the art branch. Both sides therefore show the same character and rig. [Before source and screenshot hashes](before-manifest.json).

| View                      | Before                                     | After                                    |
| ------------------------- | ------------------------------------------ | ---------------------------------------- |
| Desktop 1440×1000         | [Before](before-desktop.png)               | [After](after-desktop.png)               |
| Phone 390×844             | [Before](before-phone.png)                 | [After](after-phone.png)                 |
| Phone with 34px safe area | [Before](before-phone-inset34.png)         | [After](after-phone-inset34.png)         |
| Malay at 360×740          | [Before](before-phone-360x740-ms.png)      | [After](after-phone-360x740-ms.png)      |
| Reversed route at 320×640 | [Before](before-phone-320x640-swapped.png) | [After](after-phone-320x640-swapped.png) |

The red dashed line marks the screen bottom; blue marks the actual navigation top. The short 320px before capture scrolls to the clicked swap control, as recorded in its manifest.

At 390×844, the booking box spans y=510–769. Its 8px shadow allowance ends at 777; navigation starts at 782, leaving 5px clear. [Unmarked fold screenshot](../landing-v5/fold-phone.png) and [independent review](../landing-v5/visual-phone-fold.md).

Phones at most 760px tall use compact headline/supporting text, gaps and card padding. The seal retains its 120px height floor, and the controls remain 48px tall. A separate 320×640 regression verifies the complete ticket, shadow and both button edges above navigation in both route directions, without scrolling.

## Posters and animation

| Candidate | Intended selection |   Bytes |
| --------- | ------------------ | ------: |
| 672w      | Phone DPR 2        |  40,586 |
| 1008w     | Phone DPR 3        |  46,546 |
| 1200w     | Desktop DPR 2      | 105,724 |

The phone variants retain their upstream encoding settings. All candidates are regenerated from the complete-layer artwork. The separate desktop candidate avoids enlarging a phone poster for the larger display. The 960w plain `src` fallback remains available, and other scenes retain 1088w posters.

The compatibility build command calls the generated-layer exporter. It cannot restore the rejected poster-cut anatomy. The Hero animation and all 16 sprites remain byte-identical to the independently approved larger-size run; all other scene assets and display sizes match their existing reviewed runs.

[All eight scene checks and visual verdicts](../landing-v5/README.md) cover 4,816 real Lottie frames at twice measured display size, 1,216,108 overlap samples, and zero introduced halo, fringe, missing-joint or enclosed-joint-gap pixels. The Hero uses 1120×747 desktop and 672×448 phone check frames; its actual cached loop transition is pixel-identical. Its JSON plus sprites total 177,793 bytes. [Hero review](../landing-v5/visual-hero.md), [1008w supplemental review](../landing-v5/visual-hero-1008-poster.md).

## Reproduce

```sh
SHOT_PHASE=after pnpm exec playwright test tests/e2e/landing-art.spec.ts tests/e2e/landing-hero.spec.ts tests/e2e/hero-larger.screens.spec.ts --project=desktop --project=mobile --project=screens --output=test-results/hero-integration
bun scripts/brand/check-all-landing-v5.mjs --report
pnpm run test:unit
pnpm run build
pnpm run typecheck
pnpm run lint
```

The browser suite covers safe areas, three languages, short screens, reversed routes, delayed fonts, responsive poster requests and byte budgets, reduced motion, animation lifecycle and rendering failures. Use a separate Playwright output subdirectory so it preserves the exhaustive frame PNGs.
