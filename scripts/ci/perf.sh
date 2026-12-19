#!/usr/bin/env bash
# CI gate: slow-network performance budget on the key pages (docs/perf/slow-network.md).
#   PERF build (production bundle + mock sign-in) → mock zinc + standalone server → scripts/perf/measure.mjs with
#   DevTools Slow 4G + 4x CPU, phone and desktop, cold cache, median of PERF_RUNS (3) → scripts/perf/budgets.json.
# Local: nix develop .#ci -c ./scripts/ci/perf.sh   (PW_CHROMIUM_PATH picks a local Chrome on hosts like Nix)
set -euo pipefail

APP_PORT="${APP_PORT:-3200}"
ZINC_PORT="${ZINC_PORT:-9202}"
export APP_PORT ZINC_PORT

pnpm install --frozen-lockfile
if [ -z "${PW_CHROMIUM_PATH:-}" ]; then
  pnpm exec playwright install --with-deps chromium
fi
./scripts/perf/build.sh

mkdir -p reports/perf
./scripts/perf/serve.sh >reports/perf/server.log 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null "http://127.0.0.1:${APP_PORT}/api/health"; then break; fi
  sleep 1
done
curl -fsS -o /dev/null "http://127.0.0.1:${APP_PORT}/api/health"

node scripts/perf/measure.mjs \
  --base "http://127.0.0.1:${APP_PORT}" \
  --budgeted \
  --runs "${PERF_RUNS:-3}" \
  --out reports/perf/results.json \
  --budgets scripts/perf/budgets.json
