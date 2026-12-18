#!/usr/bin/env bash
# Aggregate gate for one viewer pass: reads the shard summaries downloaded into $SUMMARY_DIR (one summary.json per
# shard) and fails unless every one of the E2E_SHARDS shards reported and none failed (a failed test, or an E2E step
# that did not succeed). A flaky test (failed, then passed on retry) does NOT fail the gate, as before sharding: it is
# reported as a ::warning:: annotation and in the step summary.
# Prints the per-shard counts and their total (passed + skipped = the whole suite) to the job log and step summary.
# Env: E2E_VIEWER, E2E_SHARDS (n), SUMMARY_DIR.
set -euo pipefail

viewer="${E2E_VIEWER:?}"
want="${E2E_SHARDS:?}"
dir="${SUMMARY_DIR:?}"

mapfile -t files < <(find "$dir" -name summary.json | sort)
{
  echo "### E2E ${viewer}: ${#files[@]}/${want} shards reported"
  echo
  echo "| shard | passed | skipped | failed | flaky |"
  echo "| --- | ---: | ---: | ---: | ---: |"
  for f in "${files[@]}"; do
    jq -r '"| \(.shard) | \(.expected) | \(.skipped) | \(.unexpected) | \(.flaky) |"' "$f"
  done
  if [ "${#files[@]}" -gt 0 ]; then
    jq -rs '"| **total** | **\(map(.expected)|add)** | **\(map(.skipped)|add)** | **\(map(.unexpected)|add)** | **\(map(.flaky)|add)** |"' "${files[@]}"
  fi
} | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"

# Flaky tests: report only (count + names), never fail.
if [ "${#files[@]}" -gt 0 ]; then
  flaky="$(jq -rs 'map(.flaky_names // [] | .[]) | .[]' "${files[@]}")"
  if [ -n "$flaky" ]; then
    n="$(printf '%s\n' "$flaky" | wc -l | tr -d ' ')"
    echo "::warning title=E2E ${viewer}: ${n} flaky test(s)::passed only on retry, not failing the check: $(printf '%s' "$flaky" | tr '\n' ';')"
    {
      echo
      echo "**${n} flaky test(s) (passed on retry; reported, not failing):**"
      printf '%s\n' "$flaky" | sed 's/^/- /'
    } | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
  fi
fi

if [ "${#files[@]}" -ne "$want" ]; then
  echo "FAIL: expected ${want} shard summaries for ${viewer}, found ${#files[@]} (a shard crashed, was cancelled, or never ran)" >&2
  exit 1
fi
bad="$(jq -rs 'map(select(.unexpected > 0 or .outcome != "success")) | length' "${files[@]}")"
if [ "$bad" != 0 ]; then
  echo "FAIL: ${bad} shard(s) of ${viewer} had failed tests or a non-successful E2E step" >&2
  exit 1
fi
echo "ok: all ${want} ${viewer} shards passed"
