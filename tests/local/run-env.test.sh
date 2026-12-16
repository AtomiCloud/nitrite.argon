#!/usr/bin/env bash
# Arrange / Act / Assert: the shipped local startup scripts must bind the error portal
# settings (ERROR_PORTAL_URL, LANDSCAPE) that src/instrumentation.ts requires.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0

# Arrange: a config with a portal
printf 'landscape: lapras\nerrorPortal:\n  url: https://errors.example\n' >"$tmp/ok.yaml"
# Act
out="$(cd "$root" && ./scripts/local/run.sh "$tmp/ok.yaml" printenv ERROR_PORTAL_URL LANDSCAPE 2>&1)" || true
# Assert
if [ "$out" = $'https://errors.example\nlapras' ]; then echo 'ok: run.sh exports the portal and landscape'; else
  echo "FAIL: run.sh env: $out" >&2
  fail=1
fi

# Arrange: a config without a portal
printf 'landscape: lapras\n' >"$tmp/missing.yaml"
# Act
rc=0
out="$(cd "$root" && ./scripts/local/run.sh "$tmp/missing.yaml" true 2>&1)" || rc=$?
# Assert
if [ "$rc" != 0 ] && grep -q 'errorPortal.url is missing' <<<"$out"; then echo 'ok: missing portal is fatal'; else
  echo "FAIL: missing portal (rc=$rc): $out" >&2
  fail=1
fi

# Arrange + Act: the checked-in dev config
v="$(yq -r '.errorPortal.url' "$root/config/dev.yaml")"
# Assert
if [ "$v" = 'https://errors.atomi.cloud' ]; then echo 'ok: dev config declares the portal'; else
  echo "FAIL: dev config portal=$v" >&2
  fail=1
fi

[ "$fail" = 0 ] && echo 'all run-env tests passed'
exit "$fail"
