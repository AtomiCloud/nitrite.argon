#!/usr/bin/env bash
# CI gate: type-check, lint, unit tests (with coverage) and the production build.
# Runs in GitHub Actions (.github/workflows/ci.yaml) and locally via `task ci`.
set -euo pipefail

pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test:unit:coverage
pnpm build
