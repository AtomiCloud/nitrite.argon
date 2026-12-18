# Why sampling correction supplemental review — PASS

The new reports and the previously approved Why render contain identical full-frame pixels. The cheek contour, both shoulder overlaps, shield contact, and tail fork remain continuous at the current motion extrema. The phone shoulder extrema now select frame 169 along with the shared boundary frames. Frame 12 also passed the supplemental native-size review.

## Verified proof

- Both complete 301-frame reports match the scene summary, record pass true and probe false, and bind to the current animation JSON and all 16 referenced runtime assets. All 17 source hashes match the stored pre-correction baseline.
- Independently decoded all 602 full PNGs to RGBA and SHA-256 hashed the pixels. Every hash matched its current report row and the corresponding entry in `test-results/pre-sampling-fix-pixel-baseline.json`.
- Independently recounted pixel centers in all five declared overlap disks at each frame, using the current report's mapped center, its device's scale and offset, and the rig's radius. All 3,010 disk counts matched.
- Both reports contain zero halo, fringe, missing joint, and enclosed joint-gap pixels.

| Device  | Render pixels | Frames | Disks | Pixel samples | Mismatched disk counts |
| ------- | ------------- | -----: | ----: | ------------: | ---------------------: |
| Desktop | 640×427       |    301 | 1,505 |        42,670 |                      0 |
| Phone   | 512×341       |    301 | 1,505 |        27,334 |                      0 |

## Visual evidence

Opened 28 native-resolution full frames, 14 per device, under `test-results/landing-v5-frames/why/{desktop,phone}/`. The frames are 000, 012, 015, 025, 030, 060, 160, 168, 169, 172, 178, 187, 240, and 300. This includes every current reported extremum and the former extra phone frame.

Opened all 48 current individual 384×384 crops at 400% and verified every crop pixel-for-pixel against the corresponding native PNG. The frame choices are identical on both devices.

| Crop                  | Frame suffixes per device |
| --------------------- | ------------------------- |
| Neck                  | 0, 25, 60, 160, 300       |
| Near-flipper shoulder | 0, 60, 169, 300           |
| Far-flipper shoulder  | 0, 25, 60, 168, 300       |
| Tail                  | 0, 30, 60, 187, 300       |
| Shield grip           | 0, 25, 60, 168, 300       |

The visual approval applies to the current unchanged runtime. Its animation SHA-256 is `f3e0adc09575301f8af97b14f11eef62f9e1b7cef7fe15117bc38ca91c721db3`. Its head SHA-256 is `abf98dc0cee6d3af063e847229cf15ba503fba3b6dd6ae67daf16eca37607a36`.
