#!/usr/bin/env bash
# Development only: serves the voice router's encoder (the pinned file in data/voiceRouterModel.json)
# through llama.cpp's llama-server, so the WEB dev build can route voice commands and coach context.
# See services/localModels/devWebBridge.ts.
#
#   scripts/dev-voice-router-server.sh          # standalone; normally started by `npm run web:local-llm`
#   PORT=9000 scripts/dev-voice-router-server.sh
#
# Uses `llama-server` from PATH when present, otherwise the official llama.cpp image through podman.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

read -r REPO REVISION FILE SHA256 < <(node -e '
  const m = require(process.argv[1]);
  console.log([m.repository, m.revision, m.file, m.sha256].join(" "));
' "$ROOT/data/voiceRouterModel.json")
DIR="${MUSCLOG_DEV_MODEL_DIR:-$HOME/.cache/musclog-dev-model}"
PORT="${PORT:-8090}"

if ! [[ "$PORT" =~ ^[0-9]+$ && "$PORT" -ge 1 && "$PORT" -le 65535 ]]; then
  echo "Invalid PORT: $PORT (expected 1-65535)" >&2
  exit 2
fi

if ! command -v llama-server >/dev/null && ! command -v podman >/dev/null; then
  echo "Neither llama-server nor podman found on PATH" >&2
  exit 1
fi

sha256_of() {
  if command -v sha256sum >/dev/null; then
    sha256sum "$1" | cut -d' ' -f1
  else
    shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

mkdir -p "$DIR"
trap 'rm -f "$DIR/$FILE.part"' EXIT
if [ ! -s "$DIR/$FILE" ]; then
  command -v curl >/dev/null || { echo "curl is required to download $FILE" >&2; exit 1; }
  echo "Downloading $FILE ..."
  curl -fL --retry 3 -o "$DIR/$FILE.part" "https://huggingface.co/$REPO/resolve/$REVISION/$FILE"
  if [ "$(sha256_of "$DIR/$FILE.part")" != "$SHA256" ]; then
    echo "$FILE does not match the pinned SHA-256 in data/voiceRouterModel.json" >&2
    exit 1
  fi
  mv "$DIR/$FILE.part" "$DIR/$FILE"
fi

# The head in data/voiceRouterHead.json was trained on L2-normalized mean-pooled embeddings.
ENCODER_FLAGS=(--embedding --pooling mean -c 512 -b 512 -ub 512)

if command -v llama-server >/dev/null; then
  exec llama-server -m "$DIR/$FILE" "${ENCODER_FLAGS[@]}" --port "$PORT" --host 127.0.0.1
fi

echo "llama-server not on PATH; using podman (ghcr.io/ggml-org/llama.cpp:server)"
exec podman run --rm -p "127.0.0.1:${PORT}:8080" -v "$DIR:/models:ro,z" \
  ghcr.io/ggml-org/llama.cpp:server -m "/models/$FILE" "${ENCODER_FLAGS[@]}" \
  --host 0.0.0.0 --port 8080
