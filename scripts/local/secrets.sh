#!/usr/bin/env bash
# Local env bootstrap. Creates .env.local from .env.example once; it is
# gitignored, so real local secrets (Logto app secret, cookie secret) live
# only there. Infisical is not wired for the SnatcherSeal fork yet.
set -euo pipefail

if [ -f .env.local ]; then
  echo "🔑 .env.local already exists, leaving it alone"
  exit 0
fi

cp .env.example .env.local
echo "🔑 Created .env.local from .env.example. Fill in the Logto values before signing in."
