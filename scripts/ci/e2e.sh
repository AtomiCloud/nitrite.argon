#!/usr/bin/env bash
# CI gate: mock-zinc + fake-auth Playwright suite (no Logto, no real zinc, no money).
# Writes LCOV for this tier to reports/e2e/lcov.info (separate from reports/unit); the same
# happens for plain `pnpm test:e2e` / `task test:e2e` (PW_COVERAGE=0 opts out).
# Set PW_CHROMIUM_PATH on hosts without Playwright's system libraries (e.g. Nix).
#
# Sharding (CI): E2E_SHARD="i/n" runs only that slice of the SAME suite (Playwright `--shard=i/n`) and writes the
# machine-readable result to reports/e2e-shard/results.json, which scripts/ci/e2e-shard-summary.sh condenses.
# Each shard has its own runner, so the default ports never clash. Unset = the whole suite, as before.
set -euo pipefail

pnpm install --frozen-lockfile
if [ -z "${PW_CHROMIUM_PATH:-}" ]; then
  pnpm exec playwright install --with-deps chromium
fi
rm -rf reports/e2e reports/e2e-shard
args=()
if [ -n "${E2E_SHARD:-}" ]; then
  mkdir -p reports/e2e-shard
  export PLAYWRIGHT_JSON_OUTPUT_NAME="$PWD/reports/e2e-shard/results.json"
  args+=("--shard=${E2E_SHARD}" "--reporter=list,json")
fi
pnpm test:e2e "${args[@]}"
