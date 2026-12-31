# Musclog Cloud Worker runbook

Operating guide for `services/cloud-worker/` (Musclog Cloud). Decisions, status and launch checklist: `docs/CLOUD_PLAN.md`. **Nothing here has run against a real account, and nothing is deployed.** Every step that touches Cloudflare, Google or Apple is for the maintainer; an agent runs one only when the user asks in that conversation.

## What it is

A Cloudflare Worker with its own D1 database that syncs a person's Musclog data and serves it to assistants over MCP. It is a separate npm package, never imported by the app, and it is excluded from the app's tool configs and EAS uploads. Its data is kept apart from the Iron Worker's billing ledger.

## Before the first deploy

1. In `services/cloud-worker/wrangler.toml` set `PUBLIC_ORIGIN` of `[env.staging]` to the staging workers.dev URL (it holds a placeholder), and the public sign-in ids below in the environment you deploy. A provider whose id is empty is left off the sign-in page. The D1 and KV placeholders stay: the script fills them in.
2. Deploy the Iron Worker first, in the same environment, with its `CloudEntitlements` entrypoint (`docs/PREMIUM_WORKER.md`). The script checks that the Iron Worker has deployments; it cannot check that the deployed version has the entrypoint.

## Tests and local development

- Tests (offline, local D1): `npm --prefix services/cloud-worker ci && npm --prefix services/cloud-worker test`, and `npm --prefix services/cloud-worker run typecheck`.
- Local dev: `npm --prefix services/cloud-worker run migrations:local`, then `npm --prefix services/cloud-worker run dev`. `[env.local]` in `wrangler.toml` holds made-up values only.
- The app's screens need no Worker: on the web, in a development or screenshot build, localStorage `musclog_cloud_simulation` set to `off`, `on`, `lapsed`, `paused`, `phoneLimit` or `otherSignIn` answers with a made-up account.

## Environments

| Environment | Worker name             | URL                                                | Database                   | KV namespace title            |
| ----------- | ----------------------- | -------------------------------------------------- | -------------------------- | ----------------------------- |
| staging     | `musclog-cloud-staging` | workers.dev (previews off)                         | `musclog-cloud-staging-db` | `musclog-cloud-staging-oauth` |
| production  | `musclog-cloud`         | `cloud.musclog.app` (workers.dev and previews off) | `musclog-cloud-db`         | `musclog-cloud-oauth`         |

