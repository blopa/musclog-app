#!/usr/bin/env bash
# Deploys the Musclog Cloud Worker (docs/CLOUD_WORKER.md).
#
#   scripts/cloud-deploy.sh <staging|production> [--dry-run]
#
# Needs CLOUDFLARE_API_TOKEN and TF_ENCRYPTION in the environment (never from a file in the
# repo; neither is ever printed; --dry-run needs neither). CLOUD_STAGING_URL is the staging
# workers.dev URL for the smoke test. NOT YET RUN against a real account.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/lib/worker-release-common.sh
source "$ROOT/scripts/lib/worker-release-common.sh"
parse_args "$@"

WORKER_NAME="cloud-worker"
WORKER_DIR="$ROOT/services/$WORKER_NAME"
TF_DIR="$ROOT/infra/cloud"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
if [[ "$ENVIRONMENT" == "production" ]]; then
  IRON_WORKER="musclog-premium"
else
  IRON_WORKER="musclog-premium-staging"
fi

check_preconditions
check_package
setup_terraform
apply_first_stage "Apply stage 1 (D1 database and KV namespace only) for $ENVIRONMENT?" \
  cloudflare_d1_database.db cloudflare_workers_kv_namespace.oauth
write_wrangler_config \
  d1_database_id=00000000-0000-0000-0000-000000000000 \
  oauth_kv_id=00000000000000000000000000000000

# The Iron Worker first: a service binding to a missing Worker makes the deploy fail.
if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] would run: wrangler deployments list --name $IRON_WORKER (must succeed)"
elif ! wrangler deployments list --name "$IRON_WORKER" --config "$GENERATED" > /dev/null; then
  echo "could not list deployments of $IRON_WORKER, which the Cloud Worker binds to" >&2
  echo "deploy the Iron Worker first: scripts/premium-deploy.sh $ENVIRONMENT (docs/PREMIUM_WORKER.md)" >&2
  exit 1
fi

deploy_code
apply_full_plan
require_secrets DOCUMENT_KEY_SECRET IDENTITY_HMAC_KEY GOOGLE_CLIENT_SECRET APPLE_PRIVATE_KEY
smoke_test /v1/status CLOUD_STAGING_URL
show_deployments
