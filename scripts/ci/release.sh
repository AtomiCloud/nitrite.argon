#!/usr/bin/env bash
# Semantic release: version, changelog, tag, GitHub release. Needs GITHUB_TOKEN (built-in) only.
#
# This repo is a pnpm project, so the plugins are installed with pnpm (`sg release -i pnpm`): `npm i`
# crashes in this dependency tree ("Cannot read properties of null (reading 'edgesOut')").
# sg then runs `pnpm exec semantic-release@23.0.1`, which pnpm cannot resolve (the `@version` is not a
# binary name), so a shim on PATH runs `pnpm exec semantic-release` instead; everything else is passed
# through untouched.
set -euo pipefail

# The dev shell installs git hooks (pre-commit, gitlint) that must not run on the release commit.
rm -f .git/hooks/*

# installing the plugins must neither stop on the workspace-root check nor on pnpm 11's build approval
export pnpm_config_ignore_workspace_root_check=true
export pnpm_config_dangerously_allow_all_builds=true

real_pnpm="$(command -v pnpm)"
shim_dir="$(mktemp -d)"
trap 'rm -rf "$shim_dir"' EXIT
cat >"$shim_dir/pnpm" <<SH
#!/usr/bin/env bash
if [ "\${1:-}" = "exec" ] && [[ "\${2:-}" == semantic-release@* ]]; then
  shift 2
  exec "$real_pnpm" exec semantic-release "\$@"
fi
exec "$real_pnpm" "\$@"
SH
chmod +x "$shim_dir/pnpm"
export PATH="$shim_dir:$PATH"

sg release -i pnpm
