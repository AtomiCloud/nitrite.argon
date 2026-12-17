# FAQ redesign: screenshots

Whole FAQ section (`#faq`), 1440x1000 and 390x844. "Before" is a clean `origin/main` build.

- `before-*.png` / `after-*.png`: every question open ("More detail" shut). `*-closed-*`: every question shut. `*-dark-*`: dark theme.
- `compare-open-*.png`, `compare-closed-*.png`: BunnyBooker | before | after (BB hides its answers in accordions).
- `compare-qNN-<topic>-*.png`: the same, one question at a time (BB opened).
- `state-toggle-{unsecured,secured,focus}-after-*.png`: the cancel/refund toggle, both ways, and its keyboard focus ring.
- `state-more-detail-*-after-*.png`: "More detail" open (the original wording).
- `after-ms-*.png`, `after-zh-*.png`: Malay and Chinese (the host has no Han font, so the zh stills load Noto Sans SC from the `@fontsource` dev dependency, tests only).
- `phone-toggle.webm`, `phone-tour.webm`: phone recordings with motion on.

Regenerate: see the header of `tests/e2e/faq-visual.screens.spec.ts`.
