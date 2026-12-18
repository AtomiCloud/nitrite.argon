#!/usr/bin/env bash
# Condense one shard's Playwright JSON result into reports/e2e-shard/summary.json:
#   {"viewer","shard","outcome","expected","skipped","unexpected","flaky","flaky_names"}
# expected = tests that passed (Playwright's term), skipped, unexpected = failed, flaky = passed on retry.
# Env: E2E_VIEWER, E2E_SHARD ("i/n"), E2E_OUTCOME (the E2E step outcome). Writes nothing when the shard produced no result (crashed before reporting),
# so the aggregate gate (e2e-aggregate.sh) sees the shard as missing and fails.
set -euo pipefail

res=reports/e2e-shard/results.json
[ -s "$res" ] || {
  echo "no Playwright result for shard ${E2E_SHARD:-?}" >&2
  exit 0
}
jq -c --arg viewer "${E2E_VIEWER:?}" --arg shard "${E2E_SHARD:?}" --arg outcome "${E2E_OUTCOME:-unknown}" \
  '{viewer: $viewer, shard: $shard, outcome: $outcome, expected: .stats.expected, skipped: .stats.skipped, unexpected: .stats.unexpected, flaky: .stats.flaky, flaky_names: [.. | objects | select(has("specs")) | .specs[] | select(any(.tests[]?; .status == "flaky")) | .title]}' \
  "$res" >reports/e2e-shard/summary.json
cat reports/e2e-shard/summary.json
