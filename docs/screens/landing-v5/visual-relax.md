# Relax final visual review — PASS

Both torso strokes meet the tail at the exterior silhouette through the measured extrema and the formerly rejected poses. At frame 025 the upper line flows into the tail without the exposed vertical cut that appeared in the previous render. The underside meets above the chair, the tail retains two natural lobes, and the lavender transition reads as shading. The neck and flippers stay covered during the nod and breathing motion. The lower cheek has a subtle warm transition at 400%. The sunglasses bridge stays seated, including when the sparkle is brightest. No visible prong, cut edge, paint seam, halo, or hole remains at the reviewed joints.

## Full proof

Confirmed both individual reports in `docs/screens/landing-v5/` match the completed scene summary and the current runtime. Each report covers 301 frames and records `probe: false`, `pass: true`, and `qualityPass: true`. All 602 decoded full-frame RGBA hashes matched their report rows. Each row recorded zero halo, fringe, missing joint, and enclosed joint-gap pixels, with no enclosed regions anywhere in the anatomy union. The exact rendered frame 300 and next visit to frame 60 matched byte-for-byte on both devices.

Visually reviewed the actual 2× PNGs at desktop 1088×725 and phone 704×469. The 15 frames per device were 000, 015, 025, 030, 035, 060, 160, 161, 169, 171, 175, 176, 187, 240, and 300. This includes every joint extremum selected by either report.

Compared all 54 individual 384×384 PNGs against their source pixels, then visually reviewed each at 400%.

| Joint                 | Frames per device   |
| --------------------- | ------------------- |
| Neck                  | 0, 25, 60, 160, 300 |
| Near-flipper shoulder | 0, 60, 169, 300     |
| Far-flipper shoulder  | 0, 35, 60, 176, 300 |
| Tail pivot            | 0, 60, 171, 300     |
| Sunglasses bridge     | 0, 25, 60, 161, 300 |
| Tail exit             | 0, 60, 171, 300     |

Reviewed 20 supplemental 400% crops from the same verified native PNGs. Eight use the true visible tail-exit marker at 025, 030, 175, and 187 on each device. Twelve cover the lower cheek at 000, 025, 060, 160, 175, and 300 on each device, from 96×96 source rectangles beginning at desktop (423, 417) and phone (271, 249).

## Verified runtime SHA-256

Both completed reports match the current animation and all 15 runtime assets under `public/brand/landing-lottie/relax/`.

| File                    | SHA-256                                                            |
| ----------------------- | ------------------------------------------------------------------ |
| `animation.json`        | `a762ab67cdb0a9483049caef1161d1d021e4f9a2888e5ac8e2bfdf0f84da6ec0` |
| `background.webp`       | `d5a3deacc7a4ecffdbb32f70388a226c45153f879d0dd2c3b29e722a18a84a22` |
| `tail.webp`             | `bc43c42bbfc4acf116382b21e40457f52bfc79fd2f5d41cfb486c4560d3a0c9b` |
| `far-flipper.webp`      | `510970b3064b339605f0268ac43da0e3254e9740c81f00b87810b4d555b69570` |
| `body.webp`             | `385cac485c4798752fff5b96021a1ea3bfb0ec451199955817c420b07ad18bec` |
| `near-flipper.webp`     | `a6c378906d40abb853612e7d1146b02f07d7ed24a896fc7efc5cea48813db6c7` |
| `head.webp`             | `4a6adb4a79856fd1588b98668a2bb6262b1b0cfd12050c534cd0c7c3841f30d8` |
| `eye-left.webp`         | `0aca1b62a1f7db9cbcdfbc2f0f52cf79a1c3827e8f069f10e1f7f9d20f2b6782` |
| `eye-left-half.webp`    | `275bfb310ef1f3f0af15cbbbf90da520af95b74b32a9aa472448efa2d2889ef0` |
| `eye-left-eyelid.webp`  | `adff4a38a2ea937a4447da770fc7f733b2c726adf2da4c1167444051c9127272` |
| `eye-right.webp`        | `d9360061860ef5ff2efd1af50ec15411cf92a989bc21724e93acbbf25ad438af` |
| `eye-right-half.webp`   | `72fa5858d059466fff4c74e59821e592325d8df3ea77122dea58a75033af6e48` |
| `eye-right-eyelid.webp` | `36abf614c0975808871c9bb9682c797def01833fd51e5c5558c919c76aa85a81` |
| `mouth.webp`            | `e83c09ba244443873151abfeff8d7be38f02c713d0d7ce536d442a101ea95664` |
| `sunglasses.webp`       | `c98122f41b112f01f41bf335d2ad560a1e10508187114f62d9ce8c6c6b93f8ef` |
| `sparkle.webp`          | `69ca574bb10ca62bc83b46de522b4a004d396bd8222942fd754b0281f4a983f3` |
