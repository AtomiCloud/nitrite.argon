#!/usr/bin/env bash
# CD: package the deploy chart and push it to oci://<DOMAIN>/<owner>/<repo> (the built-in token only).
# $1 is the release version (v1.2.3); the chart version drops the leading v.
set -euo pipefail

need() { [ -n "${!1:-}" ] || { echo "❌ '$1' env var not set" && exit 1; }; }
for v in DOMAIN DOCKER_USER DOCKER_PASSWORD GITHUB_REPO_REF GITHUB_SHA; do need "$v"; done

version="${1:-}"
[ -n "$version" ] || { echo "❌ usage: publish-helm.sh <version>" && exit 1; }
chart_version="${version#v}"
app_version="$version"

cd "$(dirname "$0")/../.." || exit 1
chart="${CHART_DIR:-infra/chart}"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT

# Publish under the sibling services' name (`root-chart`), not `nitrite-argon`: that path is the image's
# package on ghcr, and a chart tagged 1.2.3 must not share a repository with an image tagged 1.2.3.
chart_name="${CHART_NAME:-root-chart}"
mkdir -p "$out/pkg"
cp -R "$chart" "$out/src"
yq -i ".name = \"${chart_name}\"" "$out/src/Chart.yaml"

echo "🔐 Logging into registry..."
echo "${DOCKER_PASSWORD}" | helm registry login "${DOMAIN}" -u "${DOCKER_USER}" --password-stdin

echo "📦 Packaging ${chart} as ${chart_version} (app ${app_version})..."
helm package "$out/src" --version "$chart_version" --app-version "$app_version" -d "$out/pkg"

OCI_REF="$(echo "oci://${DOMAIN}/${GITHUB_REPO_REF}" | tr '[:upper:]' '[:lower:]')"
for f in "$out"/pkg/*.tgz; do
  echo "📤 Pushing ${f} to ${OCI_REF}"
  helm push "$f" "${OCI_REF}"
done
echo "✅ Published helm chart"
