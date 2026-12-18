# Complete generated landing layers

The previous revision cut anatomy out of flattened posters. It left mismatched patches and incomplete hidden joints. This revision generates each complete part independently and assembles it with overlapping anatomy. Production exports never extract seal parts from a poster.

**Current Catch has no gap.** In this matching frame-160 comparison, the left crop is the current PR artwork (**0 gap pixels**). The right crop is an explicitly rejected historical fixture (**79 gap pixels**), retained to test the checker. It is not current artwork.

![Current Catch passes on the left; rejected historical gap on the right](catch-gap-before-after-400pct.png)

[Matching crop coordinates, source hashes and current zero-gap reports](catch-gap-comparison.json).

## Sources and rig

- [76 selected generation requests and source hashes](../../../design/landing-v5/prompts/generation.json): built-in `image_gen`, original v3 posters supplied as style references. Each selected part is a separate generated image, with true alpha. Replacement requests corrected torso silhouettes, joint interfaces, facial glyphs, glasses and cloth depth.
- [Complete source images](../../../design/landing-v5/generated/), [rig controls](../../../design/landing-v5/rigs.mjs), [editable SVG masters and layouts](../../../design/landing-v5/), [runtime sizes](../../../design/landing-v5/sizes.json).
- Each source's `minimumSourceDensityAt2x` is checked against the largest measured display box. Sources are generated larger than twice display size and downscaled. The original generation requests asked for 1536-pixel character sources; actual delivered dimensions and alpha bounds are recorded rather than assumed.
- No anatomical cutouts, borrowed neighbouring pixels, feathered masks, or guessed hole fills. Whole-part alpha bounds remove only unused canvas. Exported moving parts have binary alpha and retain their original paint colours. Complete shoulders, necks and tail roots overlap beneath their neighbours.
- Isolated partially painted ink pixels enclosed by four solid neighbours retain their own existing RGB and become opaque before binary alpha conversion. Fully transparent pixels are never filled. The source and exported hole counts and these alpha canonicalizations are recorded per layer.
- Catch's uninked torso insertion and Relax's torso/head use linear downsampling to avoid the bright overshoot produced by the Lanczos kernel at that edge. Resampling kernels are recorded in the layouts; no neighbouring RGB is copied into the paint.
- Tail roots render behind the torso. Regenerated torso sources leave insertion surfaces uninked, so no mask ring or extra paint patch covers an internal tail-root outline. Rear scarf cloth uses hard depth clips; source cloth remains complete.
- Inbox has independently generated bent gripping flippers. The complete arms paint over the ticket, with shoulder roots hidden by the envelope front. Pick paints the phone before the complete flippers, then the torso covers their roots. No anatomical mask or clipped fingertip pass defines either grip.
- Backgrounds contain no seal or moving props. Hero train front, lookout rail and suitcase front are stationary occluders taken from their separately generated scenery/case layers. Envelope back/front and suitcase are also stationary plates. Intentional translucent beam/glints remain separate effects. Static scenery and these intentional effects are excluded from moving-part edge metrics.
- Facial glyphs use lossless encoding. Other moving parts use high-quality WebP, falling back to the lossless WebP codec with bounded near-lossless colour preprocessing if compression changes source colours. Alpha remains lossless. Static scenery uses ordinary WebP.
- The mostly hidden Inbox flap has a smaller raster at the same world geometry; face and eye sprites retain their resolution. Original generated source density remains at least 2× display size. Binocular grips use a solved flipper rotation/scale between the complete shoulder and fingertip, with the tip seated inside the prop's opaque area.

