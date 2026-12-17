# Landing illustration refresh

Eight distinct scenes replace the repeated upright seal. The existing mascot was the character reference for built-in image generation: grey fur and forehead spots, cream muzzle, heart nose, rosy cheeks, glossy navy eyes and a small hair tuft. Responsive WebP exports preserve transparency and strip source metadata. No new runtime dependency.

| Scene                | Pose, setting and prop                                                      | Animation                                                          |
| -------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Hero                 | Waving through the window of a coral shuttle, three-quarter view, sunny sky | Flipper greeting and passing rail streaks                          |
| Pick your train      | Standing on tiptoes at a mint station, looking down at a phone              | Flipper tap, confirmation ring, arriving train                     |
| Put your feet up     | Reclining sideways in a striped deckchair, sunglasses and lemonade          | Slow belly breathing and sunglasses glint                          |
| We keep watch        | Profile at a night lookout, binoculars and scarf                            | Binocular sweep, search beam and staggered radar rings             |
| Snatched!            | Fully airborne on a diagonal, reaching for a ticket over a mint splash      | Separate seal jumps with a spring, ticket responds, sparkles burst |
| Ticket in your inbox | Close-up peeking out of a giant coral envelope                              | Peek, small envelope flap opens, ticket rises, confetti lifts      |
| Why choose           | Balancing on a tail, winking, holding a mint shield                         | Shield emphasis and a reflected glint                              |
| Final CTA            | Curled in a suitcase on a trolley, waving over a shoulder at sunset         | Goodbye wave and a rising heart                                    |

Motion is scoped to `src/features/account/landing/landing-scenes/`. Only transforms and opacity animate. IntersectionObserver pauses scenes below 30% visibility; hidden tabs pause them too. Reduced motion and JavaScript-disabled rendering show the settled illustration. The fixed 3:2 image boxes reserve space before decoding. The existing leading hero art slot on phones uses the new train illustration; larger screens retain the full hero composition beside the words. Shared mascot components, the shared motion system, translations, links, page copy and existing test IDs are unchanged. After the shared motion PR merged, its browser tests were retargeted from the replaced hero/CTA to remaining shared seals in Facts, FAQ and a booking confirmation; its screenshot list now excludes scenes covered by these landing-v3 captures.

## Runtime image sizes

Sizes in bytes; all exports are below 150,000 bytes. The catch foreground and backdrop also total less than 150,000 bytes at desktop resolution. Other moving raster details reuse their scene's cached image.

| Image            |  480px |   960px |
| ---------------- | -----: | ------: |
| Hero             | 35,208 |  85,860 |
| Pick             | 46,646 | 115,090 |
| Relax            | 39,282 |  98,250 |
| Watch            | 36,920 |  90,044 |
| Catch foreground | 12,988 |  30,556 |
| Catch backdrop   | 40,576 | 114,496 |
| Inbox            | 24,616 |  59,496 |
| Why              | 28,500 |  69,924 |
| CTA              | 36,520 |  89,488 |

## Evidence

Before captures use main v1.7.0. Desktop viewports are 1280px wide and phone viewports are 390px wide. Still screenshots use reduced motion; [the recording](steps.webm) uses normal motion and shows each step animating for 6.5 seconds.

| Scene      | Desktop before                     | Desktop after                    | Phone before                     | Phone after                    |
| ---------- | ---------------------------------- | -------------------------------- | -------------------------------- | ------------------------------ |
| Hero       | [Before](before-hero-desktop.png)  | [After](after-hero-desktop.png)  | [Before](before-hero-phone.png)  | [After](after-hero-phone.png)  |
| Step 1     | [Before](before-step1-desktop.png) | [After](after-step1-desktop.png) | [Before](before-step1-phone.png) | [After](after-step1-phone.png) |
| Step 2     | [Before](before-step2-desktop.png) | [After](after-step2-desktop.png) | [Before](before-step2-phone.png) | [After](after-step2-phone.png) |
| Step 3     | [Before](before-step3-desktop.png) | [After](after-step3-desktop.png) | [Before](before-step3-phone.png) | [After](after-step3-phone.png) |
| Step 4     | [Before](before-step4-desktop.png) | [After](after-step4-desktop.png) | [Before](before-step4-phone.png) | [After](after-step4-phone.png) |
| Step 5     | [Before](before-step5-desktop.png) | [After](after-step5-desktop.png) | [Before](before-step5-phone.png) | [After](after-step5-phone.png) |
| Why choose | [Before](before-why-desktop.png)   | [After](after-why-desktop.png)   | [Before](before-why-phone.png)   | [After](after-why-phone.png)   |
| Final CTA  | [Before](before-cta-desktop.png)   | [After](after-cta-desktop.png)   | [Before](before-cta-phone.png)   | [After](after-cta-phone.png)   |

The complete booking box, including its shadow, ends at 831.4px on a 390×844 phone with no scrolling. Viewport evidence: [before](before-fold-phone.png) / [after](after-fold-phone.png). The phone hero retains its original leading slot.

## Reproduce

With a development server on port 3210 (or set `LANDING_URL`):

```sh
bun scripts/brand/capture-landing-scenes.mjs before
bun scripts/brand/capture-landing-scenes.mjs after
```

Set `PW_CHROMIUM_PATH` when using system Chrome. Run the before command on the unchanged base, and the after command on this branch. Each after run also saves `steps.webm`.

To export a generated source image without retaining its metadata:

```sh
bun scripts/brand/optimise-landing-art.mjs hero source.png
```

The exporter uses Next's existing Sharp installation; Nix hosts may need their C++ runtime library on `LD_LIBRARY_PATH`.

## Image-generation prompt set

Every prompt used the existing mascot as a **character reference only**, requested transparent outer pixels, consistent thin navy outlines and softly shaded storybook art, and prohibited text, watermarks, laptops and repeating the reference's seated frontal pose.

- **Hero:** cheerful seal leaning from a coral retro train window, diagonal three-quarter camera, curved rail, sun and clouds.
- **Pick:** seal on tiptoes at a curved mint station canopy, concentrating on a coral phone and tapping it; departure board uses dots only.
- **Relax:** nearly horizontal seal in a striped deckchair, sunglasses, lemonade on a stool, ochre umbrella, peach sun and sand.
- **Watch:** profile/rear three-quarter seal at a lookout with binoculars and a scarf, teal hills, midnight sky, crescent moon and lighthouse.
- **Catch:** seal springing diagonally toward a glowing ticket, fully airborne, joyful face, low camera angle, mint splash and gold burst. A follow-up extraction preserves the seal's pose and coordinates while removing the environment, allowing the foreground to move independently. A second edit removes the seal and ticket from the original environment and fills their area with the matching gold burst, preserving the mint splash and stars as a separate static backdrop.
- **Inbox:** close-up delighted seal peeking from a giant coral envelope, flippers on the edges, cream train ticket and mint/gold confetti, pink backdrop.
- **Why:** confident winking seal balancing on its tail, one flipper on its hip and the other carrying a mint check-mark shield, orbiting tickets and lavender pebble island.
- **CTA:** seal curled in an open coral suitcase on a luggage trolley, waving over its shoulder, yellow scarf and mint tag, warm sunset setting.
