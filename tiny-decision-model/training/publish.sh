#!/usr/bin/env bash
# Publishes the router's model file to Hugging Face and records where the app downloads it from.
#   ./publish.sh <user>/<repository> [--dry-run]
# Needs a Hugging Face token that can write to your repositories, in HF_TOKEN.
set -euo pipefail

HERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
command -v uv > /dev/null || {
  echo 'This needs uv: https://docs.astral.sh/uv/' >&2
  exit 1
}
exec uv run --quiet --no-project --python 3.12 --with huggingface_hub==2.5.0 python "$HERE/publish.py" "$@"