| Scene | Separate generated layers and motion                                                                                                                                   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero  | Empty train/scenery, torso, head, both full flippers, tail, open/half/closed eyes, mouth, rail streak and sparkle. Window wave with a resting flipper over the rim.    |
| Pick  | Empty station, torso, head, both flippers, tail, eyes, mouth, phone, train and confirmation sparkle. Finger tap and short train approach.                              |
| Relax | Empty beach/chair, reclined torso, head, both flippers, tail, facial states, sunglasses and glint. Slow breathing; opaque sunglasses cover the eye states.             |
| Watch | Empty lookout, torso, profile head, both flippers, tail, eye states, mouth, binoculars, beam and scarf. Optics sweep with cloth follow-through.                        |
| Catch | Empty swoosh, complete diagonal torso, head, both flippers, tail, eyes, mouth, ticket and sparkle. Small anticipation/leap and reaching grip.                          |
| Inbox | Empty wash, torso, head, both flippers, tail, eyes, mouth, envelope back/flap/front, ticket and three confetti pieces. Peek, flap opening and shared ticket/hand lift. |
| Why   | Empty rock/wash, upright torso, head, both flippers, tail, eyes, mouth, shield, ticket and sparkle. Wink and shield glint.                                             |
| CTA   | Empty sunset, complete case, torso, head, both flippers, tail, eyes, mouth, scarf and heart. Suitcase wave and floating heart.                                         |

## Exhaustive verification

[Aggregate check report](check-report.json) links the 16 scene/device results. Every result has all **301 frames, 0–300 inclusive at 30 fps**, rendered with the pinned real Lottie SVG renderer at **2× measured CSS size**. The full-size individual PNGs are reproducible under `test-results/landing-v5-frames/<scene>/<desktop|phone>/`; their pixel hashes are committed with every per-frame row. They are not interpolated from a few screenshots.

The SVG snapshots use the actual player transforms. Shipped WebP sprites are losslessly expanded to PNG for rasterization because the portable SVG rasterizer cannot decode embedded WebP reliably. Coverage guards reject empty or missing-image renders. Per-frame tests compare against the original generated paint at the same transforms, check both sides of every declared anatomical/prop overlap, and retain raw antialias/outline diagnostics.

- **Halo:** added alpha above the same hard-alpha source rendered with the same geometry. Legitimate antialiasing and thin ink reconstruction remain separately counted; they are not called feathered masks.
- **Fringe:** visible, premultiplied RGB drift greater than 32 from the original generated paint. This catches introduced light/dark/coloured contamination without treating intended navy outlines as defects.
- **Gap:** either adjoining part below alpha 250 inside its declared overlap disk, including neck, both shoulders, tail and each prop grip. Both sides are checked, so the parent cannot hide a defective child mask. Unit checks independently recompute every overlap disk count from its declared device resolution and recorded center. A second check finds enclosed transparent regions (alpha below 128) in the anatomy-only union within 40 artboard pixels of each anatomical pivot. Eight-connected outside pixels preserve legitimate diagonal antialiasing; prop openings are excluded. Every enclosed anatomical region is recorded, including those outside a joint. [A rejected historical 79-pixel gap](regressions/rejected-before-catch-gap.json) demonstrates a real defect missed by the overlap disks and caught by this check; the [labelled current/before comparison](catch-gap-before-after-400pct.png) shows the fixed overlap beside the rejected fixture.
- **Poster:** frame 0 and frame 300 versus the responsive settled WebP, premultiplied RMSE at most 5 on a 0–255 channel scale. Step scenes retain a 1088-pixel desktop poster. The larger Hero preserves the upstream 672w phone and 1008w high-DPR variants (40,586 and 46,546 bytes), regenerated from the complete parts with the upstream compression settings. A separate 1200w candidate (105,724 bytes) covers the larger desktop Hero without enlarging the phone poster. The desktop comparison uses that candidate at 1120×747; the phone comparison uses 672w at 672×448.
- **Loop:** first frame 0→60 and the actual cached player transition 300→next 60 use RMSE at most 0.05 and maximum channel difference at most 3. The first visit to 60 versus frame 300 is retained separately: Lottie's small-transform cache can retain a different subpixel value on that first visit. The actual loop check traverses all frames, verifies frame 300's pixel hash against the exhaustive run, then measures the next idle frame without resetting the player. No tolerance is widened to hide that cache behaviour.

