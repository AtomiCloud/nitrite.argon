#!/usr/bin/env bash
# Fail closed: the local dependency chart must never run ticket/payment effect
# workers (buyer, reserver, loginer, ...). The KTMB account is shared with live
# production, so these stay off in every local landscape.
set -euo pipefail

chart="${1:-./infra/dev-chart}"
landscape="${2:-lapras}"
workers=(buyer reserver loginer spawner recoverer withdrawer terminator ktmbcostbackfill)
bad=0

for w in "${workers[@]}"; do
  for f in values.yaml "values.${landscape}.yaml"; do
    [ -f "$chart/$f" ] || continue
    v="$(yq -r ".tin.${w}.enabled // \"unset\"" "$chart/$f")"
    if [ "$v" = 'true' ]; then
      echo "FENCE: tin.${w}.enabled is true in $chart/$f" >&2
      bad=1
    fi
  done
done

# Rendered manifest must contain no effect-worker workload. Needs the chart
# dependencies (helm dependency build); without them we cannot verify, so fail.
# Every parser failure is fatal: an unreadable manifest is never "no workloads".
helm_bin="${FENCE_HELM:-helm}"
if ! rendered="$("$helm_bin" template fence-check "$chart" --values "$chart/values.yaml" --values "$chart/values.${landscape}.yaml" 2>&1)"; then
  echo "FENCE: cannot render $chart (run 'helm dependency build $chart' first):" >&2
  echo "$rendered" | tail -n 5 >&2
  exit 1
fi
if ! workloads="$(printf '%s\n' "$rendered" | yq -r 'select(.kind == "Deployment" or .kind == "StatefulSet" or .kind == "CronJob" or .kind == "Job" or .kind == "DaemonSet") | .kind + "/" + .metadata.name' - 2>&1)"; then
  echo "FENCE: cannot parse the rendered manifest as YAML:" >&2
  echo "$workloads" | tail -n 5 >&2
  exit 1
fi
if [ -z "$workloads" ]; then
  echo "FENCE: the rendered manifest has no workloads at all; refusing to treat that as safe" >&2
  exit 1
fi
for w in "${workers[@]}"; do
  if grep -Eiq "(^|[/-])${w}($|-)" <<<"$workloads"; then
    echo "FENCE: rendered manifest still contains a '${w}' workload" >&2
    bad=1
  fi
done

[ "$bad" = 0 ] || exit 1
echo "fence ok: no ticket/payment effect workers in $landscape"
