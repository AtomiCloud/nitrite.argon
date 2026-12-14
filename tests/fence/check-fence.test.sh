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

# Arrange: the real overlays; Act: read the flags straight from the repo
for f in values.yaml values.lapras.yaml values.tauros.yaml; do
  for w in buyer reserver loginer; do
    v="$(yq -r ".tin.${w}.enabled" "$root/infra/chart/$f")"
    # Assert
    if [ "$v" != false ]; then echo "FAIL: $f tin.$w.enabled=$v" >&2; fail=1; fi
  done
done
[ "$fail" = 0 ] && echo 'all fence tests passed'
exit "$fail"
