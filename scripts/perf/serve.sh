#!/usr/bin/env bash
# Serve a PERF_BUILD production bundle (scripts/perf/build.sh) against the mock zinc, with the mock signed-in viewer,
# for scripts/perf/measure.mjs. Runs until stopped (Ctrl-C or SIGTERM stops both servers).
#   APP_PORT (3200), ZINC_PORT (9202)
set -euo pipefail

APP_PORT="${APP_PORT:-3200}"
ZINC_PORT="${ZINC_PORT:-9202}"

if [ ! -f .next/standalone/server.js ]; then
  echo "No build: run scripts/perf/build.sh first" >&2
  exit 1
fi
# the standalone server serves these from its own folder (the Dockerfile copies them the same way)
rm -rf .next/standalone/.next/static .next/standalone/public
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public

pids=()
stop() { kill "${pids[@]}" 2>/dev/null || true; }
trap stop EXIT
trap 'exit 143' INT TERM

PORT="$ZINC_PORT" AUTH_MOCK_ROLES='' node tests/mock-zinc/server.mjs &
pids+=($!)

PORT="$APP_PORT" HOSTNAME=127.0.0.1 NODE_ENV=production \
  AUTH_MOCK=1 AUTH_MOCK_ROLES='' \
  ERROR_PORTAL_URL=https://errors.atomi.cloud LANDSCAPE=lapras \
  ZINC_API_URL="http://localhost:${ZINC_PORT}" APP_BASE_URL="http://localhost:${APP_PORT}" \
  AIRWALLEX_ENV=fake FAKE_AIRWALLEX_URL="http://localhost:${ZINC_PORT}" \
  node .next/standalone/server.js &
pids+=($!)

wait -n
