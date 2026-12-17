# SnatcherSeal design: references, system, palettes, art and motion

The site used to read as "generated": a blue gradient hero, three identical icon cards, everything centred, every
box `rounded-xl` with a thin grey border, grey-on-grey subtitles. The owner said the old BunnyBooker site looked much
better. This redesign takes BunnyBooker's **personality** (mascot, big illustrated steps, full-bleed colour blocks,
wavy edges, big type, numbers) and rebuilds it for SnatcherSeal with the **owner's own seal art**, backed by real
references from Mobbin.

- **Direction in one line:** a seaside ticket office. Warm cream paper, deep navy blocks with drifting wave edges,
  a coral "catch" colour for the one main action, tickets with ink outlines and perforated tear lines, tilted
  stickers, and the seal everywhere something happens.
- **Everything is a token.** No hex values in components. The palette is a one-line switch (see [Palettes](#palettes)).
- **Motion is decorative and optional.** All of it switches off with `prefers-reduced-motion` (see [Motion](#motion)).

## 1. What makes BunnyBooker feel human (studied live at bunnybooker.com and in `nitroso/argon`)

| BunnyBooker trait                              | SnatcherSeal version                                                                                                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cute mascot next to the headline               | The owner's seal (`public/brand/mascot-*.webp`) in the hero, waving, with stickers                                                                                                             |
| One big custom illustration per step (5 steps) | The owner's five step illustrations, alternating left/right, giant `01`–`05` numerals                                                                                                          |
| Bold full-bleed yellow colour blocks           | Full-bleed navy blocks (how it works, footer) and a coral final CTA block                                                                                                                      |
| Wavy section edges                             | `<Wave>`: SVG edges that drift slowly; a second cyan wave behind for depth                                                                                                                     |
| Playful display type                           | Bricolage Grotesque ExtraBold for headings, times, prices and big numbers                                                                                                                      |
| Reviews + big numbers                          | Big numbers that are **true** (31 shuttles a day, ~5 min ride, 0 refreshes). Reviews are designed (Klarna-style) but stay OFF until the owner supplies real SnatcherSeal reviews (`claims.ts`) |

Not copied: the bunny art, the BunnyBooker name, and the yellow brand.

## 2. AI-template tells removed

| Tell                                 | Replaced with                                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Blue gradient hero                   | Flat cream hero, huge left-aligned headline with a highlighter swash on "snatched"                                                |
| Three identical icon cards           | Five illustrated steps on a navy block; an asymmetric numbered "why" list                                                         |
| Icon-in-a-circle everywhere          | Mascot moods (empty, error, success), calendar date stubs, stamps                                                                 |
| Everything centred                   | Left-aligned headings, split layouts (statement left, list right; art left, words right)                                          |
| Every box `rounded-xl` + thin border | `surface`: paper card with a hairline edge and a thicker bottom edge; tickets with ink outline + hard shadow for the hero objects |
| Grey-on-grey subtitles               | Ink text with real weight contrast; muted only for genuinely secondary text                                                       |
| Same spacing everywhere              | Dense lists (departures, trips) vs. generous marketing sections                                                                   |
| Lucide icons as decoration           | Icons only where they carry meaning (actions, status); section titles lost their icons                                            |
| Geist everywhere                     | Bricolage Grotesque (display) + Figtree (body), self-hosted via Fontsource                                                        |

## 3. Mobbin references (and what each one gave us)

All links are Mobbin pages. Searched web and iOS.

### Mascot / playful brands

| Ref                                                                                                                                                                  | What we took                                             | Used in                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------ |
| [Town hero](https://mobbin.com/sites/sections/bbcbaabb-fcaf-45f2-acd4-13c24ffd23ed)                                                                                  | Mascot as the hero's main object, big confident headline | Landing hero                         |
| [Town "More routines"](https://mobbin.com/sites/sections/7091dd62-c573-40b8-aa73-dcf32ff7e860)                                                                       | Tilted sticker labels floating around the mascot         | Hero stickers (`<Sticker>`)          |
| [MANA Yerba Maté hero](https://mobbin.com/sites/sections/1bdcc550-68a0-4c2b-b010-473839dbf7bc)                                                                       | Cream background, wavy horizon line                      | Paper background, `<Wave>`           |
| [MANA sticker](https://mobbin.com/sites/sections/7e3b7f11-8d41-4750-a421-812af0d1649f)                                                                               | Sticker with a hard offset shadow                        | `shadow-pop`, balance pill, stamps   |
| [Marshmallow wordmark](https://mobbin.com/sites/sections/0162a9ba-2ce1-49f4-b599-e8a016dd7d75)                                                                       | Mascot glyph + heavy wordmark, warm cream                | Logo (seal face + two-tone wordmark) |
| [Passionfroot hero](https://mobbin.com/sites/sections/d37dfb22-3506-44ce-8e64-0a70a7073caf)                                                                          | Character + big headline, lots of air                    | Hero spacing                         |
| [Duolingo landing](https://mobbin.com/screens/502d966c-8af1-4c64-b84c-c24f77e24496), [Duolingo app](https://mobbin.com/screens/c628f0cf-ff07-470e-9938-014a1293b175) | Chunky buttons with a solid bottom edge that press in    | `Button` (all solid variants)        |
| [Headspace empty state](https://mobbin.com/screens/c344dbac-03c6-47c5-baad-42e0503cba0d)                                                                             | Mascot doing something + conversational copy             | `EmptyState` (sleepy seal)           |
| [Discord empty state](https://mobbin.com/screens/6ed25b59-0b8e-4125-9a86-8260d0822797)                                                                               | Mascot scene + one clear CTA                             | Empty trips                          |
| [Blinkit "Nothing here yet"](https://mobbin.com/screens/d247347c-77c9-49ea-a445-002a73059840)                                                                        | Small, calm mascot for minor empties                     | Compact empty states                 |

### Booking, trips and tickets

| Ref                                                                                                                                                           | What we took                                                                                             | Used in                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [Trainline results](https://mobbin.com/screens/4518b83e-4192-4a76-9f6e-f8619b76e3a7), [2](https://mobbin.com/screens/d2d8eb52-0f11-4b6c-beb5-b9426f3d0d9f)    | Dense rows, big time first, price right, dividers instead of boxes; deep-colour header holding the route | Departures list, schedules header band                     |
| [Perk (TravelPerk) train select](https://mobbin.com/screens/1e27e5dd-7ebe-4686-a9a7-82954d3ce8f5)                                                             | Selected option = thick dark outline                                                                     | Selected date chip, passenger chips                        |
| [Klook web checkout](https://mobbin.com/screens/6058e26e-b703-4551-bb8a-de6adf84614e)                                                                         | Accent bar on section titles; sticky summary with date/route as headline                                 | Checkout section titles + summary                          |
| [Kiwi.com passenger form](https://mobbin.com/screens/ed43e90f-2fdd-4731-a393-c90fb2626d6a)                                                                    | Line-item summary with one big bold total                                                                | Price summary total                                        |
| [Klook trips](https://mobbin.com/screens/33163e80-5fd2-4284-a793-1dfae1bd367a)                                                                                | Calendar date block (month/day) on each trip                                                             | Trip card date stub                                        |
| [Airbnb trips](https://mobbin.com/screens/78bcb64d-290d-45bf-9442-a03361754fcc), [cancelled](https://mobbin.com/screens/7c21b074-0d0f-4c76-b463-d2244cb74b56) | Date rail; cancelled trips struck through                                                                | Trip cards (struck time for cancelled/refunded/terminated) |
| [Airbnb empty trips](https://mobbin.com/screens/bec319e8-53fb-4106-b0fe-e65672c24891)                                                                         | Art left, words + CTA right                                                                              | `EmptyState` layout                                        |
| [Turo trips](https://mobbin.com/screens/71644034-bcdb-4b44-ae3d-f2a9f33a0692)                                                                                 | Strike-through dates for cancelled                                                                       | Same                                                       |
| [Booking.com upcoming](https://mobbin.com/screens/4d774ab6-9a0c-4a09-b14a-902ecdf089b2)                                                                       | Status inline with the trip                                                                              | Status pill row on trip cards                              |
| [GetYourGuide ticket](https://mobbin.com/screens/3fce7386-c4a6-4bf4-9786-4ed2eb3f1e57)                                                                        | Coloured header band, perforated notch divider                                                           | Booking detail "boarding pass", hero search ticket         |
| [FocusFlight boarding pass](https://mobbin.com/screens/472796d9-051b-4015-a05d-1001383f5304)                                                                  | Giant station codes with a dashed line                                                                   | `WDL ---- JBS` on booking detail                           |
| [Klook ticket detail](https://mobbin.com/screens/9ad73ef5-699b-443f-b4e4-da7126803d7e)                                                                        | time — pill — time, codes in tinted pills                                                                | Ticket info block                                          |
| [Qantas trip detail](https://mobbin.com/screens/d2f7b740-f99c-4ffb-9bba-43cbb0ab8bfa)                                                                         | Route as the headline, status chips near times                                                           | Booking detail header                                      |

### Wallet, payments, profile

| Ref                                                                                                                                                                     | What we took                                                    | Used in                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------- |
| [foodpanda pandapay](https://mobbin.com/screens/3e444b9b-2142-41ee-ae95-744b1dc1487c)                                                                                   | Brand-colour block for the balance, "Top up" as the main action | `Balance`                           |
| [Careem wallet](https://mobbin.com/screens/d5637068-8346-4354-9334-430e0f15df8f)                                                                                        | Dark header with balance; filter chips                          | Balance block, money filters        |
| [Zing wallet](https://mobbin.com/screens/cdb9be0d-c441-41f8-a79a-8109cbc8c9f3)                                                                                          | Huge balance with small cents                                   | `BigMoney`                          |
| [Grab payment methods](https://mobbin.com/screens/73a19673-a57c-40f0-810d-8cb447d6230d), [all methods](https://mobbin.com/screens/cb72a3e0-b832-45fa-9e9a-c4a981d1ec40) | Big rounded display titles, flat rows, "Default" chip           | Page titles, profile rows           |
| [Grab pay bill](https://mobbin.com/screens/a305ba9b-d834-4205-88b3-b4a7b47461fc)                                                                                        | One huge amount, sticky bottom total + CTA                      | Deposit amount, checkout sticky bar |
| [Grab profile settings](https://mobbin.com/screens/ba6f6875-a34d-431e-a8ac-55c470daecc6)                                                                                | Plain grouped list with bold group headers                      | Profile sections                    |

### Marketing sections

| Ref                                                                                                 | What we took                                           | Used in                                  |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------- |
| [Fluz "How we hire"](https://mobbin.com/sites/sections/ed68ef39-7f40-4c35-9126-9a28002a8153)        | Huge display heading + numbered steps beside an image  | How it works                             |
| [FLORA steps](https://mobbin.com/sites/sections/35657c50-f894-4f9e-9a02-7ec46c414587)               | Giant step numerals                                    | `01`–`05`                                |
| [Slash numbers](https://mobbin.com/sites/sections/a5e66d13-0337-4828-ba16-7741bf529fc2)             | Big-number row                                         | Facts strip                              |
| [Klarna reviews](https://mobbin.com/sites/sections/1a0904da-e870-48b5-bd03-18e75cbb8de3)            | Heading left, coloured quote cards right               | `Reviews` (off until real reviews exist) |
| [Current reviews](https://mobbin.com/sites/sections/54a38806-c0fc-43b6-bac1-21bf2c692197)           | Simple stars + quote + source                          | Review card content                      |
| [Blue Apron "How it works"](https://mobbin.com/sites/sections/c5d415e9-e207-41bf-a3d4-52463474336e) | **Anti-reference:** the icon-in-circle 3-up we removed | —                                        |

### UI primitives (Mobbin audit, `docs/design/mobbin-audit.md`)

Polish only: BunnyBooker's structure (rows, the date picker, labels above fields) and the SnatcherSeal tokens stay.
Phone first: 44px targets, a field is 48px.

| Ref                                                                                                                                                                                     | What we took                                                                                   | Used in                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [Wealthfront (iOS)](https://mobbin.com/screens/0ae32a6c-4925-4e04-9e01-37d0de7d1480)                                                                                                    | Disabled = a solid grey fill, not a faded live button. Inline error: red edge, icon, 13px text | `Button` disabled for every variant, `FieldError`             |
| [Duolingo (iOS)](https://mobbin.com/screens/dd4176cc-8b60-49d2-bfa6-7f5f659dd262)                                                                                                       | The big CTA is 4px deep, the smaller ones 3px                                                  | `Button` `lg` (4px edge, presses 4px)                         |
| [Turo (iOS)](https://mobbin.com/screens/bcee78d6-b1a5-4236-a4ac-2aba4c4c67ba)                                                                                                           | A small action still sits in a 44pt row; the consent checkbox has a full-row target            | `Button` `sm`/`icon-sm` = 44px on phones, `Checkbox`          |
| [Airbnb add card (iOS)](https://mobbin.com/screens/5bce7664-aaae-4302-9e57-e296b21bd0f4)                                                                                                | Every field shares one face; the focused one gets a 2px dark edge                              | `Input`, `SelectTrigger`, `DatePicker` trigger, focus outline |
| [Microsoft Copilot (web)](https://mobbin.com/screens/5ec8414b-18af-4af0-9c07-b86d41322309)                                                                                              | Dropdown: big radius, 40px rows, a check on the chosen row                                     | `SelectContent` / `SelectItem`                                |
| [Airbnb "When?" (iOS)](https://mobbin.com/screens/e090afc7-43f5-4bbf-b5d8-aacb554ed5ca)                                                                                                 | Big phone day cells; past days greyed **and struck through**                                   | `DatePicker` panel                                            |
| [Booking.com (web)](https://mobbin.com/screens/47a1fdc2-b701-4a9f-8c34-9e6efcac6f51)                                                                                                    | Only the chosen day is filled; the open field keeps a thick outline                            | `DatePicker` today dot, open trigger                          |
| [Timeleft (iOS)](https://mobbin.com/screens/29e9b950-c08e-48e7-9e54-dc3b2aa8cdef)                                                                                                       | Segmented control: a track with a raised thumb                                                 | `ToggleGroup`, `Tabs`                                         |
| [Stripe Transactions (web)](https://mobbin.com/screens/f706524f-2964-47a5-ba06-4fdf75779e0f)                                                                                            | A 24px status badge with a tinted edge                                                         | `StatusBadge`, `Badge`                                        |
| [Klook e-ticket (iOS)](https://mobbin.com/screens/9ad73ef5-699b-443f-b4e4-da7126803d7e), [Mercury copy feedback (iOS)](https://mobbin.com/screens/eb30bd81-90d9-450f-ba59-959ecf0f6e52) | A copy control beside ids that people paste elsewhere, with "Copied" feedback                  | `CopyButton`                                                  |

Primitive tokens (`src/app/globals.css`): `--tap` (44px, `tap` utility), `--field-h` (48px phone / 44px md+),
`--shadow-field` (`shadow-field`), `--overlay` (`bg-overlay`), `--radius-surface` (`rounded-surface`) and `--tabbar-h`.
**/ui-gallery** (AUTH_MOCK only, 404 otherwise) shows every primitive in every state for design review and screenshots.

## 4. Palettes

The owner has not signed off a colour. Three palettes are ready, all in `src/app/palettes.css` as `--p-*` raw
colours (light + dark). Components only use the semantic tokens in `src/app/globals.css`.

**Switch palette: one line in `src/lib/brand.ts`:** `palette: 'seal'` → `'harbour'` or `'kelp'`.

### A. Seal (temporary default): built from the brand art

Navy outline `#0B1A3A`, the owner's brand soft grey `#C5CAD3` (outlines/inputs; it becomes the primary in dark
mode), cream belly `#FBF3E6` (paper), coral from the cover's "KTMB" `#F26B5B` (main CTA), blush `#FBD0C6`/`#F49A8C`
(stickers, highlighter), cyan glow from the step art `#2BB7E3` (live/info).

![Seal palette](./design/palette-seal.svg)

### B. Harbour: warm paper, deep sea teal, coral, sticker sun

![Harbour palette](./design/palette-harbour.svg)

### C. Kelp & Bubblegum: oat paper, kelp green, bubblegum pink, mustard

![Kelp palette](./design/palette-kelp.svg)

Semantic tokens (use these): `background`, `card`, `foreground`/`ink`, `primary` (+`-deep`, `-soft`),
`catch` (+`-deep`), `sun`, `sky` (+`-soft`), `block` (+`-foreground`), `marker`, status `success/warning/danger`
(+`-soft`), plus shadows `shadow-pop(-sm/-lg)` and the `surface`, `ticket-notch`, `marker` utilities.

## 5. Type and shape

- **Display:** Bricolage Grotesque Variable (ExtraBold 800) on all `h1–h3`, times, prices, balances, step numerals.
- **Body:** Figtree Variable. **Codes:** Geist Mono (ticket/booking numbers, user IDs).
- **Scale:** hero h1 up to 84px; page titles 30–44px; card titles 18–20px; times in lists 30–36px.
- **Shapes:** `surface` panels (20px radius, hairline + 3px bottom edge); chunky buttons (3px solid bottom edge,
  press-in); ticket objects (2px ink outline, hard offset shadow, notched perforation); pill chips; tilted stickers.

## 6. Brand art and art slots

The original, full-size brand files are kept by the owner outside this repo. The mascot and step PNGs already have a transparent background; only the logo had a
white square, removed by flood-filling the white connected to the edges. Optimised exports are committed under
`public/brand/` (WebP, trimmed) and `src/app/` (Next file-convention icons + OG image).

| Slot        | File(s)                                                                         | Shown at                 | Where                                                          |
| ----------- | ------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------- |
| `logo-mark` | `public/brand/logo-{96,192,384}.webp`                                           | 36px (header/footer)     | `Logo`                                                         |
| `app-icon`  | `src/app/icon.png` (512), `src/app/apple-icon.png` (180, cream bg)              | browser tab, home screen | Next metadata                                                  |
| `og-image`  | `src/app/opengraph-image.jpg`, `twitter-image.jpg` (1200×630, from `cover.png`) | link previews            | Next metadata                                                  |
| `mascot`    | `public/brand/mascot-{360,720,1080}.webp` (720×798 base)                        | (still image)            | kept for anything that wants the flat seal                     |
| `seal rig`  | `public/brand/seal/{tail,body,head}-{360,720,1080}.webp` (same 720×798 box)     | 96–416px                 | every `<Mascot>`: hero, footer, empty/error/success, wallet, … |
| `step-1…5`  | `public/brand/step{n}-{480,960}.webp`                                           | up to 448px              | How it works                                                   |

**Art wishlist for the artist** (the slots work today; these would make the moods land better):

| Want                                                  | Size to deliver           | Why                                                                                                     |
| ----------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------- |
| Seal **worried** pose (sweat drop, small frown)       | 1080×1200 transparent PNG | Declined card, failed deposit, errors, 404 (today: the smiling seal + a drawn sweat drop + fret wobble) |
| Seal **sleepy** pose (eyes shut)                      | 1080×1200                 | Empty lists (today: CSS eyelids over the open eyes)                                                     |
| Seal **cheering** pose (flippers up)                  | 1080×1200                 | Ticket secured, order placed, deposit success                                                           |
| Seal **waving** pose                                  | 1080×1200                 | Hero, register, footer                                                                                  |
| Separate **flipper** layers (front flippers)          | layered PSD/SVG           | A real front-flipper wave (today the tail flipper waves; front flippers are drawn into the body)        |
| Square **seal-face** icon on transparent bg           | 1024×1024                 | Favicon / maskable PWA icon (today: trimmed logo)                                                       |
| Optional **dark-mode** art variants (lighter outline) | same sizes                | The navy outline is low-contrast on the dark navy background                                            |

Re-export: sharp in a scratch bun script (trim transparent margins → WebP q≈85; logo flood-fill → transparent).
Seal layers: `bun scripts/brand/slice-seal.mjs <brand-assets/mascot.png>` cuts the art into tail / body / head (no new
art: at rest the three layers rebuild the original pixel for pixel; the only extra pixels are hidden underlays, copied from
the neighbouring art, so a head tilt or tail flick never opens a gap) and writes `src/components/brand/seal-rig.json`
(eye boxes, lid colours sampled around the eyes, head and tail pivots).
Keep the originals untouched; commit only the processed exports.

## 7. Motion

All in `src/app/motion.css`, wrapped in `@media (prefers-reduced-motion: no-preference)`; a catch-all under
`reduce` stops anything else. Only `transform`/`opacity` animate. No JS animation library is added (0 KB). Scroll
reveals use CSS scroll-driven animations (`animation-timeline: view()`); browsers without them show content as is.
Playwright runs with `reducedMotion: 'reduce'` (playwright.config.ts) so tests and screenshots are stable.

**One timing system.** Tokens at the top of `motion.css` (`--motion-*`, `--loop-*`, `--ease-*`, `--ease-spring-*`),
mirrored in `src/lib/motion.ts` for JS; `motion.test.ts` fails if they drift. Springs are real damped springs
baked into CSS `linear()` easings (one soft overshoot, then still): `settle` (arrivals, ~7%), `soft` (following the
cursor), `squish` (tap rebound). Loop lengths are deliberately not multiples of each other so layered loops never
line up and look mechanical.

**The seal** (`src/components/brand/seal.tsx`, exported as `Mascot`) is a three-layer rig (tail behind, body, head)
with SVG eyelids over the art's eyes. CSS does the choreography; ~150 lines of TS add only what CSS cannot:

- pauses when off screen (one shared IntersectionObserver) or in a hidden tab (`data-live`); a seal that starts
  off screen gets an entrance when it scrolls in (`data-enter`), one already painted never pops;
- a natural, randomised blink (2.6–6.4 s gaps, sometimes a double blink; faster when worried, none when asleep);
- fine pointers: the head turns toward the cursor (one shared, frame-batched listener), perks up on hover; any
  pointer: a tap gives a soft squish (Web Animations, `composite: 'add'`).

**Layout belongs to the caller.** The seal's own `relative isolate aspect-[720/798]` are Tailwind classes merged
with the caller's through `cn()`, never an unlayered CSS rule (that would beat `absolute`, `-top-24` etc. and drop
perched seals into the flow). `seal-motion.spec.ts` checks the computed position and that every seal stays in the
viewport on the landing, register, profile, a footer page and the 404.

**Full-page states** get one large centred seal and one message (BunnyBooker's pattern): `SealLoader` (loading),
the error page and `ProblemState` (worried).

**Slicer checks** (`scripts/brand/slice-seal.mjs` fails the export otherwise): the three layers at rest rebuild the
original (0 pixels off by more than 24/255), and at the tilt extremes the CSS can reach (head ±9° and lifted, tail
−10°/+6°) no hole opens where the body or neck must stay solid.

With reduced motion none of the JS runs and every mood keeps a **still pose** (sleepy: eyes shut, head drooped;
worried: slanted lids, bowed head, tail tucked; loading: lids a touch lower), so the mood still reads.

| Seal mood | Where                                                                                                        | Motion                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| idle      | why-us, wallet card                                                                                          | breathes (4.8 s), looks to one side … the other (9.6 s), tail drifts (6.8 s), blinks                                         |
| wave      | hero, footer, register, profile                                                                              | friendly head tilt + a two-beat tail-flipper flick, then rest (5.2 s)                                                        |
| cheer     | order placed, ticket secured, deposit success, final CTA                                                     | ONCE: squash → rise → spring settle, smiling eyes, sparkle burst; then idle                                                  |
| worried   | failed deposit, errors, 404, booking not found, declined card, manual-help trips                             | bowed head, slanted lids, small fidget (3.4 s), a sweat drop now and then                                                    |
| sleepy    | empty lists, ended trips, FAQ (never on an error)                                                            | eyes and mouth shut (a patch of the face over the open mouth; the smile line stays), slow deep breaths (6.4 s), nodding, z's |
| loading   | a booking we are still snatching (Pending / Buying), card still confirming, placing a booking (`SealLoader`) | keeping watch: looks left … right … (5.6 s), the tail taps slowly                                                            |

| Animation                     | Where                                                 | Trigger          | Feel                                                |
| ----------------------------- | ----------------------------------------------------- | ---------------- | --------------------------------------------------- |
| `wave-drift`                  | every wave edge                                       | always           | 22–34s seamless drift; back wave runs the other way |
| `reveal`, `reveal-left/right` | landing steps, facts, why list                        | scroll into view | rise / slide in                                     |
| `step-float`                  | step illustrations                                    | always           | 8px bob, 6s                                         |
| `sticker-float`               | hero stickers                                         | always           | gentle bob keeping the tilt                         |
| `live-ring`                   | "Live" dot (hero ticket)                              | always           | ping                                                |
| `train-run`                   | hero mini ticket, booking detail while Pending/Buying | always           | dot runs WDL → JBS                                  |
| `stamp-in`                    | "Completed" stamp (booking detail), success check     | on load          | stamp slam                                          |
| `pop-in` (staggered)          | departure rows, trip cards                            | on load          | 45ms stagger                                        |
| `page-enter`                  | page headers, hero copy                               | navigation       | 0.4s fade-up                                        |
| `wiggle-hover`                | logo mark                                             | hover            | small wiggle                                        |
| Buttons                       | all solid buttons                                     | hover / press    | lift 1px, press 3px into their bottom edge          |
| Chips, swap button            | date chips, swap                                      | hover / select   | lift, rotate 180° on swap, selected chip tilts      |

**Landing step scenes** (`src/features/account/landing/step-scenes/`): the five "How it works" illustrations act
out their step, built only from the owner's step art (slices of the same WebP that move, fur-coloured eyelids that
blink, and light overlays: ripples, radar sweeps, steam, sparkles, a beam, a ringing bell). They play when scrolled
into view (IntersectionObserver), pause off screen and in hidden tabs, animate `transform`/`opacity` only, and are the
still art with reduced motion (they replace `step-float` on the landing). Timing is local custom properties (`--scene-*`) to swap for the shared motion tokens.
Geometry is percentages of each art box, measured on the 960px exports (`scenes.ts`); filmstrips and a recording are
in `docs/screens/landing-v2/`.

Seal recordings (webm), filmstrips and animated previews (`preview-*.webp`, from `scripts/brand/frames-to-webp.mjs`) are committed under `docs/screens/seal-motion/`
(`SEAL_RECORD=1 pnpm exec playwright test --project=screens tests/e2e/seal-motion-record-screens.spec.ts`).

## 8. Screens

- **After:** `docs/screens/all/*-{phone,desktop}.png` (regenerate: `ALL_SCREENS=1 AUTH_MOCK_ROLES=admin,owner pnpm exec playwright test --project=screens tests/e2e/all-screens.spec.ts`).
- **Before:** see `docs/screens/all/` on `main` before this PR.
