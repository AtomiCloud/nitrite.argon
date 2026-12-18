# Landing motion repair

Historical evidence for the previous cutout revision. Production artwork and the compatibility exporter now use [complete generated v5 layers](../landing-v5/README.md).

## What was broken on staging

Baseline: staging landing introduced in v1.10.0, observed in Chromium at 1280×900 and 390×844. The `before-*` nine-frame filmstrips and individual WebM recordings capture the existing motion without changing its animation settings.

| Scene | Fault in the previous animation                                                                                                                                                                                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hero  | The intended wave scales a feathered patch of the flattened picture while the original flipper stays painted underneath. The small change reads as a soft image distortion rather than a shoulder-driven wave. No head or eye response.                      |
| Pick  | A second, flat train floats across the foreground while the illustrated train remains stationary on the track. The tapping flipper is a scaled duplicate over its original position, not an articulated arm contacting the phone.                            |
| Relax | A feathered belly patch expands over a stationary body. Its surrounding pixels move with it; the body outline, tail and chair do not participate in a connected breathing action. The glint is an unrelated overlay rather than a reflection on the glasses. |
| Watch | The binocular patch includes adjacent illustration pixels and rotates independently of the fixed face/flippers. The separate search beam has a different pivot, so it does not remain attached to the optics.                                                |
| Catch | The seal is an actual cutout, but moves as one rigid object. Head, flippers and tail have no anticipation or follow-through; the ticket and sparkle overlays do not create a convincing hand-to-ticket grab.                                                 |
| Inbox | The face patch rises over its still-painted original. The large envelope never opens: a second tiny envelope animates elsewhere. The ticket movement belongs to that small overlay rather than the scene's main envelope.                                    |
| Why   | The shield patch expands over the shield already painted in place, giving a doubled/soft edge. The wink is a permanent expression rather than an eyelid action; the supporting flipper is not connected to the shield motion.                                |
| CTA   | The wave is a masked duplicate with nearby sunset pixels, over an unchanged arm. The head, scarf and suitcase remain disconnected from the greeting; a separate heart supplies most of the noticeable movement.                                              |

The repeated root cause is animating a duplicate of a flattened image instead of moving separate, overlapping parts. Background pixels inside feathered masks can move with those duplicates. The repair must remove the original moving part from its resting surface, give each part a joint anchor, and keep connected props under the same parent transform.

No general frame-rate stutter or layout shift was established by this baseline; those should be measured separately rather than inferred from the weak animation.

## Replacement and evidence

The landing uses eight Lottie JSON rigs with independent joint controls. The shaded seal parts remain clean WebP cutouts; simpler props and effects use traced or hand-tidied vector paths. Reconstructed overlap beneath shoulders, necks and facial features prevents gaps when parts rotate. Hidden anatomy remains behind the train window, envelope or sunglasses.

| Scene | Layers and action                                                                                                                                                                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero  | Static train/cabin; chest, head, two shoulder-anchored flippers, eyes, lids and muzzle. Greeting wave, head response and passing rail streaks.                                                                                                              |
| Pick  | Station, actual illustrated train, torso, head, flippers, tail, face and phone. Finger presses toward the phone; the held phone follows its supporting flipper, confirmation pulses and the train rolls along the rail before braking.                      |
| Relax | Chair/umbrella/shore; body, head, flippers, tail, glasses and muzzle. Slow breathing, tail follow-through and a glint attached to the lenses.                                                                                                               |
| Watch | Fixed lookout and foreground rail; torso, head, flippers, tail, scarf, eye/lid, muzzle and binoculars. The beam and ping share the optics' transform so their origin stays attached.                                                                        |
| Catch | Separate splash backdrop; body, head, two flippers, tail and face. Starts in the poster pose, eases into anticipation, leaps toward a visible ticket and grips it as the sparkles burst.                                                                    |
| Inbox | Textured pink plate with the original-style curled confetti; envelope back, hinged main flap, front/medal, ticket, body, head, two flippers and face. Starts settled, ducks into anticipation, opens the flap and raises the ticket with floating confetti. |
| Why   | Textured mint/orbit plate, rock/plants, tail, torso, flippers, head/face, shield and separate paper tickets. A quick eyelid wink, shield emphasis and an attached glint.                                                                                    |
| CTA   | Fixed sunset/suitcase; torso, head, flippers, tail, face and a clean vector scarf. Shoulder wave, scarf follow-through and a rising heart.                                                                                                                  |

