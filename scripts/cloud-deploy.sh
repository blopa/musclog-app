#!/usr/bin/env bash
# Deploys the Musclog Cloud Worker (docs/CLOUD_WORKER.md).
#
#   scripts/cloud-deploy.sh <staging|production> [--dry-run]
#
# Needs CLOUDFLARE_API_TOKEN and TF_ENCRYPTION in the environment (never from a file in the
# repo; neither is ever printed; --dry-run needs neither). CLOUD_STAGING_URL is the staging
# workers.dev URL for the smoke test. NOT YET RUN against a real account.
set -euo pipefail

ENVIRONMENT="${1:-}"
DRY_RUN=0
[[ "${2:-}" == "--dry-run" ]] && DRY_RUN=1

case "$ENVIRONMENT" in
  staging | production) ;;
  *)
    echo "usage: $0 <staging|production> [--dry-run]" >&2
    exit 2
    ;;
esac
if [[ $# -gt 2 || ( $# -eq 2 && "$DRY_RUN" -eq 0 ) ]]; then
  echo "usage: $0 <staging|production> [--dry-run]" >&2
  exit 2
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORKER_DIR="$ROOT/services/cloud-worker"
TF_DIR="$ROOT/infra/cloud"
GENERATED="$WORKER_DIR/.wrangler/deploy-$ENVIRONMENT.toml"
D1_PLACEHOLDER="00000000-0000-0000-0000-000000000000"
KV_PLACEHOLDER="00000000000000000000000000000000"
REQUIRED_SECRETS=(DOCUMENT_KEY_SECRET IDENTITY_HMAC_KEY GOOGLE_CLIENT_SECRET APPLE_PRIVATE_KEY)
if [[ "$ENVIRONMENT" == "production" ]]; then
  IRON_WORKER="musclog-premium"
else
  IRON_WORKER="musclog-premium-staging"
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

run() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf '[dry-run]'
    printf ' %q' "$@"
    printf '\n'
  else
    "$@"
  fi
}

confirm() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] would ask: $1 (type yes)"
    return 0
  fi
  local answer
  read -r -p "$1 (type yes to continue): " answer
  [[ "$answer" == "yes" ]] || { echo "aborted" >&2; exit 1; }
}

wrangler() { run npx --prefix "$WORKER_DIR" wrangler "$@"; }
tofu_() { run tofu -chdir="$TF_DIR" "$@"; }

# 0. Preconditions (values are only tested for presence, never printed).
for tool in node npx tofu; do
  command -v "$tool" > /dev/null || { echo "missing tool: $tool" >&2; exit 1; }
done
# A dry run only reports a missing credential or variables file (it needs none, which is what
# lets CI run it with an empty environment); a real run stops.
precondition() { # <ok: 0|1> <message>
  [[ "$1" -eq 0 ]] && return 0
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] a real run would stop: $2"
  else
    echo "$2" >&2
    exit 1
  fi
}
precondition "$([[ -n "${CLOUDFLARE_API_TOKEN:-}" ]] && echo 0 || echo 1)" "CLOUDFLARE_API_TOKEN is not set"
precondition "$([[ -n "${TF_ENCRYPTION:-}" ]] && echo 0 || echo 1)" "TF_ENCRYPTION is not set"
precondition "$([[ -f "$TF_DIR/terraform.tfvars" ]] && echo 0 || echo 1)" "create infra/cloud/terraform.tfvars from terraform.tfvars.example"

# 1. Package checks.
run npm --prefix "$WORKER_DIR" ci
run npm --prefix "$WORKER_DIR" test
run npm --prefix "$WORKER_DIR" run typecheck

# 2. Terraform setup: one encrypted local state per environment.
tofu_ init -input=false
tofu_ workspace select -or-create "$ENVIRONMENT"
tofu_ fmt -check
tofu_ validate

# 3. Stage 1: D1 and KV only (wrangler needs their ids before the first deploy).
PLAN1="$TMP_DIR/stage1.tfplan"
tofu_ plan -input=false -target=cloudflare_d1_database.db -target=cloudflare_workers_kv_namespace.oauth -var "environment=$ENVIRONMENT" -out "$PLAN1"
tofu_ show "$PLAN1"
confirm "Apply stage 1 (D1 database and KV namespace only) for $ENVIRONMENT?"
tofu_ apply -input=false "$PLAN1"

# 4. Generated wrangler config with the real ids. It lives in the git-ignored .wrangler/
#    directory, so `main` and `migrations_dir` are rewritten relative to it.
if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] would read: tofu output -raw d1_database_id"
  echo "[dry-run] would read: tofu output -raw oauth_kv_id"
  echo "[dry-run] would write: $GENERATED"
