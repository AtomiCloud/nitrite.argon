# R9 Pick upper phone contact review

**PASS on desktop and phone.** The upper paw stays in front of the coral phone with a continuous outline at both rotation extrema and across the opening and loop samples. The tap remains legible at native size, including the sparkle at frame 176. The lower paw continues to cradle the lower corner. I observed no visible seam, gap, or halo at the reviewed contact.

I opened 10 native PNGs and all 10 new individual 400% crops under `test-results/landing-v5-frames/pick/{desktop,phone}/`. Each device contains the following reviewed files.

- `frame-{000,035,060,176,300}.png` at 1088 × 725 on desktop and 704 × 469 on phone, both at 2× display scale.
- `joint-phone-tap-{0,35,60,176,300}.png` at 384 × 384. Each crop matched the decoded RGBA of the corresponding nearest-neighbor 400% full-frame extraction byte for byte.

I independently decoded all 301 native PNGs per device. All 602 RGBA SHA-256 values matched their ordered rows in `docs/screens/landing-v5/pick-{desktop,phone}-frames.json` and the corresponding arrays in `test-results/approved-pixel-baseline.json`. Both current reports contain frames 0–300 and report `pass: true`, with zero halo, fringe, missing joint, and enclosed joint gap pixels. The upper tap contact contributed 2,792 desktop samples and 952 phone samples, with zero missing samples on either side in every frame.

Both reports and both baseline entries match the current shipped `public/brand/landing-lottie/pick/animation.json` SHA-256 `db56e64d9e66c4ea6ef453981a948ad473e713cf69f1b567950c77ffe6e8c0ee` and the SHA-256 values of all 16 animation assets. The unchanged rendered pixels preserve the Pick verdict in `test-results/final-visual-hero-pick-r6.md`.
