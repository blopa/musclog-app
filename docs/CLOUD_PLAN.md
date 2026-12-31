# Musclog Cloud: accounts, full sync and an MCP server for ChatGPT and Claude

Status: everything up to Phase 6 is written and tested locally. Staging (0b) and the launch need the maintainer (written 2026-12-31). An active plan (see "Keep documentation in sync" in `AGENTS.md`): update the status table as phases ship, fold lasting rules into `AGENTS.md`, `docs/CURRENT_FEATURES.md` and the feature-map page, and delete this file when it is done.

Nothing is deployed and no live account is touched without the maintainer asking for it in that conversation.

## Status

| Phase                                 | Status                                                     |
| ------------------------------------- | ---------------------------------------------------------- |
| 0a. Local prototype and measurements  | done 2026-12-31                                            |
| 0b. Staging: CPU time, connect Claude | waits for the maintainer                                   |
| 1. Cloud Worker                       | done locally 2026-12-31                                    |
| 2. App sync engine: food, body, goals | done locally 2026-12-31, real phones not tested            |
| 3. Everything else, two-phone rules   | done locally 2026-12-31, real phones not tested            |
| 4. Settings modal, consent, languages | done 2026-12-31                                            |
| 5. MCP: consent page and all tools    | done locally 2026-12-31, not tried with ChatGPT or Claude  |
| 6. Legal, copy, docs                  | done 2026-12-31, except the store files (Launch checklist) |
| 7. Claude and ChatGPT directories     | waits for the maintainer                                   |

The whole feature hangs on `EXPO_PUBLIC_CLOUD_BASE_URL`. Without it the app shows nothing of Musclog Cloud and the website does not advertise it. The privacy policy and the terms describe it either way ("if You turn on Musclog Cloud"), so **merging this branch publishes that text**.

## Phase 0a results (2026-12-31)

The first prototype ran `log_food` and `get_day` locally on encrypted diary documents. Measured on made-up history (`test/measure.test.ts`) and, for CPU, with `wrangler dev` on a Ryzen AI 7 350.

| Measured                                                      | Result                                       |
| ------------------------------------------------------------- | -------------------------------------------- |
| Diary day, 8–18 entries                                       | 2.2 KB stored, 7.2 KB as JSON                |
| Workout, 24 sets                                              | 1.9 KB stored, 12.1 KB as JSON               |
| Two years of a very active person                             | 2.4 MB, diary and workouts only              |
| Rows written per saved document                               | 2, new or changed                            |
| Rows written per day, 12 syncs                                | 24, one document per sync                    |
| Rows written for two years of history                         | about 2,300, diary and workouts only         |
| Worker size                                                   | 231 KB compressed                            |
| CPU above an empty request: `get_day`, `log_food`             | about 3 ms and 4 ms, local database included |
| CPU above an empty request: a month (31 days and 16 workouts) | about 6 ms, 4 ms of it the local database    |

- **CPU probably fits, but only staging can say so.** Cloudflare's processors differ, the local database runs inside the same process, and the OAuth check is not in these numbers. `get_summary` is the one to watch.
- **Derive the account key once per request and use the synchronous `node:zlib`.** One key per document plus stream-based decompression cost about three times as much for a month of documents (4.4 ms against 1.5 ms, in Node).
- **At 2.4 MB each, 500 MB holds about 200 very active people**, so the 250-account cap depends on most people logging less.
- **The sequence number needs no counter row:** the next one is the account's highest plus one, inside the same statement. This holds only while documents are never deleted one by one, so a deleted entry stays in its document as deleted.

## Decisions taken while building

**Server**