The first two seconds are the entrance; the calm loop uses frames 60–300 at 30 fps. Visible layers and their joint ancestors meet at the loop boundary. Pick starts at its original poster position, rolls forward and holds its arrival position; Catch and Inbox also match their settled posters at frame zero, avoiding a jump when motion replaces the still. Scenery and grounded poses stay fixed.

The server-rendered poster appears immediately in a reserved 3:2 box, with responsive 480/960px sources. The optional player loads once, only when motion is allowed and a scene is visible. It pauses below 30% visibility and in hidden tabs. Reduced motion shows the settled poster without requesting an animation or importing the player. A later preference change destroys the instance and restores its still.

Before revealing motion, the component checks decoded sprites, the actual painted SVG images and a successful observed draw. Delayed, missing or failed images keep the complete poster. Renderer errors fall back safely without mutating Lottie's shared animation list during its render callback.

Page structure, copy, links, existing test IDs and en/ms/zh translations are unchanged. Shared seal components and their motion CSS are untouched. Existing landing browser tests now check the Lottie contract rather than the removed CSS slices.

## Sizes

The animation budget includes the uncompressed JSON **and every referenced WebP**, not just the small JSON transfer. All eight are below 250,000 bytes. Responsive settled posters are separate and remain below 150,000 bytes each. The pinned `lottie-web@5.13.0` SVG light player is 168,394 bytes / 46,832 bytes gzip before application bundling, loaded once on demand.

<!-- sizes:start -->

| Scene | JSON bytes | Sprite bytes | Total bytes |
| ----- | ---------: | -----------: | ----------: |
| Hero  |     11,539 |       80,516 |  **92,055** |
| Pick  |     58,468 |      134,194 | **192,662** |
| Relax |     44,055 |       86,340 | **130,395** |
| Watch |    115,155 |       96,110 | **211,265** |
| Catch |     16,593 |      146,518 | **163,111** |
| Inbox |    114,941 |       69,828 | **184,769** |
| Why   |     66,137 |       64,250 | **130,387** |
| CTA   |     19,128 |       91,736 | **110,864** |

Exact transfer/source details: [exporter report](../../../design/landing-lottie/sizes.json).

<!-- sizes:end -->

## Recordings and filmstrips

Desktop is 1280×900; phone is 390×844. Before filmstrips contain nine frames, read left-to-right in three rows. After filmstrips contain twelve frames in four columns, spaced about 1.1 seconds apart, spanning the entrance and first loop transition. The capture verifies the actual player's idle range for every scene on both viewports. After videos retain the settled-poster handoff and entrance; only navigation/scroll lead-in is trimmed.

| Scene | Desktop before / after                                                                    | Phone before / after                                                                  | After WebM desktop / phone                                            |
| ----- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Hero  | [Before](before-hero-desktop-filmstrip.png) / [After](after-hero-desktop-filmstrip.png)   | [Before](before-hero-phone-filmstrip.png) / [After](after-hero-phone-filmstrip.png)   | [Desktop](after-hero-desktop.webm) / [Phone](after-hero-phone.webm)   |
| Pick  | [Before](before-pick-desktop-filmstrip.png) / [After](after-pick-desktop-filmstrip.png)   | [Before](before-pick-phone-filmstrip.png) / [After](after-pick-phone-filmstrip.png)   | [Desktop](after-pick-desktop.webm) / [Phone](after-pick-phone.webm)   |
| Relax | [Before](before-relax-desktop-filmstrip.png) / [After](after-relax-desktop-filmstrip.png) | [Before](before-relax-phone-filmstrip.png) / [After](after-relax-phone-filmstrip.png) | [Desktop](after-relax-desktop.webm) / [Phone](after-relax-phone.webm) |
| Watch | [Before](before-watch-desktop-filmstrip.png) / [After](after-watch-desktop-filmstrip.png) | [Before](before-watch-phone-filmstrip.png) / [After](after-watch-phone-filmstrip.png) | [Desktop](after-watch-desktop.webm) / [Phone](after-watch-phone.webm) |
| Catch | [Before](before-catch-desktop-filmstrip.png) / [After](after-catch-desktop-filmstrip.png) | [Before](before-catch-phone-filmstrip.png) / [After](after-catch-phone-filmstrip.png) | [Desktop](after-catch-desktop.webm) / [Phone](after-catch-phone.webm) |
| Inbox | [Before](before-inbox-desktop-filmstrip.png) / [After](after-inbox-desktop-filmstrip.png) | [Before](before-inbox-phone-filmstrip.png) / [After](after-inbox-phone-filmstrip.png) | [Desktop](after-inbox-desktop.webm) / [Phone](after-inbox-phone.webm) |
| Why   | [Before](before-why-desktop-filmstrip.png) / [After](after-why-desktop-filmstrip.png)     | [Before](before-why-phone-filmstrip.png) / [After](after-why-phone-filmstrip.png)     | [Desktop](after-why-desktop.webm) / [Phone](after-why-phone.webm)     |
| CTA   | [Before](before-cta-desktop-filmstrip.png) / [After](after-cta-desktop-filmstrip.png)     | [Before](before-cta-phone-filmstrip.png) / [After](after-cta-phone-filmstrip.png)     | [Desktop](after-cta-desktop.webm) / [Phone](after-cta-phone.webm)     |

