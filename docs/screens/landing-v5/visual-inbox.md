# Inbox independent visual review

## INBOX: PASS

Both intact hook contours curl over the ticket edge and the shafts emerge from behind the foreground envelope lip. The lower cheek remains inked all the way to the ticket at both head extrema (025 and 158). The train's lower-right corner retains a paper gap to the right flipper in the supplemental crops and the far-shoulder crops. The front envelope lip covers the tail and both roots through their extrema (030, 176, and 183).

### Inbox evidence

Opened the following files at native resolution in `test-results/landing-v5-frames/inbox/{desktop,phone}/` (1088×725 and 704×469).

- `frame-NNN.png` at 000, 015, 025, 030, 060, 158, 160, 172, 176, 178, 183, 240, 300 on each device.
- Every individual `joint-<joint>-<frame>.png` nearest-neighbor crop at 384×384. Both devices use the suffixes below.

| Joint in the filename   | Frame suffixes      |
| ----------------------- | ------------------- |
| `neck`                  | 0, 25, 158, 60, 300 |
| `near-flipper-shoulder` | 0, 176, 60, 300     |
| `far-flipper-shoulder`  | 0, 176, 60, 300     |
| `tail`                  | 0, 183, 30, 60, 300 |
| `left-paper-grip`       | 0, 60, 300          |
| `right-paper-grip`      | 0, 60, 300          |

Supplemental 96×96 pixel crops at 400% nearest-neighbor covered the train corner and right flipper in 000, 015, 176, and 300 (desktop origin 604,435 and phone origin 377,254).

Both reports in `docs/screens/landing-v5/` record `pass: true`, `probe: false`, and 301 rows. Before opening either device's frames, verified that the animation SHA-256 and all 20 shipped asset hashes matched its report. Both reports match the completed summary. All 26 opened full-frame RGBA SHA-256s match their rows, and all 48 listed individual crops match the corresponding full-frame pixels.

| Verified artifact              | SHA-256                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| Inbox animation                | `06b85556a4203b922d3eb5d8a4dda7272f62089dba21fb2d45f890eb8e046a2c` |
| Desktop frame 172 decoded RGBA | `b273a287c5d4ea6c6917ea2764a9db489630f5929b108930528c1cd169d7fbb2` |
| Phone frame 172 decoded RGBA   | `95e847ca31fc2ca97aeaaadc5b96b5fad0256f8cf533daac26fa0d52cf6b8d48` |
