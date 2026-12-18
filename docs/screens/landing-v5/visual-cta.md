# CTA final visual review

**CTA: PASS on desktop and phone.**

The right cheek has a continuous inked contour down to the scarf at both neck extrema (025 and 160). At the far-flipper extreme (033), the narrow opening between the cheek and lifted flipper shows suitcase lining between two intact silhouettes. Sampled RGBA at desktop (430, 209) and phone (387, 188) matches the corresponding suitcase pixels. The long flipper stays rooted behind the torso at 015 and 033.

The resting flipper comes out from under the scarf on the front of the chest, clearly separated from the raised flipper. The root stays covered at 169, and the tip lies over the handle mount with clear space to the tag. The torso and tail read as sitting inside the suitcase at 030 and 187. The scarf edges, blink, lip, tag, and remaining props stay coherent in the reviewed frames, including the hold and loop boundary.

## Evidence

Read `docs/screens/landing-v5/cta-summary.json` and both device frame reports. Both reports have `pass: true`, `probe: false`, and 301 rows. Their current animation SHA-256 is `bf28092130d18369add65c9d24ea974b9f903befe3441f5ce45df2a83411cf16`. The hashes for the 18 published assets match the frame reports and summary.

Opened `frame-NNN.png` at full size in both `test-results/landing-v5-frames/cta/desktop/` (640×427) and `test-results/landing-v5-frames/cta/phone/` (576×384) at 000, 015, 025, 030, 033, 060, 160, 169, 172, 178, 187, 240, and 300. All 26 opened full-frame RGBA hashes matched their report rows.

Opened all 38 individual 384×384 nearest-neighbor crops beneath those same device directories. Each crop matched the corresponding region in its verified full frame.

| Filename pattern                          | Suffixes on each device |
| ----------------------------------------- | ----------------------- |
| `joint-neck-<frame>.png`                  | 0, 25, 160, 60, 300     |
| `joint-near-flipper-shoulder-<frame>.png` | 0, 169, 60, 300         |
| `joint-far-flipper-shoulder-<frame>.png`  | 0, 15, 33, 60, 300      |
| `joint-tail-<frame>.png`                  | 0, 187, 30, 60, 300     |

| Frame 172 | Decoded RGBA SHA-256                                               |
| --------- | ------------------------------------------------------------------ |
| Desktop   | `10356897aa8de02bec758c9e7a3508686eb6a4fd29a11ab16fc1223e0bd04afb` |
| Phone     | `eecb225fe64ab5fc5c2cb99af84f2e41a571796d7cedc3970a3c7fe68eb72945` |
