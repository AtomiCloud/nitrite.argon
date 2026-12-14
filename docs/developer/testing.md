# Testing

| Tier  | Tool                              | Command           | Coverage output                  |
| ----- | --------------------------------- | ----------------- | -------------------------------- |
| unit  | Vitest (`src/**/*.test.ts`)       | `task test`       | `reports/unit` (`task ci`)       |
| e2e   | Playwright, mock zinc + fake auth | `task ci:e2e`     | `reports/e2e` (raw V8 JSON/test) |
| fence | bash, local chart safety fence    | `task test:fence` | pass/fail                        |

Each tier writes its own coverage under `reports/<tier>/` and the files are never merged. E2E coverage is Chromium V8
coverage collected by `tests/e2e/coverage.ts` when `PW_COVERAGE=1` (set by `scripts/ci/e2e.sh`).

All unit and shell tests carry Arrange / Act / Assert markers.

## Scoped exception, awaiting owner acceptance

The generic TypeScript standard prescribes `bun:test` + `should`. This repo uses Vitest; see
[ADR-001](../contributor/01-architecture/adr-001-vitest-for-unit-tests.mdx). It is **proposed, not accepted**.

## No full-system SIT yet

The mock suite does not attest a real Zinc + Logto composition. That needs a composed, credential-free Zinc and Logto
profile from the service owners (blocked outside this repo).
