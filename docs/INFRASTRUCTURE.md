# Infrastructure runbook: RevenueCat, OpenRouter, Otari and the model mirror

What is managed as code, how to change it, and what still lives only in a dashboard. Cloudflare (D1, domain, crons, the Worker) is separate: `docs/PREMIUM_WORKER.md`.

## What is managed where

| Area                                                                | Source of truth                                                             | Change with                                  |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------- |
| OpenRouter workspace, API keys (settings, never values), guardrails | `infra/openrouter/main.tf` (OpenTofu, `OpenRouterTeam/openrouter` `~> 0.3`) | `tofu plan` / `tofu apply`, by hand          |
| RevenueCat entitlements, offerings, packages                        | `infra/revenuecat/config/{entitlements,offerings}.json`                     | `scripts/infra.sh plan` / `apply --yes`      |
| RevenueCat products and prices                                      | The stores (`scripts/play.sh` / gplay, `scripts/appstore.sh`)               | Never from here; only exported for reference |
| Key **values**, Worker secrets                                      | `wrangler secret put`, dashboards                                           | Never from here                              |
| Cloudflare                                                          | `infra/premium`                                                             | `scripts/premium-deploy.sh`                  |
| Otari workspace, keys, budgets, providers                           | The otari.ai dashboard (hosted Otari has no admin API for tenants)          | By hand; `scripts/infra.sh report` observes  |
| R2 bucket and `models.musclog.app` for on-device models             | `infra/models` (OpenTofu, Cloudflare provider)                              | `tofu plan` / `tofu apply`, by hand          |
| Objects in that bucket                                              | `constants/localModels.ts`, `constants/speechModels.ts`                     | `scripts/mirror-models-r2.sh`                |

Still dashboard-only (no API or provider support found): RevenueCat paywalls, store credentials, restore behaviour (must stay "Transfer to new App User ID", see `docs/PREMIUM_WORKER.md`), webhooks if ever needed; OpenRouter account-level settings (ZDR, "allow free endpoints that train on request data", auto top-up). The workspace default guardrail is not managed (it is unconfigured; the free tier has its own guardrail instead).

**Otari** (the optional Iron upstream, `docs/PREMIUM_WORKER.md` → The upstream toggle) is dashboard-only: on hosted otari.ai a tenant has no master key, and an API key can read only its OWN budget and usage (`/key/budget`, `/key/usage/summary|series` with the `usage:read` scope). Kept by hand in the dashboard: workspace `musclog-iron` with "Require zero data retention" on, its enabled providers and their models (the unused ones off), one key per environment (`musclog-iron-staging`, later the production one: scopes `inference:run` and `usage:read` only, "Only selected" models, its own monthly budget picked on the key form), auto top-up and recurring top-up off. There are no configurable spend alerts or webhooks (Otari emails owners when the balance is used up); the Worker's daily `otari_budget` step and `report` fill that gap. Check after any dashboard change: `scripts/infra.sh report` with `OTARI_EXPECTED_PROVIDERS` set warns on a provider that should not be serving.

## Setup (once per machine)

Credentials live in `~/keys/musclog-infra.env` (mode 600, backed up with the other keys, never in the repo or the Expo `.env`, which could reach the bundle):

```
OPENROUTER_MANAGEMENT_KEY=...   # a management key; cannot spend credits
REVENUECAT_INFRA_KEY=...        # v2 secret key, NOT the Premium Worker's; config read/write, no customer permissions
REVENUECAT_PROJECT_ID=proj...
TF_ENCRYPTION='key_provider "pbkdf2" "main" { passphrase = "..." }'
OTARI_USAGE_KEY=...             # optional: an Otari key with usage:read (it reads only its own usage)
OTARI_EXPECTED_PROVIDERS=deepinfra,mistral   # optional: report warns on any other provider
```

