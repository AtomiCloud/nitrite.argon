# FAQ structure: screenshots

Plan and audit: `docs/faq-structure.md`. 390x844 (`phone`) and 1440x1000 (`desktop`). "Before" is `origin/main`.

- `before-*.png` / `after-*.png`: the whole FAQ with every question open (before: "More detail" open too).
- `after-closed-*.png`: the new FAQ as it first shows: five groups and the jump row.
- `<topic>-before-*.png` / `<topic>-after-*.png`: one answer open. `glossary-before` became `statuses-after` + `words-after`.
- `<topic>-after-ms-*.png`, `<topic>-after-zh-*.png`, `after-closed-{ms,zh}-*.png`: Malay and Chinese.
- `<topic>-after-dark-*.png`: dark theme.

Regenerate: see the header of `tests/e2e/faq-structure.screens.spec.ts`.
