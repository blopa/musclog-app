# shellcheck shell=bash
# Shared by scripts/premium-deploy.sh and scripts/cloud-deploy.sh. Source it, do not run it.
# The caller sets ROOT, WORKER_NAME, WORKER_DIR, TF_DIR and then calls the steps in order.

parse_args() {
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
}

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

# Values are only tested for presence, never printed.
check_preconditions() {
  local tool
  for tool in node npx tofu; do
    command -v "$tool" > /dev/null || { echo "missing tool: $tool" >&2; exit 1; }
  done
  precondition "$([[ -n "${CLOUDFLARE_API_TOKEN:-}" ]] && echo 0 || echo 1)" "CLOUDFLARE_API_TOKEN is not set"
  precondition "$([[ -n "${TF_ENCRYPTION:-}" ]] && echo 0 || echo 1)" "TF_ENCRYPTION is not set"
  precondition "$([[ -f "$TF_DIR/terraform.tfvars" ]] && echo 0 || echo 1)" "create ${TF_DIR#"$ROOT/"}/terraform.tfvars from terraform.tfvars.example"
}

check_package() {
  run npm --prefix "$WORKER_DIR" ci
  run npm --prefix "$WORKER_DIR" test
  run npm --prefix "$WORKER_DIR" run typecheck
}

# One encrypted local state per environment.
setup_terraform() {
  tofu_ init -input=false
  tofu_ workspace select -or-create "$ENVIRONMENT"
  tofu_ fmt -check
  tofu_ validate
}

# Stage 1: only what wrangler needs the ids of before the first deploy.
apply_first_stage() { # <confirm question> <tofu target>...
  local question="$1" plan="$TMP_DIR/stage1.tfplan" target
  local targets=()
  shift
  for target in "$@"; do targets+=("-target=$target"); done
  tofu_ plan -input=false "${targets[@]}" -var "environment=$ENVIRONMENT" -out "$plan"
  tofu_ show "$plan"
  confirm "$question"
  tofu_ apply -input=false "$plan"
}

# The wrangler config with the real ids lives in the git-ignored .wrangler/ directory, so
# `main` and `migrations_dir` are rewritten relative to it.
write_wrangler_config() { # <tofu output name>=<placeholder>...
  GENERATED="$WORKER_DIR/.wrangler/deploy-$ENVIRONMENT.toml"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    local wanted
    for wanted in "$@"; do echo "[dry-run] would read: tofu output -raw ${wanted%%=*}"; done
    echo "[dry-run] would write: $GENERATED"
    return 0
  fi

  local pair output id
  local replacements=()
  for pair in "$@"; do
    output="${pair%%=*}"
    id="$(tofu -chdir="$TF_DIR" output -raw "$output")"
    [[ -n "$id" ]] || { echo "empty $output" >&2; exit 1; }
    replacements+=("${pair#*=}=$id")
  done
  mkdir -p "$WORKER_DIR/.wrangler"
  ENV_NAME="$ENVIRONMENT" SRC="$WORKER_DIR/wrangler.toml" OUT="$GENERATED" node -e '
    const fs = require("fs");
    const e = process.env;
    const replacements = process.argv.slice(1).map((pair) => pair.split("="));
    const prefix = `env.${e.ENV_NAME}`;
    let selected = false;
    const chosen = [];
    const lines = fs.readFileSync(e.SRC, "utf8").split("\n").map((line) => {
      const m = line.match(/^\[\[?([^\]]+)\]/);
      if (m) selected = m[1] === prefix || m[1].startsWith(`${prefix}.`);
      if (selected) {
        for (const [placeholder, id] of replacements) line = line.split(placeholder).join(id);
        chosen.push(line);
      }
      return line
        .replace(/^main = "src\//, "main = \"../src/")
        .split("migrations_dir = \"migrations\"").join("migrations_dir = \"../migrations\"");
    });
    const block = chosen.join("\n");
    if (!block || replacements.some(([placeholder]) => block.includes(placeholder))) {
      console.error(`[${prefix}] is missing or still holds a placeholder id`);
      process.exit(1);
    }
    if (replacements.some(([, id]) => !block.includes(id))) {
      console.error(`[${prefix}] does not use every id from tofu`);
      process.exit(1);
    }
    fs.writeFileSync(e.OUT, lines.join("\n"));
  ' "${replacements[@]}"
}

# Migrations are additive and go before the code.
deploy_code() {
  wrangler d1 migrations apply DB --remote --env "$ENVIRONMENT" --config "$GENERATED"
  wrangler deploy --env "$ENVIRONMENT" --config "$GENERATED"
}

apply_full_plan() {
  local plan="$TMP_DIR/full.tfplan"
  tofu_ plan -input=false -var "environment=$ENVIRONMENT" -out "$plan"
  tofu_ show "$plan"
  confirm "Apply the full plan for $ENVIRONMENT?"
  tofu_ apply -input=false "$plan"
}

# Secrets must exist. Only their names are read.
require_secrets() { # <secret name>...
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] would run: wrangler secret list and require: $*"
    return 0
  fi

  local names name missing=0
  names="$(npx --prefix "$WORKER_DIR" wrangler secret list --env "$ENVIRONMENT" --config "$GENERATED" | node -e '
    let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
      try { console.log(JSON.parse(s).map((x) => x.name).join("\n")); } catch { process.exit(1); }
    });')"
  for name in "$@"; do
    if ! grep -qx "$name" <<< "$names"; then
      missing=1
      echo "missing secret: $name" >&2
      echo "  npx --prefix services/$WORKER_NAME wrangler secret put $name --env $ENVIRONMENT --config $GENERATED" >&2
    fi
  done
  [[ "$missing" -eq 0 ]] || exit 1
}

smoke_test() { # <path> <name of the variable holding the staging URL>
  local base_url host
  if [[ "$ENVIRONMENT" == "production" ]]; then
    host="$(tofu -chdir="$TF_DIR" output -raw custom_hostname 2> /dev/null || echo "<custom_hostname>")"
    base_url="https://$host"
  else
    base_url="${!2:-}"
    if [[ -z "$base_url" && "$DRY_RUN" -eq 0 ]]; then
      echo "set $2 to the staging workers.dev URL for the smoke test" >&2
      exit 1
    fi
    base_url="${base_url:-<$2>}"
  fi
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] would run: curl -fsS $base_url$1 | JSON check"
  else
    curl -fsS "$base_url$1" | node -e '
      let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => { JSON.parse(s); console.log("smoke test: JSON ok"); });'
  fi
}

show_deployments() { wrangler deployments list --env "$ENVIRONMENT" --config "$GENERATED"; }