`scripts/infra-init-passphrase.sh` fills the passphrase with a random one (idempotent, prints nothing). Load before use: `set -a; source ~/keys/musclog-infra.env; set +a`, then `scripts/infra.sh status` must show all four as set. The OpenTofu state (`infra/openrouter/terraform.tfstate`) is local, encrypted and git-ignored; losing the passphrase loses nothing permanent, because the state only mirrors OpenRouter and can be rebuilt with `import` blocks.

## Commands

`scripts/infra.sh <command>`: it never prints a secret, never deletes, and `apply` is a dry run without `--yes`.

| Command    | Does                                                                                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status`   | Which credentials are set (names only).                                                                                                                                                                                         |
| `validate` | Parses the RevenueCat config; `tofu validate` for OpenRouter.                                                                                                                                                                   |
| `plan`     | RevenueCat drift (entitlements, offerings, missing packages), then `tofu plan`.                                                                                                                                                 |
| `apply`    | RevenueCat only: creates and updates by `lookup_key`; a change to a price-like field needs `--allow-pricing`. OpenRouter is `tofu apply` by hand.                                                                               |
| `export`   | Sanitized live snapshots into `infra/snapshots/` (secrets redacted, personal fields dropped). Never edits desired files.                                                                                                        |
| `report`   | JSON summary: OpenRouter credits and per-key usage, keys expiring within 60 days, RevenueCat metrics overview. No customer data.                                                                                                |
|            | Plus Otari (`scripts/infra/otari.js`, last 30 days, `--env` filters on the request tag): cost, requests, errors, unpriced requests, latency, cost by model, provider and feature, errors by status, budget left, with warnings. |

## Routine changes

- **Rename an entitlement or offering, or add one / a package:** edit the JSON in `infra/revenuecat/config/`, `scripts/infra.sh plan`, then `apply` (dry run), then `apply --yes`. An offering becomes current only after its package is attached. Items that exist live but not in the file are reported as `unmanaged` and left alone.
- **Change a key limit, the free-tier guardrail or the workspace:** edit `infra/openrouter/main.tf`, `tofu plan`, read it, `tofu apply`. **Any replace or destroy line means stop**: an `openrouter_api_key` must never be replaced (the value is shown only at creation, and the Worker and the app bundle hold the live ones). `allowed_models` / `allowed_providers` of the free-tier guardrail must equal `constants/gateway.ts`; after changing either, send one free-tier coach message.
- **Bring an existing OpenRouter resource under management:** add an `import { to = …  id = … }` block (key id = its `hash` from `infra/snapshots/openrouter/keys.json`, guardrail = uuid, workspace = slug), `tofu plan -generate-config-out=generated.tf`, review it for secrets, move it into `main.tf`, delete `imports.tf`/`generated.tf`, commit only when the plan says "No changes".
- **Rotate or add a key:** create it in the dashboard (the value is shown once), put it where it belongs (`wrangler secret put`, or the app's EAS variable), then import it. Never revoke the old one before the new one is live.
- **Prices and subscription periods:** change them in the stores, then check `scripts/infra.sh export` shows the synced product. Never add products or prices to the RevenueCat config.

## Drift and recovery

- `scripts/infra.sh plan` reports drift: RevenueCat exits through a JSON `drift` field, OpenTofu through its plan. Decide each time whether the file or the dashboard is right; an export never overwrites the desired files.
- A failed `apply` is safe to run again (create and update are keyed by `lookup_key`).
- Snapshots (`infra/snapshots/`) are records, not desired state. Review the diff of a fresh `export` before committing it.

## Model mirror

The app downloads its on-device models (the LFM2.5 models, the voice router encoder, the Whisper models) from Hugging Face at a pinned revision. When Hugging Face cannot serve a file (no connection to it, or any HTTP error), the app fetches that file from `https://models.musclog.app` instead (`modelFileSources`, `utils/localModels/install.ts`, used by the download loop in `services/localModels/modelDownload.ts`). A storage or no-space failure does not switch sources. A paused download keeps the URL it was on with its resume data and resumes from that source. The mirror is not trusted: every file still has to match the manifest's SHA-256 before it installs.

