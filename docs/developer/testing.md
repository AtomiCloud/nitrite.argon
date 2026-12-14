# Testing

| Tier  | Tool                              | Command           | Coverage output            |
| ----- | --------------------------------- | ----------------- | -------------------------- |
| unit  | Vitest (`src/**/*.test.ts`)       | `task test`       | `reports/unit` (`task ci`) |
| e2e   | Playwright, mock zinc + fake auth | `task ci:e2e`     | `reports/e2e/lcov.info`    |
| fence | bash, local chart safety fence    | `task test:fence` | pass/fail                  |

Each tier writes its own coverage under `reports/<tier>/` and the files are never merged. E2E coverage is Chromium V8
coverage of the served app chunks, collected by `tests/e2e/coverage.ts` and written as LCOV by
`tests/e2e/global-teardown.ts` on every `pnpm test:e2e` / `task test:e2e` run (`PW_COVERAGE=0` opts out). Each run accumulates in its own directory (`reports/e2e/.runs/<pid>-<time>`) and only the finished report is published to `reports/e2e/lcov.info`, so an interrupted or overlapping run cannot contaminate another. Files are the served Next
chunks (hashed names under Turbopack), not `src/` files, because the dev server's source maps cannot be mapped back
reliably.

All unit and shell tests carry Arrange / Act / Assert markers.

## Scoped exception, awaiting owner acceptance

The generic TypeScript standard prescribes `bun:test` + `should`. This repo uses Vitest; see
[ADR-001](../contributor/01-architecture/adr-001-vitest-for-unit-tests.mdx). It is **proposed, not accepted**.

## No full-system SIT yet

The mock suite does not attest a real Zinc + Logto composition. That needs a composed, credential-free Zinc and Logto
profile from the service owners (blocked outside this repo).
