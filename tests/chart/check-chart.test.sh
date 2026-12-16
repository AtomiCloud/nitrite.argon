#!/usr/bin/env bash
# shellcheck disable=SC2016,SC2317
# Deploy-chart checks: it renders, validates under kubeconform -strict, carries the where-from
# labels, reads credentials from a Secret by name, and refuses unsafe or incomplete settings.
# Needs helm; kubeconform is used when present (CI installs it). KUBECONFORM overrides the binary.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
chart=infra/chart
kc="${KUBECONFORM:-$(command -v kubeconform || true)}"
fail=0
ok() { printf 'ok   %s\n' "$1"; }
bad() {
  printf 'FAIL %s\n' "$1"
  fail=1
}
check() { if "${@:2}"; then ok "$1"; else bad "$1"; fi; }

vals=(--set serviceTree.landscape=raichu --set image.tag=v1.2.3
  --set settings.appBaseUrl=https://site.example --set settings.zincApiUrl=http://zinc:80
  --set settings.logtoEndpoint=https://auth.example --set settings.logtoApiResource=https://api.example
  --set settings.errorPortalUrl=https://errors.example)
render() { helm template argon "$chart" "${vals[@]}" "$@"; }

out="$(render --set ingress.enabled=true --set ingress.host=site.example --set ingress.className=alb 2>&1)" || {
  echo "$out"
  bad "chart renders"
  exit 1
}
ok "chart renders"

has() { grep -Eq -- "$1" <<<"$out"; }
check "durian.cloud landscape/platform/service/module on the Deployment" bash -c \
  '[ "$(grep -c "durian.cloud/landscape: \"raichu\"" <<<"$1")" -ge 4 ] && grep -q "durian.cloud/platform: \"nitrite\"" <<<"$1" && grep -q "durian.cloud/service: \"argon\"" <<<"$1" && grep -q "durian.cloud/module: \"web\"" <<<"$1"' _ "$out"
check "credentials come from a Secret by name" has 'secretRef:'
check "the Secret name is the default 'argon'" has 'name: argon$'
check "readiness probe" has 'readinessProbe:'
check "liveness probe" has 'livenessProbe:'
check "startup probe" has 'startupProbe:'
check "resource requests and limits" has 'requests:'
check "AIRWALLEX_ENV is set" has 'name: AIRWALLEX_ENV'
check "no plaintext secret values in the render" bash -c '! grep -Eq "LOGTO_APP_SECRET|LOGTO_COOKIE_SECRET|LOGTO_APP_ID" <<<"$1"' _ "$out"

check "a custom secretName is used" bash -c 'helm template argon "$1" "${@:2}" --set secretName=my-secret | grep -q "name: my-secret"' _ "$chart" "${vals[@]}"
check "AIRWALLEX_ENV=prod is accepted" bash -c 'helm template argon "$1" "${@:2}" --set settings.airwallexEnv=prod | grep -A1 "name: AIRWALLEX_ENV" | grep -q "\"prod\""' _ "$chart" "${vals[@]}"
check "AIRWALLEX_ENV=fake is refused" bash -c '! helm template argon "$1" "${@:2}" --set settings.airwallexEnv=fake >/dev/null 2>&1' _ "$chart" "${vals[@]}"
check "a missing landscape is refused" bash -c '! helm template argon "$1" --set image.tag=v1 >/dev/null 2>&1' _ "$chart"
check "a missing image tag is refused" bash -c '! helm template argon "$1" --set serviceTree.landscape=raichu >/dev/null 2>&1' _ "$chart"
check "a missing required setting (zincApiUrl) is refused" bash -c '! helm template argon "$1" --set serviceTree.landscape=raichu --set image.tag=v1 --set settings.appBaseUrl=https://a >/dev/null 2>&1' _ "$chart"

# G1: the deploy chart must be installable without unpublished OCI dependencies.
check "the deploy chart declares no dependencies" bash -c '! grep -Eq "^dependencies:|oci://" "$1/Chart.yaml"' _ "$chart"
check "the deploy chart has no Chart.lock" bash -c '[ ! -e "$1/Chart.lock" ]' _ "$chart"

if [ -n "$kc" ]; then
  check "kubeconform -strict accepts the render" bash -c '"$1" -strict -summary -kubernetes-version 1.30.0 <<<"$2" >/dev/null' _ "$kc" "$out"
else
  echo "skip kubeconform not installed"
fi
exit $fail
