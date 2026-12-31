# Musclog Iron Worker runbook

Operating guide for `services/premium-worker/` (the hosted-AI backend). Design: `docs/plans/musclog-premium.md` (revision 3). **Every command below that touches Cloudflare, OpenRouter or RevenueCat is not yet verified against a real account (gate G1).** No account or credential exists yet; the first real run is also the test of this document.

## What it is

A Cloudflare Worker (Free plan, D1 database, two cron triggers) that checks a RevenueCat subscription, keeps a spend ledger and proxies requests to OpenRouter. It is a separate npm package, not part of the app: `tsconfig.json`, ESLint, the Metro `blockList`, the Jest ignore patterns and `.easignore` all list `services/premium-worker`; `infra/` is excluded from `tsconfig.json` and EAS uploads.

It also has one internal entrypoint, `CloudEntitlements` (a named export of `src/index.ts`, logic in `src/cloudEntitlements.ts`), which only Musclog Cloud (`services/cloud-worker`) calls over a service binding; it has no URL. `verifySession(token)` checks an Iron session token and `checkLineage(lineageKey)` asks RevenueCat again. Both answer only the status (`active`, `lapsed` or `unavailable`) and, when active, the lineage key and valid until. They keep working while `HOSTED_AI_ENABLED` is off, and an unreachable RevenueCat is `unavailable`, never `lapsed`.

## Tests and local development

- Tests (offline; OpenRouter and RevenueCat are injected fakes): `npm --prefix services/premium-worker install && npm --prefix services/premium-worker test`.
- Local dev: `cd services/premium-worker`, copy `.dev.vars.example` to `.dev.vars` (git-ignored; dummy secrets), then `npx wrangler dev --env local`. `[env.local]` in `wrangler.toml` points the upstream URLs at local mocks (`127.0.0.1:8788`, `:8789`) and declares the crons so `--test-scheduled` works.

## Environments

| Environment | Worker name               | URL                                             | RevenueCat                                 | Database                     |
| ----------- | ------------------------- | ----------------------------------------------- | ------------------------------------------ | ---------------------------- |
| staging     | `musclog-premium-staging` | workers.dev (previews off)                      | sandbox                                    | `musclog-premium-staging-db` |
| production  | `musclog-premium`         | `ai.musclog.app` (workers.dev and previews off) | production, plus sandbox on a fixed budget | `musclog-premium-db`         |

`api.musclog.app` is the live Barcode API and is never used (a Terraform validation refuses it). The names in `infra/premium/main.tf` (`locals`) must equal `name` and `database_name` in `wrangler.toml`.

## Secrets

Set only with wrangler, never in `wrangler.toml`, Terraform, the repo or CI. Names (`src/env.ts`):

```bash
cd services/premium-worker
npx wrangler secret put OPENROUTER_API_KEY --env <env>
npx wrangler secret put REVENUECAT_V2_SECRET_KEY --env <env>
npx wrangler secret put SESSION_HMAC_KEY --env <env>   # at least 32 random bytes
npx wrangler secret put OTARI_API_KEY --env <env>      # optional: only for the Otari upstream (scopes inference:run, usage:read)
```

Rotating `SESSION_HMAC_KEY` (the Worker accepts the previous key for verification only): put the OLD value into `SESSION_HMAC_KEY_PREVIOUS`, put the NEW value into `SESSION_HMAC_KEY`, wait one hour (token lifetime), then `npx wrangler secret delete SESSION_HMAC_KEY_PREVIOUS --env <env>`.

## First deploy and deploys

`scripts/premium-deploy.sh <staging|production> [--dry-run]` (needs `CLOUDFLARE_API_TOKEN` and `TF_ENCRYPTION` in the environment, `infra/premium/terraform.tfvars` copied from the `.example`, and for staging `PREMIUM_STAGING_URL`). Use `--dry-run` first: it prints every command and needs no credential or variables file (it reports what a real run would stop on). Stages:

1. Package `ci`, tests, typecheck; `tofu init`, workspace per environment (one encrypted local state each), `fmt -check`, `validate`.
2. **D1 first**: plan and apply only `cloudflare_d1_database.db` (you type `yes` after reading the plan). Wrangler needs the D1 id and Terraform creates it.
3. The script writes `services/premium-worker/.wrangler/deploy-<env>.toml` (git-ignored) from `wrangler.toml` with that environment's `database_id`, then `d1 migrations apply` (additive, before the code) and `wrangler deploy`.
4. Full plan and apply: custom domain (production), workers.dev and previews off, the two crons (`*/15 * * * *`, `30 0 * * *`, the strings in `src/app.ts`), optional alerts (`alert_email`).
5. Checks that the three secrets exist (names only), smoke-tests `GET /v1/config`, prints `wrangler deployments list`.

Both Terraform plans are shown before anything is applied. The state is local and encrypted (`TF_ENCRYPTION`, passphrase kept outside the repo). There is no CI apply: `.github/workflows/premium-checks.yml` only runs the Worker's tests and types, `tofu init -backend=false`/`fmt -check`/`validate`, `shellcheck` and both `--dry-run`s, with no secret. The D1 database has `prevent_destroy`.

## Reading the logs

