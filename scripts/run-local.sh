#!/usr/bin/env bash
# Run clinic-bot portal locally (production build) and open portal URL.
# Usage: ./scripts/run-local.sh [port]
set -e
PORT="${1:-3000}"
export PORT
export NEXT_PUBLIC_BASE_PATH=/clinic-bot/portal
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-https://dev1.linqmd.com/clinic-bot/api}"

echo "Building..."
npm run build

echo "Starting on http://127.0.0.1:${PORT} ..."
echo "Portal URL: http://127.0.0.1:${PORT}/clinic-bot/portal?clinic_id=CID_78"
npm start
