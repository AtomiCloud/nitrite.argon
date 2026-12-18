#!/usr/bin/env bash
# Aggregate gate for one viewer pass: reads the shard summaries downloaded into $SUMMARY_DIR (one summary.json per
# shard) and fails unless every one of the E2E_SHARDS shards reported, with nothing failed or flaky.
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

if [ "${#files[@]}" -ne "$want" ]; then
  echo "FAIL: expected ${want} shard summaries for ${viewer}, found ${#files[@]} (a shard crashed, was cancelled, or never ran)" >&2
  exit 1
fi
bad="$(jq -rs 'map(select(.unexpected > 0 or .flaky > 0 or .outcome != "success")) | length' "${files[@]}")"
if [ "$bad" != 0 ]; then
  echo "FAIL: ${bad} shard(s) of ${viewer} had failed or flaky tests or a non-successful E2E step" >&2
  exit 1
fi
echo "ok: all ${want} ${viewer} shards passed"
