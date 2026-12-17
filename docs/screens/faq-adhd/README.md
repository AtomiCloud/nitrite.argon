# FAQ ADHD / dyslexia pass: before (PR 47) vs after

- `compare-qNN-*-{phone,desktop}.png`: before | after for each of the 11 answers.
- `compare-open-*.png`, `compare-closed-*.png`: the whole FAQ.
- `filmstrip-{before,after}-phone.png`: the whole open FAQ on a 390px phone, cut into columns.
- `{before,after}-{ms,zh}-*.png`: spot checks in Malay and Chinese (zh uses the OS-level fontconfig capture helper, `tests/support/capture-fonts.ts`).
- `state-*`, `dark-*`: toggle states, More detail open, dark theme.

Regenerate: `FAQ_OUT=docs/screens/faq-adhd FAQ_SHOTS=after pnpm exec playwright test --project=screens tests/e2e/faq-visual.screens.spec.ts`, then the same with `FAQ_COMPARE=1`.
