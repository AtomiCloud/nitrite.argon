# R6 Hero and Pick final visual review

**HERO: PASS. PICK: PASS.**

I inspected 59 native Lottie frames, all 94 individual 384 × 384 joint crops listed in the current reports, and six additional 400% views of the upper phone contact. The four device reports each contain frames 0–300 and report numeric PASS. Each scene summary and both device reports match the current shipped animation SHA-256 and all 16 asset SHA-256 values. The decoded RGBA SHA-256 for frames 0, 178 and 300 matched the four reports. Each of the 94 reported crops matched the corresponding nearest-neighbor full-frame extraction byte for byte after decoding to RGBA.

## HERO: PASS

The raised flipper stays connected and its outline runs into the torso and cheek occlusion through frames 15 and 33. The cheek partially covers the raised tip at the upper wave extreme. The resting shoulder tucks under the opposite cheek, and the palm crosses the sill with a continuous paw contour. The torso and tail stay behind the train front. The head and neck remain closed through both blink sequences and head extremes. The reviewed limbs show clean silhouettes at native size.

Full PNGs inspected in `test-results/landing-v5-frames/hero/{desktop,phone}/`:

- `frame-{000,015,025,030,033,060,158,160,169,172,178,183,240,300}.png` on both devices, plus `phone/frame-005.png`.
- All 22 desktop and 24 phone joint PNGs. Both devices include `joint-neck-{0,25,158,60,300}.png`, `joint-near-flipper-shoulder-{0,15,33,60,300}.png`, `joint-far-flipper-shoulder-{0,169,60,300}.png`, `joint-tail-{0,183,30,60,300}.png`, and `joint-window-rest-{0,60,300}.png`. Phone also includes `joint-far-flipper-shoulder-5.png` and `joint-window-rest-5.png`.

## PICK: PASS

The lower paw cups the phone's corner with its complete curved silhouette visible through the prop's rotation extremes. The upper tip overlaps the phone in front throughout the tap. Both shoulder roots stay behind the torso. The exposed cheeks and the tail's exterior have continuous ink through the tested extremes. The short dark contour inside the tail insertion reads as a fold at its overlap with the body. The bench leg aligns beneath the lower paw in projection, and the phone's contact with both paws remains clear.

Full PNGs inspected in `test-results/landing-v5-frames/pick/{desktop,phone}/`:

- `frame-{000,015,018,025,030,035,060,160,172,176,177,178,187,240,300}.png` on both devices.
- All 24 joint PNGs per device, including `joint-neck-{0,25,160,60,300}.png`, `joint-near-flipper-shoulder-{0,18,60,300}.png`, `joint-far-flipper-shoulder-{0,177,35,60,300}.png`, `joint-tail-{0,187,30,60,300}.png`, and `joint-phone-grip-{0,176,35,60,300}.png`.
- Supplemental 400% views of the upper phone contact from `frame-{000,018,177}.png` on both devices.
