# SnatcherSeal hero studies

The owner selected B after comparing both motion samples. At 208 pixels wide, the face, ticket and train still read together. B puts the viewer on the journey and gives the seal a warmer, more cinematic setting.

| Direction            | Full-size still (1536 × 1024)                                                                | In the current layout                                                                     | Motion sample                                                                                                    |
| -------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| A · Special Delivery | [PNG](directions/a-special-delivery.png) · [Original SVG](directions/a-special-delivery.svg) | [390 × 844](directions/previews/a-390.png) · [1440 × 900](directions/previews/a-1440.png) | The seal waves while holding the ticket. The wake moves and the stars twinkle.                                   |
| B · Causeway Morning | [PNG](directions/b-causeway.png) · [Painting prompt](directions/painted-prompt.md)           | [390 × 844](directions/previews/b-390.png) · [1440 × 900](directions/previews/b-1440.png) | [Six painted layers](directions/animated-layers.md) let the seal blink and the scarf flutter as the train sways. |

The previews are local browser mockups of the signed-out staging page. Both keep the existing 3:2 slot. They hide the decorative desktop stickers and status card so the viewer can see the illustration. B uses rounded corners. The booking box stayed at the same coordinates in both mockups. At 390 × 844 it runs from y=476 to y=771. The stills show the layout. The sibling gallery has five-second loops and MP4s in `landing-v6/anim-a/` and `landing-v6/anim-b/`. Both start on a still when reduced motion is enabled. These were studies before integration.

## What looks wrong on staging

[Phone viewport](staging/staging-390.png) · [Phone full page](staging/full-390.png) · [Desktop viewport](staging/staging-1440.png) · [Desktop full page](staging/full-1440.png)

The original [logo](../../../public/brand/logo-512.png) and [mascot](../../../public/brand/mascot-720.webp) have broad cheeks, a low tuft, three centered forehead spots, eyebrows, a heart nose and large navy eyes with white crescents. The [Seal palette](../../../src/app/palettes.css) pairs them with cream paper, deep navy ink, coral and sky blue.

On staging the muzzle line, spot placement, head shape and flipper length change between scenes. The same wide stare and open smile recur even when the seal should be looking at something. Small, hard outlines on the eyes and limbs stand out against soft painted scenery. The mix of full landscapes, irregular washes and isolated props makes the seal jump in scale from one band to the next.

| Scene | What draws attention away from the story                                                                                                                                                                                                |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero  | The face takes up barely a quarter of the illustration's width. The roof crowds the tuft. The wave disappears behind the cheek and the resting flipper looks like a thin bent arm. On desktop the status card hides much of the engine. |
| Pick  | Both flippers emerge on the same side of an upright, egg-shaped torso. We see the phone's back while the seal looks at us. The bench, lights and flowers are easier to read than the tap.                                               |
| Relax | The long, flat body and tiny resting flipper make the head look propped against a separate cushion. The glasses hide the eyes and crowd the tuft. The umbrella dominates the silhouette.                                                |
| Watch | The huge binoculars cross the visible eye. The flippers run nearly parallel beneath the barrels. The smile faces out from a profile head, and the textured scarf competes with the grip.                                                |
| Catch | The head sits on a narrow, stretched body. The rear flipper reads as a ridge on the back. The ticket barely meets the tip of the other flipper, and the pale swoosh hangs below the leap. Too much empty space for such a small prize.  |
| Inbox | The curled flippers look like hooks around the ticket. The envelope folds, seal, ticket and centered head stack symmetrically, so the character looks pinned in place.                                                                  |
| Why   | The shield is clear, but the tiny ticket appears stuck to its edge. The seal stands on two foot-like lobes with arms held straight out. The mint wash makes the face even smaller.                                                      |
| CTA   | The waving flipper is several times the length of the one dangling over the case. The heart touches the raised edge. The scarf, tag, trolley, flowers and sunset all compete in a small space.                                          |

The phone booking action is visible. Keep that space. On desktop the hero has room for a bigger facial expression once the decorative overlays are out of the way.

The [v5 checks](../landing-v5/README.md) tested gaps and paint continuity. A covered joint can still look stiff, and an overlapping flipper can still fail to look like a grip. Both studies keep the face, body and contact points together. Reduced motion would show the same still.
