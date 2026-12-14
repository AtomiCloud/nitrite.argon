#!/usr/bin/env bash

set -euo pipefail
pnpm install --frozen-lockfile
pre-commit run --all -v
