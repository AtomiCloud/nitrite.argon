#!/usr/bin/env bash
# Build a multi-arch image and push it to the registry (ghcr.io with the built-in GITHUB_TOKEN).
# Same env contract as AtomiCloud/shared scripts/ci/docker.sh. $1 is an optional release version.
#
# Differs from shared on one point: the image name and the branch are only stripped of TRAILING
# separators. Shared's `${x//[._-]*$//}` cuts at the FIRST separator, so `nitrite-argon` would be
# pushed as `nitrite` and every `feat-x` branch as `feat`.
set -euo pipefail

need() { [ -n "${!1:-}" ] || { echo "❌ '$1' env var not set" && exit 1; }; }
for v in DOMAIN GITHUB_REPO_REF GITHUB_SHA GITHUB_BRANCH CI_DOCKER_IMAGE CI_DOCKER_CONTEXT CI_DOCKERFILE \
  CI_DOCKER_PLATFORM DOCKER_PASSWORD DOCKER_USER LATEST_BRANCH; do need "$v"; done

version="${1:-}"

onExit() {
  rc="$?"
  if [ "$rc" = '0' ]; then
    echo "✅ Successfully built and pushed images"
  else
    echo "❌ Failed to build or push the Docker image"
  fi
}
trap onExit EXIT

strip_trailing() { sed 's/[._-]*$//'; }

echo "🔐 Logging into docker registry..."
echo "${DOCKER_PASSWORD}" | docker login "${DOMAIN}" -u "${DOCKER_USER}" --password-stdin
echo "✅ Successfully logged into docker registry!"

echo "📝 Generating Image tags..."
IMAGE_NAME="$(echo "${CI_DOCKER_IMAGE}" | strip_trailing)"
IMAGE_ID="$(echo "${DOMAIN}/${GITHUB_REPO_REF}/${IMAGE_NAME}" | tr '[:upper:]' '[:lower:]')"

SHA="$(echo "${GITHUB_SHA}" | head -c 6)"
BRANCH="$(echo "${GITHUB_BRANCH}" | strip_trailing)"
IMAGE_VERSION="${SHA}-${BRANCH}"

COMMIT_IMAGE_REF="${IMAGE_ID}:${IMAGE_VERSION}"
BRANCH_IMAGE_REF="${IMAGE_ID}:${BRANCH}"
LATEST_IMAGE_REF="${IMAGE_ID}:latest"
echo "  ✅ Commit Image Ref: ${COMMIT_IMAGE_REF}"
echo "  ✅ Branch Image Ref: ${BRANCH_IMAGE_REF}"

tags=(-t "${COMMIT_IMAGE_REF}" -t "${BRANCH_IMAGE_REF}")
if [ "$BRANCH" = "$LATEST_BRANCH" ]; then
  echo "🔎 Detected branch is '${LATEST_BRANCH}', push 'latest' tag!"
  tags+=(-t "${LATEST_IMAGE_REF}")
fi
if [ -n "$version" ]; then
  SEMVER_IMAGE_REF="${IMAGE_ID}:${version}"
  echo "  ✅ Semver Image Ref: ${SEMVER_IMAGE_REF}"
  tags+=(-t "${SEMVER_IMAGE_REF}")
fi

# A cross-arch build under QEMU has been seen to hang forever (a step that never returns). Bound each
# attempt and retry once, but only after a TIMEOUT: a build that FAILS is a real failure, not a hang.
BUILD_TIMEOUT="${CI_DOCKER_BUILD_TIMEOUT:-15m}"
build() {
  timeout "${BUILD_TIMEOUT}" docker buildx build \
    "${CI_DOCKER_CONTEXT}" \
    -f "${CI_DOCKERFILE}" \
    --platform="${CI_DOCKER_PLATFORM}" \
    --push \
    "${tags[@]}"
}

echo "🔨 Building Dockerfile (${CI_DOCKER_PLATFORM}), up to ${BUILD_TIMEOUT} per attempt..."
rc=0
build || rc=$?
if [ "$rc" = 124 ]; then
  echo "⚠️ The build timed out after ${BUILD_TIMEOUT}; retrying once"
  rc=0
  build || rc=$?
fi
[ "$rc" = 0 ] || exit "$rc"
echo "✅ Pushed image!"
