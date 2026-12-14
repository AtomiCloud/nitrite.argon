#!/usr/bin/env bash
# Local CI gate: mock-zinc + fake-auth Playwright suite (no Logto, no real zinc, no money).
# Set PW_CHROMIUM_PATH on hosts without Playwright's system libraries (e.g. Nix).
set -euo pipefail

pnpm install --frozen-lockfile
pnpm test:e2e