- **Layout**: an object's key is the Hugging Face path, `<repo>/<revision>/<file>` (`modelMirrorKey`), so a key never changes content and a new revision is a new key. `LOCAL_MODEL_MIRROR_ORIGIN` (`constants/localModels.ts`) is the app's base URL; the bucket is `musclog-models`.
- **Infrastructure**: `infra/models/` (OpenTofu, the same Cloudflare provider pin and encrypted local state as `infra/premium`) owns the R2 bucket and its custom domain. Copy `terraform.tfvars.example` to `terraform.tfvars` (the same account and zone ids as `infra/premium`), then `tofu init`, `tofu plan` and `tofu apply` with `CLOUDFLARE_API_TOKEN` and `TF_ENCRYPTION` (from `~/keys/musclog-infra.env`) set. The token needs only Account › Workers R2 Storage: Edit: R2 creates the custom domain's DNS record itself. The Musclog Iron token in `~/keys/premium.env` has no R2 permission; the account's R2 token is the Pixel Rewind deploy token in `~/.config/pixelrewind-deploy/env` (Cloudflare Pages: Edit and Workers R2 Storage: Edit on the same account), which is what created the bucket on 2026-12-03 and fills it. Load it after the infra keys so its `CLOUDFLARE_API_TOKEN` wins. The bucket has `prevent_destroy`.
- **Filling it**: `scripts/mirror-models-r2.sh` reads every manifest through `scripts/model-mirror/list.mjs`, which imports the app's own manifests and `modelMirrorKey` (Node 24 strips the types; a hook resolves `@/`). For each file it skips what the bucket already holds at the right size (`--force` uploads again), downloads from Hugging Face into `~/.cache/musclog-model-mirror` (resumable), checks the SHA-256, uploads it with a signed S3 `PUT` whose `x-amz-content-sha256` is that hash (R2 refuses bytes that do not match) and `Cache-Control: immutable`, then checks the size. `--dry-run` needs no credentials. Credentials: `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, or a `CLOUDFLARE_API_TOKEN` with R2 write permission, from which the script derives them (access key = the token's id, secret = the SHA-256 of the token). The account id comes from `R2_ACCOUNT_ID`, `CLOUDFLARE_ACCOUNT_ID` or `infra/models/terraform.tfvars`. `HF_TOKEN` is optional. Nothing secret is printed or put on a command line.
- **When to run it**: after any change to a model manifest (new revision, new model, new Whisper size) and before the release that ships it, or a phone that cannot reach Hugging Face has no fallback for the new file. A manifest that is not published yet (`isPublishedModel`) is skipped. Agents run it only with `--dry-run` unless the person asks in that conversation, like any other change to a live account.
- **Not covered**: the import sheet still links the Hugging Face revision page; a file the bucket does not hold fails exactly as before (`http`). Pinned by `utils/localModels/__tests__/install.test.ts`, `services/localModels/__tests__/{modelStore,localSpeechModelStores}.test.ts` and `scripts/__tests__/modelMirror.test.ts` (the listing covers every manifest file, and the script, the Terraform defaults and the app agree on bucket and hostname).

## Monitoring

`scripts/infra.sh report` is the operational summary. Key expiry is the one thing nothing else warns about: `musclog-premium-prod` expires **2027-11-20**, after which the Premium Worker gets 403 (`upstream_403` in the breaker table of `docs/PREMIUM_WORKER.md`). Create its replacement and `wrangler secret put` it before then. Subscription history over time is not available from the API (only the current overview); keep exports or add a webhook if it is ever needed.

## Rules

Never rotate, revoke, delete or recreate a production key. Never create or edit a RevenueCat product or price from this tooling. Never run `apply --yes` or `tofu apply` without reading the plan first. The infra RevenueCat key is not the Premium Worker's, and no management key ever goes into the app bundle.
