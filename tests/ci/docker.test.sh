#!/usr/bin/env bash
# scripts/ci/docker.sh and publish-helm.sh against stubbed docker/helm: which image references are
# pushed, that names and branches survive their separators, and that the token goes to stdin only.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0
ok() { printf 'ok   %s\n' "$1"; }
bad() {
  printf 'FAIL %s\n' "$1"
  fail=1
}

mkdir -p "$tmp/bin"
cat >"$tmp/bin/docker" <<'STUB'
#!/usr/bin/env bash
echo "docker $*" >>"$STUB_LOG"
if [ "$1 $2" = "buildx build" ] && [ -n "${STUB_BUILD:-}" ]; then
  n=$(cat "$STUB_LOG.n" 2>/dev/null || echo 0)
  echo $((n + 1)) >"$STUB_LOG.n"
  case "$STUB_BUILD" in
    hang-once) [ "$n" = 0 ] && exec sleep 30 ;;
    hang-always) exec sleep 30 ;;
    fail) exit 7 ;;
  esac
fi
[ "$1" = login ] && cat >"$STUB_LOG.stdin"
exit 0
STUB
cat >"$tmp/bin/helm" <<'STUB'
#!/usr/bin/env bash
echo "helm $*" >>"$STUB_LOG"
if [ "$1" = package ]; then
  dest=""; src="$2"
  while [ $# -gt 0 ]; do [ "$1" = "-d" ] && dest="$2"; shift; done
  mkdir -p "$dest"
  echo "name=$(yq -r .name "$src/Chart.yaml")" >>"$STUB_LOG"
  : >"$dest/chart.tgz"
fi
[ "$1" = registry ] && cat >"$STUB_LOG.stdin"
exit 0
STUB
chmod +x "$tmp/bin/"*

env_base=(PATH="$tmp/bin:$PATH" STUB_LOG="$tmp/log" DOMAIN=ghcr.io GITHUB_REPO_REF=AtomiCloud/nitrite.argon
  GITHUB_SHA=0123456789abcdef DOCKER_USER=bot DOCKER_PASSWORD=tok CI_DOCKER_IMAGE=nitrite-argon
  CI_DOCKER_CONTEXT=. CI_DOCKERFILE=./Dockerfile "CI_DOCKER_PLATFORM=linux/arm64,linux/amd64" LATEST_BRANCH=main)

run_docker() {
  : >"$tmp/log"
  env "${env_base[@]}" GITHUB_BRANCH="$1" ./scripts/ci/docker.sh "${2:-}" >/dev/null 2>&1
}

run_docker main
log="$(cat "$tmp/log")"
ref=ghcr.io/atomicloud/nitrite.argon/nitrite-argon
case "$log" in *"-t $ref:latest"*) ok "main pushes :latest" ;; *) bad "main must push :latest" ;; esac
case "$log" in *"-t $ref:012345-main"*) ok "commit tag is sha-branch" ;; *) bad "commit tag missing" ;; esac
case "$log" in *"--platform=linux/arm64,linux/amd64"*) ok "multi-arch platforms" ;; *) bad "platforms missing" ;; esac
case "$log" in *"--push"*) ok "pushes" ;; *) bad "must --push" ;; esac
if [ "$(cat "$tmp/log.stdin")" = tok ]; then ok "token goes to docker login on stdin"; else bad "token not on stdin"; fi
case "$log" in *tok*) bad "the token must never appear on a command line" ;; *) ok "token not on any command line" ;; esac

run_docker feat-card-landing
log="$(cat "$tmp/log")"
case "$log" in *"$ref:feat-card-landing"*) ok "a branch keeps its full slug (not cut at the first dash)" ;; *) bad "branch slug truncated" ;; esac
case "$log" in *":latest"*) bad "a feature branch must not push :latest" ;; *) ok "a feature branch does not push :latest" ;; esac

run_docker main v1.2.3
log="$(cat "$tmp/log")"
case "$log" in *"-t $ref:v1.2.3"*) ok "a release version is tagged" ;; *) bad "release tag missing" ;; esac

# a hung build is bounded and retried once; a failed build is not retried; two hangs fail
builds() { grep -c "^docker buildx build" "$tmp/log"; }
run_stub() {
  : >"$tmp/log"
  rm -f "$tmp/log.n"
  env "${env_base[@]}" GITHUB_BRANCH=main CI_DOCKER_BUILD_TIMEOUT=1 STUB_BUILD="$1" ./scripts/ci/docker.sh >/dev/null 2>&1
}
if run_stub hang-once; then ok "a build that hangs once is retried and succeeds"; else bad "a hang followed by success must pass"; fi
if [ "$(builds)" = 2 ]; then ok "the hung build ran twice"; else bad "expected 2 build attempts after one hang"; fi
if run_stub hang-always; then bad "two hangs must fail"; else ok "two hangs fail the job"; fi
if [ "$(builds)" = 2 ]; then ok "a build that always hangs stops after 2 attempts"; else bad "expected exactly 2 attempts"; fi
if run_stub fail; then bad "a failing build must fail"; else ok "a failing build fails"; fi
if [ "$(builds)" = 1 ]; then ok "a failed build is not retried"; else bad "a failure must not be retried"; fi

# a missing variable stops the script before any push
: >"$tmp/log"
if env "${env_base[@]}" GITHUB_BRANCH=main DOCKER_PASSWORD= ./scripts/ci/docker.sh >/dev/null 2>&1; then bad "missing DOCKER_PASSWORD must fail"; else ok "missing DOCKER_PASSWORD fails"; fi
if [ ! -s "$tmp/log" ]; then ok "nothing ran before the check"; else bad "something ran with a missing variable"; fi

# chart publish: name, version, destination
: >"$tmp/log"
env "${env_base[@]}" CHART_DIR=tests/ci/fixtures/chart ./scripts/ci/publish-helm.sh v1.2.3 >/dev/null 2>&1 || bad "publish-helm failed"
log="$(cat "$tmp/log")"
case "$log" in *"--version 1.2.3"*) ok "chart version drops the leading v" ;; *) bad "chart version wrong" ;; esac
case "$log" in *"--app-version v1.2.3"*) ok "app version keeps the tag" ;; *) bad "app version wrong" ;; esac
case "$log" in *"name=root-chart"*) ok "chart is published as root-chart (not the image's package name)" ;; *) bad "chart name wrong" ;; esac
case "$log" in *"oci://ghcr.io/atomicloud/nitrite.argon"*) ok "pushed to the repo's ghcr path" ;; *) bad "push destination wrong" ;; esac
if [ "$(cat "$tmp/log.stdin")" = tok ]; then ok "chart login token on stdin"; else bad "chart login token not on stdin"; fi

exit "$fail"
