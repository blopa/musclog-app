#!/usr/bin/env bash
# Trains the voice command router. See ../README.md.   ./train.sh [--smoke]
set -euo pipefail

HERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
# Downloads, the Python environment and saved embeddings (about 1.9 GB) stay out of the repository.
WORK="${ROUTER_WORK:-${XDG_CACHE_HOME:-$HOME/.cache}/musclog-voice-router}"
OUTTYPE="${ROUTER_OUTTYPE:-q8_0}"
BUILD=b10256 # the llama.cpp build inside llama.rn 0.12.9
REVISION=614241f622f53c4eeff9890bdc4f31cfecc418b3

SMOKE=()
case "${1:-}" in
  "") ;;
  --smoke) SMOKE=(--smoke) ;;
  *)
    printf 'Usage: %s [--smoke]\n' "$0" >&2
    exit 2
    ;;
esac

for BATTERY in /sys/class/power_supply/BAT*; do
  if [[ -r "$BATTERY/capacity" ]]; then
    printf 'Battery: %s%% (%s). Plug in the charger: a draining battery can slow this a lot.\n' \
      "$(cat "$BATTERY/capacity")" "$(cat "$BATTERY/status")"
  fi
done
command -v uv > /dev/null || {
  echo 'This needs uv: https://docs.astral.sh/uv/' >&2
  exit 1
}

matches() { [[ -f "$1" ]] && echo "$2  $1" | sha256sum --check --status; }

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

# unpack ARCHIVE DIRECTORY: leaves DIRECTORY only when the whole archive was extracted.
unpack() {
  local archive="$1" target="$2" staging
  [[ -d "$target" ]] && return 0
  mkdir -p "$(dirname "$target")"
  staging="$(mktemp -d "$WORK/unpack-XXXXXX")"
  tar -xzf "$archive" -C "$staging"
  mv "$staging"/* "$target"
  rmdir "$staging"
}

# 1. Python packages (3.12, because the converter pins numpy 1.26).
VENV="$WORK/venv"
WANTED="$(sha256sum "$HERE/requirements.txt" | cut -d' ' -f1)"
if [[ "$(cat "$VENV/.requirements" 2> /dev/null || true)" != "$WANTED" ]]; then
  echo 'Setting up Python packages'
  uv venv --quiet --clear --python 3.12 "$VENV"
  VIRTUAL_ENV="$VENV" uv pip install --quiet --index-url https://download.pytorch.org/whl/cpu torch==2.11.0
  VIRTUAL_ENV="$VENV" uv pip install --quiet -r "$HERE/requirements.txt"
  echo "$WANTED" > "$VENV/.requirements"
fi

# 2. llama.cpp: the converter's source, and a server to compute embeddings with.
fetch "https://github.com/ggml-org/llama.cpp/archive/refs/tags/$BUILD.tar.gz" \
  "$WORK/downloads/llama.cpp-$BUILD-source.tar.gz" \
  8d303bda13d514ba263be53d247974969d3ef37f2cf5fb5ec6a8970329253244
SOURCE="$WORK/src/llama.cpp-$BUILD"
unpack "$WORK/downloads/llama.cpp-$BUILD-source.tar.gz" "$SOURCE"

SERVER="${LLAMA_SERVER:-}"
if [[ -n "$SERVER" && ! -x "$SERVER" ]]; then
  printf 'LLAMA_SERVER is not an executable: %s\n' "$SERVER" >&2
  exit 1
fi
if [[ -z "$SERVER" ]]; then
  fetch "https://github.com/ggml-org/llama.cpp/releases/download/$BUILD/llama-$BUILD-bin-ubuntu-x64.tar.gz" \
    "$WORK/downloads/llama-$BUILD-bin.tar.gz" \
    aae348ab1d00c6724e299c1ee23645dfd363a6636655429c09b3eff0004a1484
  unpack "$WORK/downloads/llama-$BUILD-bin.tar.gz" "$WORK/llamacpp/llama-$BUILD"
  SERVER="$WORK/llamacpp/llama-$BUILD/llama-server"
fi

# 3. The encoder, from its authors, at a fixed revision.
MODEL="$WORK/model"
while read -r SUM FILE; do
  fetch "https://huggingface.co/intfloat/multilingual-e5-small/resolve/$REVISION/$FILE" "$MODEL/$FILE" "$SUM"
done << 'FILES'
69137736cab8b8903a07fe8afaafdda25aac55415a12a55d1bffa9f581abf959 config.json
1a55775f53449dac10a2bcbc312469fac40b96d53198c407081a831f81c98477 model.safetensors
cfc8146abe2a0488e9e2a0c56de7952f7c11ab059eca145a0a727afce0db2865 sentencepiece.bpe.model
0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39 tokenizer.json
a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b tokenizer_config.json
d05497f1da52c5e09554c0cd874037a083e1dc1b9cfd48034d1c717f1afc07a7 special_tokens_map.json
c6e29747481e8b5dd2b58401966aeac910de39092f90cda9a704b1545f902b04 modules.json
948201d8329907aae938fa62f9ceeed53f5694dacc2b87b9f3b78b37ee986529 sentence_bert_config.json
987f7a67a38fa564c849bb5d277c52ab9088a84368fc0be31a354125aebb12a0 1_Pooling/config.json
FILES

# 4. Convert to GGUF, again only when the converter or its inputs changed.
GGUF="$WORK/gguf/multilingual-e5-small-$OUTTYPE.gguf"
CONVERSION="$(sha256sum "$HERE/convert.py" | cut -d' ' -f1) $BUILD $REVISION"
if [[ ! -f "$GGUF" || "$(cat "$GGUF.from" 2> /dev/null || true)" != "$CONVERSION" ]]; then
  echo "Converting the encoder to $OUTTYPE"
  mkdir -p "$WORK/gguf"
  "$VENV/bin/python" "$HERE/convert.py" "$SOURCE" "$MODEL" --outtype "$OUTTYPE" --outfile "$WORK/gguf/partial.gguf" \
    > "$WORK/convert.log" 2>&1 || {
    tail -30 "$WORK/convert.log" >&2
    exit 1
  }
  mv "$WORK/gguf/partial.gguf" "$GGUF"
  echo "$CONVERSION" > "$GGUF.from"
fi

# 5. Check, embed, train, export, report.
HF_HUB_OFFLINE=1 exec "$VENV/bin/python" "$HERE/router.py" \
  --server "$SERVER" --gguf "$GGUF" --model "$MODEL" --revision "$REVISION" --work "$WORK" "${SMOKE[@]}"
