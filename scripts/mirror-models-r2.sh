#!/usr/bin/env bash
# Copies every on-device model file the app can download (constants/localModels.ts,
# constants/speechModels.ts) from Hugging Face into the R2 bucket behind models.musclog.app
# (docs/INFRASTRUCTURE.md -> Model mirror). Safe to run again: a file already in the bucket at
# the right size is skipped, and downloads resume from ~/.cache/musclog-model-mirror.
#
#   scripts/mirror-models-r2.sh [--dry-run] [--force]
#
# Credentials (never printed): R2_ACCESS_KEY_ID + R2_SECRET_ACCESS_KEY, or a CLOUDFLARE_API_TOKEN
# with "Workers R2 Storage: Edit" to derive them from. Account id: R2_ACCOUNT_ID,
# CLOUDFLARE_ACCOUNT_ID or infra/models/terraform.tfvars. HF_TOKEN is optional.
set -euo pipefail

DRY_RUN=0
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --force) FORCE=1 ;;
    *)
      echo "usage: $0 [--dry-run] [--force]" >&2
      exit 2
      ;;
  esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TFVARS="$ROOT/infra/models/terraform.tfvars"
R2_BUCKET="${R2_BUCKET:-musclog-models}"
PUBLIC_ORIGIN="${MODEL_MIRROR_ORIGIN:-https://models.musclog.app}"
CACHE="${MODEL_MIRROR_CACHE:-$HOME/.cache/musclog-model-mirror}"
EMPTY_SHA256="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

for tool in node curl sha256sum; do
  command -v "$tool" > /dev/null || { echo "missing tool: $tool" >&2; exit 1; }
done

ACCOUNT_ID="${R2_ACCOUNT_ID:-${CLOUDFLARE_ACCOUNT_ID:-}}"
if [[ -z "$ACCOUNT_ID" && -f "$TFVARS" ]]; then
  ACCOUNT_ID="$(sed -n 's/^[[:space:]]*account_id[[:space:]]*=[[:space:]]*"\([0-9a-f]*\)".*/\1/p' "$TFVARS")"
fi

json_field() { # <dot.path> reads JSON on stdin
  node -e '
    let raw = "";
    process.stdin.on("data", (chunk) => (raw += chunk)).on("end", () => {
      let value = JSON.parse(raw);
      for (const part of process.argv[1].split(".")) value = value?.[part];
      if (typeof value !== "string" || !value) process.exit(1);
      process.stdout.write(value);
    });' "$1"
}

cf_api() { # <path>
  curl -sS --fail -K - "https://api.cloudflare.com/client/v4$1" \
    <<< "header = \"Authorization: Bearer $CLOUDFLARE_API_TOKEN\""
}

derive_r2_keys() {
  local verify
  verify="$(cf_api /user/tokens/verify 2> /dev/null)" ||
    verify="$(cf_api "/accounts/$ACCOUNT_ID/tokens/verify")" || return 1
  R2_ACCESS_KEY_ID="$(json_field result.id <<< "$verify")" || return 1
  R2_SECRET_ACCESS_KEY="$(printf '%s' "$CLOUDFLARE_API_TOKEN" | sha256sum | cut -d' ' -f1)"
}

HAVE_KEYS=0
if [[ -n "$ACCOUNT_ID" ]]; then
  if [[ -n "${R2_ACCESS_KEY_ID:-}" && -n "${R2_SECRET_ACCESS_KEY:-}" ]]; then
    HAVE_KEYS=1
  elif [[ -n "${CLOUDFLARE_API_TOKEN:-}" ]]; then
    derive_r2_keys && HAVE_KEYS=1
  fi
fi

if [[ "$HAVE_KEYS" -eq 0 ]]; then
  message="needs an account id and R2 credentials (R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY or CLOUDFLARE_API_TOKEN)"
  if [[ "$DRY_RUN" -eq 0 ]]; then
    echo "$message" >&2
    exit 1
  fi
  echo "[dry-run] a real run $message; the bucket is not checked"
