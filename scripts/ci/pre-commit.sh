#!/usr/bin/env bash

set -eou pipefail
pnpm install --frozen-lockfile
pre-commit run --all -v
