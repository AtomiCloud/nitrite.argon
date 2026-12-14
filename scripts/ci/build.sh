#!/usr/bin/env bash
# Local CI gate: type-check, lint, unit tests (with coverage) and the production build.
# GitHub Actions stay disabled; run this by hand or from `task ci`.
set -euo pipefail

pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test:unit:coverage
pnpm build
