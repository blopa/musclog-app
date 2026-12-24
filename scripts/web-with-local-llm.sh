#!/usr/bin/env bash
# Development only: `npm run web` plus the desktop llama-servers the web build needs to try the
# on-device (downloaded model) provider with photos and the voice router. The servers live and die
# with this command. Plain `npm run web` never starts them. See services/localModels/devWebBridge.ts.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${PORT:-8080}"
ROUTER_PORT="${ROUTER_PORT:-8090}"
LOCAL_MODEL_URL="${EXPO_PUBLIC_DEV_LOCAL_MODEL_URL:-http://localhost:${PORT}}"
VOICE_ROUTER_URL="${EXPO_PUBLIC_DEV_VOICE_ROUTER_URL:-http://localhost:${ROUTER_PORT}}"

PORT="$PORT" ./scripts/dev-local-model-server.sh &
server=$!
PORT="$ROUTER_PORT" ./scripts/dev-voice-router-server.sh &
router=$!
trap 'kill "$server" "$router" 2>/dev/null || true' EXIT INT TERM

# Fail fast if a server died at once (missing llama-server, failed download).
sleep 3
kill -0 "$server" 2>/dev/null || { echo "llama-server did not start" >&2; exit 1; }
kill -0 "$router" 2>/dev/null || { echo "voice router server did not start" >&2; exit 1; }

export EXPO_PUBLIC_DEV_LOCAL_MODEL=1
export EXPO_PUBLIC_DEV_LOCAL_MODEL_URL="$LOCAL_MODEL_URL"
export EXPO_PUBLIC_DEV_VOICE_ROUTER_URL="$VOICE_ROUTER_URL"

WEB_SCRIPT="${MUSCLOG_WEB_SCRIPT:-web}"
if [[ $# -gt 0 ]]; then
  npm run "$WEB_SCRIPT" -- "$@"
else
  npm run "$WEB_SCRIPT"
fi
