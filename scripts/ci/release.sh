#!/usr/bin/env bash
# Semantic release: version, changelog, tag, GitHub release. Needs GITHUB_TOKEN (built-in) only.
set -euo pipefail

# The dev shell installs git hooks (pre-commit, gitlint) that must not run on the release commit.
rm -f .git/hooks/*
sg release -i npm
