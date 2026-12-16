#!/usr/bin/env bash
# scripts/ci/release.sh against stubbed sg/pnpm: the plugins are installed with pnpm (npm crashes in this
# tree), and the `pnpm exec semantic-release@<version>` sg runs is translated to a name pnpm can resolve.
set -uo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0
ok() { printf 'ok   %s\n' "$1"; }
bad() {
  printf 'FAIL %s\n' "$1"
  fail=1
}

mkdir -p "$tmp/bin" "$tmp/repo/.git/hooks"
echo hook >"$tmp/repo/.git/hooks/pre-commit"
cat >"$tmp/bin/pnpm" <<'STUB'
#!/usr/bin/env bash
echo "pnpm $*" >>"$STUB_LOG"
STUB
cat >"$tmp/bin/sg" <<'STUB'
#!/usr/bin/env bash
echo "sg $*" >>"$STUB_LOG"
pnpm exec semantic-release@23.0.1 --no-ci
pnpm add -D something
STUB
chmod +x "$tmp/bin/"*

: >"$tmp/log"
(cd "$tmp/repo" && env PATH="$tmp/bin:$PATH" STUB_LOG="$tmp/log" "$root/scripts/ci/release.sh" >/dev/null 2>&1) || bad "release.sh failed"
log="$(cat "$tmp/log")"

case "$log" in *"sg release -i pnpm"*) ok "plugins are installed with pnpm" ;; *) bad "must run sg release -i pnpm" ;; esac
case "$log" in *"-i npm"*) bad "npm crashes in this tree and must not be used" ;; *) ok "npm is not used" ;; esac
case "$log" in *"pnpm exec semantic-release --no-ci"*) ok "exec semantic-release@version is rewritten to the bare name" ;; *) bad "the versioned exec was not rewritten" ;; esac
case "$log" in *"semantic-release@23.0.1"*) bad "pnpm cannot resolve a versioned binary name" ;; *) ok "no versioned binary name reaches pnpm" ;; esac
case "$log" in *"pnpm add -D something"*) ok "other pnpm calls pass through unchanged" ;; *) bad "other pnpm calls must pass through" ;; esac
if [ -e "$tmp/repo/.git/hooks/pre-commit" ]; then bad "git hooks must be removed before releasing"; else ok "git hooks are removed"; fi

exit "$fail"
