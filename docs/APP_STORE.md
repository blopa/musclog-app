# App Store publishing

The App Store side of [GOOGLE_PLAY.md](GOOGLE_PLAY.md), with the same shape: a setup script, a release script
with a gate before every upload, and the listing as files. It uses
[`asc`](https://github.com/rorkai/App-Store-Connect-CLI) (rorkai/App-Store-Connect-CLI, pinned at 6.3.0), a
command-line client for the App Store Connect API. **It runs on Linux.** Builds stay on EAS (cloud, profile
`production`), so no Mac and no Xcode are needed; there is no Xcode Cloud.

**The part you will use most is the listing: `scripts/appstore.sh`** (text, screenshots, category, age rating,
review contact). Building and uploading the binary is EAS's job (`npm run build-ios` / `eas submit`, as before);
`release-ios.sh build|testflight` exist but are optional. What `release-ios.sh` still adds on top of EAS is
`check` (the compliance gate), `submit` (stage the version with its listing and send it to App Review, using a
build EAS already uploaded), `status` and `review`.

## The usual flow, without building

```
scripts/appstore.sh new-version                     # the App Store version (app.json's) must exist; creates it if missing
scripts/appstore.sh pull --with-settings            # once: start from what App Store Connect has (commit it, apart from review-information.json)
scripts/appstore.sh from-listing                    # Play text -> iOS text (edit ios/appstore/listing-extra.json for subtitle/keywords/what's new first)
scripts/appstore.sh validate && scripts/appstore.sh audit
scripts/appstore.sh plan --with-settings            # read-only diff
scripts/appstore.sh up --with-settings              # apply (asks)
scripts/appstore.sh screenshots from-captures       # or put your own PNGs in ios/appstore/screenshots/<locale>/iphone|ipad
scripts/appstore.sh screenshots plan                # validates sizes locally, then a dry run against App Store Connect
scripts/appstore.sh screenshots up                  # replaces the sets (asks)
scripts/release-ios.sh submit --latest --dry-run    # after EAS uploaded the build: what is still missing for review
scripts/release-ios.sh submit --latest              # send it to App Review (asks)
```

| Script                      | Google Play counterpart      | Does                                                                                                  |
| --------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| `scripts/setup-asc.sh`      | `setup-gplay.sh`             | Installs asc (pinned, SHA-256 checked), signs in, checks the app and group.                           |
| `scripts/release-ios.sh`    | `release-android.sh`         | `check`, `build`, `testflight`, `submit`, `status`, `review`.                                         |
| `scripts/appstore.sh`       | `play.sh`                    | The listing as files: `pull`, `plan`, `up`, `validate`, `audit`, `from-listing`.                      |
| `scripts/appstore-guard.sh` | `gplay preflight` + its gate | The compliance gate (`appstore_guard_gate.py`); known false positives in `appstore-guard-known.json`. |
| `scripts/lib/asc-common.sh` | `gplay-common.sh`            | Shared helpers: the `musclog` profile, app id from `eas.json`, versions from `app.json`.              |

## Setup (new machine)

One-time, in App Store Connect (only you can do these):

1. **An API key**: Users and Access → Integrations → App Store Connect API → Team Keys → (+), name
   "Musclog CLI", access **App Manager** (TestFlight, metadata, submissions). Download the `.p8` straight away
   (Apple offers it once) to `~/keys/musclog-asc-AuthKey.p8` (or keep Apple's `~/keys/AuthKey_<KEYID>.p8`
   name), outside the repo, and note the **Key ID** and the **Issuer ID** (shown above the table).
2. **A TestFlight group** for new builds (TestFlight → Internal Testing → (+)), if the app has none. Or:
   `asc testflight groups create --app 6761317034 --name "Internal Testers" --internal --access-all-builds`.

Then, on each machine:

```
scripts/setup-asc.sh --key-id KEYID --issuer-id ISSUER_ID      # later runs need no options
scripts/setup-asc.sh --group "Internal Testers"                 # when there is more than one group
scripts/setup-asc.sh --bypass-keychain ...                      # a machine without a system keychain
```

It is safe to run again. It installs asc into `~/.local/bin` (downloaded to a temp folder and checked against
the SHA-256 recorded in `lib/asc-common.sh`, never piped to a shell), signs in under the profile **`musclog`**
(`MUSCLOG_ASC_PROFILE` overrides; a plain `ASC_PROFILE` in your shell is ignored on purpose, so this repo never
acts as another app) and puts back whichever profile was the machine's default. It checks that the app with
bundle id `com.werules.logger` is the `ascAppId` in `eas.json` (the one place the app id lives), that the
TestFlight group exists (its name goes to `ios/appstore/app.json`, committed, nothing secret) and prints what
is still **MISSING**. With `--bypass-keychain` the profile is stored in `~/.asc/config.json`; then export
`MUSCLOG_ASC_BYPASS_KEYCHAIN=1` in your shell profile. Every script exports `ASC_PROFILE=musclog`,
`ASC_STRICT_AUTH=true`, `ASC_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1`. For an ad hoc command:
`ASC_PROFILE=musclog ASC_STRICT_AUTH=true asc ...`.

## Releasing

Like the Android scripts, nothing here bumps the version: `npm run bump-app-version` does (it keeps
`app.json`, the Android and the iOS native files in step, and renames `ios/appstore/metadata/version/<old>` to the
new version; `expo.ios.buildNumber` must rise with every upload of one version).

```
npm run bump-app-version                              # you bump; the scripts never do
scripts/release-ios.sh check                          # offline: versions, the compliance gate, a signed-in profile
scripts/release-ios.sh check --online                 # also: the key is valid, the build number is above App Store Connect's
scripts/release-ios.sh build                          # check, then an EAS production build; writes .release/musclog-<v>-<build>.ipa
scripts/release-ios.sh testflight --dry-run           # prints what would run, builds and uploads nothing
scripts/release-ios.sh testflight [--group NAME]      # check --online, build, upload, wait for processing, add to the group
scripts/release-ios.sh testflight --skip-build [--ipa FILE]
scripts/release-ios.sh submit --latest --dry-run      # what staging would change, and asc validate's verdict
scripts/release-ios.sh submit --latest                # stage the version, validate, send to App Review (asks first)
scripts/release-ios.sh status                         # builds, TestFlight, review and release in one table
scripts/release-ios.sh review                         # App Review's state and the next step
```

- **`build`** runs `eas build --platform ios --profile production --non-interactive --wait --json` on the
  committed `project.pbxproj`. It deliberately does not run `scripts/prepare-for-eas.js` (which `npm run
build-ios` does): that script is stale, strips the `ExpoWidgetsTarget` dependency out of the project and makes
  EAS fail with "Cannot read properties of undefined (reading '<id>')". If that error ever shows up, `git status`
  will show a modified `project.pbxproj`; `git checkout` it. EAS builds iOS locally only on a Mac, so there is
  no `--local`. It needs EAS credentials set up once (`npm run eas-login`; the first build may have to be
  interactive).
- **`testflight`** uploads the `.ipa` with `asc builds upload` (EAS's `submit` asks for an Apple login unless EAS
  holds an API key; `--eas-submit` uses it anyway), waits for Apple to process it, then adds the build to the
  group(s). `--group` and `testflightGroup` in `ios/appstore/app.json` take a comma-separated list
  (`"Main Testers,Main External Testers"`). Internal groups need no review. **External groups need Beta App
  Review**: add `--beta-review` and the script submits the build for it (`asc builds add-groups --submit
--confirm`). App Store Connect must have the beta app information (description, feedback email, contact) and
  "What to test" filled in once, or `asc` stops before submitting. Later builds of an approved version usually
  reach external testers without a new review.
- **`submit`** stages the version (creates it if needed, applies `ios/appstore/metadata`, attaches the build),
  runs `asc validate`, which must pass (age rating, privacy policy URL, screenshots, review contact, export
  compliance…), then creates the review submission and sends it. `--dry-run` stops after the validation report.
  After approval the version is released by its release setting in App Store Connect (manual by default).
- `ITSAppUsesNonExemptEncryption` is `false` in `app.json`, so builds do not wait on export compliance.

## On-device AI and the listing (2026-11-23)

Same rule as Android: the on-device AI collects nothing, and the model download only exposes the IP address to Hugging Face (no App Privacy label change). The app links `llama.rn`, whose config plugin adds the `kernel.extended-virtual-addressing` and `kernel.increased-memory-limit` entitlements only when a prebuild runs with `EAS_BUILD_PROFILE=production` or `NODE_ENV=production`. **The committed `ios/MusclogLiftLogRepeat/*.entitlements` does not have them** (checked 2026-12-03), and a build uses that committed file. They are also not capabilities of the App ID (`asc bundle-ids capabilities list`: `IN_APP_PURCHASE`, `PUSH_NOTIFICATIONS`, `USERNOTIFICATIONS_TIMESENSITIVE`, `APP_GROUPS`, `ASSOCIATED_DOMAINS`, `HEALTHKIT`), so adding the entitlements without first enabling Increased Memory Limit and Extended Virtual Addressing on the App ID makes the provisioning profile disagree with the app and fails the build. Today's builds run the downloaded model without them; decide on a device with the 1.2B model whether iOS needs them, then enable both capabilities, run `npm run prebuild:ios` with `NODE_ENV=production`, keep only the entitlements change (`git ls-files -d android ios | xargs git checkout --` for the rest), re-run `scripts/appstore-guard.sh` and check the privacy manifest test. Listing text describes only what the iOS build does: Apple Intelligence on iOS 26 or the downloaded model, never Android or Google Play.

## First submission (2026-12-05)

Version 2.19.10, build 377, sent to App Review with the `musclog_premium_monthly` subscription (submission `a3ff5f05-0af7-4d74-abd9-04adaa60d1b3`). Every answer here has to stay true of the app and the privacy page.

- Release: automatically after approval.
- Price: free. Countries: all except **China mainland** (the listing names ChatGPT and Claude) and **France** (Apple may ask for its encryption declaration, since the app ships its own AES; add France once that is checked). New countries are added automatically.
- Category Health & Fitness; copyright "2026 Jubinganga Supply"; content rights `USES_THIRD_PARTY_CONTENT`; age rating 16+ from `age-rating.json`, social media No.
- Regulated medical device: No. App Privacy: published with the eight types in the table under "What stays in App Store Connect".
- The subscription and its group show "Musclog Iron" (the internal reference name is still "Musclog Premium"). The supporter purchases were not attached.

What the scripts could not do, done with `asc` directly:

- `appstore.sh` only handles the version in `app.json`; an older build needs `asc metadata push` and `asc screenshots upload` with `--version`, from a copy of the metadata.
- The first version takes no "What's New", so that copy leaves `whatsNew` out.
- `release-ios.sh submit` adds only the app version. A first subscription goes in with `asc review items-add --item-type subscriptionGroupVersions` and `subscriptionVersions` before `submissions-submit`.
- App Privacy and the medical device answer need an Apple web login (`asc web auth login`, then `asc web privacy plan|apply|publish` and `asc web apps medical-device set`).

## The compliance gate

Every `check` (so every `build`, `testflight` and `submit`) runs `scripts/appstore-guard.sh`: the vendored
[app-store-compliance](../.agents/skills/app-store-compliance/VENDORED.md) guard, run standalone (project path
as the argument, stdin closed). It fails on a finding at **high or worse** that is not a known false positive.

- **It scans a snapshot of the app's own sources, not the checkout.** The guard has no exclude option and reads
  every `.json`/`.ts`/… under the root, including the vendored skill's own rule files, whose regexes then match
  themselves (ODR, ATT, donation links, geofencing, dynamic code loading, `QUERY_ALL_PACKAGES`, the removed
  age-rating endpoint). The same files also satisfy its "is the fix present?" checks (`StoreKit`,
  `deleteAccount`, …), which hides real findings. The snapshot is what git lists minus the agent folders, docs, model-training folders,
  dev scripts, the website, tests, mocks, the lockfile and store assets (`EXCLUDED_TOP` / `EXCLUDED_PREFIXES` in
  `appstore_guard_gate.py`), plus `public/.well-known` (the Universal Links proof). `--tree` scans the folder as
  it is, like running the guard by hand; `--raw` prints the guard's own report.
- **Only iOS findings gate.** Ids starting `GOOGLE-`, `ANDROID-` or `WEB-`, and findings in `android/`, are
  printed (marked "other store") but do not fail an App Store release; `--all-platforms` counts them.
- **Known false positives** live in `scripts/appstore-guard-known.json`: guard finding `id`, optional `file`
  prefix, the day it was `checked`, and a `reason`. The gate still prints them, with the reason, and warns when
  an entry is older than 180 days. The guard reports only the **first** file it matches, so a known entry
  cannot hide a second hit by itself: after touching the area run `scripts/appstore-guard.sh --raw`. Add an
  entry only after reading the code; never to make a gate pass.
- Exit codes: 0 clear, 1 a blocking finding, 2 the guard did not scan (missing, `NOT CHECKED`, or its report
  format changed). The gate reads `Summary. critical=N high=N medium=N` and refuses to clear when it parsed a
  different number of findings.
- It does not replace the human checks in the skill's `SKILL.md` (privacy labels that match the app, review
  notes, age rating questionnaire, screenshots).