The corresponding baseline WebMs use the same names with `before-`. Phone fold: [before](before-fold-phone.png) / [after](after-fold-phone.png). The full booking box and “Secure My Tickets” remain visible without scrolling.

## Editable sources and reproduction

- [Rig definitions](../../../design/landing-lottie/rigs.mjs): part silhouettes, parent relationships and joint anchors in the original 960×640 artboard.
- [Vector effects](../../../design/landing-lottie/effects.mjs): prop shapes and keyframes.
- [Scarf source](../../../design/landing-lottie/cta-scarf-source.svg): clean editable vector folds and stripes.
- [Source folder](../../../design/landing-lottie/): background plates, named-layer SVGs, individual traced prop SVGs and the exact size report.
- [Exporter](../../../scripts/brand/build-landing-lottie.mjs): rebuilds JSON, images, posters and editable SVGs; decodes the referenced sprites and validates references/budgets before replacing the report.

```sh
bun scripts/brand/build-landing-lottie.mjs
bun scripts/brand/build-landing-lottie.mjs catch
bun scripts/brand/build-landing-lottie.mjs --report
```

Run one export at a time. Nix hosts may need their C++ runtime library on `LD_LIBRARY_PATH` for Next's existing Sharp installation. No image service is needed to rebuild the checked-in inputs.

With the final application running on port 3220:

```sh
bun scripts/brand/capture-landing-lottie.mjs before
bun scripts/brand/capture-landing-lottie.mjs after
```

`before` defaults to the staging URL; `after` defaults to localhost. Set `LANDING_URL` to override either. Set `PW_CHROMIUM_PATH` for a system Chrome and `PW_FFMPEG_PATH` if FFmpeg is outside `PATH` (the Playwright FFmpeg build also works). Filmstrip tiles crop normal viewport screenshots so element-only capture cannot resize the browser screencast surface. The after capture enables motion after navigation settles, freezes the unrelated page-entry effect, records every scene and trims only the navigation lead-in. Add a scene name after the phase to refresh just that scene.

## Artwork provenance

The built-in image generation tool created clean scenery plates from each existing scene as an edit target. The prompts requested removal of the seal and moving props while preserving camera, palette, thin outlines, framing and transparency. Specific constraints retained Why's mint watercolor/orbit and Inbox's pink texture/large curved confetti. The existing seal artwork supplies the character parts. Traced props were tidied for the actual SVG/Lottie paint order; the scarf uses hand-tidied vector contours. Exported WebPs strip source metadata.

## Verification

Exporter and rig checks cover budgets, decodable referenced sprites, joint ancestry, loop continuity, static scenery, rendered-layer opacity and the Pick/Catch/Inbox poster handoff. Browser checks cover all eight moving action layers, the actual two-second first-pass-to-idle transition, batched visibility entries, offscreen/hidden pause, reduced motion, the phone fold, delayed/missing SVG images, constructor draw recovery and keeping another registered rig alive after a render failure. CI runs the customer and admin browser suites separately.

A production-build fault-injection check blocked the player chunk until the hero fell back, restored the network, then scrolled to Pick. The production runtime requested the chunk again, started the next scene and entered its idle range within two seconds. Rejected application-level import promises are cleared; successful imports remain shared.
