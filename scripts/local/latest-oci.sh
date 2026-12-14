#!/usr/bin/env bash
# Print the latest tag of a Helm chart published as an OCI artifact.
# Usage: latest-oci.sh <name> <oci-ref>   e.g. latest-oci.sh zinc ghcr.io/atomicloud/nitrite.zinc/root-chart
set -euo pipefail

name="${1:?name required}"
oci="${2:?oci reference required}"

latest="$(skopeo list-tags "docker://${oci}" | jq -r '.Tags[]' | grep -v v0.0.0 | sort -V | tail -n 1)"
printf '%s: %s\n' "$name" "$latest"
