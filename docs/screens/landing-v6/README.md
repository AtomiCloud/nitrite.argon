# A painted ride from Woodlands to Johor Bahru

This folder preserves the round 6 motion study. See the [current paintings and motion checks](../landing-sgmy/README.md) for the artwork now on the page.

The owner chose the [painted train window](directions/b-causeway.png). The page uses the six independently painted layers from that motion study and seven new poses of the same pup. The [original comparison and staging audit](studies.md) document the earlier designs.

Each row links to the real page at two viewport widths, a full 1536 × 1024 frame, ten samples of the loop and 2× details of the painted edges.

| Scene | Phone                     | Desktop                     | Frame                   | Motion                     | Details                |
| ----- | ------------------------- | --------------------------- | ----------------------- | -------------------------- | ---------------------- |
| Hero  | [390](page/390-hero.png)  | [1440](page/1440-hero.png)  | [Full](full/hero.webp)  | [Strip](strips/hero.webp)  | [2×](edges/hero.webp)  |
| Pick  | [390](page/390-pick.png)  | [1440](page/1440-pick.png)  | [Full](full/pick.webp)  | [Strip](strips/pick.webp)  | [2×](edges/pick.webp)  |
| Relax | [390](page/390-relax.png) | [1440](page/1440-relax.png) | [Full](full/relax.webp) | [Strip](strips/relax.webp) | [2×](edges/relax.webp) |
| Watch | [390](page/390-watch.png) | [1440](page/1440-watch.png) | [Full](full/watch.webp) | [Strip](strips/watch.webp) | [2×](edges/watch.webp) |
| Catch | [390](page/390-catch.png) | [1440](page/1440-catch.png) | [Full](full/catch.webp) | [Strip](strips/catch.webp) | [2×](edges/catch.webp) |
| Inbox | [390](page/390-inbox.png) | [1440](page/1440-inbox.png) | [Full](full/inbox.webp) | [Strip](strips/inbox.webp) | [2×](edges/inbox.webp) |
| Why   | [390](page/390-why.png)   | [1440](page/1440-why.png)   | [Full](full/why.webp)   | [Strip](strips/why.webp)   | [2×](edges/why.webp)   |
| Cta   | [390](page/390-cta.png)   | [1440](page/1440-cta.png)   | [Full](full/cta.webp)   | [Strip](strips/cta.webp)   | [2×](edges/cta.webp)   |

[All 19 transparent silhouettes at 2×](layers/) show each complete contour against dark navy. The six opaque backgrounds extend past the frame. The strips run left to right in pairs at frames 0, 18, 38, 55, 75, 93, 95, 112, 131 and 149 of 150. Frame 150 matches frame 0 exactly in all eight renders.

## Motion and readability

The seal stays in one piece. The station, water and foreground move at different rates. The hero uses [separate paintings](directions/animated-layers.md) for the breeze in the scarf, the water glints and the train. A pair of curved lids closes over the painted eyes. The booking steps use a calendar phone, a nap on the train, a lookout on the pier, a flying ticket and a letter. The closing scenes show a shield and a suitcase at sunset.

The independent GPT-6.2 Sol review passed all eight full-size paintings, viewport screenshots, frame strips and edge details. The first blink had a straight edge across the cheeks. The final review checked frames 92–98 individually after the lid curvature and cheek contours were corrected.

The [390 × 844](page/390-hero.png) hero is 336 × 224. The [360 × 740](page/360-hero.png) hero is 276 × 184 for a signed-out visitor. Both booking boxes end 13 px above the viewport bottom. The signed-in browser tests also check the fixed navigation, an extra 34 px safe area and all three languages. Desktop keeps the large 600 × 400 slot with the painting unobstructed.

## Delivery and checks

The hero still loads at high priority. The 672w WebP is 33,956 bytes and the 1008w AVIF is 30,443 bytes. Their previous sizes were 40,586 and 46,546 bytes. The renderer loads after the still decodes and only when the scene is visible. Each scene needs under 250 kB of motion layers. Hiding the tab or scrolling away pauses playback. Reduced motion uses the still alone. A failed decode or draw leaves the complete poster visible.

Run the following from the repo root with Chromium available. Set `PW_CHROMIUM_PATH` to use a system browser. The renderer uses Bun, Playwright and the Sharp package installed with Next.

```sh
node scripts/brand/render-landing.mjs
node scripts/brand/render-landing.mjs --edges-only
pnpm run test:unit
pnpm exec playwright test tests/e2e/landing-art.spec.ts tests/e2e/landing-hero.spec.ts --project=desktop --project=mobile
```

The default run regenerates responsive posters, share cards, full frames, strips, waterline details and a face sheet from the shipped [WebP layers](../../../public/brand/landing/layers). The separate `--edges-only` run exports individual silhouettes to `docs/screens/landing-sgmy/layers/`. Both commands leave this archive untouched.
