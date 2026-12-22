# Infrastructure runbook: RevenueCat, OpenRouter, Otari, the model mirror and website hosting

What is managed as code, how to change it, and what still lives only in a dashboard. Cloudflare (D1, domain, crons, the Worker) is separate: `docs/PREMIUM_WORKER.md`.

## What is managed where

| Area                                                                | Source of truth                                                              | Change with                                           |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------- |
| OpenRouter workspace, API keys (settings, never values), guardrails | `infra/openrouter/main.tf` (OpenTofu, `OpenRouterTeam/openrouter` `~> 0.3`)  | `tofu plan` / `tofu apply`, by hand                   |
| RevenueCat entitlements, offerings, packages                        | `infra/revenuecat/config/{entitlements,offerings}.json`                      | `scripts/infra.sh plan` / `apply --yes`               |
| RevenueCat products and prices                                      | The stores (`scripts/play.sh` / gplay, `scripts/appstore.sh`)                | Never from here; only exported for reference          |
| Key **values**, Worker secrets                                      | `wrangler secret put`, dashboards                                            | Never from here                                       |
| Cloudflare                                                          | `infra/premium`                                                              | `scripts/premium-deploy.sh`                           |
| Otari workspace, keys, budgets, providers                           | The otari.ai dashboard (hosted Otari has no admin API for tenants)           | By hand; `scripts/infra.sh report` observes           |
| R2 bucket and `models.musclog.app` for on-device models             | `infra/models` (OpenTofu, Cloudflare provider)                               | `tofu plan` / `tofu apply`, by hand                   |
| Objects in that bucket                                              | `constants/localModels.ts`, `constants/speechModels.ts`                      | `scripts/mirror-models-r2.sh`                         |
| Website hosting (static export, Cloudflare Pages)                   | `.github/workflows/deploy-website.yml`, `public/_headers`, `public/404.html` | A push to `main`; setup by hand (see Website hosting) |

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

## Website hosting (Cloudflare Pages)

The website and the web app are one static export (`npm run build-android-web`). `.github/workflows/deploy-website.yml` builds it and publishes it to the Cloudflare Pages project `musclog-website` by direct upload (`wrangler pages deploy`, version pinned in the workflow). A push to `main`, a manual run and the daily 00:10 UTC run for scheduled blog posts all start with the `due` job (`scripts/blog-posts-due.js`). Only `main` deploys: the `deploy` job is skipped on any other ref, and it is the only job that sees the Cloudflare secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).

- **Free-plan limits**: 20,000 files per deployment and 25 MiB per file (Workers Static Assets has the same). `scripts/check-pages-deploy.js` runs in the build job and fails the run, naming the file, before anything uploads; it also requires `404.html`, `_headers` and the two `.well-known` files. `wrangler pages deploy` uploads dot-folders such as `.well-known`, skips symlinks and ignores `_headers`, `_redirects`, `_worker.js`, `functions` and `node_modules` at the top level.
- **The shared JavaScript chunk is split.** Metro puts every module that more than one route needs into one `_expo/static/js/web/__common-<hash>.js`: 35.2 MiB in 2026-12, about 6.2 MiB brotli-compressed, loaded by every page. Exporting each tree on its own gave 31.8 MiB for the app tree and 28.2 MiB for the website tree, so about 25 MiB is a core every page shares (the database, services, Sentry, and all ten languages' copy and exercise catalogues, which are `require`d synchronously because the static export renders each page in Node and the browser must hydrate it with the same text). `scripts/split-large-web-chunks.js`, the last step of `build-android-web`, cuts any chunk over 20 MiB into parts of at most 12 MiB at module boundaries (a `__d(...)` registration is independent of the others), checks that the parts add up to the original, lose no module and each parse, and adds a `<script>` and a preload for every extra part after the original tags in every page. Part 1 keeps the original file name. It refuses a chunk that no page loads with a script tag (an on-demand chunk would never fetch its parts). Visitors download the same bytes as before. Making the core smaller (per-language data behind `import()`, a lighter root layout for website pages) is separate work: it changes how every page hydrates. Pinned by `scripts/__tests__/splitLargeWebChunks.test.ts`.
- **Files that belong to the host**: `public/_headers` (types the extensionless `apple-app-site-association` as JSON, caches hashed `/_expo/static/*` files for a year) and `public/404.html` (static, no JavaScript). Pages answers an unknown URL with `404.html` and a 404; without one it treats the site as a single-page app and answers every unknown URL with the home page and a 200. Expo Router's own `+not-found.html` is not used for it: it draws the unbranded "Unmatched Route" screen and throws a hydration error.
- **Setting it up (once; each step changes the live account, so only when the maintainer asks)**:
  1. Create the project: `npx wrangler@4.165.0 pages project create musclog-website --production-branch=main`, logged in with a token that has Account › Cloudflare Pages: Edit.
  2. Create a token with only Account › Cloudflare Pages: Edit (not the Musclog Iron or Pixel Rewind token) and save it and the account id as the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Optionally limit the `cloudflare-pages` environment to `main`.
  3. Run the workflow by hand. It deploys to `https://musclog-website.pages.dev` (or the address the first deployment prints); check the home page, a blog post, `/open`, and that `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association` answer 200 with `application/json` and no redirect.
  4. Move the domain. The zone is already on Cloudflare, so it is a DNS change: remove the records of `musclog.app` (and `www`, if any) that point at GitHub Pages, then add both names as custom domains of the Pages project (dashboard → Workers & Pages → musclog-website → Custom domains). Cloudflare refuses a custom domain on a name that still has a conflicting record. Then turn GitHub Pages off in the repository settings and clear its custom domain.
  5. Roll back by choosing an earlier deployment in the project's Deployments tab, or by re-adding the old DNS records.
- `scripts/stamp-sitemap-lastmod.js` reads `https://musclog.app/sitemap-lastmod.json`, the live site, so until the domain moves the dates keep being compared with the last GitHub Pages build.

## Monitoring

`scripts/infra.sh report` is the operational summary. Key expiry is the one thing nothing else warns about: `musclog-premium-prod` expires **2027-11-20**, after which the Premium Worker gets 403 (`upstream_403` in the breaker table of `docs/PREMIUM_WORKER.md`). Create its replacement and `wrangler secret put` it before then. Subscription history over time is not available from the API (only the current overview); keep exports or add a webhook if it is ever needed.

## Rules

Never rotate, revoke, delete or recreate a production key. Never create or edit a RevenueCat product or price from this tooling. Never run `apply --yes` or `tofu apply` without reading the plan first. The infra RevenueCat key is not the Premium Worker's, and no management key ever goes into the app bundle.
