# Testing

| Tier | Tool                              | Command         | Output                     |
| ---- | --------------------------------- | --------------- | -------------------------- |
| unit | Vitest (`src/**/*.test.ts`)       | `task test`     | `reports/unit` (`task ci`) |
| e2e  | Playwright, mock zinc + fake auth | `task test:e2e` | no coverage (see below)    |

Each tier writes its own coverage file under `reports/<tier>/` and the files are never merged.

## Scoped exceptions to the generic standard

- **Vitest, not `bun:test` + `should`.** This is a Next.js app built with pnpm and Vite-style `@/` aliasing; the
  `@/*` path alias, `server-only` stubs and the mock-zinc `.mjs` tests all run on Vitest without extra config.
  The generic TypeScript standard targets Bun services. Pure unit tests still use Arrange / Act / Assert markers.
- **No E2E coverage file.** The browser suite drives `next dev` (not an instrumented build), so there is no honest
  coverage number to write. If an instrumented build is added, write it to `reports/e2e/`, separate from unit.
- **No full-system SIT yet.** The mock suite does not attest a real Zinc + Logto composition. A local SIT tier needs
  the disposable Zinc and Logto compose from the zinc repo and a stub payment provider; tracked as follow-up.
