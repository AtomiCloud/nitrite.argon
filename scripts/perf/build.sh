#!/usr/bin/env bash
# Production build for the performance gate: the real bundle, plus mock sign-in so signed-in pages can be measured
# against the mock zinc. PERF_BUILD is inlined at build time (next.config.ts); never ship this build.
set -euo pipefail
PERF_BUILD=1 NEXT_TELEMETRY_DISABLED=1 pnpm build