fi

S3_ENDPOINT="${R2_ENDPOINT:-https://$ACCOUNT_ID.r2.cloudflarestorage.com}/$R2_BUCKET"

s3() { # <key> <curl args...>
  local key="$1"
  shift
  curl -sS --aws-sigv4 "aws:amz:auto:s3" -K - "$@" "$S3_ENDPOINT/$key" \
    <<< "user = \"$R2_ACCESS_KEY_ID:$R2_SECRET_ACCESS_KEY\""
}

remote_size() { # <key> prints the object's size, or nothing when it is missing
  local result code size
  result="$(s3 "$1" --head -o /dev/null -H "x-amz-content-sha256: $EMPTY_SHA256" \
    -w '%{http_code} %header{content-length}')"
  read -r code size <<< "$result"
  case "$code" in
    200) printf '%s' "$size" ;;
    404) ;;
    *)
      echo "HEAD $1 answered HTTP $code" >&2
      return 1
      ;;
  esac
}

fetch_verified() { # <url> <bytes> <sha256> <dest>
  local url="$1" bytes="$2" sha="$3" dest="$4" part="$4.part" have=0
  [[ -f "$dest" ]] && return 0
  mkdir -p "$(dirname "$dest")"
  [[ -f "$part" ]] && have="$(stat -c %s "$part")"
  if [[ "$have" -lt "$bytes" ]]; then
    curl -L --fail --retry 5 --retry-all-errors --progress-bar -C - -o "$part" -K - "$url" \
      <<< "${HF_TOKEN:+header = \"Authorization: Bearer $HF_TOKEN\"}"
  fi
  if [[ "$(sha256sum "$part" | cut -d' ' -f1)" != "$sha" ]]; then
    rm -f "$part"
    echo "checksum mismatch for $url (deleted; run again)" >&2
    return 1
  fi
  mv "$part" "$dest"
}

upload() { # <key> <file> <sha256>
  local code
  code="$(s3 "$1" -T "$2" --progress-bar -o /dev/null -w '%{http_code}' \
    -H "x-amz-content-sha256: $3" \
    -H "Content-Type: application/octet-stream" \
    -H "Cache-Control: public, max-age=31536000, immutable")"
  [[ "$code" == 200 ]] || { echo "PUT $1 answered HTTP $code" >&2; return 1; }
}

LISTING="$(node --no-warnings "$ROOT/scripts/model-mirror/list.mjs")"
uploaded=0
skipped=0

while IFS=$'\t' read -r key url bytes sha; do
  [[ -n "$key" ]] || continue
  size=""
  if [[ "$HAVE_KEYS" -eq 1 ]]; then
    size="$(remote_size "$key")"
  fi

  if [[ "$FORCE" -eq 0 && "$size" == "$bytes" ]]; then
    echo "present  $key"
    skipped=$((skipped + 1))
    continue
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] would mirror $key ($bytes bytes)"
    continue
  fi

  echo "mirror   $key ($bytes bytes)"
  fetch_verified "$url" "$bytes" "$sha" "$CACHE/$key"
  upload "$key" "$CACHE/$key" "$sha"
  [[ "$(remote_size "$key")" == "$bytes" ]] || { echo "size check failed after upload: $key" >&2; exit 1; }
  uploaded=$((uploaded + 1))
done <<< "$LISTING"

echo "uploaded $uploaded, already present $skipped"

if [[ "$DRY_RUN" -eq 0 ]]; then
  first_key="$(cut -f1 <<< "$LISTING" | head -n1)"
  public_code="$(curl -sS -o /dev/null -I -w '%{http_code}' "$PUBLIC_ORIGIN/$first_key" || true)"
  if [[ "$public_code" == 200 ]]; then
    echo "public   $PUBLIC_ORIGIN serves the files"
  else
    echo "warning: $PUBLIC_ORIGIN/$first_key answered HTTP $public_code (is infra/models applied?)" >&2
  fi
fi
