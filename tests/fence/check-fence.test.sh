#!/usr/bin/env bash
# Arrange / Act / Assert tests for scripts/local/check-fence.sh (no cluster, no helm deps).
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0

expect_fail() {
  local name="$1" want="$2" out rc=0
  out="$("$root/scripts/local/check-fence.sh" "$tmp/chart" lapras 2>&1)" || rc=$?
  if [ "$rc" = 0 ] || ! grep -q "$want" <<<"$out"; then
    echo "FAIL: $name (rc=$rc): $out" >&2
    fail=1
  else
    echo "ok: $name"
  fi
}

# Arrange: a chart where the buyer is enabled
mkdir -p "$tmp/chart"
printf 'tin:\n  buyer:\n    enabled: true\n' >"$tmp/chart/values.yaml"
printf 'tin: {}\n' >"$tmp/chart/values.lapras.yaml"
# Act + Assert
expect_fail 'enabled buyer is rejected' 'tin.buyer.enabled is true'

# Arrange: a chart where every worker is off, but it cannot be rendered
printf 'tin:\n  buyer:\n    enabled: false\n' >"$tmp/chart/values.yaml"
# Act + Assert: unverifiable means closed
expect_fail 'unrenderable chart fails closed' 'cannot render'

# Render-path tests use a fake helm that prints a canned manifest.
fake_helm() {
  printf '#!/usr/bin/env bash\ncat <<'"'"'MANIFEST'"'"'\n%s\nMANIFEST\n' "$1" >"$tmp/helm"
  chmod +x "$tmp/helm"
}
run_render() {
  FENCE_HELM="$tmp/helm" "$root/scripts/local/check-fence.sh" "$tmp/chart" lapras 2>&1
}
expect_render() {
  local name="$1" want_rc="$2" want="$3" out rc=0
  out="$(run_render)" || rc=$?
  if [ "$rc" != "$want_rc" ] || ! grep -q "$want" <<<"$out"; then
    echo "FAIL: $name (rc=$rc, want $want_rc): $out" >&2
    fail=1
  else
    echo "ok: $name"
  fi
}

# Arrange: all workers off in values, manifest is invalid YAML
fake_helm $'kind: [unterminated\n  : : {'
# Act + Assert
expect_render 'invalid manifest is fatal' 1 'cannot parse'

# Arrange: valid YAML, but no workloads
fake_helm $'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: x'
# Act + Assert
expect_render 'zero workloads is not safe' 1 'no workloads'

# Arrange: a rendered buyer deployment
fake_helm $'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: lapras-tin-buyer'
# Act + Assert
expect_render 'rendered buyer is rejected' 1 "'buyer' workload"

# Arrange: a rendered ticket terminator
fake_helm $'apiVersion: apps/v1\nkind: CronJob\nmetadata:\n  name: lapras-tin-terminator'
# Act + Assert
expect_render 'rendered terminator is rejected' 1 "'terminator' workload"

# Arrange: terminator enabled in values (render never reached)
printf 'tin:\n  terminator:\n    enabled: true\n' >"$tmp/chart/values.yaml"
# Act + Assert
expect_fail 'enabled terminator is rejected' 'tin.terminator.enabled is true'
printf 'tin:\n  buyer:\n    enabled: false\n' >"$tmp/chart/values.yaml"

# Arrange: only safe workloads
fake_helm $'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: lapras-tin-poller'
# Act + Assert
expect_render 'safe manifest passes' 0 'fence ok'

# Arrange: the real overlays; Act: read the flags straight from the repo
for f in values.yaml values.lapras.yaml values.tauros.yaml; do
  for w in buyer reserver loginer terminator spawner recoverer withdrawer ktmbcostbackfill; do
    v="$(yq -r ".tin.${w}.enabled" "$root/infra/dev-chart/$f")"
    # Assert
    if [ "$v" != false ]; then
      echo "FAIL: $f tin.$w.enabled=$v" >&2
      fail=1
    fi
  done
done
[ "$fail" = 0 ] && echo 'all fence tests passed'
exit "$fail"
