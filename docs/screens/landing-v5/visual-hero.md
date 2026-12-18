# Larger Hero final visual review

**HERO PASS on desktop and phone.** The enlarged desktop art has a measured 560×373.328 CSS box at 1280×900. The phone art has a 336×224 CSS box at 390×844. The fresh exhaustive 2× renders at 1120×747 and 672×448 both pass.

The waving flipper remains connected as it emerges from behind the cheek at the smallest and largest wave poses. I also enlarged the visible shoulder exit directly at frames 15, 33 and 169 and checked the separate train-seat and anatomical sources. The seat highlight stays behind the seal. The smooth cream neck paint and torso contour remain contiguous through the blink and motion extrema. The resting flipper follows the body and stays over the window sill. The train foreground covers the tail at its two motion extrema. The whole silhouette reads clearly at the larger size, including the half-open and closed eye poses.

I viewed the responsive posters and the settled animation frame composited at their actual CSS sizes. Both transitions retain the same artwork and clean edges.

## Source and frame checks

- Animation SHA-256 `bbaa0591b6531d5a8dede1ad9394951738daeccf74ce69fb5a58615b15e602a4`. Both current manifests and the summary bind all 16 independently hashed animation WebP assets.
- All 602 freshly decoded full PNG RGBA hashes match the corresponding report rows. The SHA-256 of the ordered JSON array of the 301 frame hashes is `8012297101b7767d7665a7dcabfa52437a5084ef8f9776eacb05edc60ec5a8eb` for desktop and `b17ecd58234a7bc4a2dc7318aa40d3cedb82d9efe9509af9e8838255b527abac` for phone. Both arrays match the visual preflight baseline exactly.
- Opened 32 native full frames, 16 per device, including all reported joint extrema. Frames on each size were 0, 15, 25, 30, 33, 60, 158, 160, 169, 172, 175, 178, 183, 187, 240, 300.
- Opened every individual 384×384 joint crop on both sizes, 44 total, and reopened all 44 from the final rerender. Every crop matches a 4× nearest-neighbor reconstruction from its reported full-frame rectangle, with exact source alpha and opaque RGB.
- The crop frames are neck 0, 25, 158, 60, 300; near-flipper shoulder 0, 15, 33, 60, 300; far-flipper shoulder 0, 169, 60, 300; tail 0, 183, 30, 60, 300; window rest 0, 60, 300.
- I independently recounted all 3,010 joint sampling disks from their recorded centers, layout radii and device render dimensions. All individual sample counts match. Desktop has 130,634 samples and phone has 46,956, totaling 177,590. Both report zero missing samples, zero halo pixels, zero reference-fringe pixels and zero enclosed anatomical gap pixels.

## Poster and loop checks

Independently recalculated the premultiplied RGBA RMSE for both current responsive posters versus their settled boundary renders. The 1200-pixel desktop candidate resolves the previous poster comparison failure at the enlarged display size.

| Device  | Poster dimensions | Frame 0 RMSE | Frame 300 RMSE | Actual 300→next60 RMSE |
| ------- | ----------------- | -----------: | -------------: | ---------------------: |
| Desktop | 1200×800          |   2.82649650 |     2.82687558 |                      0 |
| Phone   | 672×448           |   3.32284166 |     3.32285353 |                      0 |

`poster-1200.webp` SHA-256 `326f8c629e92688ed89777d3c67e3065ca16c42b4c407e0c8049dde269e9bff0`. `poster-672.webp` SHA-256 `4d05bcb61a21962aca5db5762352da4de388a038450d643ceeb2a10778a3980d`. Both poster comparisons are below the RMSE limit of 5. The actual cached loop transition is pixel-identical on both devices.

Evidence resides under `test-results/landing-v5-frames/hero/{desktop,phone}/`, with the two complete manifests `docs/screens/landing-v5/hero-{desktop,phone}-frames.json` and scene summary `docs/screens/landing-v5/hero-summary.json`.