Each `<scene>-<device>-frames.json` contains frame-by-frame measurements and a `crops` manifest. Each `<scene>-<device>-<joint>-400pct.png` is a contact strip of that joint at its minimum/maximum poses plus settled/boundary frames, enlarged **400% with nearest-neighbour sampling**. The manifest states column order. Additional visible-exit markers cover Relax's tail and Catch's rear shoulder beyond their hidden physical pivots. Individual 384×384 crop PNGs are also reproduced beside the full frames; independent reviewers open those directly rather than relying on a downscaled sheet.

The final 16 runs cover **4,816 frames and 1,216,108 overlap samples**, with **zero halo, fringe, missing-joint or enclosed-joint-gap pixels**. Every actual 300→next60 loop transition is pixel-identical.

Independent visual verdicts are recorded in [visual-review.json](visual-review.json). Numerical checks do not replace inspection of anatomy, contacts, occlusion and paint continuity.

## Runtime and phone fold

The landing keeps its fixed 3:2 art boxes, lazy pinned player, complete poster until every sprite paints, off-screen/hidden-tab pause, and static reduced-motion path. Page structure, copy and translations are unchanged by this revision. Shared mascot motion components are untouched.

| Scene | Lottie layers | JSON + sprites (bytes) |
| ----- | ------------: | ---------------------: |
| hero  |            32 |                177,793 |
| pick  |            33 |                204,283 |
| relax |            31 |                187,047 |
| watch |            30 |                172,029 |
| catch |            31 |                125,510 |
| inbox |            41 |                212,629 |
| why   |            33 |                149,040 |
| cta   |            36 |                214,040 |

At **390×844**, the upstream larger Hero is **336×224 CSS pixels**. The booking box starts at **534**, ends at **769**, and its shadow allowance ends at **777**, above the fixed navigation at **782**. From/To/Date and Secure My Tickets are visible and the button is unobscured at scroll zero: [phone fold screenshot](fold-phone.png), [independent visual PASS](visual-phone-fold.md). The regression compares against the navigation edge and hit-tests the submit button; the earlier viewport-only check missed the overlap shown in [the before screenshot](fold-phone-before.png). The desktop Hero measures **560×373.33 CSS pixels** at a 1280×900 viewport. Its renewed exhaustive renders use **1120×747 desktop** and **672×448 phone** output.

`after-<scene>-<device>.webm` records each real page scene through the entrance and idle loop; matching `after-…-filmstrip.png` files show the runtime samples. Previous broken art is preserved in [v4 evidence](../landing-v4/README.md).

## Reproduce

Run from the repository root in its configured development environment:

```sh
bun scripts/brand/build-generated-landing.mjs
LANDING_URL=http://localhost:3230 bun scripts/brand/measure-landing-v5.mjs
LANDING_JOBS=4 bun scripts/brand/check-all-landing-v5.mjs
bun scripts/brand/catch-gap-comparison.mjs
LANDING_URL=http://localhost:3230 LANDING_EVIDENCE_DIR=docs/screens/landing-v5 bun scripts/brand/capture-landing-lottie.mjs after
pnpm run typecheck
pnpm run lint
pnpm run test:unit
pnpm exec playwright test tests/e2e/landing-art.spec.ts --project=desktop --project=mobile --output=test-results/landing-e2e
```

Use `PW_CHROMIUM_PATH` / `PW_FFMPEG_PATH` for local browser/video binaries where needed. The native image library must be available in that environment. `LANDING_PROBE=1` is an explicit five-frame diagnostic mode; it never counts as the exhaustive pass, and writes separate probe frames so it cannot replace reviewed full-run PNGs. `build-landing-lottie.mjs` is a compatibility entry point to the generated-layer exporter, so an old command cannot silently restore poster cutouts.

`check-all-landing-v5.mjs --report` revalidates source hashes, current measured render sizes and compatible complete reports without rendering again.
