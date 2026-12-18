# Woodlands ↔ JB Sentral

Start with the [face comparison at 2×](faces-2x.webp). Read each pair from the still to the halfway point of a blink. The four rows show hero and pick, relax and watch, catch and inbox, then why and CTA. Each pair uses the actual canvas render, including the moving figure's small change of position.

| Scene                    | Phone light                      | Phone dark                      | Desktop light                      | Desktop dark                      | Motion                     |
| ------------------------ | -------------------------------- | ------------------------------- | ---------------------------------- | --------------------------------- | -------------------------- |
| [hero](full/hero.webp)   | [390](page/390-light-hero.webp)  | [390](page/390-dark-hero.webp)  | [1440](page/1440-light-hero.webp)  | [1440](page/1440-dark-hero.webp)  | [Strip](strips/hero.webp)  |
| [pick](full/pick.webp)   | [390](page/390-light-pick.webp)  | [390](page/390-dark-pick.webp)  | [1440](page/1440-light-pick.webp)  | [1440](page/1440-dark-pick.webp)  | [Strip](strips/pick.webp)  |
| [relax](full/relax.webp) | [390](page/390-light-relax.webp) | [390](page/390-dark-relax.webp) | [1440](page/1440-light-relax.webp) | [1440](page/1440-dark-relax.webp) | [Strip](strips/relax.webp) |
| [watch](full/watch.webp) | [390](page/390-light-watch.webp) | [390](page/390-dark-watch.webp) | [1440](page/1440-light-watch.webp) | [1440](page/1440-dark-watch.webp) | [Strip](strips/watch.webp) |
| [catch](full/catch.webp) | [390](page/390-light-catch.webp) | [390](page/390-dark-catch.webp) | [1440](page/1440-light-catch.webp) | [1440](page/1440-dark-catch.webp) | [Strip](strips/catch.webp) |
| [inbox](full/inbox.webp) | [390](page/390-light-inbox.webp) | [390](page/390-dark-inbox.webp) | [1440](page/1440-light-inbox.webp) | [1440](page/1440-dark-inbox.webp) | [Strip](strips/inbox.webp) |
| [why](full/why.webp)     | [390](page/390-light-why.webp)   | [390](page/390-dark-why.webp)   | [1440](page/1440-light-why.webp)   | [1440](page/1440-dark-why.webp)   | [Strip](strips/why.webp)   |
| [cta](full/cta.webp)     | [390](page/390-light-cta.webp)   | [390](page/390-dark-cta.webp)   | [1440](page/1440-light-cta.webp)   | [1440](page/1440-dark-cta.webp)   | [Strip](strips/cta.webp)   |

These are signed-out production pages at 2× device density. The search box clears the bottom edge by 13 CSS pixels at both 390 × 844 and [360 × 740](page/360-light-hero.webp), including the [short dark version](page/360-dark-hero.webp). For the registered view with a tab bar, see the fold PNGs in each before and after folder. The [inventory](mascot-inventory.md) maps the page captures to the components, icons and external consumers.

## Motion checks

- Each strip samples frames 0, 18, 38, 55, 75, 92, 95, 112, 131 and 149 of the five-second loop. The renderer compares frames 0 and 150 byte for byte.
- Inspect the [hero](waterline/hero.png), [watch](waterline/watch.png) and [catch](waterline/catch.png) waterlines. The train wheels meet the rail at y = 560 in the original painting. The road, rail and concrete supports share one fixed layer. The water moves behind it. The other crops in this folder come from the actual browser captures.
- Run `node scripts/brand/render-landing.mjs --check-rail` with Chromium available. It compares the deck and a pier with frame zero on every frame of each crossing, then checks for motion in the water and train. Set `PW_CHROMIUM_PATH` if using a system browser.

## Artwork sources

Run `node scripts/brand/draw-seal.mjs` and `node scripts/brand/draw-crossing.mjs` for the complete poses, marks, icons, train, bridge and route board. Then run `node scripts/brand/render-landing.mjs` to rebuild posters, share cards, compatibility art and the canvas proofs. It uses Bun to bundle the same TypeScript painter the site loads.

The four scenery WebPs under `public/brand/landing/layers/` came from the built-in image generator. The shared prompt direction was a single full-bleed 3:2 railway picture-book illustration, luminous afternoon gouache, broad apricot clouds, turquoise and gold sunlight, lavender shadows, visible brush texture, no people, animals, text, logos or flags. The scene prompts used these subjects.

- **sky.webp** — Look from Woodlands across the turquoise Johor Strait. Place Johor Bahru's glass towers and the folded roofs of the terminal on the left, tropical rain trees and Woodlands apartment blocks on the right. Leave clear water for the animated crossing.
- **desk.webp** — Look from a kopitiam over a wooden counter and porcelain coffee cup to mint and yellow Johor shophouses, louvred shutters, patterned floral tiles and bougainvillea.
- **berth.webp** — Frame the cream and coral Woodlands HDB blocks and palms across the strait through a wide carriage window, with gold trim, a curtain and a peacock-blue seat.
- **arrival.webp** — Show a blue and yellow commuter shuttle at a sunlit JB Sentral platform, folded roof on branching white columns, buff tiles, tactile paving, flowering planters and high-rises.
