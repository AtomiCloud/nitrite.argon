#!/usr/bin/env bash

file="$1"

# shellcheck disable=SC2124
dev=${@:2}

set -euo pipefail

[ "$file" = '' ] && file="./config/dev.yaml"

landscape="$(yq -r '.landscape' "$file")"

portal="$(yq -r '.errorPortal.url // ""' "$file")"
if [ -z "$portal" ]; then
  echo "errorPortal.url is missing in $file (required, no default host)" >&2
  exit 1
fi

export LANDSCAPE="$landscape"
export PUBLIC_LANDSCAPE="$landscape"
export ERROR_PORTAL_URL="$portal"

# shellcheck disable=SC2086
$dev
