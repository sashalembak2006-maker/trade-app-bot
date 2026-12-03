#!/bin/bash
# Put the daily cap into the Mini App the bot actually opens.
set -euo pipefail
cd "$(dirname "$0")/.."

CLI="npx --yes @railway/cli@5.4.2"
SHA="${1:-$(git rev-parse HEAD)}"
BASE="https://raw.githubusercontent.com/sashalembak2006-maker/trade-app-bot/${SHA}"

python3 scripts/patch-live-miniapp.py -o apps/web/public/prime-live-limit.js
node --check apps/web/public/prime-live-limit.js

if ! $CLI whoami >/dev/null 2>&1; then
  echo "Railway is not logged in. The live app cannot be patched yet."
  exit 2
fi

$CLI link -p rare-rebirth -s prime-trade -e production >/dev/null 2>&1 \
  || $CLI link -p rare-rebirth -s prime-trade >/dev/null 2>&1 \
  || true

$CLI ssh --service prime-trade -- sh -c "curl -fsSL '${BASE}/apps/web/public/prime-live-limit.js' -o /tmp/prime-live-limit.js && curl -fsSL '${BASE}/scripts/apply-live-limit.mjs' -o /tmp/apply-live-limit.mjs && node /tmp/apply-live-limit.mjs /tmp/prime-live-limit.js"
echo "Live Mini App patched."
