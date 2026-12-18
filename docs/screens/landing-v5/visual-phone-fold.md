# Phone fold visual review

**PASS at 390 × 844.** In `docs/screens/landing-v5/fold-phone.png`, the full booking card fits above the fixed bottom navigation at the top of the page. From (Woodlands CIQ), To (JB Sentral), the date field, and the full Secure My Tickets button are visible and legible. The button is visually distinct from the navigation, with a visible strip of page background below the card shadow. The train illustration, route line, headline, and supporting copy remain clearly spaced above the card.

`docs/screens/landing-v5/fold-phone-before.png` shows the fixed navigation covering the button label and the bottom of the card. The current measurement in `design/landing-v5/display-sizes.json` places the card at y=475.89 with a height of 295.50 CSS px. Including the 8 px shadow allowance, the card ends at y=779.39, 4.61 px above the 60 px navigation bar, which begins at y=784.
