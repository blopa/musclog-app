# Google Play publishing

Releases and store-listing changes go through three scripts built on
[`gplay`](https://github.com/tamtom/play-console-cli) (tamtom/play-console-cli). Nothing here needs
the Play Console UI except the one-time items at the end.

| Script                        | Does                                                              |
| ----------------------------- | ----------------------------------------------------------------- |
| `scripts/setup-gplay.sh`      | Installs gplay, signs in, checks the toolchain. Idempotent.       |
| `scripts/release-android.sh`  | `build`, `check`, `upload`, `promote`, `rollout`, `status`.       |
| `scripts/play.sh`             | The store listing as files: `pull`, `plan`, `check`, `up`, `fmt`. |
| `scripts/lib/gplay-common.sh` | Shared helpers (auth check, edit lifecycle, versionCode lookups). |

## Setup (new machine)

```
scripts/setup-gplay.sh                         # key at ~/keys/musclog-play-service-account.json
scripts/setup-gplay.sh --key PATH
scripts/setup-gplay.sh --project <gcp-project>  # no key yet: create a service account (gplay setup --auto)
```

gplay uses its own profile, `musclog` (`GPLAY_PROFILE` overrides), so another app's profile on the same
machine is never touched. Auth is checked by reading `gplay auth status` and the key file, because
`gplay auth doctor` exits 0 with no profile configured and a failed `gcloud ... keys create` leaves an
empty key file.

The service account must be invited in Play Console → Users and permissions (its `client_email`, access to
Musclog, release permissions and Manage store presence). Until then `edits create` returns 403. Test with
`scripts/release-android.sh status`: `tracks` must be `ok` (the `vitals` error only means the Play
Developer Reporting API is off in that GCP project; ignore it).

Creating the key in a Google Workspace organization is blocked by `iam.disableServiceAccountKeyCreation`.
Fix it for the one project only:
`gcloud services enable orgpolicy.googleapis.com --project P`, then `gcloud org-policies set-policy` with
`name: projects/P/policies/iam.disableServiceAccountKeyCreation` and `spec.rules: [{enforce: false}]`
(this needs `roles/orgpolicy.policyAdmin` on the organization), wait about 90 s and retry. Right after
creating the account, NOT_FOUND on key creation is propagation lag. `gplay setup --auto` installs gcloud to
`~/google-cloud-sdk` without putting it on PATH; the scripts add it.

## Releasing

Release signing is EAS-managed: `android/app/build.gradle` signs the `release` type with the debug
keystore, so a plain `gradlew bundleRelease` is never upload-ready. `build` therefore runs the EAS
`production` profile (cloud by default, `--local` for `run-eas-local-android-build.sh`) and then refuses a
bundle signed by the Android debug key. Uploads use `gplay release` rather than `eas submit`: `eas.json`
has no Android submit config, `appVersionSource` is `local` (EAS `autoIncrement` would not apply), and gplay
adds preflight, staged rollouts and promotion in one tool.

```
npm run bump-app-version        # you bump; the scripts never do (also bump-minor, bump-major, bump-specific <x.y.z>)
scripts/release-android.sh build [--local]
scripts/release-android.sh check
scripts/release-android.sh upload --track internal [--notes FILE] [--dry-run]
scripts/release-android.sh promote internal beta
scripts/release-android.sh upload --track production --rollout 0.1
scripts/release-android.sh rollout update 0.5 | halt | resume | complete
```

**Bump from GitHub:** Open **Actions → Bump app version → Run workflow**. Pick the branch you want to
bump in **Use workflow from**. That branch must already contain this workflow. The workflow runs the
same patch bump and checks that all version files agree before committing to that branch. It does
not build, tag, or publish a release. It respects branch protection and refuses to push over a branch
that changed since dispatch. Push-triggered workflows do not run automatically from this bot commit.

**No EAS cloud minutes, no computer needed:** `.github/workflows/build-android-aab.yml` ("Build Android AAB",
manual `workflow_dispatch` only) runs `eas build --local` with the `production` profile on a GitHub runner,
refuses a debug-signed bundle and attaches `musclog-<version>-<code>.aab` to the run as an artifact (14 days).
It needs the repository secret `EXPO_TOKEN` (signing credentials and the plain-text/sensitive EAS environment
variables come from EAS; a variable with visibility "Secret" does not reach a local build, so
`SENTRY_AUTH_TOKEN` can be added as a repository secret too).

Its `submit_to` choice decides where the build goes: `none` (the default, never uploads to Play), `internal` or
`production`. A submission runs that same `upload` script and needs the repository secret `PLAY_SERVICE_ACCOUNT_JSON`
(the whole service-account key). `production` is only allowed from `main`, goes to the `production_rollout` share of
users (default `0.1`; raise it with `rollout update`), is reviewed by Google before users get it and carries no
release notes. A versionCode that is already on internal testing cannot be uploaded a second time: promote it instead
(`scripts/release-android.sh promote internal production --rollout 0.1 --confirm-not-harness`). The AAB is uploaded as
an artifact before the submission, so a failed one never loses the build; to upload that file to production by hand,
pass `--file <aab> --confirm-not-harness`. A successful submission also tags the built commit with the bare app version
(e.g. `2.18.10`) if that tag is missing; it creates no release, and a failed build or submission creates no tag.

**APK on GitHub Releases:** `.github/workflows/release-android-apk.yml` ("Release Android APK", manual only, `main` only)
reads the version from `package.json`. If the tag with that name (bare, e.g. `2.18.10`) exists, the run ends without
building. Otherwise it builds the `production-apk` profile with `eas build --local` (same secrets as above), refuses a
debug-signed APK and publishes a release for the new tag with `musclog-<version>-<code>.apk` attached, with generated
notes and the build-version footer. The tag is created only when the release is published, so a failed build leaves
nothing behind and running it again retries; if only the publishing job failed, "Re-run failed jobs" reuses the built
APK. It never bumps the version and never touches Google Play. The APK is signed with the EAS upload key, not whatever
key Play App Signing signs store installs with (compare in Play Console → App signing): where they differ, one cannot
update the other. This is the only build that offers the in-app "new version on GitHub" banner: the `production-apk`
profile sets `EXPO_PUBLIC_APK_UPDATE_CHECK=1` and no other profile may, because neither store allows an app to point
people at an install from outside it (`services/__tests__/appUpdate.test.ts`).

Both workflows share their setup (disk space, Node, Java, `npm ci`, version check) in
`.github/actions/setup-android-build`, pin every third-party action by commit SHA, and the AAB one installs `gplay`
as a single release binary checked against a SHA-256 written in the workflow (a `gplay` upgrade changes both). The
AAB workflow has deliberately no branch guard.

`upload` defaults to the internal track; production refuses without `--rollout`. Before uploading it runs
the offline `gplay preflight` and refuses unless the local versionCode is above every code on Play
(Play spends a code even on a rejected upload). Preflight blocks on errors only: its warnings (exact alarms, bundle
size, exported receivers) are printed, and the one known false positive, Expo's public `expo-root.pem`, is listed in
`PREFLIGHT_KNOWN_FALSE_POSITIVES` in the script (exact scanner, check and file; anything else still fails). `--notes FILE` is plain en-US text or a JSON array of
`{language, text}`. Bundles are written to `.release/` (git-ignored).

## Store listing as files

Desired state lives in `android/play/` (committed):
`metadata/<locale>/{title,short_description,full_description,video}.txt` (Fastlane layout), screenshots and
graphics under `metadata/<locale>/images/`, and `app.json` (`contactEmail`, `contactPhone`,
`contactWebsite`, `defaultLanguage`).

```
scripts/play.sh pull     # Play -> repo; mirrors Play, wipes metadata/ first
scripts/play.sh plan     # diff only
scripts/play.sh check    # rehearsal: open an edit, apply, validate, delete it
scripts/play.sh up       # show the plan, confirm, apply, commit (listing changes go to review)
```

Rules the script enforces: text files carry no trailing newline (Play stores none; `fmt` fixes it); limits
are title 30, short 80, full 4000 characters; `check` and `up` refuse any non-`listing.*` effect (images)
without `--with-images`, and a destructive plan without `--allow-destructive`. Each command opens its own
edit and deletes it on exit unless committed, since Play allows one open edit per app. `--no-review` adds
`--changes-not-sent-for-review` and is only for managed publishing.

With `--with-images`, each screenshot type the plan uploads is first emptied on Play inside the open edit (`clear_screenshot_types_before_upload`): Play allows 8 per type and `gplay sync` uploads a changed image before removing the old one, so replacing a full set failed with "403: more than 8 screenshots". Nothing is public until commit. A locale that exists in `metadata/` but not on Play makes `plan` fail with "Listing for language 'X' not found" (404): create it first with `gplay listings update --locale X --title ... --short-description ... --full-description ...` in an edit.

Images are not automated yet: `pull` downloads them (the export only writes `*_meta.json`; the files come
from the public url plus `=s0`, hash-checked) so a fresh `pull` then `plan` shows no changes.

Tablet screenshots, phone screenshots and feature graphics are made by the private `../musclog-promotions` checkout (`npm run promo -- screenshots:google-play`, `npm run promo -- screenshots:google-play-phone`, `npm run promo -- generate-banners` and `npm run promo -- generate-banners:sync`), which writes them into `android/play/metadata/<locale>/images/`. Publishing them stays `scripts/play.sh up --with-images`, run on request. Play needs at least two screenshots per tablet type.

Run `npm run generate-theme-icon-backgrounds` to rebuild the Google Play icon at `android/play/metadata/en-US/images/icon.png`. It uses the Plated artwork from `NEW_INSTALL_LOOK` on a transparent 512 × 512 canvas. Its tighter framing leaves room for Play’s rounded corners. Check the icon with `scripts/play.sh plan` before publishing.

Every text change covers all ten listing locales and must match what the app does. The app ships ten languages, all released: `en-US`, `es-ES`, `nl-NL`, `pt-BR`, `ru-RU`, `de-DE`, `fr-FR`, `it-IT`, `pl-PL` and `tr-TR`. **Every listing names all ten**: the German, French, Italian, Polish and Turkish listings on their own line right after the opening paragraph, the other five in the widgets bullet (a language list too long for a listing's 4000 characters is cut from that bullet's neighbours, never from the list). The ten listings exist on Play (`plan` shows `listing.update` for each), and each of the ten has its own phone screenshots and feature graphic; the tablet screenshots exist only in `en-US`, which Play shows for the other languages. A locale missing from Play makes `plan` fail with a 404: create it once with `gplay listings update --locale <locale> ...` in an edit (see above). Release notes for 2.17.5 are in `.release/release-notes-2.17.5.json` (git-ignored, ten languages, under Play's 500 characters): `scripts/release-android.sh upload --track internal --notes .release/release-notes-2.17.5.json`; the iOS copy is `whatsNew` in `ios/appstore/listing-extra.json`.

Play's metadata policy shapes the copy: never compare with or name another app (the factual "import your
history from Strong, Hevy or FitNotes" line is the one exception), no "best"/"#1", no keyword lists, and no
"free" in the title or short description. The short description must not reappear word for word in the
full description. Comparisons belong on the website's `/alternatives` page. The "Nothing locked away"
section (unlimited routines, the barcode scanner for everyone, every chart, export and backup free) is how the listing
positions against paywalled apps without naming them. Since the Musclog Iron decisions of 2026-11-20 the listing never says "no subscription" or "no paywall": it says everything except the optional hosted AI allowance is free, adds a short "Musclog Iron (optional)" section (formerly Musclog Premium) (monthly, auto-renews until cancelled at least 24 hours before renewal in the store account, terms link, no price and no currency), and never names Google Play or Android in that section because the App Store text is generated from this file. Hold the Musclog Iron paragraph back from a published listing until the release that ships Musclog Iron (`play.sh up` is the maintainer's call). Data safety, when Musclog Iron ships: add purchase history and a device or other ID (`rc_id`) as collected and name RevenueCat, Cloudflare, OpenRouter and Otari (Mozilla.ai) as processors; the AI section names the Musclog Iron route and the free Gateway route separately. Cycle copy never promises phase-based training advice.

## What the API cannot do

Content rating, target audience, the Data safety form, category, countries and pricing stay in Play
Console. The app collects anonymous crash reports (Sentry, on by default, user can turn them off) and sends
food lookups and AI requests to the services the user picks; keep the Data safety form consistent with that.

## On-device AI and the listing (2026-11-23)

The on-device AI (Apple Intelligence on iOS, a downloaded model everywhere) collects nothing: what the person asks never leaves the phone. The only network contact is the one-off model download from Hugging Face, which sees the device's IP address like any file download. Data safety: no new data type; do not declare the download as sharing. Listing text may say the AI can run on the phone, offline and without a key, but only once a build containing it is released, and must say it needs a download and a phone with enough room. Do not claim speeds, accuracy or photo quality until the P7 bench has been run on phones. Update all ten listing locales together.

## Musclog Iron: Data safety draft (revised 2026-11-22; the form is entered by hand, never through gplay)

Draft for the maintainer to enter in Play Console when the release that ships Musclog Iron goes out. **`gplay` can push it, but only whole**: `gplay data-safety update` replaces the entire declaration from a CSV (the REST body is `{"safetyLabels": "<csv text>"}`) and has no way to read what is there today. So the desired declaration is a file, `android/play/data-safety.csv`: Google's full question list (782 rows, taken from the question IDs the Fastlane `google_data_safety` plugin ships, since Google's own template needs the Console) with the answers below filled in. Push it with `f=$(mktemp) && jq -Rs '{safetyLabels: .}' android/play/data-safety.csv > "$f" && GPLAY_PROFILE=musclog gplay data-safety update --package com.werules.logger --json @"$f"; rm -f "$f"` (the payload is about 180 KB, too big for an argument, hence the file). If Google changes the question list the API rejects the file: export the current CSV from the Console once and merge. Change the answers in the CSV, never push a part. The 2026-11-21 pass saved only Purchase history and Device or other IDs and did not send the form for review.

**State read in the Console on 2026-11-22** (browser agent, read only): eight types are ticked, all "collected" and none sold. Purchase history (optional, App functionality), Device or other IDs (**required**, App functionality and Analytics), Crash logs and Diagnostics (optional, Analytics) are collected only; Other in-app messages, Photos, Health info and Fitness info are **collected and shared, processed ephemerally, optional, App functionality**, which already matches the free route sending data to Google. "Data deletion" is **No** with no URL, which contradicts the privacy policy (deletion and rights by email): set it to Yes, with `https://musclog.app/en/privacy`. Device or other IDs should be optional (the id exists only for Musclog Iron). The form is "Ready to send for review", edited 2026-11-21, not sent; send it with the release (Publishing overview). The privacy policy and trader terms URLs in Play Console are the unprefixed `https://musclog.app/privacy` and `/terms`: use the `/en/` addresses. Licence testing holds one list ("Musclog Internals", one address); a purchase from an address in a licence-testing list is a sandbox purchase and the production Worker refuses it.

The AI classification was the maintainer's choice: Musclog Iron is **collected, not shared**, because Cloudflare (Worker, D1) and the AI gateway (OpenRouter or Otari) act as service providers processing the request on Musclog's behalf (Play's definition excludes "service provider" transfers from "sharing"), and because the Worker stores no content and the providers are zero-retention, so tick "processed ephemerally" for the content types below.

| Play data type                                         | Collected | Shared | Optional | Purpose                       | Notes                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------ | --------- | ------ | -------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Financial info → Purchase history                      | Yes       | No     | Yes      | App functionality             | RevenueCat reads the store's purchase state (Musclog Iron and the supporter purchases); the Worker asks RevenueCat whether the subscription is active. RevenueCat's own Play guide lists purchase history as its default collection. No card or payment details ever reach Musclog.                                                                                                                                               |
| Device or other IDs                                    | Yes       | No     | Yes      | App functionality             | `rc_id`, a hash of a key made on the device; also the RevenueCat app user id. Not an advertising id; no tracking.                                                                                                                                                                                                                                                                                                                 |
| Messages → Other in-app messages                       | Yes       | No     | Yes      | App functionality             | Chat text sent to the Worker, forwarded to OpenRouter or Otari (zero-retention providers only). The Worker stores no content; only usage counts and a request hash for retries. Processed ephemerally.                                                                                                                                                                                                                            |
| Health and fitness → Health info, Fitness info         | Yes       | No     | Yes      | App functionality             | Chat and AI requests carry the workout, nutrition and body details a feature needs. Same route, same ephemeral processing.                                                                                                                                                                                                                                                                                                        |
| Photos and videos                                      | Yes       | No     | Yes      | App functionality             | Meal photos sent to the Worker and forwarded to OpenRouter or Otari (zero-retention providers only) while Musclog Iron is on: hosted vision has been on since 2026-11-23 (`vision_enabled: true`). The Worker stores no image. The existing form already ticks Photos as collected (and shared, for the free route), so the Console needs no new data type: confirm the Photos answers still read optional and App functionality. |
| App info and performance → Crash logs (existing)       | Yes       | No     | Yes      | Analytics / app functionality | Unchanged: Sentry, on by default, can be turned off. The Worker also reports content-free errors to Sentry (no request, no identifiers; `../musclog-backend/services/premium-worker/src/sentry.ts`).                                                                                                                                                                                                                              |
| Health and fitness, messages, photos on the free route | -         | Yes    | Yes      | App functionality             | The free route is OpenRouter to Gemini on free Google quota, where Google may keep, review and train on the data for its own purposes: that is **shared** with Google, not a service provider. Check the existing form says so (the earlier Cloudflare AI Gateway route sent the same data to Google). Own-key providers are the person's own choice, unchanged.                                                                  |

Hosted AI requests are "processed ephemerally" in the sense that Musclog's Worker stores no content and the zero-retention providers keep none; OpenRouter's screening for child sexual abuse material may keep a request it flags, which the privacy policy and the in-app consent disclose (`PREMIUM_CONSENT_VERSION` 4, which names meal photos and both gateways, OpenRouter and Otari).

Other answers: data is encrypted in transit (HTTPS) yes; the "request data deletion" answer is yes, by email (support@musclog.app; the Worker keeps a device identifier until it is removed on request, `../musclog-backend/docs/PREMIUM_WORKER.md` → Retention and removing a device identifier on request); no data is sold; the privacy policy URL is the website `/en/privacy` page (it names RevenueCat, Cloudflare, OpenRouter and Otari, the controller and the person's rights). Account creation: the app has none, so the account-deletion questions answer "no account creation in the app". If the maintainer later answers "shared" for OpenRouter, add "Shared: Yes" on the Messages and Health and fitness rows and nothing else changes.

**Also declared outside the form:** EU trader status (Play Console → Settings → Developer account; Jubinganga Supply, KVK 72255145, with a verified address and phone) is required once the app sells a subscription in the EU.

**Subscription setup in Play Console (maintainer, after a billing-enabled build is on an internal track):** one monthly base plan (auto-renewing, no free trial or offers), license testers, a service account for RevenueCat and the real-time developer notifications topic; the price is whatever the Play product says, no number appears in the listing.

**The subscription product is read and edited with gplay** (`gplay subscriptions get|update`, `baseplans`, `offers`; read-only `gplay validate`). Its title is **Musclog Iron** (renamed from "Musclog Premium" on 2026-11-22: `gplay subscriptions update --package com.werules.logger --product-id musclog_premium_monthly --update-mask listings --regions-version <pricing regions-version> --json '{"listings":[...]}'`; the call needs `--regions-version`, found with `gplay pricing regions-version --price-json ...`, and only the listed fields change, so the base plan and prices stay). The product id `musclog_premium_monthly` and the base plan id `monthly` never change. To test with real money the owner's Google account must **not** be a license tester: a test purchase is a sandbox purchase and the production Worker accepts only `production` ones. Refund a test purchase from Play Console → Order management (or `gplay orders`).

## Supporter purchases (one-time products, created 2026-11-30)

Three one-time products on Play, **active**: `musclog_supporter_small`, `_medium`, `_large`, each with one purchase option `buy` (`buyOption.legacyCompatible`), listings in the ten languages and 174 regions. Euro-area countries pay exactly €1.00, €3.00 and €5.00 (tax included); other regions were converted with `gplay pricing convert` from the price without Dutch VAT (regions version 2026/01; US $0.89, $2.69, $4.49). Read them with `gplay onetimeproducts list --package com.werules.logger` (profile `musclog`; the legacy `gplay iap` answers 403). Product ids cannot be reused if deleted. RevenueCat must hold each as **non-consumable** (or the purchase is consumed) attached to the `supporter` entitlement. The listing carries one line about them in every language; publish it only with the release that sells them (`play.sh up` is the maintainer's call).

Data safety: nothing new to declare. Purchase history and Device or other IDs are already declared for RevenueCat and now also cover the supporter purchases (`rc_id` is made when the Support Musclog screen is opened).

## The Premium identity harness build

`eas build --profile premium-harness` (extends `production`, sets `EXPO_PUBLIC_PREMIUM_HARNESS=1`) makes the build that runs the RevenueCat sandbox matrix (`../musclog-backend/docs/PREMIUM_WORKER.md` → Running G2 and G9). Upload it to a Play **internal testing** track only: never to production, and never `release-android.sh upload --track production` or a `promote` of it. The app links `react-native-purchases` (the Play Billing library and the `BILLING` permission come with it), so the Data safety form must disclose the RevenueCat SDK before a production release that contains it.

## Retro theme experiment

The question: does the Retro look (theme, icon, screenshots, feature graphic) get more installs than the default one?

### What runs

A native Play store listing experiment, "Retro theme", submitted for review on 2026-12-14 (it starts once approved). It was chosen over the link split below because installs come mostly from organic Play traffic, which only a native experiment reaches. Its limit: the app cannot tell which page a person saw, so everyone opens in the default theme (since the release with `NEW_INSTALL_LOOK`, Scope with the plated style and background on).

- Default store listing, graphics experiment on the default language (English, and every language without graphics of its own). One variant at 50%, unique user install clicks, 6% minimum detectable effect, 90% confidence, assets not labelled as AI.
- The variant has the `retro/en-US` icon, feature graphic and screenshots, and no video. The control is the live listing, whose images are from an older build. Leave the live English graphics alone while it runs.
- At the current traffic it is not expected to reach a result before Play stops it after 6 months, so read the numbers as a hint. If Retro wins, make it the app's default theme and move its images to the main listing.
- In the Console, start an experiment with "Set up" in the Experiments column of Store listings. Images sent with `gplay images upload` show in the asset library as "image", with no file name.

### The link split (on)

A Play store listing experiment swaps assets on one listing and tells the app nothing about the variant a person saw (no install referrer, no API). A custom store listing has its own URL, and a link we build can carry an install referrer the app reads on first run, so this route can match the app to the page. Both custom listings are published and `public/get.html` has `EXPERIMENT_ACTIVE = true` (live once the website is deployed). It runs beside the native experiment without mixing with it: that one is on the default listing, and `/get` sends its Android visitors to the custom ones. The phone check in Launching step 3 had not been run when the split was turned on.

### How it works

- Arm A is a custom store listing with the URL parameter `theme-classic`, arm B one with `theme-retro`. Same text; only the icon, feature graphic and screenshots differ.
- `https://musclog.app/get` (`public/get.html`, noindex, linked from nowhere) sends an Android visitor to one of the two at random while the experiment is active, with `referrer=utm_source=musclog&utm_medium=experiment&utm_campaign=retro_theme&utm_content=classic|retro`. Everyone else, and everyone while it is inactive, goes to the ordinary listing.
- The app reads the referrer once, on Android, before onboarding (`services/installTheme.ts`; rules in `utils/installReferrerTheme.ts`). Experiments are configured in `INSTALL_THEME_EXPERIMENTS` (`utils/installReferrerTheme.ts`), mapping each `utm_campaign` and `utm_content` to either a fixed theme ID or a `{ dark, light }` pair that follows the device's light or dark setting (defaulting to `dark`). Currently only `retro_theme` with `retro` is configured, picking `kinetic-retro-light` in light mode and `kinetic-retro` otherwise. Anything else, a sideload, no Google Play or a referrer that does not answer in 3 seconds keeps the default. It is written only when no theme setting exists, so it never overrides anyone, and it can be changed like any other. The launcher icon and the splash screen stay the default ones.

### Assets

`android/play/experiments/retro-theme/{classic,retro}/<locale>/images/`, built by `npm run promo -- screenshots:google-play-experiment` with both arms taken from one build and day. `scripts/play.sh` reads only `android/play/metadata/`, so nothing here uploads by itself. Use the `classic` files for arm A rather than the live listing's: the live images come from an older build, so the arms would differ in more than the theme. As launched on 2026-12-14 the `theme-classic` listing still carries the live listing's images, so read the result with that difference in mind.

### Launching

1. Release a version with this feature to production at 100%. An older build installed from `theme-retro` opens in the default theme.
2. Create the two listings in Play Console (`gplay` has no custom store listing commands). The prompt below does it. Images can reach the Console's asset library without touching the live listing: `gplay images upload` them into a new edit, never commit it, pick them in the Console, then delete the edit (worked on 2026-12-14). After saving, reload both listings and check that each shows 100% rollout: one came back at 50%.
3. On an Android phone without Musclog (uninstalling deletes the app's data, so use a spare phone or export a backup first), open each listing URL with its referrer, install from Play and check that the listing shows that arm's images and that the app opens in Retro for `theme-retro` and in the default theme for `theme-classic`. Google does not document `&referrer=` together with `&listing=`, so this check decides whether the experiment can run.
4. Set `EXPERIMENT_ACTIVE = true` in `public/get.html` and deploy the website.
5. Share `https://musclog.app/get` wherever the split should apply. The website's Play buttons link straight to Play; pointing them at `/get` puts website visitors in the experiment and replaces their campaign referrer.

The two test URLs for step 3:

```
https://play.google.com/store/apps/details?id=com.werules.logger&listing=theme-classic&referrer=utm_source%3Dmusclog%26utm_medium%3Dexperiment%26utm_campaign%3Dretro_theme%26utm_content%3Dclassic
https://play.google.com/store/apps/details?id=com.werules.logger&listing=theme-retro&referrer=utm_source%3Dmusclog%26utm_medium%3Dexperiment%26utm_campaign%3Dretro_theme%26utm_content%3Dretro
```

Prompt for a browser agent (step 2):

```
In Google Play Console, app Musclog (com.werules.logger), create two custom store listings. Do not
change the main store listing, any release, track, price or other setting.
Path: Grow users > Store presence > Store listings > Create custom listing > Duplicate an existing
listing ("Default store listing").
1. Name "Theme experiment: classic", audience URL, unique URL parameter theme-classic.
2. Name "Theme experiment: retro", audience URL, unique URL parameter theme-retro.
Set Listing rollout to 100% (it is preset to 50%, which would show half of the visitors the default
listing, and it cannot be lowered after publishing), keep no end date and finish with Save as draft.
In each, keep every text exactly as in the main listing, and make sure all of en-US, es-ES, nl-NL,
pt-BR, ru-RU, de-DE, fr-FR, it-IT, pl-PL and tr-TR are present (add any that was not copied, with the
main listing's text; translations are never automatic).
Replace the images with the files in android/play/experiments/retro-theme/<classic|retro>/: for every
language its featureGraphic.png and phoneScreenshots in numbered order; for en-US also icon.png,
sevenInchScreenshots and tenInchScreenshots. No image of the main listing may remain.
Remove the promo video from every language in both listings: it shows the default theme.
Save. If a step asks to send for review or publish, stop and ask first. If anything differs from this
description, stop and ask. Report the two URLs, each listing's status, and any language whose images
or texts differ from what is described here.
```

### Reading the results

Compare the two listings' visitors and acquisitions in the store listing performance report (conversion is acquisitions divided by visitors). Play shows a listing's breakdown only after it has enough impressions, so a quiet listing may show nothing. Decide the sample before looking: telling 50% from 60% conversion (80% power, 5% significance) takes about 385 visitors per arm, and 50% from 55% about 1,560. The app reports nothing about the arm, so retention per arm is not measured.

### Ending

Set `EXPERIMENT_ACTIVE` back to `false` and deploy: `/get` sends everyone to the ordinary listing again, and people keep the theme they have. If Retro wins and its images move to the main listing, organic installs still open in the default theme, so the listing and the app match only if the app's default theme changes too. Delete the two custom listings afterwards.

### Limits

- Only traffic through `/get` is split. Organic Play search and browse, and any other link, reach the main listing, carry no experiment referrer, open in the default theme and are not part of the result.
- Android only. Desktop and iOS visitors of `/get` are not split.
- The split is not sticky: someone who opens `/get` twice may be shown both.
- The native experiment above measures organic traffic but cannot match the app's theme to what the person saw. Never approximate that with a random theme inside the app.

## ASO research

Keyword, rank, competitor and listing research is done from the private `../musclog-promotions` checkout
(`npm run promo -- aso:audit`; the other commands, how it works and its rules are there). It is read-only
towards the store.