else
  D1_ID="$(tofu -chdir="$TF_DIR" output -raw d1_database_id)"
  [[ -n "$D1_ID" ]] || { echo "empty d1_database_id" >&2; exit 1; }
  KV_ID="$(tofu -chdir="$TF_DIR" output -raw oauth_kv_id)"
  [[ -n "$KV_ID" ]] || { echo "empty oauth_kv_id" >&2; exit 1; }
  mkdir -p "$WORKER_DIR/.wrangler"
  ENV_NAME="$ENVIRONMENT" D1_ID="$D1_ID" KV_ID="$KV_ID" \
    D1_PLACEHOLDER="$D1_PLACEHOLDER" KV_PLACEHOLDER="$KV_PLACEHOLDER" \
    SRC="$WORKER_DIR/wrangler.toml" OUT="$GENERATED" node -e '
      const fs = require("fs");
      const e = process.env;
      const prefix = `env.${e.ENV_NAME}`;
      let selected = false;
      const chosen = [];
      const lines = fs.readFileSync(e.SRC, "utf8").split("\n").map((line) => {
        const m = line.match(/^\[\[?([^\]]+)\]/);
        if (m) selected = m[1] === prefix || m[1].startsWith(`${prefix}.`);
        if (selected) {
          line = line.split(e.D1_PLACEHOLDER).join(e.D1_ID).split(e.KV_PLACEHOLDER).join(e.KV_ID);
          chosen.push(line);
        }
        return line
          .replace(/^main = "src\//, "main = \"../src/")
          .split("migrations_dir = \"migrations\"").join("migrations_dir = \"../migrations\"");
      });
      const block = chosen.join("\n");
      if (!block || block.includes(e.D1_PLACEHOLDER) || block.includes(e.KV_PLACEHOLDER)) {
        console.error(`[${prefix}] is missing or still holds a placeholder id`);
        process.exit(1);
      }
      if (!block.includes(e.D1_ID) || !block.includes(e.KV_ID)) {
        console.error(`[${prefix}] does not use both the D1 and the KV id`);
        process.exit(1);
      }
      fs.writeFileSync(e.OUT, lines.join("\n"));
    '
fi

# 5. The Iron Worker first: a service binding to a missing Worker makes the deploy fail.
if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] would run: wrangler deployments list --name $IRON_WORKER (must succeed)"
elif ! wrangler deployments list --name "$IRON_WORKER" --config "$GENERATED" > /dev/null; then
  echo "could not list deployments of $IRON_WORKER, which the Cloud Worker binds to" >&2
  echo "deploy the Iron Worker first: scripts/premium-deploy.sh $ENVIRONMENT (docs/PREMIUM_WORKER.md)" >&2
  exit 1
fi

# 6. Migrations (additive, before the code).
wrangler d1 migrations apply DB --remote --env "$ENVIRONMENT" --config "$GENERATED"

# 7. Code.
wrangler deploy --env "$ENVIRONMENT" --config "$GENERATED"

# 8. Full plan: custom domain (production), workers.dev/previews, cron (production), alerts.
PLAN2="$TMP_DIR/full.tfplan"
tofu_ plan -input=false -var "environment=$ENVIRONMENT" -out "$PLAN2"
tofu_ show "$PLAN2"
confirm "Apply the full plan for $ENVIRONMENT?"
tofu_ apply -input=false "$PLAN2"

# 9. Secrets must exist (names only; values are never read or printed).
if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] would run: wrangler secret list and require: ${REQUIRED_SECRETS[*]}"
else
  SECRET_NAMES="$(npx --prefix "$WORKER_DIR" wrangler secret list --env "$ENVIRONMENT" --config "$GENERATED" | node -e '
    let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
      try { console.log(JSON.parse(s).map((x) => x.name).join("\n")); } catch { process.exit(1); }
    });')"
  missing=0
  for name in "${REQUIRED_SECRETS[@]}"; do
    if ! grep -qx "$name" <<< "$SECRET_NAMES"; then
      missing=1
      echo "missing secret: $name" >&2
      echo "  npx --prefix services/cloud-worker wrangler secret put $name --env $ENVIRONMENT --config $GENERATED" >&2
    fi
  done
  [[ "$missing" -eq 0 ]] || exit 1
fi

# 10. Smoke test.
if [[ "$ENVIRONMENT" == "production" ]]; then
  HOST="$(tofu -chdir="$TF_DIR" output -raw custom_hostname 2> /dev/null || echo "<custom_hostname>")"
  BASE_URL="https://$HOST"
else
  BASE_URL="${CLOUD_STAGING_URL:-}"
  if [[ -z "$BASE_URL" && "$DRY_RUN" -eq 0 ]]; then
    echo "set CLOUD_STAGING_URL to the staging workers.dev URL for the smoke test" >&2
    exit 1
  fi
  BASE_URL="${BASE_URL:-<CLOUD_STAGING_URL>}"
fi
if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] would run: curl -fsS $BASE_URL/v1/status | JSON check"
else
  curl -fsS "$BASE_URL/v1/status" | node -e '
    let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => { JSON.parse(s); console.log("smoke test: JSON ok"); });'
fi

# 11. Deployed version.
wrangler deployments list --env "$ENVIRONMENT" --config "$GENERATED"
