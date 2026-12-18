# Why revision 5 final visual review

**WHY: PASS**

The ink now follows the exposed cream cheek against the mint background all the way through the lower-right curve. The line over the torso reads as a chin crease in both the open-eye and blink poses. It stays attached to the shoulder through the neck extremes. Both flippers emerge from behind the torso, and the shield-side flipper keeps contact behind the shield at both grip extremes. The creamy belly overlaps both tail flukes with a soft paint transition, and the fork stays clearly defined against the rock at both extremes. The sampled full views showed no material anatomy, contact, paint, or occlusion defects.

## Verified evidence

Both reports in `docs/screens/landing-v5/why-{desktop,phone}-frames.json` recorded `pass: true`, `probe: false`, and 301 rows (602 native PNGs total). The matching summary and both frame reports bound to the shipped animation and all 16 shipped assets. The animation SHA-256 was `f3e0adc09575301f8af97b14f11eef62f9e1b7cef7fe15117bc38ca91c721db3`. The revised head SHA-256 was `abf98dc0cee6d3af063e847229cf15ba503fba3b6dd6ae67daf16eca37607a36`. Independently decoded RGBA hashes matched the report rows for frames 0, 160, and 300 on both sizes. The reports counted zero excess halo, reference fringe, and missing joint pixels.

Opened the 640×427 desktop and 512×341 phone originals under `test-results/landing-v5-frames/why/<device>/frame-NNN.png`, including the actual extrema. On both devices the opened frames were 0, 15, 25, 30, 60, 160, 168, 169, 172, 178, 187, 240, and 300. Also opened frame 12 on phone.

Opened all 49 individual files under `test-results/landing-v5-frames/why/<device>/joint-<name>-<frame>.png`. Each crop was 384×384 and matched the corresponding exact nearest-neighbor 400% crop of its full frame, pixel for pixel.

| Crop name               | Desktop frames      | Phone frames        |
| ----------------------- | ------------------- | ------------------- |
| `neck`                  | 0, 25, 160, 60, 300 | 0, 25, 160, 60, 300 |
| `near-flipper-shoulder` | 0, 169, 60, 300     | 0, 12, 169, 60, 300 |
| `far-flipper-shoulder`  | 0, 25, 168, 60, 300 | 0, 25, 168, 60, 300 |
| `tail`                  | 0, 187, 30, 60, 300 | 0, 187, 30, 60, 300 |
| `shield-grip`           | 0, 25, 168, 60, 300 | 0, 25, 168, 60, 300 |
