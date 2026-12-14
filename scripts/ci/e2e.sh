#!/usr/bin/env bash
# Local CI gate: mock-zinc + fake-auth Playwright suite (no Logto, no real zinc, no money).
# Writes LCOV for this tier to reports/e2e/lcov.info (separate from reports/unit); the same
# happens for plain `pnpm test:e2e` / `task test:e2e` (PW_COVERAGE=0 opts out).
# Set PW_CHROMIUM_PATH on hosts without Playwright's system libraries (e.g. Nix).
set -euo pipefail

pnpm install --frozen-lockfile
if [ -z "${PW_CHROMIUM_PATH:-}" ]; then
  pnpm exec playwright install --with-deps chromium
fi
rm -rf reports/e2e
pnpm test:e2e