## Store listing as files

Desired state lives in `ios/appstore/` (committed): `metadata/app-info/<locale>.json` (name, subtitle,
privacyPolicyUrl) and `metadata/version/<X.Y.Z>/<locale>.json` (description, keywords, promotionalText,
supportUrl, marketingUrl, whatsNew), asc's canonical layout. A field left out is not touched on App Store
Connect; nothing is ever deleted (no `--allow-deletes`).

```
scripts/appstore.sh pull            # App Store Connect -> repo; replaces ios/appstore/metadata (pulled aside first)
scripts/appstore.sh from-listing    # Play listing -> ios/appstore/metadata
scripts/appstore.sh validate        # offline limits and other-platform lint + asc's own validator with --check-urls
scripts/appstore.sh audit           # App Review's metadata rules (vendored metadata-audit.py), offline
scripts/appstore.sh plan            # repo vs App Store Connect (asc metadata push --dry-run); changes nothing
scripts/appstore.sh up              # lint, show the plan, ask, apply (--if-exists update); --yes skips the question
scripts/appstore.sh new-version     # create the App Store version for app.json's version if it does not exist
scripts/appstore.sh screenshots ... # see "Screenshots" below
```

`from-listing` (`scripts/appstore-listing-metadata.py`) keeps the Play listing the one place the store text is
written:

| App Store field                                  | Source                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name` (30)                                      | `android/play/metadata/<locale>/title.txt`                                                                                                                                                                                                                                                                                                                                                                     |
| `promotionalText` (170)                          | `short_description.txt`                                                                                                                                                                                                                                                                                                                                                                                        |
| `description` (4000)                             | `full_description.txt`, Play's `<b>` tags removed                                                                                                                                                                                                                                                                                                                                                              |
| `subtitle` (30), `keywords` (100)                | `ios/appstore/listing-extra.json` (committed, all ten locales): `{"<apple locale>": {"subtitle": "…", "keywords": "a,b,c", "whatsNew": "…"}}`. Play has none of them, so a locale without an entry leaves the field out and App Store Connect keeps its own. Keywords do not repeat words from that locale's title (`appstore.sh audit` flags it); the `whatsNew` text is release copy, rewrite it per version |
| `privacyPolicyUrl`, `supportUrl`, `marketingUrl` | the website: `contactWebsite` in `android/play/app.json` plus the `privacy` and `contact` paths in `components/website/websiteRoutes.json`                                                                                                                                                                                                                                                                     |

Play locales map to Apple's (`ru-RU`→`ru`, `it-IT`→`it`, `pl-PL`→`pl`, `tr-TR`→`tr`, `zh-CN`→`zh-Hans`,
`zh-TW`→`zh-Hant`, `es-419`→`es-MX`; the table is `LOCALES` in the script and an unknown locale fails). It
refuses anything over Apple's limits and any text that names Android, Google Play, the Play Store or Wear OS
(App Review 2.3.10), and writes nothing unless every locale passes. One term is rewritten instead of refused:
Play's "Health Connect" (Android's health store) becomes "Apple Health", with a note per locale; read the
result. Everything else is copied as is, so **review the iOS text before the first `up`**: the Play copy
describes features by their Android names, and App Store text should describe only what the iOS build does.

**Settings scopes (`--with-settings` on `pull`, `plan`, `up`).** Adds asc's opt-in files
`categories.json` (primary/secondary category), `age-rating.json` (the questionnaire) and
`review-information.json` (the App Review contact and notes). `pull --with-settings` is the way to start: it
shows you the current values, then you edit the files and `up --with-settings` pushes them (asc reads each value
back and fails when App Store Connect disagrees). `review-information.json` holds a name, phone and email, so
it is **gitignored** (a public repo); a demo account password is never written, only `@env:ASC_DEMO_ACCOUNT_PASSWORD`
(Musclog needs no demo account). `categories.json` sets only `primaryCategory` (`HEALTH_AND_FITNESS`); pick a secondary one deliberately in App Store Connect rather than from a guess. Set the age rating from the app's real behaviour (the compliance skill's
"2026 age rating questions"); `asc age-rating edit --app 6761317034 --all-none` is the starting point, then
override what applies (AI chat, health topics, user-generated content: none).

**Age rating, live against the repo (read 2026-12-03 with `asc age-rating view`).** `age-rating.json` says what Musclog is: `ageAssurance` false (the birthday is optional and nothing is gated on it), `parentalControls` false, `ageRatingOverrideV2` `SIXTEEN_PLUS` (the stated minimum age, `MINIMUM_APP_AGE`). App Store Connect still held `ageAssurance` true, `parentalControls` true and `ageRatingOverrideV2` `NONE`, so `plan --with-settings` shows those three differences until `up --with-settings` pushes the file. `datingAndRelationships` and `sharedLocation` (the 2026 questions; `asc validate` reports them as `age_rating.missing_field`) are empty there and **asc 6.3.0 cannot set them** (not a flag, not in the `age-rating.json` scope, not in the API schema it ships): answer both in the App Store Connect web page, "None" for dating and relationships and "No" for shared location, the app having neither.

**`new-version`** runs `asc versions create --if-exists skip` for `expo.version`: the listing and screenshots
attach to an App Store version, and uploading a binary does not create one.

**The version folder is app.json's version, and the scripts refuse anything else.** `metadata/version/<X.Y.Z>/` must be named `expo.version` (the version `new-version` creates and `plan`/`up` push to): `meta_version` in `appstore.sh` fails `validate`, `plan` and `up` on a folder left over from an older pull, and `from-listing` refuses to rewrite one. The listing once sat in `2.6.2` while the app was 2.16.x, so a push would have gone into that old version. `npm run bump-app-version` renames the folder itself (`renameAppStoreVersionFolder`, `scripts/bump.js`; a folder named after some other version is left alone); after a hand-edited version, rename it (`mv metadata/version/<old> metadata/version/<new>`) or `pull` it. Pinned by `scripts/__tests__/appstorePublishing.test.ts` and `scripts/__tests__/bump.test.ts`.

`whatsNew` comes from `listing-extra.json` too (`{"en-US": {"whatsNew": "…"}}`); it is release copy, so rewrite
it for each version (Apple requires it from the second version on).

### What `appstore.sh audit` reports on purpose

`audit` (the vendored `metadata-audit.py`) has no suppression list, so these stay in its output; each was read and decided (2026-11-18):

- **`BOTH-PLACEHOLDER` is not expected**: the audit matches its placeholder words as plain substrings, so "todo" (Spanish and Portuguese for "all", also inside "todos") fired on `es-ES` and `pt-BR`. Those two listings are worded without it ("el resto", "a cada mês", "historial completo"), and `scripts/__tests__/appstoreListingPlaceholders.test.ts` fails when a Play text or a `listing-extra.json` value contains any word of the audit's `PLACEHOLDER` list. A new string that trips it is reworded, not added here.
- **`APPLE-3.1.2-MISLEADING-PRICING`**: the listing used to trigger it with "no subscription"; since 2026-11-20 the copy says everything except the optional hosted AI allowance is free and carries the 3.1.2(c) disclosures (monthly, auto-renewing, cancel in the store account, Terms link, no price). If the guard still reports it, fix the wording, do not add a known entry.
- **`CHINA-AI-REFERENCES` (ChatGPT/Claude, all locales)**: kept on purpose. The line "build a plan or describe a meal in ChatGPT or Claude and bring it into Musclog" is the description of a shipped feature (`utils/aiWorkoutPlan/`, `utils/aiFoodLog/`). The rule only matters for the China mainland storefront: leave that territory out of the app's availability in App Store Connect, or neutralise that one bullet before adding it.
- Text that describes a platform feature is written so it is true on both stores (app lock is "biometrics or passcode", not "fingerprint or PIN"; "Health Connect" becomes "Apple Health" in the converter). Do not reintroduce platform-specific wording in the Play text.

### Before the first TestFlight/submit

`app.json` gives the local-network permission a Musclog string (`ios.infoPlist.NSLocalNetworkUsageDescription`: it is for reaching an AI model on the user's own network). `expo-dev-client`'s config plugin keeps a description that already exists, and its release build phase deletes only one that still reads "Expo Dev Launcher" plus the `_expo._tcp` Bonjour service, so a release build keeps the Musclog string and drops the dev-launcher service (the committed `Info.plist` still lists `_expo._tcp` for debug builds). Pinned by `utils/__tests__/iosPrivacyConfig.test.ts`. Still worth one look at the production `.ipa` (`unzip -p <ipa> 'Payload/*.app/Info.plist'`) once a build exists.

`app.json` also declares the shipped languages for iOS (`expo-localization` `supportedLocales.ios`, which writes `CFBundleLocalizations`), so the App Store's Languages row lists every bundled app language (ten since the German, French, Italian, Polish and Turkish work; the store text names all ten) instead of English alone, and declares no remote-push background mode (every notification is scheduled locally).

## Screenshots

`ios/appstore/screenshots/<apple locale>/iphone/*.png` fills the `IPHONE_65` set (1242×2688 or 1284×2778 px) and
`.../ipad/*.png` the `IPAD_PRO_3GEN_129` set (2048×2732 or 2064×2752 px), up to 10 each, in file-name order.
Both are produced by one command, `npm run screenshots:app-store-listing` (builds the web app once; `npm run
screenshots:app-store-iphone` and `npm run screenshots:app-store-ipad` do one half). `npm run
screenshots:store-missing` generates only what is not there yet, for this store and Google Play (`-- --list` shows
the steps first).

```
scripts/appstore.sh screenshots from-captures [--from DIR] [--locale en-US] [--kind iphone|ipad]
scripts/appstore.sh screenshots validate    # offline: sizes, formats, duplicates (asc screenshots validate)
scripts/appstore.sh screenshots plan        # validate, then asc's dry run (what would be deleted and uploaded)
scripts/appstore.sh screenshots up          # asks, then REPLACES each set with the local folder
scripts/appstore.sh screenshots list        # what App Store Connect has now
```

- **iPhone: designed frames, eight per language.** The Playwright config `playwright.app-store-phone.config.ts` runs
  the Play phone spec at 440×956 CSS px × 3 (1320×2868, an iPhone 17 Pro Max screen) into
  `screenshots/app-store-listing/iphone/<locale>/`; `scripts/google-play-phone-screenshots.js render --target
appstore` places each capture in a 3D iPhone 17 Pro Max with a caption (the design is
  `screenshots/app-store-listing/iphone.osg.json`, an Open Screenshot Generator project: boards 2568×5556, rendered at
  1284×2778) and writes `ios/appstore/screenshots/<apple locale>/iphone/NN-<screen>.png` for each of the ten
  languages (Apple names `it`, `pl`, `ru` and `tr` without a region). The captions and the screen order are Play's, and a Jest test pins that both designs carry the same text and
  that none mentions Android, Google Play or Health Connect; a screen or caption that is only true on one platform
  gets its own text in `iphone.osg.json`. A render replaces the numbered files of those folders and removes any other
  (a stale screen never stays on the store). A render needs WebGL: see the `screenshots:app-store-listing`
  bullet in `AGENTS.md` for the software-GL Chromium wrapper (`MUSCLOG_CHROMIUM_PATH`), and
  `npm run screenshots:app-store-iphone:studio` edits the design visually.
- **iPad: unframed captures, four, in each of the ten app languages.** `app.json` has `supportsTablet: true`, so App Store Connect asks for iPad
  screenshots too. `playwright.app-store-ipad.config.ts` runs the Play tablet spec at 516×688 CSS px × 4 (2064×2752)
  into `screenshots/app-store-listing/ipad/<locale>/NN-<screen>.png` (home, workout, food, goals; the project's `perLocale` metadata makes the spec loop over every bundled language, switching through Settings like the phone spec). The viewport is
  deliberately narrow: from 1024 CSS px up the web build draws the website's desktop shell (QR code, store links)
  around the app (`global.css`, `min-width: 1024px`, not the user agent). `scripts/appstore.sh screenshots
from-captures --kind ipad` copies one locale into `ios/appstore/screenshots/<apple locale>/ipad/`, replacing the folder (`npm run screenshots:app-store-ipad:sync` does all ten).
  Whether the app should declare iPad support at all is the owner's call (a build-config change); these captures
  exist so the store requirement can be met.
- `from-captures` copies the numbered `NN-name.png` files of `--from DIR` (default for `--kind ipad`:
  `screenshots/app-store-listing/ipad/<locale>`; `--kind iphone` has no default, since the iPhone set is rendered) and
  replaces the target folder. The raw captures of the app-store suite (`npm run screenshots`,
  `screenshots/app-store/<theme>/portrait-6.7/`) are web-layout working files and not a store source: the web build has no phone-only
  rows (the Devices row for Bluetooth sensors is hidden there), so what it shows is not what the app shows.
- `screenshots up` runs with `--replace --confirm` per set; `plan` shows the deletions first.

## Troubleshooting

- **`asc profile 'musclog' is not signed in`**: run `scripts/setup-asc.sh`. On a machine without a keychain add
  `--bypass-keychain` and export `MUSCLOG_ASC_BYPASS_KEYCHAIN=1`, or every later call looks in the keychain.
- **`asc` is not the App Store Connect CLI**: another program named `asc` is first on `PATH`.
- **401 / "forbidden"**: the key's role is below App Manager, or it was revoked; `asc auth doctor` and
  `asc auth status --validate`.
- **`build number N is not above the highest uploaded`**: bump (`npm run bump-app-version`) and rebuild.
- **The build stays "Processing" or "Missing compliance"**: `asc status --app 6761317034`; the export
  declaration comes from `ITSAppUsesNonExemptEncryption` in `app.json`.
- **The gate exits 2**: the guard did not scan; read the message (`--raw` shows its output). After upgrading the
  vendored guard, compare `appstore_guard_gate.py --raw` with the parser (`parse()`).
- **A finding you believe is false**: read the code it points at (the guard's `file.` line names only the first
  match), then add it to `appstore-guard-known.json` with the reason.
- **`asc release stage` stops on `asc validate`**: it lists what is missing (age rating, review contact,
  screenshots, privacy policy URL); fix it in App Store Connect and run `submit` again, it resumes.

## What stays in App Store Connect

Pricing and availability, the App Privacy ("nutrition label") answers, the export compliance questions and the
release setting. (The category, age rating and review contact are reachable with `--with-settings`.) The app stores everything on the device and sends food lookups, crash reports (Sentry, can be turned
off) and AI requests to the services the person picks, plus the optional Musclog free tier, which forwards through
OpenRouter to Google Gemini on free quota (Google may use it to improve its products); keep the privacy labels consistent with that and with `expo.ios.privacyManifests` in `app.json`.

**Premium (decided 2026-11-20, nothing shipped yet):** `expo.ios.privacyManifests` now also declares Purchase History and Device ID (`rc_id`), both not linked, no tracking, App Functionality (pinned by `iosPrivacyConfig.test.ts`); answer the App Store Connect labels the same way, and RevenueCat's SDK manifest must be seen merged after `npm run prebuild:ios` on a Mac. The review note says: no account can be created in the app (a device-derived id, no email or name), so 5.1.1(v) does not apply, "Reset Premium" forgets the device key and enrollment, and the subscription is managed in the App Store; a Restore purchases button is in the Premium screen; the free tier and own-key AI need no purchase. The description carries the 3.1.2(c) text (monthly, auto-renewal, cancel at least 24 hours before renewal, Terms link) with no price: the price shown is the store's own string.

### App Privacy labels, the whole list (from the manifest, 2026-12-03)

`expo.ios.privacyManifests` (and the committed `PrivacyInfo.xcprivacy`) declares eight collected types, all **not linked to identity and not used for tracking**; App Store Connect's answers must be these. The Premium section below explains the last three. The App Store Connect side cannot be read with `asc`, so compare it by eye in App Privacy.

| Label                             | Purposes                     | Why it is declared                                                                                                                                      |
| --------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health & Fitness → Health         | App Functionality            | Synced Apple Health entries (weight, body fat, height, energy, steps) can be part of an AI request to the provider the person chose or to Musclog Iron. |
| Health & Fitness → Fitness        | App Functionality            | Workouts and exercise history in the same AI requests (coach, plan and meal features).                                                                  |
| User Content → Photos or Videos   | App Functionality            | Meal and label photos sent for an AI estimate.                                                                                                          |
| User Content → Other User Content | App Functionality            | Chat text, workout, nutrition and body details in AI requests.                                                                                          |
| Diagnostics → Crash Data          | App Functionality            | Sentry, can be turned off in Settings.                                                                                                                  |
| Purchases → Purchase History      | Analytics, App Functionality | RevenueCat.                                                                                                                                             |
| Identifiers → User ID             | Analytics, App Functionality | RevenueCat's custom app user id (`rc_id`).                                                                                                              |
| Identifiers → Device ID           | App Functionality            | The same per-install `rc_id`, also sent to the Premium Worker. Not the advertising id.                                                                  |

Not declared: food lookups (a typed search or a barcode sent to Open Food Facts or the USDA), answered in real time with nothing about the person kept by Musclog; Apple counts data as collected only when it is kept beyond the request, so confirm that reading when entering the labels. The committed `PrivacyInfo.xcprivacy` also lists UserDefaults reason `C56D.1`, which `app.json` does not; it is harmless (a reason that is declared but unused is not rejected) and `npm run prebuild:ios` on a Mac shows whether the Expo template adds it.

### Premium: App Privacy labels and App Review notes (drafted 2026-11-21)

**App Privacy labels** (maintainer enters them; they must match `expo.ios.privacyManifests`, which `iosPrivacyConfig.test.ts` partly pins). Everything below: not used for tracking, not linked to the person's identity (there is no account); the purposes are in each row.

| Label                               | Answer                | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purchases → Purchase History        | Collected, not linked | RevenueCat reads subscription state from the store. Purposes **Analytics and App Functionality** (RevenueCat's App Privacy guide: "All RevenueCat users must select these two options").                                                                                                                                                                                                                                                                   |
| Identifiers → User ID               | Collected, not linked | The app user id given to RevenueCat is a custom id (`rc_id`, a hash of an on-device key): RevenueCat's guide says a custom app user ID means selecting User ID. Purposes Analytics and App Functionality.                                                                                                                                                                                                                                                  |
| Identifiers → Device ID             | Collected, not linked | The same per-install `rc_id`, which also identifies the device to the Premium Worker. Not the advertising id. App Functionality.                                                                                                                                                                                                                                                                                                                           |
| User Content → Other User Content   | Collected, not linked | Chat text and workout, nutrition and body details sent through Premium to the Worker and the AI gateway, OpenRouter or Otari (processors, zero-retention providers, nothing stored). **Photos or Videos** (also collected, not linked, App Functionality): meal photos go through Premium too, since hosted vision has been on since 2026-11-23. `app.json` and `PrivacyInfo.xcprivacy` already list it for the other AI routes, so no new type is needed. |
| Diagnostics → Crash Data (existing) | Collected, not linked | Unchanged (Sentry, can be turned off; the Worker also reports content-free errors).                                                                                                                                                                                                                                                                                                                                                                        |

`app.json` `expo.ios.privacyManifests` and the committed `ios/MusclogLiftLogRepeat/PrivacyInfo.xcprivacy` carry the same list (regenerated on 2026-11-22: the committed file had lacked Purchase History and Device ID since the Premium work, and `iosPrivacyConfig.test.ts` now checks every collected type of `app.json` is in it). Everything above: not used for tracking, not linked to the person's identity (there is no account). The RevenueCat iOS SDK ships its own privacy manifest: after `npm run prebuild:ios` on a Mac, read the merged result (`ios/` build output, or `Pods/RevenueCat/.../PrivacyInfo.xcprivacy`) and make sure no collected type or required-reason API appears that the app-level manifest lacks. Re-run `scripts/appstore.sh audit` and `scripts/release-ios.sh check` afterwards.

**App Review notes** (describe only; no demo account exists because there is no account):

1. No account can be created in the app: no email, name or login. Premium is tied to a device-derived identifier made on the device, so guideline 5.1.1(v) (account deletion) does not apply. "Reset Premium on this device" (the Premium card in AI settings opens the Premium screen) forgets this device's key and enrollment; it does not cancel the subscription.
2. Premium is one auto-renewing monthly subscription for a hosted AI allowance. Everything else, including the free AI route and own-key providers, needs no purchase. The price shown is the App Store's own string; the 3.1.2(c) text (what it gives, monthly, auto-renewal, cancel at least 24 hours before renewal, Terms and Privacy links) is in the description and in the Premium screen.
3. **Restore Purchases** is the "Restore purchases" button in the Premium screen (the Premium card in AI settings). It is also how a second device is added. Manage or cancel: the "Manage subscription" button opens the App Store's subscriptions page.
4. To see it: sign in with a sandbox Apple Account on the review device and subscribe in the Premium screen. The nine other languages follow the system language.
5. Family Sharing is off; there are no offers or free trials.
6. Permissions, each optional and asked in context: camera (barcode and label scanning, AI meal photos, optical transfer), microphone and speech recognition (hold-to-talk on the centre button, recognised on the phone), Face ID (the app lock), Bluetooth (a motion sensor the person adds under Settings → Devices, asked for only when they search or connect; the `bluetooth-central` background mode lets a connected sensor stay linked while the app is in the background, and the listing and review notes never promise that a recording continues while the screen is off), local network (an AI server the person runs themselves, off unless set up), Apple Health (sync of weight, nutrition, workouts and body metrics; cycle data is written only when the person exports it), notifications (every one is scheduled on the phone; there is no remote push).
7. The location usage string exists only because a bundled library contains location code; Musclog never requests location.
8. AI is optional and never needed to use the app. Each option (own key, local server, on-device, the free option for 18+, Musclog Iron) asks first, naming where the data goes, and every AI answer is labelled as possibly wrong.
9. While supporter purchases are not sold on iOS (`SUPPORTER_IOS_SELLING_IN_RELEASE` is `false`) the notes say nothing about them; see "Supporter purchases".

## Supporter purchases (non-consumables, created 2026-11-30)

| Product id                 | App Store Connect id | Price (base territory Netherlands) |
| -------------------------- | -------------------- | ---------------------------------- |
| `musclog_supporter_small`  | 6840899753           | €1.00                              |
| `musclog_supporter_medium` | 6840900071           | €3.00                              |
| `musclog_supporter_large`  | 6840899917           | €5.00                              |

All three are `READY_TO_SUBMIT`: ten localizations, every territory, Family Sharing off, and a review screenshot rendered from the web fixture "Open Supporter Modal (Ready)". Apple reviews the first non-consumable only together with an app version, and the app **does not sell them in an iOS release build** yet. Before submitting the first public version:

1. Set `SUPPORTER_IOS_SELLING_IN_RELEASE` to `true` (`utils/supporter/supporterAvailability.ts`) in the build that is submitted, then run `scripts/appstore.sh from-listing`. The converter leaves the Play text's one-line supporter paragraph (the one after the Musclog Iron section) out of the iOS description while the constant is `false` and puts it back when it is `true` (2.3.1: the text describes only what the build sells), and `scripts/__tests__/appstorePublishing.test.ts` fails when the committed iOS descriptions and the constant disagree. The three purchases are `READY_TO_SUBMIT` in App Store Connect and stay unattached while selling is off.
2. Attach the three purchases to the version.
3. Add to the App Review notes: "Settings, Help & feedback, Support Musclog: three optional one-time purchases that each give the same supporter badge on the profile and the app icon. They unlock no features and are separate from the Musclog Iron subscription. Restore purchase is on the same screen."

App Privacy labels: unchanged (Purchase History, User ID and Device ID are already listed for RevenueCat). App Store Server Notifications must point at RevenueCat (set for Production and Sandbox, Version 2, as of 2026-11-30).

## The Premium identity harness build

`eas build --profile premium-harness` (extends `production`, sets `EXPO_PUBLIC_PREMIUM_HARNESS=1`) makes the build that runs the RevenueCat sandbox matrix (`docs/PREMIUM_WORKER.md` → Running G2 and G9). It goes to TestFlight only, never to App Review or a release. The app links `react-native-purchases` (it adds its own privacy manifest), so the App Privacy labels must disclose the RevenueCat SDK before a release that contains it; re-run the compliance guard then.

## ASO research (read-only, 2026-12-02)

Until the first public version is approved (submitted 2026-12-05), its own rank rows read `not_listed` and `asc reviews` is empty; keyword, competitor and listing research work from public storefronts regardless. `npm run aso:audit` reads `ios/appstore/` and proposes the keyword field; it never writes. Overview, sources and the ledger: `docs/ONLINE_PRESENCE.md` → App store optimization (ASO).

- **`asc` is behind an allowlist** (`ASC_ALLOWED_COMMANDS`, `scripts/aso/sources/asc.js`, pinned by a test): version, auth status, status, `reviews` (list, ratings, summarizations, digest), `analytics` (requests, view, reports view, instances links, segments, download, compare: it lists requests and never creates one), `insights weekly`, `metadata keywords audit`, `apps search-keywords list`, `optimize keywords rank|score|discover`, `optimize search plan`, `product-pages custom-pages list`, `product-pages experiments list` and `app-tags list`. Anything else is refused before it runs, as is `--confirm`, `--yes`, `--force` or `--submit` (also in the `--flag=value` form).
- **Apple popularity** needs Apple Ads: an ads profile, an ad account and a genre (`MUSCLOG_ASO_ADS_PROFILE`, `MUSCLOG_ASO_AD_ACCOUNT`, `MUSCLOG_ASO_GENRE`, or `aso.asc` in `.presence/config.json`) for `asc optimize keywords score`. It has not been run with real credentials; without them the digest labels popularity as the autocomplete heuristic or unavailable.
- **The keyword field is 100 bytes**, not characters, per [Apple's reference](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information); App Store Connect is the final validator. The proposal is comma separated without spaces, leaves out words already in the name and subtitle (Apple indexes those) and any competitor name; check text with `node scripts/aso.js lint --store app-store --locale <locale> --field keywords --text "..."`. Apple does not index the description or the promotional text.
- **Tests and pages stay in App Store Connect**: [product page optimization](https://developer.apple.com/help/app-store-connect/create-product-page-optimization-tests/overview-of-product-page-optimization) tests icons, screenshots and previews (up to three treatments), and custom product pages are listed at "up to 70" per app by Apple's help. Both pages were read from summaries: confirm in App Store Connect before relying on the numbers.

## Store screenshots (rules moved from AGENTS.md)

- `npm run screenshots:app-store-listing`: builds once, then produces every image `ios/appstore/screenshots/` holds; `screenshots:app-store-iphone` and `screenshots:app-store-ipad` run one half (each also builds; `:capture`/`:render`/`:run`/`:sync` skip steps, `screenshots:app-store-iphone:studio` opens the editor). **iPhone** (`IPHONE_65`, 1284×2778, eight screens per language): `playwright.app-store-phone.config.ts` runs the Play phone spec (`tests/google-play-phone-screenshots.spec.ts`, which now reads its output folder from the project's `outputRoot` metadata) at 440×956 CSS px × 3 (1320×2868, an iPhone 17 Pro Max screen) into `screenshots/app-store-listing/iphone/<locale>/`, then `node scripts/google-play-phone-screenshots.js render --target appstore` composes them with `screenshots/app-store-listing/iphone.osg.json` (the Play design on a 3D iPhone 17 Pro Max, `deep-blue`; boards 2568×5556 scaled to 1284×2778) and writes `ios/appstore/screenshots/<apple locale>/iphone/NN-<screen>.png` for each of the ten languages (Apple folders `it`, `pl`, `ru` and `tr` carry no region), deleting any other numbered file in the folders it renders. Captions are the Play captions (same eight screens, same order) and the test pins that both designs carry identical text and name no Android, Google Play or Health Connect; **a caption or screen that is true on only one platform gets its own text in `iphone.osg.json`**. `--target play|appstore` and `--locales en-US,ru` work on `render` and `studio`; `OSG_VERBOSE=1` prints the editor's console. **A render needs WebGL**: Playwright's Chromium starts without a GL backend on this machine (`osg doctor` says "webgl: no context", and the run dies with "Cannot read properties of undefined (reading 'status')"), so point `MUSCLOG_CHROMIUM_PATH` at a wrapper script that execs that Chromium with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` (software WebGL, which is also what the design was made with). **iPad** (`IPAD_PRO_3GEN_129`, 2064×2752): `playwright.app-store-ipad.config.ts` runs the Play tablet spec at 516×688 CSS px × 4 (a viewport of 1024 px or wider makes the web build draw the website's desktop shell, QR code included, around the app: `global.css` keys it on `min-width: 1024px`, not on the user agent, so mobile emulation alone does not avoid it) into `screenshots/app-store-listing/ipad/<locale>/NN-<screen>.png` for every bundled language (home, workout, food, goals; unframed captures), and `screenshots:app-store-ipad:sync` runs `scripts/appstore.sh screenshots from-captures --kind ipad` per locale, replacing each `ios/appstore/screenshots/<apple locale>/ipad/`. `from-captures --kind iphone` needs an explicit `--from` and is only for raw captures: the app-store suite's own captures (`npm run screenshots`, `screenshots/app-store/<theme>/…`) are web-layout working files, **never a store source**: the web build has no phone-only rows (the Devices row for Bluetooth sensors is hidden there), so what it shows is not what the app shows. Nothing is uploaded; `scripts/appstore.sh screenshots validate` is the check and `up` stays an explicit request.