Both bind the KV namespace as `OAUTH_KV` (the OAuth library's storage). `api.musclog.app` (the Barcode API) and `ai.musclog.app` (the Iron Worker) are refused by a Terraform validation. The names in `infra/cloud/main.tf` (`locals`) must equal `name` and `database_name` in `wrangler.toml`.

**The data is stored in the EU.** `infra/cloud/main.tf` creates both D1 and KV with `jurisdiction = "eu"`, and the privacy policy says so. Cloudflare sets it only when they are created, so never create either by hand and never let a plan replace one. The first staging apply also has to show that the plan in use accepts it: if Cloudflare refuses, stop and change the privacy policy before anything else. The Worker itself may answer from any country.

## Secrets

Set only with wrangler, never in `wrangler.toml`, Terraform, the repo or CI. Use a different value in each environment.

| Name                   | Where the value comes from                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `DOCUMENT_KEY_SECRET`  | `openssl rand -base64 32`                                                                        |
| `IDENTITY_HMAC_KEY`    | `openssl rand -base64 32`                                                                        |
| `GOOGLE_CLIENT_SECRET` | Google Cloud console, APIs & Services, Credentials: the OAuth client of type "Web application"   |
| `APPLE_PRIVATE_KEY`    | Apple Developer, Certificates, Identifiers & Profiles, Keys: a key with Sign in with Apple (.p8) |
| `REVIEW_ACCESS_CODE`   | Optional, see "Access for reviewers": `openssl rand -base64 24`                                  |

```bash
cd services/cloud-worker
openssl rand -base64 32 | npx wrangler secret put DOCUMENT_KEY_SECRET --env <env> --config .wrangler/deploy-<env>.toml
openssl rand -base64 32 | npx wrangler secret put IDENTITY_HMAC_KEY --env <env> --config .wrangler/deploy-<env>.toml
npx wrangler secret put GOOGLE_CLIENT_SECRET --env <env> --config .wrangler/deploy-<env>.toml
npx wrangler secret put APPLE_PRIVATE_KEY --env <env> --config .wrangler/deploy-<env>.toml < /path/to/AuthKey.p8
```

- Keep a copy of `DOCUMENT_KEY_SECRET` in a password manager. Stored documents are encrypted with keys derived from it, there is no second key to fall back to, and a new value makes every stored document unreadable.
- Do not change `IDENTITY_HMAC_KEY` once people have signed in: it hashes the provider ids, so a new value no longer matches the stored ones.
- Apple lets the `.p8` file be downloaded once. Keep it outside the repository.

Sign-in also needs ids that are not secrets. They go in `[env.<env>.vars]` of `wrangler.toml`: `GOOGLE_CLIENT_ID`, `APPLE_SERVICES_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`. Register these redirect URLs in the same consoles: `<PUBLIC_ORIGIN>/sign-in/callback/google` and `<PUBLIC_ORIGIN>/sign-in/callback/apple`.

`MAX_ACCOUNTS` and `MAX_ROWS_PER_DAY` are the launch caps: a full service answers `cloud_full` before anything is uploaded, and a spent day answers uploads with `paused` while pulls keep working.

## Assistants (MCP)

- An assistant connects to `<PUBLIC_ORIGIN>/mcp`. That URL is also the OAuth resource, so it must be typed exactly like that. `src/assistants/oauthGateway.ts` is the only file that knows the OAuth library: it serves `/oauth/token`, `/oauth/register` and `/.well-known/oauth-*`, and checks every `/mcp` call.
- **Who may connect** is `src/assistants/knownAssistants.ts`: the exact callback addresses of Claude and ChatGPT that people are sent back to (not merely their sites), never by the name an assistant gives itself, plus programs on the person's own computer (loopback), which are named with "(localhost)" and get a warning on the consent page. Anything else gets a page, not a redirect. A new assistant is one line there and a test.
- **What it may use** is chosen on the consent page, unticked at first: food, body weight, workouts. A call may do what both the token and the `assistants` row allow, so disconnecting (which deletes the row) works at once, even when the token store cannot be reached.
- Access tokens last 24 hours, and a connection ends after 90 days without use. `OAUTH_KV` holds only the library's own records: the account's random id, the scopes and hashed tokens.
- Phones look for new entries every 20 seconds while the app is open and an assistant was used in the last 14 days (`assistant_connected` in the sync reply).
- Writes by assistants count towards the account and have 5,000 rows a day more than phones do (`src/allowance.ts`), so a busy day stops uploads before it stops "I had two eggs".
- Try it locally with `npm --prefix services/cloud-worker run dev` and `npx @modelcontextprotocol/inspector` on `http://localhost:8787/mcp`.

## Access for reviewers

Stores and assistant directories ask for a login that needs no Google or Apple account. While the secret `REVIEW_ACCESS_CODE` (16 characters or more) is set, the sign-in page has a quiet "Reviewer access" button that asks for that code. Every reviewer gets the same account, so it must hold made-up data only.

1. Set the secret: `openssl rand -base64 24 | npx wrangler secret put REVIEW_ACCESS_CODE --env <env> --config .wrangler/deploy-<env>.toml` and keep a copy for the review notes.
2. On a phone with demo data and Musclog Iron, turn Musclog Cloud on and sign in with "Reviewer access". An assistant can only connect to an account that exists, and it stops when that Iron subscription ends.
3. Afterwards `npx wrangler secret delete REVIEW_ACCESS_CODE ...` removes the button and stops new sign-ins with it. The demo account stays until its phone deletes it.

A shorter code stops the Worker from starting: it answers every request with an error until the secret is fixed.

## First deploy and deploys

`scripts/cloud-deploy.sh <staging|production> [--dry-run]` (the stages it shares with the Iron script are in `scripts/lib/worker-release-common.sh`). Use `--dry-run` first: it prints the commands and needs no credential or variables file (it reports what a real run would stop on).

First time, top to bottom (maintainer):

1. Create the Google and Apple sign-in clients.
2. Do everything in "Before the first deploy".
3. Copy `infra/cloud/terraform.tfvars.example` to `terraform.tfvars` and fill in the account id and zone id.
4. Export `CLOUDFLARE_API_TOKEN` and `TF_ENCRYPTION` (the passphrase is kept outside the repository; losing it loses the state). For staging also export `CLOUD_STAGING_URL`, the staging workers.dev URL.
5. `scripts/cloud-deploy.sh staging --dry-run`, then without `--dry-run`. On the first run the secret check fails after the deploy and prints the commands: set the secrets and run the script again.
6. Repeat for `production`.

What the script does:

1. Package `ci`, tests, typecheck; `tofu init`, one workspace per environment (one encrypted local state each), `fmt -check`, `validate`.
2. **D1 and KV first**: plans and applies only those two (you type `yes` after reading the plan).
3. Writes `services/cloud-worker/.wrangler/deploy-<env>.toml` (git-ignored) with both ids, and stops if that environment still holds a placeholder.
4. Stops unless the Iron Worker (`musclog-premium` or `musclog-premium-staging`) has deployments.
5. `d1 migrations apply` (additive, before the code), then `wrangler deploy`.
6. Full plan and apply: custom domain (production), workers.dev and previews off, the cron (production), optional alerts (`alert_email`).
7. Checks that the four secrets exist (names only), smoke-tests `GET /v1/status`, prints `wrangler deployments list`.

The D1 database and the KV namespace have `prevent_destroy`. There is no CI apply: `.github/workflows/cloud-checks.yml` runs the Worker's tests and types, `tofu init -backend=false`/`fmt -check`/`validate`, `shellcheck` and both dry runs, with no secret.

## Logs

Live, from `services/cloud-worker`: `npx wrangler tail --env <env> --config .wrangler/deploy-<env>.toml`. This Worker holds personal data: a log line carries no content, token, identity or IP address.

## Cron

One trigger, production only: `15 3 * * *` (UTC), set by `infra/cloud/main.tf`. Cloudflare allows 5 cron triggers per account on the plan in use and the Iron Worker's two environments take 4, so staging gets none. Each run (`src/maintenance.ts`) removes expired sign-in tickets, forgets assistants that were not used for 90 days, asks the Iron Worker about subscriptions that should have ended, and deletes accounts whose subscription ended more than 30 days ago (it asks once more before deleting). It handles a few accounts per run, and what is left waits for the next one. An account that fails is logged as `maintenance` and does not stop the others.

## Removing a person's data on request

The person does it in the app: Settings, Musclog Cloud, Delete my cloud data (`DELETE /v1/account`). Without the app they do it on `<PUBLIC_ORIGIN>/delete-account`: they sign in with the same Google or Apple account and confirm. That address also goes into the stores' account deletion fields. It works without a subscription, removes the account, sign-in methods, phones, connected assistants and documents in one batch, and revokes the Apple token and the assistants' tokens. `sign_in_not_revoked` in the log means Apple refused the revocation, `grants_not_revoked` that the token store did not answer; the data is gone all the same, and a token without its assistant opens nothing.

A request by email gets the address of that page. There is no lookup by name or email, on purpose: the database holds only a keyed hash of the provider's id. Deleted rows stay recoverable through D1 Time Travel until its window passes, 7 days on the free plan and 30 on the paid one. The privacy policy names the longer one, so moving to the paid plan needs no new text.

## Rollback

- Code: `cd services/cloud-worker && npx wrangler rollback --env <env> --config .wrangler/deploy-<env>.toml`. It does not undo migrations.
- Data: D1 Time Travel. `npx wrangler d1 time-travel info musclog-cloud-db --env production --config .wrangler/deploy-production.toml` shows what can be restored, then `... restore --timestamp <ISO time>`. A restore brings back data deleted since that time: repeat those removals.
- **After a data restore, raise `SYNC_EPOCH`** in `wrangler.toml` for that environment and deploy. Phones that see a new value read everything from the start and then send what the restored copy lacks, so nothing logged after the restored moment is lost as long as one phone still has it. What only an assistant logged and no phone had read yet is gone.

## Never

- A secret in Terraform, its state, `wrangler.toml` or the repository.
- `tofu apply` from CI, or an apply without reading the plan.
- `api.musclog.app` or `ai.musclog.app` for this Worker.
- Workers Paid or a payment method on the Cloudflare account without the maintainer deciding it (`docs/CLOUD_PLAN.md` names when to move).
- Person data, tokens or identities in logs or error reports.
- A new `DOCUMENT_KEY_SECRET` or `IDENTITY_HMAC_KEY` over a database that holds people's data.

## Implementation rules

**What syncs**

- Every database table has an answer in `TABLE_RULES` (`utils/cloud/syncedTables.ts`) and every setting in `SETTING_RULES` (`utils/cloud/syncedSettings.ts`). Tests fail for one without an answer. When in doubt it stays on the phone: a wrong "stays" is a missing feature, a wrong "syncs" is personal data on a server.
- What describes the person follows the account. How the app looks and behaves on one phone, and everything that can spend money, unlock something or send data (keys, AI switches, consents, app lock, notifications), stays on it.
- Cycle data never leaves the phone, also not as a hint: a new cycle table, metric type or setting is `cycle`, and a synced setting must not reveal that cycle tracking is used.
- Rules for single rows are `RULES` in `services/cloud/rowRules.ts` (a workout waits until it is finished, bundled exercises and untouched built-in foods are not sent).
- When an update of the app syncs more columns, tables or settings than before (`whatThisAppSyncs` in `services/cloud/tableColumns.ts`), the phone reads everything once more before it sends anything, because the older version skipped what it did not know. Loosening a rule in `rowRules.ts` is not covered: skipped rows were marked as synced, so mark them as unsent with `markUnsynced`.
- A new column of a synced table travels by itself. One that holds an id of a food, a portion or a muscle needs `references`, an id inside JSON is handled by `utils/cloud/jsonIds.ts`, a photo by `mayHoldPictures`, and a column that means something on one phone only by `phoneOnly`.

**Between the phone and the server**

- `database/portableRows.ts` is the only place that decrypts a row for leaving the phone and encrypts one that arrives, for backups and for Cloud.
- `database/quietWrites.ts` is the only place that writes a row without touching `updated_at` and `_status`. A pulled row written through a service would be sent back.
- The newest `updated_at` wins for the whole entry (`mergeRows`, used by the server too). For a joining phone the account's profile and settings win (`decidePull`).
- Things there may be only one of (an open goal, a remembered food name, a weigh-in both phones imported) are settled in `services/cloud/settle.ts`, the same way on every phone and without a write that travels back and forth.
- A pulled row is not written to Apple Health or Health Connect, except assistant entries on the one phone the server picked.
- Anything that replaces the database (restore, 1.x import, clear) calls `leaveCloud` first.
- `utils/cloud/apiContract.ts`, `documentKeys.ts` and `documentRows.ts` are shared by the app and the Worker. Released apps speak the old version, so a change must be additive; deploy the Worker first. Files the Worker imports from the app use relative imports and nothing from React Native.

**The Worker**

- A document is never deleted alone: the next sequence number is the account's highest plus one, so a deleted entry stays in its document, marked as deleted.
- Derive the account key once per request, and compress with the synchronous `node:zlib`. Both were measured (`docs/CLOUD_PLAN.md`, Phase 0a).
- Every query names the account. A new table with personal data joins the batch that deletes an account, and its test. An insert of an account's row checks in the same statement that the account still exists (`WHERE EXISTS (SELECT 1 FROM accounts …)`): a sync can be half way through while the account is deleted, and a row written after that batch is never removed (`test/deleteAccount.test.ts`).
- Nothing one account uploads is ever stored for, or shown to, another account. A table that would be shared between accounts needs a way to check the content without trusting whoever uploaded it first.
- A phone flow ends on a page with a link to `https://musclog.app/cloud-link` (`LINK_REDIRECT`), which only the app can claim, never on a redirect to a custom scheme that another app could register. iOS needs 17.4 for it.
- Adding a sign-in method first asks the person to confirm with one the account already has. A method added later can be removed from any phone, the one the account was made with cannot, and every phone is told when a method or assistant is added.
- **Signing in at a provider changes nothing by itself** for the phone flows: it only makes a one-time code (`src/identity/signInCode.ts`). The account is opened, or the extra sign-in added, when the phone that asked returns that code with its verifier or its own token. Otherwise somebody could send their own sign-in link to another person and have that person's Google account open the sender's cloud account (`signIn.test.ts`, "a sign-in page sent to somebody else").
- A sign-in method is a module in `src/identity/providers/` that returns a verified `{ provider, subject }`. Accounts are never merged because two email addresses match.
- An assistant's tool reads only what its scope covers. Notes, coach chats, mood, profile details and cycle data have no tool. A new tool needs a title, a read-only or destructive hint, a line on the consent page when it covers something new, and a test that another account's data stays out of reach.
- What an assistant logs is saved without a review in the app, because the person confirmed it in the chat. This is the one exception to "imported data gets an editable review before saving". It must give the same totals as the same food logged in the app (`services/cloud/__tests__/assistantEntries.integration.test.ts`).
- Changing what is uploaded, who can read it or how long it stays changes the consent (`cloud.consent.*` in ten languages, then raise `CLOUD_CONSENT_VERSION`), the privacy policy and the store forms in the same change. A phone that already uses Cloud is not asked again when the version goes up (`phones.consent_version` only records what each phone agreed to): build that question before shipping such a change.

**Tests:** `npm --prefix services/cloud-worker test`, and in the app `npx jest --selectProjects node --runTestsByPath services/cloud/__tests__/twoPhones.integration.test.ts`, which runs two phones against the real Worker code.