- **The data is stored in the EU.** D1 and KV get `jurisdiction = "eu"` in `infra/cloud/main.tf`, which can only be set when they are created. Cloudflare's documentation does not say whether the free plan allows it: check on staging. Workers can still answer from any country, and KV (random ids, scopes, hashed tokens) may be cached outside the EU. The privacy policy says both.
- **Deleting works without the app** at `/delete-account` on the Worker: sign in, confirm, gone. Google Play asks for such a page, and it also serves somebody who lost their phone.
- **Assistants are recognised by the address people are sent back to**, never by the name they give: `claude.ai`, `claude.com`, `chatgpt.com`, or a program on the person's own computer, which gets a warning. Anything else gets a page, not a redirect.
- **Food, body and workouts are three separate boxes, unticked.** Consent to share health data has to be specific. What an assistant may do is what both its token and its row in `assistants` allow, so disconnecting works at once. Unused for 90 days, it is forgotten.
- **A write by an assistant is all or nothing** (`DocumentStore.saveTogether`), also when an entry moves to another day.
- `update_entry` cannot change which food it was, only the amount, meal, time and numbers of that one entry. Meal-prep entries are read-only. An estimate gets its own new food row, marked as made by AI. `get_summary` covers the seven days ending yesterday unless asked otherwise, and leaves out targets while intuitive eating is on.
- **Reviewers sign in with a code** (`REVIEW_ACCESS_CODE`), an extra provider that also proves the shape a password sign-in needs later.

**Phones**

- **Built-in foods keep their own id on every phone, also on new installs.** Only the server uses the shared id. Two kinds of installs would have been harder to reason about than one translation.
- **When it syncs:** a minute after the last change, on leaving, on opening, and every 20 seconds while an assistant was used in the last 14 days. A separate check when the diary opens turned out to add nothing.
- **Joining:** the phone forgets what it knew, pulls everything, then sends its own. For the profile and the settings the account's version wins.
- **Turning it off is local first:** the state and the key are removed at once, and the phone is taken off the account in the background, so there is no cleanup task at start.
- **What describes the person follows the account; how the app looks and behaves on one phone stays on it.** The calories a phone or watch counted (total, active and at rest) stay on that phone, and so do edits to built-in exercises.
- **A phone reads everything again in two cases:** when an update of the app syncs more than the version before it, and when the server's `SYNC_EPOCH` changed, which is how phones repair a server database that was put back from a backup. Both had to be in the first release, because phones that are already out there cannot learn it later.
- With Cloud on, the step total of a finished day is never lowered. Which phone copies assistant entries to the health app is chosen by the server and not shown.
- The version of the notice a person agreed to is stored per phone (`phones.consent_version`).
- Native only. On the web the setting is hidden, except in the simulation below.

**Trying it without a server:** localStorage `musclog_cloud_simulation` (`off`, `on`, `lapsed`, `paused`, `phoneLimit`, `otherSignIn`) shows every state of the modal on the web, in a development or screenshot build only.

Measured locally after the tools were done: `find_food` 4.8 ms, `log_food` 5.5 ms, `get_summary` 4.7 ms for 31 days and 2.5 ms for 7, `get_workouts` 3.0 ms, `get_day` 1.7 ms. Sizes: 31 diary days 64 KB, 1,000 foods 56 KB, 20 workouts 38 KB.

## Why

People should be able to write "I had 2 eggs" in ChatGPT or Claude and have it land in Musclog, and ask those assistants about their food, weight and training. That needs a copy of the data on a server. Today Musclog has no accounts and no cloud, and says so in its copy and privacy policy.

**Outcome:** an opt-in Musclog Iron feature, "Musclog Cloud". Someone who turns it on signs in, everything except cycle data and photos syncs with a server database and between their phones, and they can connect an assistant. Everyone else keeps today's offline app, with nothing sent.

## Decisions

