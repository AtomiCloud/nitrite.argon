# Travel direction: BunnyBooker's two-route toggle (before / after)

Owner, word for word: _"also the <==> button, please use how bunny booker does it -- this one is confusing"_.

## What changed

- **Before:** a From / To pair and an icon-only swap button (⇄ on the landing hero, ⇅ on Purchase Tickets). You had to
  know the circle was a button, tap it, then re-read From and To to see which way you were going.
- **After:** both routes are written out side by side, **Woodlands to JB** and **JB to Woodlands**, and the chosen one
  is raised. One tap on the words picks a direction. That is BunnyBooker's Purchase Tickets toggle (pattern and
  wording) in SnatcherSeal's own ink; the Trips filter already used the same two labels.
- The same control now asks for the direction in both places: the landing hero search and Purchase Tickets
  (`/schedules`). One component, `src/features/schedules/direction-picker.tsx`.
- English, Malay and Chinese; a real radiogroup (arrow keys move and choose, a direction is always chosen); 48px tap
  targets.
- Each route is named by the words on it, so a voice-control user says what is on screen. The full station names
  ("JB Sentral") are its description.
- The unchosen route keeps at least a 6.2:1 contrast in every palette, light and dark (6.98:1 in the light Seal
  palette), because both words are the choice.

## Evidence, phones first

![Landing hero search: BunnyBooker, before, after](compare-hero-phone.png)

![Purchase Tickets: BunnyBooker, before, after](compare-schedules-phone.png)

[Desktop sheet (1440 wide)](compare-desktop.png)

| Shot (390 × 844 unless noted)      | Before                                                | After                                               |
| ---------------------------------- | ----------------------------------------------------- | --------------------------------------------------- |
| Landing hero search                | [before](before-hero-phone.png)                       | [after](after-hero-phone.png)                       |
| Landing hero search, the other way | [before](before-hero-phone-reversed.png)              | [after](after-hero-phone-reversed.png)              |
| Landing hero search, Malay         | [before](before-hero-phone-ms.png)                    | [after](after-hero-phone-ms.png)                    |
| Landing hero search, Chinese       | [before](before-hero-phone-zh.png)                    | [after](after-hero-phone-zh.png)                    |
| Landing hero search, 320 × 640     | [before](before-hero-phone-320x640-reversed.png)      | [after](after-hero-phone-320x640-reversed.png)      |
| Landing hero search, desktop       | [before](before-hero-desktop.png)                     | [after](after-hero-desktop.png)                     |
| Purchase Tickets                   | [before](before-schedules-phone.png)                  | [after](after-schedules-phone.png)                  |
| Purchase Tickets, the other way    | [before](before-schedules-phone-reversed.png)         | [after](after-schedules-phone-reversed.png)         |
| Purchase Tickets, Malay            | [before](before-schedules-phone-ms.png)               | [after](after-schedules-phone-ms.png)               |
| Purchase Tickets, Chinese          | [before](before-schedules-phone-zh.png)               | [after](after-schedules-phone-zh.png)               |
| Purchase Tickets, 320 × 640        | [before](before-schedules-phone-320x640-reversed.png) | [after](after-schedules-phone-320x640-reversed.png) |
| Purchase Tickets, desktop          | [before](before-schedules-desktop.png)                | [after](after-schedules-desktop.png)                |

## Where each picture comes from

- **BunnyBooker, desktop:** a real, signed-in capture of bunnybooker.com/schedules,
  [`../date-picker-v2/bb-schedules-desktop.png`](../date-picker-v2/bb-schedules-desktop.png) (taken for the shared
  date picker PR). The desktop sheet crops its two-route toggle.
- **BunnyBooker, phone:** rendered from BunnyBooker's source, not photographed. bunnybooker.com/schedules needs a
  sign-in and the machine that made these pictures has no BunnyBooker account. The repo does hold one real phone
  capture, [`../date-picker-v2/bb-schedules-phone.png`](../date-picker-v2/bb-schedules-phone.png), but it was taken
  with the calendar open and the calendar covers the toggle (only its left edge shows, right under the date button).
  So `bb-picker-phone.png` and `bb-picker-phone-reversed.png` are BunnyBooker's own picker block rendered from its
  source: lines 238–261 of `nitroso/argon/src/routes/schedules/+page.svelte`, with that repo's real `ToggleGroup`,
  `Button`, `app.pcss`, Tailwind config and font link, served by Vite at 390 × 844. `bb-picker-desktop.png` is the
  same block at 1280 wide and matches the real capture's toggle, which is the cross-check. No SnatcherSeal colour or
  art is in these three files.
- **SnatcherSeal, before and after:** the app on a local `next dev` with the mock zinc and the fake signed-in viewer
  (the same code as staging; staging's `/schedules` needs a sign-in), through
  `tests/e2e/direction-picker.screens.spec.ts`. Phones are captured at 2x so the words stay readable when the picture
  is scaled down.
- The three `compare-*.png` sheets only put those shots side by side (same crops for before and after).

## Reproduce

```sh
# before: main's code, with only this branch's spec copied in (the "before" phase needs no new code).
# Detached, because `main` itself may be checked out in another worktree.
git switch --detach 81eebc3a
git show feat/direction-segmented:tests/e2e/direction-picker.screens.spec.ts > tests/e2e/direction-picker.screens.spec.ts
SHOT_PHASE=before pnpm exec playwright test --project=screens tests/e2e/direction-picker.screens.spec.ts
rm tests/e2e/direction-picker.screens.spec.ts
# after: this branch
git switch feat/direction-segmented
SHOT_PHASE=after pnpm exec playwright test --project=screens tests/e2e/direction-picker.screens.spec.ts
```

The before pictures here were taken at `81eebc3a` (main when this was written).

The Chinese shots need a Chinese font on the machine: the app ships no webfont for Chinese. On a host without one
(for example a Nix host with only `google-chrome`), put a Noto Sans SC file under an `XDG_DATA_HOME` of your own and
point the run at it, so nothing is installed into the owner's font directory.
