#!/usr/bin/env bash
# The workflow policy check must actually reject each violation. Every case writes one bad workflow
# and expects tests/ci/check-workflows.test.sh to fail on it (and to pass on the good control).
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0

run() { WORKFLOWS_DIR="$1" ./tests/ci/check-workflows.test.sh >/dev/null 2>&1; }

mk() { # mk <name> <job body>
  local d="$tmp/$1"
  mkdir -p "$d"
  printf 'name: X\non: push\npermissions:\n  contents: read\njobs:\n  j:\n%s\n' "$2" >"$d/x.yaml"
  echo "$d"
}
# shellcheck disable=SC2016
good='    runs-on: ubuntu-22.04
    timeout-minutes: 10
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
      - run: echo hi
        env:
          A: ${{ secrets.GITHUB_TOKEN }}'

expect_pass() { if run "$(mk "$1" "$2")"; then echo "ok   $1"; else
  echo "FAIL $1 (should pass)"
  fail=1
fi; }
expect_fail() { if run "$(mk "$1" "$2")"; then
  echo "FAIL $1 (should be rejected)"
  fail=1
else echo "ok   $1"; fi; }

atomi_ok='    runs-on: ubuntu-22.04
    timeout-minutes: 10
    permissions:
      contents: read
    steps:
      - uses: AtomiCloud/actions.cache-npm@v2
        with:
          namespacelabs: "false"
      - run: echo hi'

expect_pass control-good "$good"
expect_fail nscloud-runner "${good/ubuntu-22.04/nscloud-ubuntu-22.04-amd64-4x8}"
expect_fail self-hosted-runner "${good/ubuntu-22.04/self-hosted}"
expect_fail atomi-action-without-namespacelabs-off "${good/actions\/checkout@v7/AtomiCloud/actions.cache-npm@v2}"
expect_pass atomi-action-namespacelabs-off "$atomi_ok"
no_timeout="$(printf "%s" "$good" | grep -v timeout-minutes)"
expect_fail job-without-timeout "$no_timeout"
expect_fail job-timeout-too-long "${good/timeout-minutes: 10/timeout-minutes: 360}"
expect_fail extra-secret "${good/secrets.GITHUB_TOKEN/secrets.R2_KEY_SECRET}"
expect_fail trusted-action-not-major "${good/actions\/checkout@v7/actions/checkout@main}"
expect_fail third-party-not-sha "${good/actions\/checkout@v7/rlespinasse/github-slug-action@v5.x}"
expect_fail third-party-short-sha "${good/actions\/checkout@v7/upsidr/merge-gatekeeper@b4c7f4e}"
expect_fail expression-in-run "${good/echo hi/echo \$\{\{ inputs.x \}\}}"
expect_fail matrix-in-run "${good/echo hi/echo \$\{\{ matrix.image \}\}}"
expect_fail no-job-permissions "    runs-on: ubuntu-22.04
    steps:
      - run: echo hi"
expect_fail id-token-write "${good/contents: read/id-token: write}"

# a third-party action pinned to a full SHA is fine
sha='b4c7f4e9c642b0f8430923df38afdcb6f34a90f4'
expect_pass third-party-sha "${good/actions\/checkout@v7/upsidr/merge-gatekeeper@$sha # v2.1.0}"

exit "$fail"