The Worker logs only `LogEvent` fields (route, status, code, severity). `[observability] enabled = true` in `wrangler.toml` keeps them in the Cloudflare dashboard (Workers → the Worker → Logs) for a few days. **Cloudflare's own per-request "invocation log" is off** (`[observability.logs] invocation_logs = false`, since 2026-11-22): its contents are Cloudflare's, the docs do not say whether it records request headers (the bearer token, `Idempotency-Key`) or the caller's IP, and this Worker promises to keep none of them. It takes effect on the next deploy; after it, open one entry in the Logs tab and check only the Worker's own lines are there. Live, from `services/premium-worker` (the directory matters: elsewhere wrangler finds no `[env.production]`): `npx wrangler tail --env production` (or `--env staging`). A refused enroll shows as `/v1/enroll` with its code (`subscription_required`, `entitlement_unavailable`, …). The app reports its own side to Sentry as `premium-<stage>-<failure>` (AGENTS.md, Premium app identity).

## Sentry for the Worker

`src/index.ts` wraps the handler in `Sentry.withSentry(sentryOptions, …)` (`@sentry/cloudflare`, pinned exact; project `werules/musclog-premium-worker`). `SENTRY_DSN` is a plain var in `[env.production.vars]` and `[env.staging.vars]` (a DSN is not a secret); local and test have none, so the SDK sends nothing there. The Worker's content-free rule holds for Sentry too, in `src/sentry.ts`: `scrubEvent` drops the request, user, breadcrumbs, extras and message, blanks every exception message (an upstream failure could echo content) and keeps only the exception type, stack, runtime/trace context and the tags `route`, `status`, `code`, `severity`, `upstream`; breadcrumbs are off, and the Sentry project has IP-address scrubbing and data scrubbing on (the ingest otherwise attaches the caller's IP). **Outgoing calls are never traced**: the SDK's default `Fetch` integration would record a span per RevenueCat request whose URL names the device identifier (`/customers/mlg1_…`) and would add trace headers to the OpenRouter and RevenueCat calls, so `sentryOptions` removes that integration, sets `tracePropagationTargets: []`, and `scrubEvent` drops `spans` and keeps only the ids and outcome of the trace context (its `data` holds URLs and client addresses). Traces: 10% in production, all in staging. The router's catch answers 503 itself, so `src/app.ts` calls `Sentry.captureException` there; cron errors propagate to `withSentry`. Stack traces are of the bundled file until source maps are uploaded (not set up). **The serious log events page too** (`src/logReport.ts`): `sentryLogger` wraps `consoleLogger` and sends every `severity: 'high'` event (breaker opened, `upstream_unexpected_provider`, `upstream_misconfigured`, `identity_conflict`, `config_invalid`, a missing rate limiter) and the `error` events in `REPORTED_ERROR_CODES` (`otari_provider_unverified`, `settle_failed`) as an exception whose TYPE is the event code (the message stays empty), with the allowed tags and one fingerprint per route and code; `hosted_disabled` is the operator's switch and is never sent. A route and code is sent at most once a minute per isolate (the throttle lives at module level because each request builds its own logger), since an open breaker would otherwise send one event per request. Cloudflare's invocation log is off, so without this a console line pages nobody. Pinned by `test/sentry.test.ts` and `test/logReport.test.ts`.

## Configuration and the kill switch

`AI_CONFIG_JSON` (plain text in each `[env.*.vars]`) is validated on cold start; an invalid config serves nothing. The ZDR invariant (`provider.zdr = true`, `data_collection = "deny"`) cannot be relaxed. Change it in `wrangler.toml`, run the tests, then deploy.

**Reasoning effort (per request, 2026-11-23).** The app asks for an effort per kind of job (`utils/aiEffort.ts`) with an optional top-level `reasoning_effort` (`low` | `medium` | `high`; anything else is a 400 naming the field). The Worker never forwards it: the upstream `reasoning.effort` is `effectiveReasoning` (`src/proxy/allowlist.ts`), the client's ask held to the feature's ceiling `features.<feature>.reasoning_max` (absent means `reasoning`, so an unchanged config never lets a client raise its cost; `null` means no reasoning can be asked for); an ask of nothing gets `reasoning`, as before. The feature is still derived from the body, so the coach's JSON replies are `structured` and plain insights are `chat`. Reasoning tokens are billed as output and count inside `max_tokens`, so a higher effort gets more room: `features.<feature>.max_tokens_by_effort` (`{ medium, high }`, an effort with no entry uses `max_tokens`) replaces `max_tokens` for a request that goes upstream with that effort, and the reservation bound follows the value used (`reservationBound` reads `AllowlistedRequest.maxTokens`), so the ledger still holds a worst case. Shipped values: chat 1500 / 3000 / 4500, structured 4000 / 6000 / 9000, vision 2000 / 3500 / 5000 (low / medium / high), `reasoning_max` `high` on all three. They are estimates, not measurements: after a deploy, watch `wrangler tail` and the ledger for truncated answers (`finish_reason: length`) and for the cost per request at `high`, and lower `reasoning_max` to `medium` (one edit per feature) if the spend is not worth it. `GET /v1/config` answers `reasoning_effort: true` (`false` when disabled); an app sends the field only when it is true, so an app released before a Worker deploy never gets a 400 for it, and a Worker deployed before the app changes nothing for anyone until a build that sends it ships (`docs/RESEARCH.md` → Reasoning effort per job).

