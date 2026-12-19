#!/usr/bin/env bash
# Serve a PERF_BUILD production bundle (scripts/perf/build.sh) against the mock zinc for scripts/perf/measure.mjs:
#   APP_PORT (3200)     the mock signed-in viewer (signed-in pages)
#   PUBLIC_PORT (3201)  no mock sign-in and no Logto app: a signed-out visitor (landing, FAQ; --public-base)
#   ZINC_PORT (9202)    the mock zinc
# Runs until stopped; Ctrl-C or SIGTERM stops all three and waits for them.
set -euo pipefail

APP_PORT="${APP_PORT:-3200}"
PUBLIC_PORT="${PUBLIC_PORT:-3201}"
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
stop() {
  kill "${pids[@]}" 2>/dev/null || true
  wait "${pids[@]}" 2>/dev/null || true
}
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

# signed out for sure: no mock sign-in and no Logto app, whatever the caller's environment holds
unset_logto=()
while IFS= read -r name; do unset_logto+=(-u "$name"); done < <(env | sed -n 's/^\(LOGTO_[A-Z_]*\)=.*/\1/p')
# (and empty, not just unset: the standalone server would otherwise read them back from a local .env file)
env "${unset_logto[@]}" AUTH_MOCK=0 LOGTO_APP_ID= LOGTO_APP_SECRET= \
  PORT="$PUBLIC_PORT" HOSTNAME=127.0.0.1 NODE_ENV=production \
  ERROR_PORTAL_URL=https://errors.atomi.cloud LANDSCAPE=lapras \
  ZINC_API_URL="http://localhost:${ZINC_PORT}" APP_BASE_URL="http://localhost:${PUBLIC_PORT}" \
  node .next/standalone/server.js &
pids+=($!)

wait -n
