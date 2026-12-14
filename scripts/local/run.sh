#!/usr/bin/env bash

file="$1"

# shellcheck disable=SC2124
dev=${@:2}

set -euo pipefail

[ "$file" = '' ] && file="./config/dev.yaml"

landscape="$(yq -r '.landscape' "$file")"

export LANDSCAPE="$landscape"
export PUBLIC_LANDSCAPE="$landscape"

# shellcheck disable=SC2086
$dev
