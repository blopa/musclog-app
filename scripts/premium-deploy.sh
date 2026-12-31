#!/usr/bin/env bash
# Deploys the Musclog Iron Worker (docs/PREMIUM_WORKER.md, plan section 5, Path B).
#
#   scripts/premium-deploy.sh <staging|production> [--dry-run]
#
# Needs CLOUDFLARE_API_TOKEN and TF_ENCRYPTION in the environment (never from a file in the
# repo; neither is ever printed; --dry-run needs neither). PREMIUM_STAGING_URL is the staging workers.dev URL for the
# smoke test. NOT YET RUN against a real account (gate G1).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/lib/worker-release-common.sh
source "$ROOT/scripts/lib/worker-release-common.sh"
parse_args "$@"

WORKER_NAME="premium-worker"
WORKER_DIR="$ROOT/services/$WORKER_NAME"
TF_DIR="$ROOT/infra/premium"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

check_preconditions
check_package
setup_terraform
apply_first_stage "Apply stage 1 (D1 database only) for $ENVIRONMENT?" cloudflare_d1_database.db
write_wrangler_config d1_database_id=00000000-0000-0000-0000-000000000000
deploy_code
apply_full_plan
require_secrets OPENROUTER_API_KEY REVENUECAT_V2_SECRET_KEY SESSION_HMAC_KEY
smoke_test /v1/config PREMIUM_STAGING_URL
show_deployments
