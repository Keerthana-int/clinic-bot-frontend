#!/usr/bin/env bash
# Build and run the clinic-bot portal in Docker for local testing.
#
# What this builds (same image shape as deploy, different build args):
#   - Same Dockerfile and next.config (output: standalone, basePath /clinic-bot/portal).
#   - Build args: NEXT_PUBLIC_APP_URL=http://localhost:PORT (for local), API/WS URLs point to dev1.
#   - Image runs: node server.js on port 3000; map to PORT on host.
# With basePath /clinic-bot/portal you must open the PORTAL URL below (not http://localhost:PORT/)
set -e
PORT="${1:-3000}"
IMAGE_NAME="${IMAGE_NAME:-clinic-bot-portal:local}"

echo "Building Docker image: ${IMAGE_NAME}"
docker build \
  --build-arg NEXT_PUBLIC_BASE_PATH=/clinic-bot/portal \
  --build-arg NEXT_PUBLIC_APP_URL=http://localhost:${PORT} \
  --build-arg NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-https://dev1.linqmd.com/clinic-bot/api}" \
  --build-arg NEXT_PUBLIC_WEBSOCKET_URL="${NEXT_PUBLIC_WEBSOCKET_URL:-wss://dev1.linqmd.com/clinic-bot/api/ws/}" \
  -t "$IMAGE_NAME" .

echo ""
echo "Running container (port ${PORT})..."
echo "  Portal URL: http://localhost:${PORT}/clinic-bot/portal"
echo "  With query: http://localhost:${PORT}/clinic-bot/portal?clinic_id=CID_78"
echo "  Health:     http://localhost:${PORT}/clinic-bot/portal/health"
echo "  (Do NOT open http://localhost:${PORT}/ — app is under /clinic-bot/portal)"
echo ""
docker run --rm -p "${PORT}:3000" "$IMAGE_NAME"
