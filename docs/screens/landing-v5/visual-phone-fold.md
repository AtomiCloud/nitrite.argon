# Final phone fold visual review

**PASS at 390 × 844.** I inspected the current native full screenshot `docs/screens/landing-v5/fold-phone.png` in the final Hero integration worktree against main at d7ef6b1e. The enlarged train scene, headline, and supporting text fit above the booking card. The station-name row reserves space for wrapping, and both From (Woodlands CIQ) and To (JB Sentral) are fully legible with the circular swap control between them. The complete date field and Secure My Tickets button are visible without scrolling or clipping. The card shadow ends above the fixed bottom navigation, with a visible strip of page background between them.

Screenshot SHA-256: `e962fe52135acf078785fc695dcc4b96b44c6b42847f8291da99471d55936f67`.

Measured CSS boxes from `design/landing-v5/display-sizes.json`:

- Viewport: 390 × 844.
- Hero art: 336 × 224.
- Booking card: x=16, y=510, width=358, height=259.
- Bottom navigation: x=0, y=782, width=390, height=62.
- Card bottom: y=769. The 8 px shadow allowance ends at y=777, leaving 5 px clearance before navigation.
