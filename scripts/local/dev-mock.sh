#!/usr/bin/env bash
# Dev server against the mock zinc with a fake signed-in user (no Logto, no zinc).
# Usage: dev-mock.sh [roles]   e.g. dev-mock.sh admin,owner
set -euo pipefail

roles="${1:-}"

node tests/mock-zinc/server.mjs &
mock_pid=$!
trap 'kill "$mock_pid" 2>/dev/null || true' EXIT

ERROR_PORTAL_URL=https://errors.atomi.cloud LANDSCAPE=lapras AUTH_MOCK=1 AUTH_MOCK_ROLES="$roles" ZINC_API_URL=http://localhost:9002 pnpm dev
