#!/usr/bin/env bash
# CI: the deploy chart renders and validates, and the effect-worker fence tests pass.
# Local: nix develop .#ci -c ./scripts/ci/helm.sh
set -euo pipefail
cd "$(dirname "$0")/../.." || exit 1

chart="${CHART_DIR:-infra/chart}"

echo "🔎 helm lint ${chart}"
helm lint "$chart" \
  --set serviceTree.landscape=lapras --set image.tag=ci \
  --set settings.appBaseUrl=https://site.example --set settings.zincApiUrl=http://zinc:80 \
  --set settings.logtoEndpoint=https://auth.example --set settings.logtoApiResource=https://api.example \
  --set settings.errorPortalUrl=https://errors.example

echo "🔎 deploy chart tests (render, labels, Secret by name, probes, kubeconform -strict)"
./tests/chart/check-chart.test.sh

echo "🛡️  effect-worker fence tests"
./tests/fence/check-fence.test.sh
echo "✅ Helm checks passed"