| Topic                           | Decision                                                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Who                             | Opt-in, Musclog Iron subscribers, 18+ (same rule as cloud AI)                                                                      |
| Sign-in                         | Only Apple and Google for now, built so email and password can be added later                                                      |
| Synced                          | Everything the person made or logged: food, meals, workouts, exercises, body data, goals, notes, coach chats, profile, preferences |
| Not synced                      | Cycle data (skipped for now), photos (later), and things that belong to one phone (below)                                          |
| Shared foods and exercises      | One copy for everybody, never one per person                                                                                       |
| Assistant can                   | Read food, weight and workouts; add, correct and delete food and weight                                                            |
| Phones                          | Up to 3 from day one (Iron's device limit)                                                                                         |
| When Iron ends                  | Sync and assistants stop; the server copy is deleted after 30 days. The phone keeps everything                                     |
| Hosting                         | Cloudflare free plan, with a write cap and an account cap. Move to $5/month at a sustained 60% of daily writes                     |
| Same entry changed on two sides | Newest `updated_at` wins, for the whole entry                                                                                      |

## How it fits together

```
Phone (WatermelonDB) <--- /v1/sync ---> Cloud Worker + its own D1 <--- /mcp (OAuth) --- ChatGPT / Claude
                                             |
                                 private call to the Iron Worker: "is this subscription active?"
```

- **New package `services/cloud-worker/`**, at `cloud.musclog.app`, with its own D1 database. Personal data stays apart from Iron's billing ledger. Terraform goes in `infra/cloud/`, deployment in `scripts/cloud-deploy.sh`, both modelled on the premium ones.
- **Iron check:** a service binding to a small internal entrypoint in `services/premium-worker/`, not reachable from the internet. It verifies an Iron session token when a phone is linked, and later re-checks the subscription through the existing `reverifySubscription` (`src/billing/periods.ts`).
- **Phone login:** linking returns a random device token, kept in SecureStore and stored only as a hash on the server. It still works after Iron ends, so people can always delete their data.
- **Assistant login:** `@cloudflare/workers-oauth-provider` plus the stateless `createMcpHandler`, so no Durable Object.

### Server tables

| Table          | Holds                                                                                                                                                                   |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `accounts`     | A random id of its own, Iron lineage, entitled until, lapsed date, time zone, rows written today and bytes stored (for the caps). Nothing about how the person signs in |
| `identities`   | One row per sign-in method: account, provider, hashed provider id, and for Apple the encrypted token that ends the sign-in                                              |
| `phones`       | Account, token hash, last seen, the notice agreed to, whether it writes assistant entries to the phone's health app                                                     |
| `assistants`   | Account, name, what it may use, last used                                                                                                                               |
| `documents`    | The person's data in groups (below): account, kind, key, sequence, version, encrypted body                                                                              |
| `shared_foods` | One row per provider food, for everybody                                                                                                                                |
| `tickets`      | Sign-ins and questions in progress, for minutes                                                                                                                         |

**Data is stored in groups, not one row per entry:** one document per diary day, per workout session (with its exercises and sets), per template, plan and meal; small things in batches. A 25-set workout costs 2 writes instead of about 80, which is what makes full sync fit the free plan. Entries keep their own `updated_at`, and the server merges entry by entry inside the document, with a version check so two phones can't overwrite each other.

Documents are compressed, then encrypted with a key derived per account from a Worker secret. This protects a leaked database copy. It does not hide data from the server itself, and the consent screen must say so.

### Shared foods and exercises

- **One id per food for everyone:** `<provider>:<provider id>`, for example `openfood:3017620425035`, also for USDA, CNF, Musclog and the built-in foods. When two people sync the same product, the second finds the row already there and only points to it.
- **Personal changes stay personal.** Someone's own entry holds the shared id plus only what differs for them: edited macros, name, favourite, portions.
- **A shared row never changes once written, and nobody is ever shown another person's version.** Each phone still gets exactly the numbers it uploaded, so one wrong or malicious upload can't reach anyone else.
- **Truly personal foods** (typed by hand, AI estimates, label scans) stay in the person's own data, even with a barcode.
- **Built-in exercises already have the same id on every phone** (`fx-…`, `appExerciseId`). They are not uploaded; only custom exercises are.
- **Built-in foods have random ids per install.** Every phone keeps its own and translates it while syncing, because rewriting each diary entry and recipe that points to one is a risk with no benefit to the person.
- **Muscles and basic portions** also have random ids, so they travel by name, and by weight plus kind.

### Ready for email and password later

- Data, phones and assistant connections point to the account only, so a new sign-in method never touches synced data.
- Each method is a module that returns a verified `{ provider, subject }`. Google and Apple are the first two. Everything after that step is shared, and the sign-in page lists whichever are enabled.
- Adding a second method happens only while signed in, and only once the phone that asked for it returns the code from the browser. Accounts are never merged because two emails match, a common way to take over accounts.
- **Not built now:** password screens, password storage, email sending or resets. Those will also need a verified email, limits on login attempts, and probably the paid Cloudflare plan, because hashing a password safely takes more than 10 ms.

## What syncs

Of the app's 51 tables:

- **Synced:** foods, portions, meals and recipes, diary, saved for later, meal prep, food names you use, fasted days, body metrics and mood, scale readings, supplements, goals, target periods, check-ins, weekly reviews, custom exercises and their settings, restrictions and aliases, gyms, templates, plans, schedules, finished workouts, notes, coach chats, AI prompts and memories, profile, preferences
- **Stays on the phone:** `ble_devices`, `nutrition_health_ownership` (that phone's health-app links), `debug_dump`, and the bundled exercise catalogue
- **Skipped (cycle):** `menstrual_cycles`, `cycle_*`, `period_logs`, the period and basal-temperature metrics, and every setting that would reveal cycle tracking is used, such as a Cycle tab in the menu
- **Settings** are split into account settings (units, goals, coaching choices) and phone settings (API keys, AI switches, consents, app lock, notifications, health sync, downloaded models), which never sync

One table in code classifies every database table and every setting. A test fails when a new one is unclassified, so nothing gets uploaded, or forgotten, by accident.

## Sync rules

1. **Our own small engine, not WatermelonDB's `synchronize()`**, which loads every unsynced row of every table, including the whole exercise catalogue. We query by `_status` per table and reuse the helpers in `@nozbe/watermelondb/sync/impl/helpers`.
2. **Change tracking is mostly there:** `_status` is set by every normal write, and most deletes are updates to `deleted_at`. A new local table records which document each entry was last synced in. That catches entries moved to another day and rows deleted permanently. It needs one additive migration (v51).
3. **Encryption reuses the backup code:** the per-table decrypt in `database/exportDbCore.ts` and encrypt in `database/importDb.ts` move into shared functions, so backup and sync can't disagree. Work runs in slices, because each decrypt is slow.
4. **When:** about 60 seconds after the last change, when leaving the app and on opening it. While the app is open and an assistant is connected, a cheap "anything new?" check runs every 20 seconds.
5. **First upload:** foods, templates, goals and the last 90 days first, then older history within a daily allowance set by the server.
6. **A workout uploads once it is finished,** so a second phone never sees a half-done session.
7. **An unchanged document is not written again:** the server compares hashes.
8. **Restore, 1.x import and clear data switch Cloud off** on that phone, as `useHostedAi` already does on restore. Otherwise an old backup could overwrite newer data. Turning it on again merges.

### What two phones add

- **Things there may be only one of** (open nutrition goal, profile, settings per exercise, a remembered food name, a fasted day): after a pull the newest stays and the others are closed, the same way on every phone.
- **Weigh-ins** imported by both phones are matched with `utils/scales/weighInMatch.ts` and one copy is kept.
- **Apple Health and Health Connect:** only the phone where an entry was logged writes it there, and one chosen phone does it for assistant entries. Otherwise calories could count twice. `publishNutritionChanges` and the workout export get an option to skip that step for pulled rows.
- **Search words and muscle links** of custom exercises are rebuilt on the receiving phone.
- **Joining with existing data** says that both histories will be combined, before anything is uploaded.

## Assistant tools

| Tool                           | Does                                                                      |
| ------------------------------ | ------------------------------------------------------------------------- |
| `find_food`                    | Searches the person's own foods, then the built-in ones                   |
| `log_food`                     | Adds one or more foods, with a food id or estimated macros, meal and time |
| `log_weight`                   | Adds a weigh-in                                                           |
| `get_day`                      | One day's food, totals, targets and workouts, with entry ids              |
| `get_summary`                  | Up to 31 days: averages, days logged, weight trend, training volume       |
| `get_workouts`                 | Recent sessions, or the history of one exercise                           |
| `update_entry`, `delete_entry` | Corrects or removes one food or weight entry                              |

- The consent page names the assistant and lets the person choose food, body and workouts separately. Notes, coach chats, mood and profile details are never offered.
- Every tool has a title and a read-only or destructive hint, so the assistant can ask before changing things.
- Estimated carbs exclude fiber, as in `musclog-food-log`, and are converted with `totalCarbsForFoodSource('ai', …)` (`utils/carbsConvention.ts`), so the assistant and the diary agree.
- Day boundaries use the time zone the phone last sent. The pure day-key code moves out of `utils/calendarDate.ts`, which imports the language files, so both sides share it.
- The same call repeated within a minute returns the existing entry instead of adding a second one.
- Meal-prep entries (`meal-prep:` groups) are read-only here, because a separate ledger tracks their portions.
- Entries are saved without a review in the app, since the person confirmed in the chat. This is a deliberate exception to "imported data gets an editable review" and goes into `AGENTS.md`. With the app open, one snackbar says what was added and offers Undo.

## In the app

- Settings → "Musclog Cloud" opens one modal: consent, sign-in, then status, last sync, phones, connected assistants, disconnect, delete cloud data. It adds 1 to the screen budget (156 of 175).
- The consent lists what is uploaded, including name and birthday from the profile and coach chats as written. Someone may have told the coach about their cycle, so it says that too.
- Sign-in opens the system browser sheet and returns through the app's scheme with a one-time code (PKCE). This needs `expo-web-browser`, so also `npm run prebuild`.
- App code lives in `services/cloud/`, with pure logic in `utils/cloud/`. Reuse `createSerialQueue`, `recordAiConsent`'s pattern, `isUnderCloudAiAge` and `inBackground`.

## Staying on the free plan

| Limit                       | Free          | How we stay inside                                                                                                                                      |
| --------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 writes, shared with Iron | 100,000/day   | Cloud stops at 30,000. My estimate is 50–70 a day per active person and 3,000–4,000 once for two years of history                                       |
| Database size               | 500 MB        | Probably the first limit we hit: at my rough guess of 1–2 MB per person, 250 accounts fill most of it. More databases can be added, up to 5 GB in total |
| CPU per request             | 10 ms         | Small uploads; measured in Phase 0                                                                                                                      |
| KV writes (OAuth)           | 1,000/day     | 24-hour access tokens instead of 1 hour                                                                                                                 |
| Cron triggers               | 5 per account | Iron uses 4, so Cloud gets one, in production only                                                                                                      |

Accounts are capped at 250 at launch, checked before someone can turn it on. When the daily cap is reached, syncing waits until the next day and the app keeps working.

## Phases

Times are the agent's own working time, without the maintainer's steps.

| Phase | Work                                                                                                                                 | Time           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| 0     | Local prototype of `log_food` and `get_day` on fake data. Then on staging: measure CPU, document size and writes, and connect Claude | ~45 min        |
| 1     | Cloud Worker: sign-in, linking, documents and merging, shared foods, caps, deletion, 30-day cleanup, Iron entrypoint, Terraform, CI  | ~2.5 h         |
| 2     | App sync engine, with food, body and goals first                                                                                     | ~3 h           |
| 3     | The rest: workouts, exercises, meal prep, notes, chats, profile, settings, plus the two-phone rules                                  | ~3 h           |
| 4     | Settings modal, consent, ten languages                                                                                               | ~1 h           |
| 5     | MCP: OAuth consent page, all tools, reviewer login                                                                                   | ~1.5 h         |
| 6     | Privacy policy, terms, store texts, data-safety answers, What's new, feature map, docs                                               | ~1 h           |
| 7     | Submit to the Claude and ChatGPT directories                                                                                         | the maintainer |
| Later | Photos, cycle data, email and password, a web version                                                                                | separate plans |

Nothing is released before Phase 6, so nobody gets a half-synced account.

**Stop points:** if sync or MCP requests can't stay under 10 ms in Phase 0, we choose between smaller requests and the $5 plan before building further. If ChatGPT refuses the listing, Claude still ships.

## Launch checklist

In this order. Everything above works without these steps, but nobody can use it.

A build without `EXPO_PUBLIC_CLOUD_BASE_URL` can ship before any of this: the app and the website show nothing of Cloud, apart from the privacy policy and the terms, which already describe it. Their link to `cloud.musclog.app/delete-account` answers only once the Worker is deployed. Do not give such a release version 2.25.0 or later without doing step 5 first.

1. **Staging (0b):** `docs/CLOUD_WORKER.md` → First deploy. Confirm that the EU jurisdiction is accepted, measure CPU with `wrangler tail`, connect Claude, and run the chat under Verification.
2. **A native build:** `expo-web-browser` is new, so `npm run prebuild`, then a build for each platform. Test on real phones, two of them on one account. Two iPhones that share one iCloud Health need their own test: both may import the same entries.
3. **Legal check:** consent text, privacy policy, terms, impact assessment, and a look at the nine translations by native speakers.
4. **Production deploy**, then `EXPO_PUBLIC_CLOUD_BASE_URL=https://cloud.musclog.app` as an EAS variable for the app and in the Cloudflare Pages build for the website. Never in an EAS profile, `app.json` or `package.json`.
5. **What's new:** `data/whatsNew/2.25.0.json` must carry the version that launches it. Rename the file, its import and its keys if that is another one: a page that was hidden when its version came out is never shown later.
6. **Public text held back until launch:**
   - The FAQ answer `website.faq.categories.general.items.0.answer`, in all ten languages, says the records are stored on the device and stops there. Add "unless you choose to sync them" back (`c35448b5a` has the wording), then regenerate the coach's app help, which is built from it.
   - `README.md` does not mention Cloud. Its wording is in `f06766f4d`.
7. **Store files**, not changed yet because they would be false until then:
   - **Play listing**, all ten languages: replace the first sentence of the Musclog Iron paragraph (`android/play/metadata/*/full_description.txt`) with the one below, then `scripts/appstore.sh from-listing` for the App Store. All fit in 4,000 characters today. The rest stays true: no account is needed, and logs are on the phone.
   - **Play data safety** (`android/play/data-safety.csv`, pushed as a whole): clear `PSL_ACM_NONE`, set `PSL_ACM_OAUTH` to TRUE and `PSL_ACCOUNT_DELETION_URL` to `https://cloud.musclog.app/delete-account`; clear `PSL_DATA_USAGE_EPHEMERAL` for health, fitness and other messages; add name, email address, user ids and other personal info (birthday, sex) as collected, optional, for app functionality and account management. What an assistant reads is shared because the person asks for it, which Google does not count as sharing.
   - **App Store privacy:** in `app.json` `privacyManifests` set Health, Fitness, Other User Content and User ID to linked, add Name and Email Address (linked, app functionality), run `npm run prebuild:ios`, and give the same answers in App Store Connect. `utils/__tests__/iosPrivacyConfig.test.ts` pins the list, `docs/APP_STORE.md` explains it.
   - **App Review notes** (`docs/APP_STORE.md`): item 1 says no account can be created. Say instead that Musclog Cloud is optional, where it is, that Sign in with Apple is offered next to Google, how to delete the account in the app, and give the reviewer code.
8. **Directories (Phase 7):** the reviewer code and a demo phone (`docs/CLOUD_WORKER.md` → Access for reviewers).
9. **Decide whether the Cloud Worker reports to Sentry**, as the Iron Worker does. Today its errors are only in the live log.

| Listing | First sentence of the Musclog Iron paragraph                                                               |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| en-US   | Musclog Iron is a monthly subscription: AI without your own key, plus sync between phones.                 |
| de-DE   | Musclog Iron ist ein monatliches Abo: KI ohne eigenen Schlüssel und Abgleich zwischen Telefonen.           |
| es-ES   | Musclog Iron es una suscripción mensual: IA sin tu propia clave y sincronización entre móviles.            |
| fr-FR   | Musclog Iron est un abonnement mensuel : IA sans ta clé et synchro entre téléphones.                       |
| it-IT   | Musclog Iron è un abbonamento mensile: IA senza una tua chiave e sincronizzazione tra telefoni.            |
| nl-NL   | Musclog Iron is een maandelijks abonnement: AI zonder je eigen sleutel en synchronisatie tussen telefoons. |
| pl-PL   | Musclog Iron to miesięczna subskrypcja: AI bez własnego klucza i synchronizacja między telefonami.         |
| pt-BR   | O Musclog Iron é uma assinatura mensal: IA sem a sua chave e sincronia entre celulares.                    |
| ru-RU   | Musclog Iron — ежемесячная подписка: ИИ без собственного ключа и синхронизация между телефонами.           |
| tr-TR   | Musclog Iron aylık aboneliktir: kendi anahtarın olmadan yapay zekâ ve telefonlar arası eşitleme.           |

## What only the maintainer can do

- Google: OAuth client and consent screen. Apple: Services ID and a sign-in key. Cloudflare: approve each deploy.
- Have someone with GDPR knowledge check the consent text, the privacy policy and whether a data protection impact assessment is needed. This would be health data on a server for the first time. Ask them too whether keeping Open Food Facts products in `shared_foods` adds duties under its open database licence.
- Test on real phones: one Android, one iPhone, and both on one account.
- Verify an identity with OpenAI and submit to both directories. ChatGPT's custom servers are documented only for Business and Enterprise/Edu, so personal accounts depend on this listing, and their ban on "protected health information" may be applied to us.

## Main files

- **New:** `services/cloud-worker/`, `infra/cloud/`, `scripts/cloud-deploy.sh`, `services/cloud/`, `utils/cloud/`, `components/modals/CloudSettingsModal.tsx`, `lang/locales/*/cloud.json`, a v51 migration, `docs/CLOUD_PLAN.md`
- **Changed:** `services/premium-worker/src/index.ts` (internal entrypoint), `database/exportDbCore.ts` and `database/importDb.ts` (shared row encryption, Cloud off on restore), `database/legacyV1Import.ts`, `database/services/NutritionService.ts` (`publishNutritionChanges`), `utils/calendarDate.ts`, `utils/clearAppData.ts`, `hooks/boot/useForegroundTasks.ts`, `constants/exportImport.ts` (Cloud state stays out of backups), `app/app/(tabs)/settings.tsx`, `app.json`
- **Everywhere `premium-worker` is excluded:** `tsconfig.json`, `eslint.config.js`, `jest.config.js`, `metro.config.js`, `knip.json`, `.easignore`, `scripts/ci-web-changes.js`, `scripts/web-build.js`, `scripts/appstore_guard_gate.py`, and the tests that list it
- **Copy:** "no accounts, no cloud sync" in `website.json`, onboarding, README and store texts, in all ten languages
- **Docs:** `AGENTS.md` (active plan list, the review exception, Worker rules), `docs/CURRENT_FEATURES.md`, a new feature-map page

## Verification

- **Worker (Vitest, local D1):** a made-up third sign-in provider working without changes outside its own module, two sign-in methods on one account, expired tokens, one account never reading another's data, two phones changing different entries of one day at once, repeated uploads changing nothing, caps, 30-day deletion, full account deletion including Apple token revocation. Count rows written per operation, as `capacity.test.ts` does.
- **Shared foods:** two accounts sync the same product and there is one row. A different or malicious first upload never changes what the second person sees.
- **App (Jest, real in-memory database):** two simulated phones against the real Worker handlers, as `appClient.test.ts` does. After syncing, every synced table matches on both. Cover offline edits on both, deletes, moved entries, built-in foods with different local ids, duplicate weigh-ins, and restore switching Cloud off.
- **Never uploaded:** a phone filled with cycle data, API keys and photos syncs, and none of it appears in any request.
- **Agreement:** a food logged through MCP gives the same diary totals as the same food logged in the app, including fiber.
- **MCP:** MCP Inspector locally; then Claude on staging: "I had 2 eggs", "actually 3", "remove it", "how was my week?", "what did I bench last time?".
- **On phones:** add in the chat with the app closed and open, airplane mode, two phones, no doubled calories in Apple Health, first upload of a large real history.
- **Repo checks:** relevant Jest suites, `npm run typecheck`, `npm run lint:eslint`, `npx prettier --check`, translation checks, `npm run check-feature-map`, and the Worker's own tests and typecheck.
