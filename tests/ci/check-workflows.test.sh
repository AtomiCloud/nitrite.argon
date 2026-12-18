#!/usr/bin/env bash
# Workflow policy (AtomiCloud shared ci-cd standard, diene R9; owner ruling for this repo):
#   - GitHub-hosted runners only
#   - the built-in GITHUB_TOKEN is the only secret (no live keys, no cache credentials)
#   - trusted actions (AtomiCloud, actions, codecov, docker) pinned to a major tag; any other action
#     pinned to a full commit SHA
#   - no `${{ }}` expression inside a `run:` script (inputs and matrix values reach scripts via env)
#   - every job names its permissions; none asks for more than it needs
#   - release runs on workflow_run of CI success on main; CD runs on a version tag
# WORKFLOWS_DIR overrides the directory (the tests below feed it bad fixtures).
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
dir="${WORKFLOWS_DIR:-.github/workflows}"
fail=0
# shellcheck disable=SC2016
needle='${{'
bad() {
  printf 'FAIL %s\n' "$1"
  fail=1
}

shopt -s nullglob
files=("$dir"/*.yaml "$dir"/*.yml)
[ "${#files[@]}" -gt 0 ] || {
  bad "no workflows found in $dir"
  exit 1
}

for f in "${files[@]}"; do
  name="$(basename "$f")"

  # runners
  while IFS= read -r r; do
    case "$r" in
    ubuntu-*) ;;
    '') ;;
    *) bad "$name: runner '$r' is not a GitHub-hosted ubuntu runner" ;;
    esac
  done < <(yq -r '.jobs[]? | select(.runs-on) | [.runs-on] | flatten | .[]' "$f")

  # secrets: only the built-in token (a `secrets: inherit` forwards nothing extra on its own)
  while IFS= read -r s; do
    [ "$s" = "GITHUB_TOKEN" ] || bad "$name: uses secret '$s' (only GITHUB_TOKEN is allowed)"
  done < <(grep -oE 'secrets\.[A-Za-z0-9_]+' "$f" | sed 's/^secrets\.//' | sort -u)
  if grep -qE '(^|[^A-Za-z_])vars\.(AUTH_BOT|R2|S3)' "$f"; then bad "$name: references a credential variable"; fi

  # pin policy
  while IFS= read -r u; do
    [ -z "$u" ] && continue
    case "$u" in ./*) continue ;; esac
    owner="${u%%/*}"
    case "$owner" in
    AtomiCloud | actions | codecov | docker)
      [[ $u =~ @v[0-9]+$ ]] || bad "$name: trusted action '$u' must be pinned to a major tag (@vN)"
      ;;
    *)
      [[ $u =~ @[0-9a-f]{40}$ ]] || bad "$name: action '$u' is not trusted, pin it to a full commit SHA"
      ;;
    esac
  done < <(yq -r '.jobs[]? | ((.uses // ""), (.steps[]?.uses // ""))' "$f")

  # AtomiCloud actions default to Namespace runners (a cache volume that GitHub-hosted runners lack): every
  # one of them must switch that off
  while IFS= read -r u; do
    [ -z "$u" ] && continue
    bad "$name: '$u' must set namespacelabs: 'false' (GitHub-hosted runners only)"
  done < <(yq -r '.jobs[]?.steps[]? | select((.uses // "") | test("^AtomiCloud/actions\\.")) | select((.with.namespacelabs // "") != "false") | .uses' "$f")

  # a hung step must not hold a runner for the 6h default: every runner job has a timeout (<= 90 min: the merge gatekeeper must outlast the 60 min E2E job)
  while IFS= read -r j; do
    [ -z "$j" ] && continue
    bad "$name: job '$j' needs timeout-minutes of 1..90"
  done < <(yq -r '.jobs | to_entries[] | select(.value["runs-on"] != null) | select((.value["timeout-minutes"] // 0) < 1 or (.value["timeout-minutes"] // 0) > 90) | .key' "$f")

  # no expression inside a script
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    bad "$name: a run script interpolates an expression (pass it through env): ${line}"
  done < <(yq -r '.jobs[]?.steps[]? | select(.run) | .run' "$f" | grep -F -- "$needle" || true)

  # a default for the whole workflow, and an explicit set on every job that runs on a runner
  [ "$(yq -r '.permissions | type' "$f")" = "!!map" ] || bad "$name: no top-level permissions"
  while IFS= read -r j; do
    [ -z "$j" ] && continue
    bad "$name: job '$j' has no explicit permissions"
  done < <(yq -r '.jobs | to_entries[] | select(.value.runs-on != null and .value.permissions == null) | .key' "$f")
  if yq -e '.jobs[]? | select(.permissions."id-token" == "write" or .permissions == "write-all")' "$f" >/dev/null 2>&1; then
    bad "$name: a job asks for id-token: write or write-all"
  fi
done

# release/cd triggers (only when checking the real directory)
if [ -z "${WORKFLOWS_DIR:-}" ]; then
  [ "$(yq -r '.on.workflow_run.workflows[0]' "$dir/release.yaml")" = "CI" ] || bad "release.yaml must run on workflow_run of CI"
  [ "$(yq -r '.on.workflow_run.branches[0]' "$dir/release.yaml")" = "main" ] || bad "release.yaml must be limited to main"
  [ "$(yq -r '.jobs.release.if' "$dir/release.yaml")" = "github.event.workflow_run.conclusion == 'success'" ] ||
    bad "release.yaml must only release after a successful CI"
  [ "$(yq -r '.name' "$dir/ci.yaml")" = "CI" ] || bad "ci.yaml must be named CI"
  [ "$(yq -r '.on.push.tags[0]' "$dir/cd.yaml")" = "v*.*.*" ] || bad "cd.yaml must run on version tags"
  # amd64 only: the cluster NodePool is amd64-only, and the arm64 leg under QEMU hangs
  [ "$(yq -r '.on.workflow_call.inputs.platform.default' "$dir/⚡reusable-docker.yaml")" = "linux/amd64" ] ||
    bad "the docker workflow must build linux/amd64 only (no QEMU arm64 leg)"
fi

if [ "$fail" = 0 ]; then echo "ok: workflow policy"; fi
exit "$fail"
