# Catch revision 10 final visual review

**CATCH PASS.** The regenerated mint-and-coral sweep clears the flukes on desktop and phone. I reopened frames 35 and 160 at native 2× and enlarged both former defect areas. The pointed projection below the lower fluke and the duplicate outline above the upper fluke are gone. The lower fluke overlaps the main sweep cleanly. The isolated shipped plate rendered through SVG has alpha zero throughout all four previous defect bounds.

The rear shoulder exit stays closed through the flipper extrema, including the old slit at frame 160. The neck has a continuous navy outline. The lavender-to-cream paint carries through the tail root, and both flippers read as attached. The ticket stays in contact at both extrema and throughout the observed motion, with its train icon readable at both sizes. The per-frame grip samples show contact on every frame from 0 to 300.

## Verified evidence

- Both device manifests and `docs/screens/landing-v5/catch-summary.json` match animation SHA-256 `5f1a3cb625eb1467deb57706ef065562713ea150660cad6f6eacd00ada27ca78` and independently hashed bytes for all 15 referenced WebPs. The current background WebP SHA-256 is `e372ceb9922da26285d287e15de47f8fac202806b981660ca042f01f948af48e`.
- Both 301-frame reports pass with zero halo, fringe, joint-overlap and enclosed-gap pixels. There were zero enclosed transparency components in any row.
- Independently decoded RGBA matched the reported SHA-256 for all 602 native full-frame PNGs. Frame 160's desktop SHA-256 is `1e65578d5b630de891d4723e2a04fc59994746d040ca6adf36d4e4b2f75983e6`. Its phone SHA-256 is `1a0a1ab0cb0f08f5031a5e170fb8235c8950fad2261783d19c8ce6c4aa0544d8`.
- Opened 27 native full frames, including all reported extrema. Desktop frames at 1088×725 were 0, 15, 18, 25, 30, 35, 60, 160, 172, 178, 187, 240, 300. Phone frames at 704×469 were 0, 15, 18, 25, 30, 31, 35, 60, 160, 172, 178, 187, 240, 300.
- Opened all 60 individual 384×384 joint and inspection crops. Each matched an independently reproduced 4× nearest-neighbor expansion from its native full-frame rectangle, with exact source alpha and opaque RGB at every pixel.
- Viewed the entire shipped plate rendered through SVG. At alpha 8/255 the shipped plate has a single connected shape. Isolated samples in the clear space above the sweep peak at alpha 1/255.

Evidence is under `test-results/landing-v5-frames/catch/{desktop,phone}/`. Previous defect bounds are in `test-results/final-visual-catch-r9.md`. The original transparent slit is documented by `docs/screens/landing-v5/regressions/rejected-before-catch-gap.json`.

The labelled [current PR / rejected before comparison](catch-gap-before-after-400pct.png) uses the same frame and crop rectangle. The historical white slit is present only in the rejected fixture.
