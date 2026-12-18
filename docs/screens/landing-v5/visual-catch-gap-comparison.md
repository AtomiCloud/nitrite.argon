# Catch gap comparison review

**PASS for comparison clarity and current artwork.** The final 768×442 image at `docs/screens/landing-v5/catch-gap-before-after-400pct.png` visibly labels the left side "CURRENT PR — PASS" with 0 enclosed gap pixels and the right side "REJECTED BEFORE — FAIL" with 79 enclosed gap pixels. The README highlights the distinction beside the image. The pale opening is visible only in the historical panel. The archived raw fixture is in the regressions directory and the visual verdict links to the labelled comparison.

I opened the final labelled comparison, both individual 384×384 crops, and freshly rendered native desktop and phone frame 160. Independent decoded RGBA inspection confirms the current rear shoulder overlap is closed.

## Pixel and source verification

- Both crops cover desktop frame 160 at x268, y404, width 96, height 96, enlarged 400% with nearest-neighbor sampling. The 768×384 image content below the labels matches exactly the current raw crop on the left and the archived rejected raw crop on the right composited over the documented pale background.
- Independent eight-connected flood fill below alpha 128 found **0** enclosed pixels in the current full-frame rectangle and **79** in the downsampled archived rectangle. The rejected region has the recorded bounds x306–328, y449–456.
- Independently decoded current frame SHA-256 `1e65578d5b630de891d4723e2a04fc59994746d040ca6adf36d4e4b2f75983e6` and native crop SHA-256 `99ed472463e41a16120bec0661bf8abe26f9bf1e184fa7d84ca46ec27c02dbaf` match the metadata and the fresh source-bound desktop report.
- Rejected raw 400% PNG SHA-256 `35998c3b21ca8fe69ba6822df0140a0fbb74ae4fda5cb854d127fdfeaace93f5`.
- The current animation SHA-256 `5f1a3cb625eb1467deb57706ef065562713ea150660cad6f6eacd00ada27ca78`, the background WebP SHA-256 `e372ceb9922da26285d287e15de47f8fac202806b981660ca042f01f948af48e`, and all 15 referenced asset hashes match the previous passing visual approval and both fresh 301-frame reports.
- Reverified all 602 full-frame decoded hashes, both report summaries, and all 60 nearest-neighbor crop reconstructions from the fresh renders. All halo, fringe, joint-overlap and enclosed-gap pixel totals are zero, with no enclosed transparency components on either device. The independently recorded frame-160 decoded hashes match the previous revision-10 visual approval on both devices. The lead's independent full-array comparison confirms all 602 RGBA hashes match the revision-10 render arrays.
- The rerender selected phone frames 25 and 30 for four joint-extremum crops where the earlier render selected 18 and 31. I opened phone frames 25 and 30 again along with the fresh neck, near-flipper shoulder, rear shoulder exit, and tail crops. These pass.

The secondary fixture reference in `docs/screens/landing-v5/visual-catch.md` now resolves to the archived rejected fixture and the visual verdict includes a link to the labelled panel. I checked these updates and revalidated the final panel pixels and metadata after the label change.

## Rerun after device-metric capture correction

**PASS reconfirmed.** Both fresh Catch reports contain all 301 rows and hash-bind the current animation and 15 assets. Independently decoded all 602 fresh PNGs, compared all 602 hashes to the saved passing revision-10 arrays in `test-results/catch-approved-before-rerun.json`, and repeated the comparison against the saved pre-correction arrays in `test-results/pre-sampling-fix-pixel-baseline.json`. Every hash matches in both comparisons.

I independently recounted the discrete pixel-center samples in each declared anatomical and grip disk from its recorded center, layout radius, and device render dimensions. All 3,010 disk counts match their individual report rows.

| Device  | Frames | Joint disks | Overlap samples | Missing samples | Enclosed gap pixels |
| ------- | -----: | ----------: | --------------: | --------------: | ------------------: |
| Desktop |    301 |       1,505 |         124,314 |               0 |                   0 |
| Phone   |    301 |       1,505 |          51,980 |               0 |                   0 |
| Total   |    602 |       3,010 |         176,294 |               0 |                   0 |

All 60 fresh nearest-neighbor crop reconstructions match their reported full-frame rectangles. I reopened each individual crop at 400%, as well as native frames 35 and 160 on both devices. The closed rear shoulder, clear fluke contours, neck outline, and ticket contact continue to pass. Both current manifests now identify the same extrema, with neck, near shoulder and rear shoulder exit at 25/160, far shoulder and ticket grip at 18/35, and tail at 30/187.

The final labelled comparison and its metadata pass the same independent checks again. The current crop has 0 enclosed gap pixels, the rejected fixture has 79, and both old and current panel contents verify exactly. The updated aggregate has source binding and compatible reports, 4,816 rendered frames and 1,127,915 overlap samples, with all four reported defect totals zero.