Kill switch: set `HOSTED_AI_ENABLED = "false"` in the environment's `[vars]` and deploy (anything but `"true"` disables hosted AI with `503 hosted_disabled`). Both environments ship with it `"true"` since the internal-track tests (2026-11-22); set it to `"false"` to switch hosted AI off for everyone. The production app release is what exposes Musclog Iron to people (the released 2.16.7 has no Premium code), so the Worker being on does not.

## The upstream toggle (OpenRouter or Otari)

Iron chat requests go to OpenRouter (the default) or to Otari (Mozilla AI's gateway, `https://eu.api.otari.ai/api/v1`), chosen by the D1 row `meta.upstream` with no deploy. The free tier is not affected (the app calls OpenRouter directly).

```bash
scripts/premium-upstream.sh <staging|production> status
scripts/premium-upstream.sh <staging|production> set <openrouter|otari>        # dry run: prints the SQL
scripts/premium-upstream.sh <staging|production> set <openrouter|otari> --yes  # writes it
```

- The Worker reads the row at most every 30 s per isolate (`src/upstream/select.ts`); the app's `/v1/config` cache settles within 5 minutes (`vision_enabled` follows the active upstream).
- `otari` is honoured only when the environment's `AI_CONFIG_JSON` has an `otari` block and `OTARI_API_KEY` is set; otherwise the Worker serves OpenRouter and logs `upstream_misconfigured` (high). The script refuses `set otari` without the block, and on production without `--consent-ready`: **the Iron consent text and the privacy policy must name Otari (all ten locales, `PREMIUM_CONSENT_VERSION` bumped) before production uses it.** Done in the copy on 2026-11-24 (version 4: consent, privacy policy, terms and `/premium` name both gateways and link their privacy and terms through `constants/aiGatewayLinks.ts`). Before using `--consent-ready`, deploy the Worker consent check and release the app that sends the recorded version in `X-Musclog-Consent-Version`. When Otari is selected, the Worker requires version 4 or newer (a canonical integer) on each authenticated request. It returns `403 consent_required` before forwarding or reserving spend for a device with older or missing consent. On the updated app, people who already enabled Iron can review and accept the new consent from the Iron screen. Version 5 (2026-11-27) adds a paragraph accepting that AI answers can be wrong and are not advice (`ai.disclaimer.consent`); the Worker's minimum stays 4 (`MIN_CONSENT_VERSION`), so no Worker change is needed for it. The header only states which consent wording the sending build showed: a modified client can send any value, and the Worker keeps no consent record, so the header is not proof that a person consented.
- The `otari` block: `{ "providers": ["deepinfra"], "models": { "chat" | "structured" | "vision": { "model": "<provider>:<catalog id>", "prices": { "prompt_per_mtok", "completion_per_mtok", "image_per_image" } } } }`. Every model is a pinned selector whose provider is in `providers`; a pinned selector never falls back. The reservation bound uses these prices.
- Privacy: Otari has no per-request ZDR flag. Zero data retention is the workspace setting "Require zero data retention" (workspace `musclog-iron`), the key's allowed models and the workspace's enabled providers are set in the dashboard, and the Worker refuses to send an unpinned body (`assertOtariPinned`, `src/proxy/upstreamBody.ts`). Each answer's `Otari-Provider` must equal the pinned provider and `Otari-Fallback` must not be `true`, or the breaker opens (`upstream_unexpected_provider`); a missing `Otari-Provider` header logs `otari_provider_unverified`.
- Cost comes from `usage.cost_usd`; there is no generation lookup, so an unknown cost charges the reservation. Requests carry `metadata` `app`, `env` and `feature` (no person or device), which the Otari usage API and `scripts/infra.sh report` filter on.
- Cron: the OpenRouter ZDR recheck runs only while OpenRouter is active. Reconciliation adds Otari's spend for the window (`/key/usage/summary`, the key needs `usage:read`) to OpenRouter's, so a flip mid-window stays balanced; `reconciliation_otari_unavailable` (its `status` tag is Otari's own HTTP status, 502 when it gave no usable answer: a 401 or 403 means the key lacks `usage:read`) and `otari_unpriced_requests` are logged high, and the reconciliation baseline stays at the last complete window for at most two days (an outage as much as unpriced requests), then advances; an OpenRouter key reset always moves it to now. The daily `otari_budget` step logs `otari_budget_low` below $2 left (Otari has no spend alerts of its own).
- The Idempotency-Key binds to the gateway-neutral body, so a retry across a flip is not a mismatch.

## The breaker

`meta.breaker` is `open` or `closed`; `meta.breaker_reason` says why. While open, requests are refused. `meta.daily_full` resets itself the next UTC day (cron); `accepting_new` is recomputed by cron.

| Reason                         | Meaning                                                                        | Check before resetting                                                         |
| ------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `global_spend`                 | ledger spend exceeded `global_share` of net proceeds (test purchases left out) | the ledger rows; refunds; is `finance` still right                             |
| `zdr_unavailable`              | the daily check found no ZDR endpoint at pinned prices                         | OpenRouter model page; change model or prices first                            |
| `zdr_check_failed`             | the ZDR check itself failed                                                    | OpenRouter reachable? Re-run the cron before resetting                         |
| `reconciliation`               | OpenRouter `usage_daily` differs from the ledger                               | unmetered cost: find it, do not just reset                                     |
| `overruns`                     | 3 settlements above their reservation in 24 h                                  | prices in config vs OpenRouter; `meta.overruns`                                |
| `upstream_402`                 | OpenRouter out of credit                                                       | top up first (below)                                                           |
| `upstream_403`                 | key limit reached or key revoked                                               | key limit and key status in OpenRouter                                         |
| `upstream_unexpected_provider` | Otari served from another provider or fell back                                | `wrangler tail`; the workspace providers and key models in the Otari dashboard |

On Otari, 402 means the balance is used up and 403 a budget (`Otari-Error-Code: budget_exceeded`), a model the key may not call, or a provider the workspace refuses; both open the same breaker reasons.

Read: `npx wrangler d1 execute musclog-premium-db --remote --env production --command "SELECT key, value FROM meta"`. Reset only after the cause is understood:

```bash
npx wrangler d1 execute musclog-premium-db --remote --env production --command "UPDATE meta SET value = 'closed' WHERE key = 'breaker'"
```

## OpenRouter funding

Prepaid credits, **auto top-up off**. Every top-up is at least $15 (the fee has a $0.80 minimum) and at most `spend_share` (0.5) times the month's expected net proceeds. The inference key has a `limit` with monthly reset, set by hand to about the monthly top-up. OpenRouter answers 402 when credits end and 403 at the key limit; both open the breaker.

Otari (only while it is the upstream, or about to be): prepaid balance, auto top-up and recurring top-up off. Each top-up adds a 4.5% fee and VAT; `finance.openrouter_fee` (1.055, the schema floor) stays the fee bound for both gateways. Each environment's key has its own budget (`musclog-iron-staging-monthly`, `musclog-iron-monthly`), attached on the key form. Spend, budget and errors: `scripts/infra.sh report` (`docs/INFRASTRUCTURE.md`).

## RevenueCat

The v2 secret key gets only `customer_information:subscriptions:read` and `customer_information:customers:read`. Restore behaviour stays "Transfer to new App User ID" in production and sandbox; any other setting breaks enrollment (the Worker fails closed). "Sandbox testing access" (project settings, General) stays "Anybody": the other two values stop a sandbox purchase from granting access, so the Worker would refuse App Review's.

### Test purchases on production

App Review buys in the store sandbox on the production build, so production accepts `sandbox` subscriptions (TestFlight and Play license testers are sandbox too, at no cost to them). Their budget is `revenuecat.sandbox` in `AI_CONFIG_JSON`, never the revenue RevenueCat reports:

- `period_cap_u` (250000, $0.25) is the whole budget of one renewal, with no early window. A sandbox subscription renews every few minutes (daily on TestFlight), and each renewal is a new period with a new budget.
- `total_cap_u` (1000000, $1) is the ceiling over every sandbox period that ended less than a day ago or is still running, checked in the reservation itself. At the ceiling a test purchase gets `daily_limit`; real subscribers are not affected.
- Those periods carry `periods.sandbox = 1` (migration `0002`). Their `proceeds_u` is a placeholder that satisfies the table CHECK, so any query that sums proceeds or counts subscribers filters `sandbox = 0`. Spend and reconciliation include them: the money is real.
- A real subscription wins over a test one for the same device.

To stop accepting test purchases, remove `"sandbox"` from production `environments` and deploy; App Review can then not buy, so do it only between submissions.

## Production EAS variables and links (checklist; no real value is in the repo)

Set by the maintainer in EAS (`eas env:create`, environment `production`, visibility plain text or sensitive; all are PUBLIC SDK values or URLs, never a secret). The `premium-harness` profile must not inherit the production-only ones in a way that sends it to a production track; it needs the two SDK keys and the base URL only to run G2/G9.

| Variable                             | Value                                                   | Read by                                               | Notes                                                                                                                                                 |
| ------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_REVENUECAT_IOS_KEY`     | RevenueCat public SDK key, Apple app (`appl_...`)       | `services/premium/premiumService.ts`, `revenueCat.ts` | Not the v2 secret key.                                                                                                                                |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | RevenueCat public SDK key, Google app (`goog_...`)      | same                                                  | Not the v2 secret key.                                                                                                                                |
| `EXPO_PUBLIC_HOSTED_AI_BASE_URL`     | `https://ai.musclog.app` (staging: the workers.dev URL) | `services/premium/premiumService.ts`                  | Never `api.musclog.app`.                                                                                                                              |
| `EXPO_PUBLIC_HIDE_PREMIUM_UI`        | `1` hides Premium (kill switch); unset shows it         | `utils/premium/premiumUiFlag.ts`                      | Default on since 2.17.0; `premiumUiFlag.test.ts` forbids it in `eas.json`, `app.json`, `package.json`, so set it as an EAS environment variable only. |
| `EXPO_PUBLIC_PREMIUM_HARNESS`        | `1` only through the `premium-harness` profile          | `utils/premium/harnessGuard.ts`                       | Never in production.                                                                                                                                  |

Worker side (in `wrangler.toml`, then deploy; not EAS): `revenuecat.project_id`, `revenuecat.product_ids` (the **RevenueCat product ids** `prod…`, which is what API v2 puts in a subscription's `product_id`; NOT the store identifiers `musclog_premium_monthly` / `musclog_premium_monthly:monthly`, which match nothing so every enroll fails with `subscription_required`; the validator refuses a non-`prod` id in staging and production), `revenuecat.environments` (`["sandbox"]` staging, `["production","sandbox"]` production with a `revenuecat.sandbox` budget, see Test purchases on production; the G2/G9 matrix still goes through the staging Worker by building the harness with `EXPO_PUBLIC_HOSTED_AI_BASE_URL` set to it, never by a client flag, since the Worker cannot trust one), `HOSTED_AI_ENABLED = "true"` only when intended, and `min_app_version` equal to the first app version that ships Premium.

**Links.** The Terms, Privacy and subscription-management URLs are NOT in `constants/projectLinks.json` (the plan's P7 checklist said they would be): they are constants in `utils/premium/premiumLinks.ts` (`PREMIUM_TERMS_PATH` and `PREMIUM_PRIVACY_PATH` are the website's `/terms` and `/privacy`, opened in the app's language through `websitePageUrl`; `MANAGE_SUBSCRIPTION_URLS` are Apple's and Google's own subscription pages). Nothing to set; on deploy day only check that the two website pages are live and carry the Premium sections.

## First deploy day (top to bottom)

For a maintainer who has the accounts. Each step names the doc section that has the commands; tick them in order and stop at the first failure. Nothing here has run against a real account, so the first run also tests this list. Agents never run the account steps.

1. **Accounts and products (no code).** Cloudflare Free account with `musclog.app` on it, no payment method (see Never). OpenRouter account, prepaid credits (at least $15, auto top-up off), a limited inference key. RevenueCat project with iOS and Android apps, restore behaviour "Transfer to new App User ID", a read-only v2 key (see RevenueCat). Apple: Paid Apps Agreement, Small Business Program, monthly product, Family Sharing off, no offers, sandbox testers. Google: payments profile, billing-enabled build on an internal track first (the harness build), monthly base plan, license testers, RevenueCat service account, RTDN topic. The store text and privacy answers to enter are in `docs/GOOGLE_PLAY.md` and `docs/APP_STORE.md` (Premium sections).
2. **Staging Worker.** Fill `infra/premium/terraform.tfvars`, `scripts/premium-deploy.sh staging --dry-run`, then the real run (First deploy and deploys). Put the three secrets (Secrets). Set `revenuecat.project_id` and `product_ids` to the sandbox values, `HOSTED_AI_ENABLED = "true"` for staging only, redeploy, and check `GET /v1/config`.
3. **Harness build and G2/G9.** Set the SDK keys and staging base URL in EAS, build `premium-harness` for Android (Play internal track) and iOS (TestFlight), run Running G2 and G9 step by step with the recorder, copy each log into plan section 16. Run G11 (crypto timing) on a release build in the same session.
4. **BILLING on a built APK.** On the first billing-enabled Android build: `aapt dump permissions <apk>` must list `com.android.vending.BILLING` (plan section 16, "P7 native-side proposal"). Play cannot create the base plan without it.
5. **iOS manifest on a Mac.** `npm run prebuild:ios`, read the merged privacy manifest for the RevenueCat SDK, compare with `app.json` `ios.privacyManifests`, then undo the prebuild noise: `git ls-files -d android ios | xargs git checkout --` and discard regenerated `ios/` churn (AGENTS.md, prebuild rule). Then `scripts/release-ios.sh check`.
6. **Sandbox purchase tests on the real wording.** On a build without `EXPO_PUBLIC_HIDE_PREMIUM_UI` (a TestFlight and a Play internal build, not production): subscribe, enroll, send a chat and a photo, see usage move, cancel, restore on a second device, reset Premium and restore again, hit the allowance end (exhausted state), and the removed state (Retention section: delete a `devices` row to simulate). Check the consent text names OpenRouter, Otari and ZDR and that a free-tier or own-key user is never silently moved to hosted.
7. **Native-speaker review.** Ask a speaker for each of de, es, fr, it, nl, pl, pt-BR, ru, tr to read `lang/locales/<locale>/premium.json`, `aiOnboarding.json` recovery strings, the website privacy and Terms Premium sections, the Play and App Store Premium paragraph, with attention to "store account", the device wording (devices share one allowance; no number) and the retention wording (7 days, 60 days, identifier kept until removal on request). Machine translation is the current text.
8. **Store entries.** Enter the Data safety and App Privacy answers and review notes drafted in the store docs; subscriptions in both consoles must match the product ids in `AI_CONFIG_JSON`. Never run `play.sh up`, `release-android.sh upload --track production` or `release-ios.sh testflight|submit` unless that conversation asks for it; `plan`, `check`, `validate` and `--dry-run` are fine.
9. **Production Worker.** `scripts/premium-deploy.sh production --dry-run`, then real; production secrets and `revenuecat.environments = ["production"]`; first OpenRouter top-up follows the funding rule and `MAX_SUBSCRIBERS` (`limits.max_subscribers`, 1500) stays; `HOSTED_AI_ENABLED = "true"` is set in the repo and the production Worker is live at `ai.musclog.app` (2026-11-22: `/v1/config` answers `enabled: true`); check the breaker row (The breaker). After a deploy that changes `sentry.ts` or the observability settings, re-check one Sentry trace and one Workers Logs entry for `mlg1_` ids, tokens and IPs.
10. **Release.** Ship the app (Premium shows by default; `EXPO_PUBLIC_HIDE_PREMIUM_UI=1` hides it), publish the listing text with Premium, submit for review with the notes, watch the breaker and ledger for a week, then record the result in plan section 16 (G10, G11). Rollback is in Rollback (kill switch first).

Open (not part of this list): an authenticated delete-device endpoint and a remove-other-device call stay an open design (plan section 16); build it only if the maintainer asks.

## Supporter gate (before the supporter purchases ship)

The supporter purchases (`docs/PREMIUM_APP.md`, `constants/supporter.ts`) use the same project and per-device ids as Iron, and restore behaviour ("Transfer to new App User ID") applies to **new purchases** too. The Worker keeps a phone's enrollment only if the subscription's id stays the same, which G2 has to show. On a harness build with sandbox purchases, with phone A holding Iron and phone B signed in to the same store account:

1. B buys a supporter amount. Check A 6 hours later and after a renewal: Iron still works, no `removed` or `revoked`.
2. Repeat with B tapping Restore on the supporter screen, and with B only opening that screen.
3. Also: a pending payment with the app killed (Play's slow test card), a refund, and a reinstall on each platform.

**Stop and do not release if A loses Iron.** The `supporter` entitlement is separate from `premium` and the Worker's allowlist never names the supporter products.

## Running G2 and G9

The matrix is `spikes/premium-p0/revenuecat/REPORT.md` (steps 1-20); the harness is the client and `scripts/premium-record-g2.js` is the recorder. Nothing here is verified against real accounts yet: the first run is also the test of this section.

**Build the harness.** In EAS set `EXPO_PUBLIC_REVENUECAT_IOS_KEY` and `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (the SDK public keys; `EXPO_PUBLIC_HOSTED_AI_BASE_URL` too only to exercise a staging Worker). Then `eas build --profile premium-harness -p ios|android`. The profile extends `production` and sets `EXPO_PUBLIC_PREMIUM_HARNESS=1`; no other profile may. Upload to TestFlight or a Play **internal testing** track only (Play needs a billing-enabled build there before the base plan can exist). Install through the store with a sandbox tester (App Store Connect sandbox account, or a Play license tester).

**Open the screen.** There is no link in the app. Android: `adb shell am start -a android.intent.action.VIEW -d "com.werules.logger://app/test/premium-harness"`. iOS: type `com.werules.logger://app/test/premium-harness` in Safari on the device. A build without the flag redirects to Home; web shows a stub.

**The screen.** Identity (rc_id with Copy, public key, creation time, storage, and the id RevenueCat is configured with, with a MISMATCH warning); RevenueCat actions: Configure RevenueCat, Fetch offerings, Buy monthly, Restore, syncPurchases, logIn to this id (paste any id: trap 16), getCustomerInfo dump, Reset key; optional Hosted Worker buttons (Challenge, Enroll, Session; status and error code only, the token is redacted); G11 crypto timing; the Log. Opening the screen never creates a key: tap Create key. **Always Configure RevenueCat before Buy, Restore or syncPurchases** (it configures with `appUserID = rc_id`, never anonymously; purchases refuse otherwise). Reset key makes a new rc_id but RevenueCat stays configured under the old one until you restart the app and Configure again (or logIn): this is step 3's "new key-derived id". Every action is one log entry (wall-clock time, duration, raw SDK result incl. `transactionIdentifier`, entitlements, `originalAppUserId`); **Copy log as JSON** and paste it into the matrix next to the recorder output.

**Record each step.** With a v2 key that has only `customer_information:subscriptions:read` and `customer_information:customers:read`, kept in the shell (never in a file or chat):

```bash
export REVENUECAT_V2_SECRET_KEY=...   # read-only key
export REVENUECAT_PROJECT_ID=proj...
node scripts/premium-record-g2.js mlg1_<64 hex>                       # customer, subscriptions, transactions, proceeds present or not, age
node scripts/premium-record-g2.js mlg1_<64 hex> --search <store_subscription_identifier>   # step 4: a past id returns the current owner
node scripts/premium-record-g2.js <pasted id> --any-id --json         # trap 16
```

It only issues GET requests. G9 is the "proceeds present" line per transaction and its age: re-run every minute after the purchase and after each renewal until it flips. Three field names are assumptions (`active_entitlements.items[]`, the search list shape, `effective_expiration_date`): if a real response differs, fix `scripts/premium-record-g2.js` and its fixtures.

**G11.** In the same build tap Run crypto timing (30 runs; 100 for the p95) and copy the log. Only a release build counts (a dev build is 10-100x slower). The screen also reports `BigInt` and `crypto.getRandomValues`. The Android 12+ extraction rules are checked at build time by `utils/premium/__tests__/androidSecureStoreBackup.test.ts`.

**Afterwards:** write the matrix results into plan section 16, delete the sandbox customers' notes you do not need, rotate nothing (the harness holds no secret), and never promote a `premium-harness` build to production. The release scripts enforce it as far as a script can: `release-android.sh upload --track production` refuses `--file`, and `promote … production` (Android) and `submit` (iOS) need `--confirm-not-harness`, because a hand-uploaded harness build may sit on the internal track or TestFlight.

## The app client's contract test

`services/premium-worker/test/appClient.test.ts` imports the app's own pure client (`utils/premium/premiumFlows.ts`, `premiumState.ts`, `hostedClient.ts`, `deviceKeyCrypto.ts`) and runs it against the real handlers in Miniflare, so the signed string, the response shapes and the retry rules cannot drift apart. Those app files must keep relative imports only (the `@/` alias does not exist in the Worker package) and compile under its `noUncheckedIndexedAccess`. Their npm imports (`@noble/curves`, `@noble/hashes`) resolve from the Worker package's own `node_modules`, not the repo root's: CI installs only this package, so `vitest.config.ts` (`resolve.alias`) and `tsconfig.json` (`paths`) point those two at it, and a new npm import in these files needs the same line and a devDependency here at the same exact version. Reproduce CI with a checkout that has no root `node_modules` (a `git worktree` plus a copy of this package's `node_modules`); the repo's own tree hides the problem.

## The app side (P6)

**Several photos per request (2026-11-24).** `image.max_images` is 5 and `limits.body_max_bytes` is 1048576 (the schema's ceiling) in every `AI_CONFIG_JSON`, so one meal estimate can carry up to 5 `image_url` parts in one user message; per-image `max_bytes` (400000) and `max_px` (1568) are unchanged. The body cap is what really bounds the set: 5 base64 photos must fit in 1 MB together, so the app has to shrink each below the per-image limit when it sends several. The reservation bound grows with the count (`images × tokens_max` input tokens, plus `images × image_per_image`): 5 images at `tokens_max` 4096 reserve about 20k extra input tokens, about 2 000 micro-USD at the shipped prompt price, far below `finance.max_cap_u`. `GET /v1/config` now advertises `image.maxImages` and `image.bodyMaxBytes` next to `maxPx`, `maxBytes` and `quality`; an app that finds neither (an older Worker) falls back to 1 image and a 512 KB body, and older apps ignore the new fields. Deploy the Worker before the app release that sends several photos.

**Photos:** hosted vision is on (`vision_enabled` and `image.tokens_max` in `AI_CONFIG_JSON`) with an estimated `tokens_max`; the benchmark that will measure it, and the device checks to do first, are in `docs/PHOTO_BENCHMARK.md`.

The app's provider, errors, image resize and Premium UI: since 2.17.0 they show on every native build unless `EXPO_PUBLIC_HIDE_PREMIUM_UI=1` is set as an EAS variable. See "Provider, errors and UI (P6)" in `docs/PREMIUM_APP.md`. A client request carries `Idempotency-Key` (one per logical request) and the Worker's `x-should-retry: false` answers are retried only by the app's own backoff.

## The legacy AI Gateway (temporary)

The free tier used to run through a Cloudflare AI Gateway (`musclog`, dashboard-made, not in `infra/`) with the Google AI Studio key stored as its BYOK key. Since 2026-11-21 the app calls OpenRouter's free Gemma model directly (`constants/gateway.ts`), but every released build older than that still calls the gateway, so **leave it running**. Retire it once Play's version distribution shows almost no installs on the old builds: revoke the gateway token (the old `EXPO_PUBLIC_MUSCLOG_GATEWAY_AUTH_TOKEN` value), delete the gateway and its Google key, and delete this section and the note at the top of `infra/premium/main.tf`. An old build then fails with its normal "free AI unavailable" error and offers the own-key route.

## Retention and removing a device identifier on request

The Worker has no delete route (routes are challenge, config, enroll, session, usage, chat). What it keeps, and for how long (the nightly cron calls `prune` in `src/ledger.ts`):

| Data                                                        | Kept                                                                                                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request fingerprints and their ledger rows (`reservations`) | 7 days after the request settled, was refunded or expired (`PRUNE_MS`)                                                                                    |
| Usage counts per billing period (`periods`)                 | 60 days after the period ends (`PERIOD_PRUNE_MS`)                                                                                                         |
| Device identifier and public key (`devices`)                | Until removed on request: **no cron deletes it** (a 26th enroll evicts the least recently used device of a subscription, as `revoked`, but keeps its row) |
| Message or photo content                                    | Never stored                                                                                                                                              |

**The privacy page promises "contact Us by email and We remove the identifier".** That is this manual operation (maintainer only, an authenticated Cloudflare call, so never from an agent): the person sends the identifier shown by the app's Premium screen (`rc_id`); then

```bash
cd services/premium-worker
npx wrangler d1 execute musclog-premium-db --remote --env production \
  --command "DELETE FROM devices WHERE rc_id = '<rc_id>'"
```

Reservations and periods carry no `rc_id` (they are keyed by the payment key), so nothing else names the device; they leave on the schedule above. Deleting the row also signs that install out (its next session call answers `unknown_device`, the app shows the removed state and never re-enrolls silently). Answer the email within a month and keep no copy of the identifier afterwards. An authenticated delete-device endpoint stays an open design (plan section 16).

## Rollback

- Code: `cd services/premium-worker && npx wrangler rollback --env <env>`.
- Data: D1 Time Travel keeps 7 days: `npx wrangler d1 time-travel info musclog-premium-db --env production`, then `... restore --timestamp <ISO time>`.
- Anything urgent: the kill switch first.

## Cleanup (end of the experiment)

Export D1 (`npx wrangler d1 export musclog-premium-db --remote --output backup.sql`), remove `prevent_destroy` from `infra/premium/main.tf`, `tofu destroy` in each workspace, delete the Worker, revoke the OpenRouter, Otari, RevenueCat and Cloudflare keys.

## Never

- Workers Paid, or any payment method on the Cloudflare account.
- A secret in Terraform, its state, `wrangler.toml` or the repository.
- `tofu apply` from CI, or an apply without reading the plan.
- `api.musclog.app` for this Worker.
- Relaxing ZDR or `data_collection`.

**Rate limiting.** `wrangler.toml` binds `RATE_LIMITER` (Workers Rate Limiting, `[[env.<env>.ratelimits]]`, 30 per 60 s, namespace ids 1001 production / 1002 staging; one limiter keyed by IP on `/v1/challenge` and by device on `/v1/chat/completions`). `src/limiter.ts` fails closed (503 `hosted_disabled`, severity high log) when the binding is missing in `production` or `staging`; `local` and `test` run without it.

## Implementation rules (moved from AGENTS.md)

- **Musclog Iron Worker** (`services/premium-worker/`, runbook `docs/PREMIUM_WORKER.md`, design `docs/plans/musclog-premium.md`): the hosted-AI Cloudflare Worker (D1 ledger, RevenueCat check, OpenRouter proxy). **A separate package with its own `node_modules`, Vitest and `tsc`, never imported by the app**: `tsconfig.json`, ESLint, the Metro `blockList`, the Jest ignore patterns and `.easignore` all exclude it (and `infra/`), so a new tool config must too. Test with `npm --prefix services/premium-worker test` (offline: tests run in workerd on a Miniflare D1 with injected fake RevenueCat and OpenRouter clients) and `npm --prefix services/premium-worker run typecheck`. Rules that are easy to break: the ledger SQL in `src/ledger.ts` is the P0 spike's, verbatim except the `body_hash` binding, and must stay exactly-once (no `MAX(0, …)` clamps); `AI_CONFIG_JSON` is validated on cold start and its `zdr: true` / `data_collection: "deny"` invariant has no off switch; logs take only `LogEvent` fields (no content, keys, `rc_id`s or IPs; Cloudflare's own invocation log is off, `[observability.logs] invocation_logs = false`); **Sentry never traces outgoing calls** (`src/sentry.ts` removes the SDK's `Fetch` integration, sets `tracePropagationTargets: []` and drops `spans`, because a RevenueCat URL names the `rc_id`); secrets go through `wrangler secret put` only, never `wrangler.toml` or Terraform (`infra/premium/`, Path B: no script or secret resource). **The upstream is OpenRouter or Otari, chosen by the D1 row `meta.upstream` (`scripts/premium-upstream.sh`, a dry run without `--yes`; never `set` without the user asking in that conversation)**: `src/upstream/select.ts` is the one reader (30 s cache; anything but a fully configured `otari` serves OpenRouter), `src/proxy/upstreamBody.ts` builds each gateway's body from the one gateway-neutral `allowlistRequest` output (the OpenRouter body is pinned byte for byte by `test/fixtures/openrouterBodies.json`; nothing of OpenRouter's `provider`/`reasoning` may reach Otari), `assertOtariPinned` refuses an unpinned Otari model, a served `Otari-Provider` other than the pinned one opens the breaker, and the Idempotency-Key hash covers the neutral body. Production may not use Otari until the Iron consent and privacy copy name it (`--consent-ready`): since `PREMIUM_CONSENT_VERSION` 4 (2026-11-24) the consent, the privacy policy, the terms and the `/premium` page name both gateways and link each one's privacy policy and terms from one list, `AI_GATEWAY_LINKS` (`constants/aiGatewayLinks.ts`; the free tier stays OpenRouter only), but consent is asked only when Iron is turned ON, so a person who turned it on under an older version is not asked again: `--consent-ready` also waits for a release carrying version 4 and a re-ask for those people. Never deploy, `tofu plan|apply` or call an authenticated Cloudflare, RevenueCat, OpenRouter or Otari API unless the user asks for it in that conversation; `tofu init|validate` and `scripts/premium-deploy.sh --dry-run` are fine. **CI is `.github/workflows/premium-checks.yml`, checks only** (Worker test and typecheck on the Node `eas.json` pins, `tofu init -backend=false`/`fmt -check`/`validate` on the OpenTofu version `versions.tf` allows, `shellcheck` and both `--dry-run`s with an empty environment). Rules that are easy to break: every action is pinned by a full commit SHA with a version comment (look the SHA up with `git ls-remote --tags`; the repo's other workflows still use tags), `permissions: contents: read` is the only permissions block, and the file never mentions apply, deploy (except as the script's own name, always with `--dry-run`), `secrets.`, Cloudflare, OpenRouter or RevenueCat, so a dry run must keep working with no credential (`premium-deploy.sh` only reports a missing one under `--dry-run`). A Node or OpenTofu bump touches the workflow, `eas.json` or `versions.tf` together. Pinned by `utils/__tests__/premiumChecksWorkflow.test.ts`.
