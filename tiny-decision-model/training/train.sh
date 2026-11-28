#!/usr/bin/env bash
# Trains the voice command router. See ../README.md.   ./train.sh [--smoke] [--full | --benchmark]
set -euo pipefail

HERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
# Downloads, the Python environment and saved embeddings (about 1.9 GB) stay out of the repository.
WORK="${ROUTER_WORK:-${XDG_CACHE_HOME:-$HOME/.cache}/musclog-voice-router}"
OUTTYPE="${ROUTER_OUTTYPE:-q8_0}"
BUILD=b10256 # the llama.cpp build inside llama.rn 0.12.9
REVISION=614241f622f53c4eeff9890bdc4f31cfecc418b3

usage() {
  printf 'Usage: %s [--smoke] [--full | --benchmark]\n' "$0" >&2
  exit 2
}

SMOKE=()
TRIM=1 # the app downloads the trimmed encoder; --full trains on the whole one instead
BENCHMARK=0
for ARGUMENT in "$@"; do
  case "$ARGUMENT" in
    --smoke) SMOKE=(--smoke) ;;
    --full) TRIM=0 ;;
    --benchmark) BENCHMARK=1 ;;
    *) usage ;;
  esac
done
# The benchmark compares the two files, so it always needs the trimmed one.
((TRIM || !BENCHMARK)) || usage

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

# 5. Unless --full, keep only the word pieces of the app's languages (trim.py says why that changes nothing else).
FULL="$GGUF"
VOCABULARY_ARGS=()
if ((TRIM)); then
  # OpenSubtitles word frequencies (FrequencyWords, CC BY-SA 4.0), only read to choose the pieces.
  WORDS="$WORK/downloads/words"
  while read -r SUM LANGUAGE; do
    fetch "https://raw.githubusercontent.com/hermitdave/FrequencyWords/525f9b560de45753a5ea01069454e72e9aa541c6/content/2018/$LANGUAGE/${LANGUAGE}_50k.txt" \
      "$WORDS/${LANGUAGE}_50k.txt" "$SUM"
  done << 'LISTS'
d9e50546fd7e8b6fe6542a2b33c51d1331092b2a3916ec09f80d97856068705b de
5351ff405b1126ef555791dd4d9798a48e3e9a501a9fc481a9da957752cfb458 en
dcff3ad4316192f4dc4ff7d26e637c6ff314ef1ca0f3f720c5649018a71056c0 es
f81f7c570b6433764da99aa30f4dfb08d81c5926301377b709af23a13b1f9596 fr
bb96cdcb56d28342c1e909db6b2525448b7767136b7e86a2ccc649a1be66fc19 it
099bd0c27b514d54284360ad9ce2b4ef7b6903b22e848b67ab10f6aa2adb4baa nl
50bf8d30d1ed4f5cedceb3e40e74d793ec6bec0f16d9f3dd0a2c9e313402e10f pl
a61d6f2ede97c5daad5fb3907b72a228f0aff12668be6d24da590d20804fa611 pt_br
6095f507cc167488ec66ada5a85ac50433503a08ad24a07c6eabdf54352c4e7f ru
480192844e7fdfe9591bbf0b9cfbb96ed5751cfbba7024fd45d8cb7508e07d5c tr
LISTS

  # The committed choice is reused, so retraining does not give phones a new file to download.
  # A smoke run or a benchmark never writes into the repository.
  VOCABULARY="$HERE/vocabulary.tsv"
  if [[ (${#SMOKE[@]} -gt 0 || $BENCHMARK -eq 1) && (! -f "$VOCABULARY" || -n "${ROUTER_CHOOSE_VOCABULARY:-}") ]]; then
    VOCABULARY="$WORK/smoke/vocabulary.tsv"
    mkdir -p "$WORK/smoke"
  fi
  if [[ ! -f "$VOCABULARY" || -n "${ROUTER_CHOOSE_VOCABULARY:-}" ]]; then
    echo 'Choosing the word pieces to keep'
    "$VENV/bin/python" "$HERE/trim.py" choose --tokenizer "$MODEL/tokenizer.json" --words "$WORDS" \
      --per-language "${ROUTER_TRIM_WORDS:-20000}" --out "$VOCABULARY.partial"
    mv "$VOCABULARY.partial" "$VOCABULARY"
  fi

  # Another vocabulary than the repository's gets its own file, so publish.sh still finds the trained one.
  NAME=trimmed
  [[ "$VOCABULARY" == "$HERE/vocabulary.tsv" ]] || NAME=trimmed-candidate
  TRIMMED="$WORK/gguf/multilingual-e5-small-$OUTTYPE-$NAME.gguf"
  TRIMMING="$CONVERSION $(sha256sum "$HERE/trim.py" "$VOCABULARY" | cut -d' ' -f1 | tr '\n' ' ')"
  if [[ ! -f "$TRIMMED" || "$(cat "$TRIMMED.from" 2> /dev/null || true)" != "$TRIMMING" ]]; then
    "$VENV/bin/python" "$HERE/trim.py" write "$SOURCE" --gguf "$GGUF" --tokenizer "$MODEL/tokenizer.json" \
      --vocabulary "$VOCABULARY" --out "$TRIMMED"
    echo "$TRIMMING" > "$TRIMMED.from"
  fi
  GGUF="$TRIMMED"
  VOCABULARY_ARGS=(--vocabulary "$VOCABULARY")
fi

# 6. With --benchmark, compare the full and the trimmed file and write only results/BENCHMARK.md.
if ((BENCHMARK)); then
  HF_HUB_OFFLINE=1 exec "$VENV/bin/python" "$HERE/benchmark.py" \
    --server "$SERVER" --full "$FULL" --trimmed "$GGUF" --model "$MODEL" --work "$WORK" \
    "${VOCABULARY_ARGS[@]}" "${SMOKE[@]}"
fi

# Otherwise check, embed, train, export, report.
HF_HUB_OFFLINE=1 exec "$VENV/bin/python" "$HERE/router.py" \
  --server "$SERVER" --gguf "$GGUF" --model "$MODEL" --revision "$REVISION" --work "$WORK" \
  "${VOCABULARY_ARGS[@]}" "${SMOKE[@]}"
