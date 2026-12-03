#!/usr/bin/env bash
# Trains the coach context head. See ../README.md.   ./train.sh [--smoke | --vectors | --replay MODEL.gguf]
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
APP="$(cd "$HERE/../.." && pwd -P)"
WORK="${COACH_WORK:-${XDG_CACHE_HOME:-$HOME/.cache}/musclog-coach-context}"
BUILD=b10256 # the llama.cpp build inside llama.rn 0.12.9

SMOKE=()
SCRIPT=context_head.py
EXTRA=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --smoke) SMOKE=(--smoke) ;;
    --vectors) SCRIPT=build_vectors.py ;;
    --replay)
      SCRIPT=replay.py
      EXTRA=(--chat-model "${2:?--replay needs a chat model .gguf}")
      shift
      ;;
    *)
      if [[ $SCRIPT != replay.py ]]; then
        printf 'Usage: %s [--smoke | --vectors | --replay MODEL.gguf [replay.py options]]\n' "$0" >&2
        exit 2
      fi
      EXTRA+=("$1")
      ;;
  esac
  shift
done

if command -v pmset > /dev/null 2>&1; then
  pmset -g batt | head -2 | tail -1 | sed 's/^/Battery: /'
  printf 'Plug in the charger: a draining battery can slow this a lot.\n'
elif [[ -r /sys/class/power_supply/BAT0/capacity ]]; then
  printf 'Battery: %s%% (%s). Plug in the charger.\n' "$(cat /sys/class/power_supply/BAT0/capacity)" "$(cat /sys/class/power_supply/BAT0/status)"
fi
command -v uv > /dev/null || {
  echo 'This needs uv (macOS: brew install uv; otherwise https://docs.astral.sh/uv/).' >&2
  exit 1
}

sha256() {
  if command -v sha256sum > /dev/null 2>&1; then sha256sum "$@"; else shasum -a 256 "$@"; fi
}
matches() { [[ -f "$1" ]] && echo "$2  $1" | sha256 --check --status 2> /dev/null; }

# fetch URL FILE SHA256: resumes a partial download, keeps nothing that fails the checksum.
fetch() {
  local url="$1" out="$2" sum="$3"
  matches "$out" "$sum" && return 0
  mkdir -p "$(dirname "$out")"
  if ! matches "$out.part" "$sum"; then
    printf 'Downloading %s\n' "${out#"$WORK/"}"
    curl -fL --retry 3 --progress-bar -C - -o "$out.part" "$url" < /dev/null
  fi
  if ! matches "$out.part" "$sum"; then
    rm -f "$out.part"
    printf 'Checksum mismatch for %s. Run again to download it afresh.\n' "$url" >&2
    exit 1
  fi
  mv "$out.part" "$out"
}

unpack() {
  local archive="$1" target="$2" staging
  [[ -d "$target" ]] && return 0
  mkdir -p "$(dirname "$target")"
  staging="$(mktemp -d "$WORK/unpack-XXXXXX")"
  tar -xzf "$archive" -C "$staging"
  mv "$staging"/* "$target"
  rmdir "$staging"
}

# 1. Python packages.
VENV="$WORK/venv"
WANTED="$(sha256 "$HERE/requirements.txt" | cut -d' ' -f1)"
if [[ "$(cat "$VENV/.requirements" 2> /dev/null || true)" != "$WANTED" ]]; then
  echo 'Setting up Python packages'
  mkdir -p "$WORK"
  uv venv --quiet --clear --python 3.12 "$VENV"
  VIRTUAL_ENV="$VENV" uv pip install --quiet -r "$HERE/requirements.txt"
  echo "$WANTED" > "$VENV/.requirements"
fi

# 2. A llama-server of the build llama.rn ships, to compute embeddings with. The checksums are the
#    digests GitHub lists for the release assets.
SERVER="${LLAMA_SERVER:-}"
if [[ -n "$SERVER" && ! -x "$SERVER" ]]; then
  printf 'LLAMA_SERVER is not an executable: %s\n' "$SERVER" >&2
  exit 1
fi
if [[ -z "$SERVER" ]]; then
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64) ASSET=macos-arm64 SUM=e5cf39e8fef6edcdf81da4748095737d5a2cf8dc20c79e073b4d8606fbdfe7fa ;;
    Darwin-x86_64) ASSET=macos-x64 SUM=b90b0e5f2976fc3f20c075fc0bfe1084a7d6c64075f64f154dedfc9470136c79 ;;
    Linux-x86_64) ASSET=ubuntu-x64 SUM=aae348ab1d00c6724e299c1ee23645dfd363a6636655429c09b3eff0004a1484 ;;
    Linux-aarch64) ASSET=ubuntu-arm64 SUM=45dfdcb064af6356f6026b4e03270c50dadbb8eff2cbf545e9edce26485b61e7 ;;
    *)
      echo 'No llama.cpp binary is pinned for this machine: set LLAMA_SERVER.' >&2
      exit 1
      ;;
  esac
  fetch "https://github.com/ggml-org/llama.cpp/releases/download/$BUILD/llama-$BUILD-bin-$ASSET.tar.gz" \
    "$WORK/downloads/llama-$BUILD-$ASSET.tar.gz" "$SUM"
  unpack "$WORK/downloads/llama-$BUILD-$ASSET.tar.gz" "$WORK/llamacpp/llama-$BUILD-$ASSET"
  SERVER="$WORK/llamacpp/llama-$BUILD-$ASSET/llama-server"
fi

# 3. The encoder: exactly the file the app downloads, at its pinned commit.
RECORD="$APP/data/voiceRouterModel.json"
read -r REPOSITORY REVISION FILE ENCODER_SUM < <(
  "$VENV/bin/python" -I -c '
import json, sys
r = json.load(open(sys.argv[1]))
print(r["repository"], r["revision"], r["file"], r["sha256"])' "$RECORD"
)
[[ -n "$REPOSITORY" && ${#REVISION} -eq 40 ]] || {
  echo "$RECORD names no published encoder." >&2
  exit 1
}
GGUF="$WORK/encoder/$FILE"
fetch "https://huggingface.co/$REPOSITORY/resolve/$REVISION/$FILE" "$GGUF" "$ENCODER_SUM"

exec "$VENV/bin/python" -I "$HERE/$SCRIPT" \
  --server "$SERVER" --gguf "$GGUF" --encoder-sha256 "$ENCODER_SUM" --work "$WORK" \
  ${SMOKE[@]+"${SMOKE[@]}"} ${EXTRA[@]+"${EXTRA[@]}"}
