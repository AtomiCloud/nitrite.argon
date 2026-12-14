#!/usr/bin/env bash
# Local CI gate: mock-zinc + fake-auth Playwright suite (no Logto, no real zinc, no money).
# Writes V8 coverage for this tier to reports/e2e (separate from reports/unit).
# Set PW_CHROMIUM_PATH on hosts without Playwright's system libraries (e.g. Nix).
set -euo pipefail

pnpm install --frozen-lockfile
if [ -z "${PW_CHROMIUM_PATH:-}" ]; then
  pnpm exec playwright install --with-deps chromium
fi
rm -rf reports/e2e
PW_COVERAGE=1 pnpm test:e2e
