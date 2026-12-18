# Final phone fold visual review

**PASS at 390 × 844.** I inspected the native full screenshot `docs/screens/landing-v5/fold-phone.png` in the final Hero integration worktree. The enlarged train scene, headline, and supporting text fit above the booking card. Both From (Woodlands CIQ) and To (JB Sentral) are legible with the swap control between them. The date picker and complete Secure My Tickets button, including its lower edge, are visible without scrolling or clipping. The card shadow ends above the fixed bottom navigation, with page background visible between them.

Screenshot SHA-256: `abc28d62dd0a850b364d34652ed90bb40a07e2c8bc3d53041b7fe86e26850b5a`.

Measured CSS boxes from `design/landing-v5/display-sizes.json`:

- Viewport: 390 × 844.
- Hero art: 336 × 224.
- Booking card: x=16, y=534, width=358, height=235.
- Bottom navigation: x=0, y=782, width=390, height=62.
- Card bottom: y=769. The 8 px shadow allowance ends at y=777, leaving 5 px clearance before navigation.
