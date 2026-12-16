#!/usr/bin/env bash
# CI: lint the workflows (actionlint) and enforce this repo's workflow policy.
# Local: nix develop .#ci -c ./scripts/ci/workflows.sh
set -euo pipefail
cd "$(dirname "$0")/../.." || exit 1

if command -v actionlint >/dev/null 2>&1; then
  echo "🔎 actionlint"
  actionlint
else
  echo "⚠️  actionlint not installed: skipping (the dev shell provides it)"
fi

./tests/ci/check-workflows.test.sh
./tests/ci/check-workflows-negative.test.sh
./tests/ci/docker.test.sh
./tests/ci/release.test.sh
