# Online presence research

A feedback loop for getting more people to find Musclog: collect what Google says about the website and
the Play listing, find what is worth changing, change it, and look again later to see whether it worked.
The loop is a command-line tool (`scripts/presence.js`) plus the `musclog-online-presence-research` skill
(`.claude/skills/musclog-online-presence-research/`) that reads its output and proposes changes.

Everything here is **read-only**: it never changes Search Console, Analytics or Play. Keyword research,
rank tracking, competitor tracking and the listing audit for Google Play and the App Store are their own
part of the tool: see "App store optimization (ASO)" below.

## Sources

| Source             | What it gives                                                                                         | How                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Search Console     | queries, pages, countries, devices, positions, CTR, sitemap status, URL inspection                    | REST API, service account (`scripts/presence/searchConsole.js`)                   |
| Google Analytics 4 | landing pages, traffic sources and campaigns, store-button clicks, demo starts                        | Data + Admin API, same key (`scripts/presence/analytics.js`)                      |
| Google Play        | reviews, release health, and (with a bucket id) store-listing visitors and installs by country/source | the `gplay` CLI and profile of `docs/GOOGLE_PLAY.md` (`scripts/presence/play.js`) |
| Offline site audit | title/description lengths, locale coverage, sitemap gaps, blog frontmatter and body checks            | reads the repo (`scripts/presence/siteAudit.js`)                                  |
| Live sitemap check | the HTTP status of every sitemap URL on the live site (redirects, 404s, http downgrades)              | plain GET with redirects not followed (`scripts/presence/liveCheck.js`)           |

**GA4 undercounts on purpose.** The site sends analytics only after the visitor accepts the consent banner
(`utils/websiteAnalytics.web.ts`), so GA4 numbers describe the _shape_ of traffic (which pages lead to a
store click) and never the visitor total. Search Console does not depend on consent: use it for volume.
Play's Reviews API returns only the last week, so every run merges what it gets into
`.presence/play-reviews.json`. The Play Developer API has no search-term report.

## Setup (one time, about 15 minutes)

The tool authenticates as a Google service account, with read-only scopes. It can reuse the Play publishing
key (`~/keys/musclog-play-service-account.json`) or have its own at
`~/keys/musclog-presence-service-account.json` (`MUSCLOG_PRESENCE_KEY` overrides both). Never commit a key.

1. **Enable the APIs** in the service account's Google Cloud project (`npm run presence:check` prints the
   exact activation link for each one that is off): _Google Search Console API_, _Google Analytics Data API_,
   _Google Analytics Admin API_, and optionally _Google Play Developer Reporting API_ (crash and ANR rates).
2. **Search Console**: verify `musclog.app` (a Domain property, `sc-domain:musclog.app`, is best), submit
   `https://musclog.app/sitemap.xml`, then Settings → Users and permissions → add the service account's
   email (`presence:check` prints it) as a **Restricted** user.
3. **Google Analytics**: Admin → Property access management → add the same email as **Viewer**. The numeric
   property id is found by matching the site's measurement id (`G-176QWPGYFM`); set
   `MUSCLOG_GA4_PROPERTY` only if discovery fails. Splitting store clicks by store needs the event-scoped
   custom dimension `Store` (parameter `store`, Admin → Data display → Custom definitions; created
   2026-12-07). GA4 does not back-fill it, so earlier clicks count as "no store recorded", and without the
   dimension the report says why and keeps the rest.
4. **Play statistics (optional)**: Play Console → Download reports → Statistics → Copy Cloud Storage URI,
   and put it in `.presence/config.json` as `playStatsBucket` (or `MUSCLOG_PLAY_STATS_BUCKET`) in the
   `gs://pubsite_prod_<id>` form: `gplay` answers a bare `pubsite_prod_<id>` with a misleading 404 "bucket
   does not exist", while the `gs://` form reaches the bucket. The service account needs the account-level
   permission "View app information and download bulk reports (read-only)" (Users and permissions): the
   app-level "View app information (read only)" is not enough and the download then fails with a 403
   `storage.objects.list` denied.

`.presence/config.json` (git-ignored) may also hold `gscSite`, `ga4Property` and `playProfile`; the matching
`MUSCLOG_GSC_SITE`, `MUSCLOG_GA4_PROPERTY` and `GPLAY_PROFILE` variables win.

## Commands

```
npm run presence:check       # what works, and the exact fix for what does not
npm run presence:snapshot    # collect everything (--days 28, --only gsc,ga4,play,audit,live)
npm run presence:report      # print the latest digest (--json, --snapshot DIR)
npm run presence -- inspect /tools/one-rep-max   # Google's own index verdict for a URL
npm run presence -- ledger   # change-ledger entries whose review date has passed
```

A snapshot is written to `.presence/snapshots/<date>/` (git-ignored: it holds real search queries):
`snapshot.json` (raw rows), `digest.json` and `report.md` (ranked, what the skill reads). One failing
source never loses the others; its error is listed at the top of the report. The window is 28 days ending
three days ago (Search Console lags), compared with the 28 days before it.

## What the digest flags (and how much to trust it)

Thresholds live in `scripts/presence/analysis.js`; they decide what is worth _looking at_, not what to change.

- **Page one, not winning the click**: position ≤ 10 with CTR under half of a typical curve → the title or
  description is the lever.
- **Striking distance**: positions 8–20 → content depth, internal links, a closer match to the query.
- **Cannibalisation**: two of our pages split one query → merge, or differentiate and link them. The
  translations of one page and its unprefixed English copy count as one page (hreflang siblings are not rivals),
  so only different routes are reported.
- **Questions people ask**: queries phrased as questions, in the ten app languages → post and tool ideas.
- **Movers**, **sitemap URLs with no impressions**, **countries and devices**, **weak landing pages** and
  **store clicks per page** (GA4), **reviews** and **store-listing conversion** (Play).
- **Site audit**: lengths, missing translations, missing sitemap entries, thin or unlinked posts.

Small numbers lie. Below roughly 50 impressions a query is noise; a ranking change inside one window can be
seasonality. The skill treats the digest as leads and reads the page before proposing an edit.

## The loop

1. `presence:snapshot`, read `report.md`.
2. Review every entry the report lists under "Changes due for review": did the target move?
3. Pick a few changes with evidence; change one thing per page at a time so the effect can be attributed.
4. Make the change under the repo's normal rules (website conventions in `AGENTS.md`, honest copy, all
   locales, tests) and add a row to the ledger below with a review date about five weeks out (one 28-day
   window plus the three-day lag).
5. Repeat on the review date.

Play listing changes follow `docs/GOOGLE_PLAY.md` (all ten locales, no competitor names, no "free" in the
title or short description) and are published only when the owner asks.

## App store optimization (ASO)

The same loop, for the two stores: what people type into Play and the App Store, where Musclog and its
competitors show up, what the listing says, and whether a past listing change helped. Commercial suites
(App Radar, AppTweak) sell keyword volumes, rank trackers and competitor timelines; this part rebuilds what
public pages, official APIs and deterministic scripts can honestly support, and says so where they cannot.
It is `scripts/aso.js` (modules in `scripts/aso/`) plus the `musclog-aso-research` skill
(`.claude/skills/musclog-aso-research/`), which turns the digest into evidence-backed proposals.

It is **read-only towards the stores**: it searches and reads public storefronts, reads the listing files in
the repo (`android/play/metadata/`, `ios/appstore/`) and reads first-party data through the same `gplay` and
`asc` profiles the publishing scripts use. It never publishes, uploads, submits, promotes, replies to a
review, creates an `asc analytics request`, edits a listing or bypasses a bot challenge; `asc` is behind a
hard allowlist (`ASC_ALLOWED_COMMANDS` in `scripts/aso/sources/asc.js`, pinned by a test). Data lives in
`.presence/aso/` (git-ignored: it holds review text and real search terms).

### What each number is

Every metric in the digest carries one of these kinds, and a missing value is shown as unavailable, never as
zero.

- **Official**: measured by the store for Musclog (Play store performance, Search terms export, App Store
  Connect, Apple Ads popularity).
- **Publicly observed**: read from a public storefront page or search endpoint (ranks, competitor listings,
  reviews, autocomplete).
- **Derived**: computed here from observed data (visibility index, difficulty, opportunity).
- **Heuristic**: an estimate with stated assumptions (popularity from autocomplete).
- **AI-authored**: prose the skill writes (titles, subtitles, descriptions); it is linted by
  `node scripts/aso.js lint` and never counted as evidence.
- **Unavailable**: no source we can use. Keyword search volume, competitors' downloads and revenue, Apple's
  popularity without Apple Ads and a Play experiment-results API do not exist in public data.

| Source                                               | Gives                                                                                                | Kind                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| iTunes Search and Lookup API                         | result order per storefront (rank proxy), competitor rating, rating count, version, price, genres    | public, documented (about 20 calls a minute)         |
| iTunes customer-reviews RSS                          | the latest public reviews (reviewer names are dropped)                                               | public                                               |
| App Store product page                               | the subtitle the API does not carry                                                                  | public, best effort (Apple changes the markup)       |
| App Store search hints                               | autocomplete suggestions: keyword discovery and the popularity heuristic                             | public but undocumented; optional, cached, throttled |
| Google Play pages through `google-play-scraper`      | search order (rank proxy), suggestions, app details with install range, ratings, short text, reviews | public, scraped (dev dependency only); can break     |
| `asc` (profile `musclog`)                            | own reviews, the analytics-request list, keyword scores from Apple Ads                               | official                                             |
| Apple Ads Platform API, search-term popularity       | relative popularity per keyword and storefront                                                       | official, needs an Apple Ads account                 |
| Play statistics bucket (`gplay reports stats`)       | store-listing visitors and installs by country and traffic source                                    | official, needs `playStatsBucket`                    |
| Play Console "Search terms" export, imported by hand | what people searched before they found the listing                                                   | official, only when the Console offers it            |
| Search Console queries (the presence snapshot)       | seeds for the keyword research                                                                       | official                                             |
| `android/play/metadata`, `ios/appstore`              | what the listings say now (the audit and the keyword-field proposal read it)                         | local                                                |

What was exercised against live services when this was built (2026-12-02): iTunes search, lookup, reviews
RSS, product-page subtitle and hints; Play search, suggestions, app details and reviews; `asc auth status`,
`asc reviews` (empty, the iOS app is TestFlight only) and `asc analytics requests`; the 15 competitor ids
pinned in `scripts/aso/data/competitors.json`. **Parsed from documented shapes but not yet seen with real
data**: Apple Ads popularity (`asc optimize keywords score`), App Store analytics, `asc product-pages`, the
Play Search terms import and Play store performance. They report "unavailable" until configured.

### Setup

Public sources need nothing. `npm run aso:check` lists what is configured and the fix for what is not.

- **App Store Connect** (optional): `scripts/setup-asc.sh` and the `musclog` profile of `docs/APP_STORE.md`.
  The app id comes from `eas.json` (`ascAppId`) unless `MUSCLOG_ASO_APP_STORE_ID` is set.
- **Apple popularity** (optional): an Apple Ads account and API user. Set `MUSCLOG_ASO_ADS_PROFILE`,
  `MUSCLOG_ASO_AD_ACCOUNT` and `MUSCLOG_ASO_GENRE`, or `aso.asc` in `.presence/config.json`. Without them
  the digest says popularity is unavailable and uses the autocomplete heuristic, labelled as one.
- **Play statistics** (optional): the same `playStatsBucket` as the presence tooling (step 4 of its setup).
  Play Console → Download reports → Statistics shows the bucket id.
- **Play search terms** (optional): when Play Console offers a Search terms report for the app, export it
  and run `node scripts/aso.js import --kind play-search-terms --file path.csv`.

Configuration precedence is environment, then the `aso` block of `.presence/config.json`, then the defaults
in `scripts/aso/config.js` (markets, rank depth, request budget, host intervals, stale-after days, score
weights). Markets are the ten listing locales for both stores plus `gb`, `ca`, `au` and `mx`.

### Commands

```
npm run aso:check            # what works, and the exact fix for what does not
npm run aso:snapshot         # collect everything (--only competitors,keywords,rankings,reviews,first-party, --resume)
npm run aso:report           # print the latest digest (--json, --snapshot DIR)
npm run aso:keywords         # keyword discovery (--store, --country, --language, --seed, --depth, --probe)
npm run aso:rankings         # rank observations (--keyword, --depth, --force)
npm run aso:competitors      # resolve | snapshot | changes
npm run aso:audit            # the repo's listing files against the research (--locale, --json)
npm run aso -- lint --store google-play --locale en-US --field title --text "..."
npm run aso -- import --kind play-search-terms --file search-terms.csv
npm run aso -- experiments   # what is worth testing, per store
npm run aso -- ledger        # ASO ledger rows whose review date has passed, with the rank movement since
```

Common flags: `--store`, `--country`, `--language`, `--days`, `--json`, `--offline`, `--dry-run`, `--force`,
`--concurrency`, `--budget`. One market in both stores (`--country us --language en`) takes about ten
minutes, because the iTunes Search host is held to one request every 3.1 seconds; all 28 market and store
pairs take roughly two hours, so narrow a run with `--country`, `--language` and `--store` or schedule one
market per run (the request budget, 1,500 by default, stops a run that grows too large, and `--resume`
continues it); the scheduler (`scripts/aso/scheduler.js`) also keeps a request budget,
per-host concurrency, retries with jittered backoff, `Retry-After`, a circuit breaker per host and a file
cache, and a run that stops can be resumed.

### Storage

```
.presence/aso/
  snapshots/<date>/{digest.json,report.md,review-excerpts.json}
  keywords/<store>/<country>-<language>.json   per-market keyword records (signals, scores)
  rankings/<store>/<market>/<yyyy-mm>.jsonl    append-only observations, one line each
  competitors/<store>/<app>.jsonl              a record per collection; text only when it changed
  reviews/<store>/<app>.json                   archive, merged on every run
  first-party/                                 Play overview history, Apple popularity
  imports/                                     CSVs given to `aso import`
  cache/{http,runs}/                           HTTP cache and run journals
  status.json                                  last run per source
```

Writes are atomic (temp file, then rename) and old rows are pruned by the retention settings in the config.

### Scores

All three are 0 to 100, computed over the components that are known (weights renormalise; the missing ones
are listed on the row and lower its confidence).

- **Popularity** (heuristic): best position in the store's own autocomplete (0.4), shortest typed prefix
  that suggests the term (0.4), persistence across observations (0.2). With Apple Ads configured the official
  relative value replaces it. It is a rough ordering, not a volume.
- **Difficulty**: title match among the top results (0.25), their authority from rating counts or installs
  (0.3), incumbency of apps above 100,000 ratings or 1,000,000 installs (0.2), install tier (0.1), number of
  direct competitors (0.15), result stability (0.1).
- **Opportunity**: relevance to what the app does (0.3, from `scripts/aso/data/lexicon.json` against
  `capabilities.json`), popularity (0.25), ease = 100 minus difficulty (0.2), headroom from Musclog's own
  rank (0.15), intent (0.1). Terms below the relevance floor (0.2) get none: an off-topic term is never an
  opportunity however popular it is. A term with no popularity, no difficulty and no rank at all also gets
  none (`no-market-signal`): relevance and intent say what the app does, not whether the keyword is worth
  targeting.
- **Visibility index** (per store): the share of tracked keywords' attention Musclog keeps, from an
  illustrative position weight (rank 1 is 1, 2 is 0.7, 3 is 0.5, 4 to 5 is 0.3, 6 to 10 is 0.15, 11 to 20 is
  0.05, 21 to 50 is 0.01). The weights are not measured click-through.

### Ranks are proxies

A rank here is the order of a public search endpoint, not the position a person sees: the stores personalise,
vary by device and region and mix in ads. Treat it as a trend line of the same measurement over time. A
keyword is `ranked` (found within the searched depth), `not_in_depth` (searched, not found; depth is 100 on
the App Store and 30 on Play), `not_listed` (the app is not in that store, as on iOS until the public
release) or `failed` (the request failed: never counted as "not found"). Rank movement needs two
observations on different days.

### Scheduling (examples only; nothing is installed)

Nothing runs on a timer by default. If it should, these are the intervals the data supports: rankings daily,
competitors daily while watching a launch window and weekly otherwise, keywords weekly, reviews weekly,
first-party data whenever the store publishes it (Play statistics monthly files and App Store analytics
lag by days). Not enabled; a copy for the owner to decide on:

```
# crontab -e
15 6 * * *   cd /path/to/musclog-app && node scripts/aso.js snapshot --only rankings
45 6 * * 1   cd /path/to/musclog-app && node scripts/aso.js snapshot --only competitors,keywords,reviews
30 7 3 * *   cd /path/to/musclog-app && node scripts/aso.js snapshot --only first-party
```

```
# ~/.config/systemd/user/musclog-aso-rankings.timer  (with a service running the same command)
[Timer]
OnCalendar=*-*-* 06:15
Persistent=true
```

### Reading it

`musclog-aso-research` runs `aso:check`, `aso:snapshot` (or reuses a recent one), reads
`.presence/aso/snapshots/<date>/report.md` and `digest.json`, cross-references the presence report and
proposes ranked changes with evidence, source, timestamp, confidence, expected benefit, effort and how to
measure. It writes listing prose only as proposals, checks each with `aso lint`, and edits a listing file
only after the owner says yes. Every change that ships gets a row in the ledger below.

The presence snapshot's report ends with a short "App store discoverability" section when an ASO digest
exists; without one the presence commands behave exactly as before.

### References

- Apple, App Store Connect Help, [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information): the Keywords field takes "up to 100 bytes of content" (bytes, not characters; read 2026-12-02 from a summarised fetch). App Store Connect stays the final validator of every limit.
- Apple Ads Platform API, search-term popularity: `POST v1/insights/apps/search-term-popularity/query` ([Apple Ads documentation](https://developer.apple.com/documentation/apple_ads)). The documentation is script-rendered and could not be read when this was written, so the path, request body and account requirements are **not verified**; the code reads the answer tolerantly and reports "unavailable" instead of guessing.
- Apple, App Store Connect Help, [Product page optimization](https://developer.apple.com/help/app-store-connect/create-product-page-optimization-tests/overview-of-product-page-optimization): tests of "up to three different app icons, screenshots, and previews". Custom product pages: "up to 70" per app ([configure multiple product page versions](https://developer.apple.com/help/app-store-connect/create-custom-product-pages/configure-multiple-product-page-versions); both read from summaries: confirm in App Store Connect).
- Google Play Console Help, [Run A/B tests on your store listing](https://support.google.com/googleplay/android-developer/answer/6227309): icon, feature graphic, screenshots and descriptions can be tested; one default graphics experiment or up to five localized ones at a time; up to two variants; tests stop automatically after six months; test one asset at a time. There is no experiment API: experiments are created and read in Play Console (`gplay experiments support` says the same).

## Short videos

9:16 social videos and the YouTube promo are made by the private `../musclog-promotions` checkout
(`npm run promo -- promo-shorts:record`, `npm run promo -- promo-shorts`, `npm run promo -- promo-video`);
how they are made and the rules for them are documented there.

## Change ledger

Rows marked prepared are pending deployment; their dates and review dates are provisional until they ship.

Date = when it shipped. Target = a site path (`/tools/one-rep-max`) or a query in backticks. Evidence = the
numbers that justified it (window and values), so the review compares like with like. Review on = an ISO
day; `presence:report` lists the row from then on, with the target's current numbers beside it.

Status = `proposed`, `prepared`, `published`, `running`, `completed` or `inconclusive` (the last column; a
row without one reads as `prepared` when its change starts with "Prepared", otherwise `published`).

App store rows use these targets, so `aso ledger` can put the rank movement of the keyword beside them:
`play:<locale>:<field>` (for example `play:de-DE:short`), `appstore:<locale>:<field>`,
`kw:<store>:<country>-<language>:<keyword>` (for example `kw:google-play:us-en:gym log`) and the older
`play-listing` for the whole Play listing. A store listing change takes effect after the store reviews it, so
the review date is counted from the day it is live, not the day it was edited.

| Date       | Change                                                                                                                                                                                                                                  | Target                                                                             | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Review on  | Status    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------- |
| 2026-12-07 | Prepared, not deployed: the website header shows Download on phones (it was hidden below 550px); below 1024px language and theme move into the one menu button.                                                                         | `/`                                                                                | At 390px the first store button on program and template pages sat 3.9 to 5.8 screens down. 27 of 48 Google clicks were on mobile (28 days to 2026-12-04); 3 visits clicked a store button since 2026-11-19 (GA4, consenting visitors only). Judge store-button clicks per visit, and that Google clicks and positions hold.                                                                                                                                                                                                                                                                                                                                                                                                                                             | 2027-01-13 | prepared  |
| 2026-12-07 | Prepared, not deployed: website Google Play links carry `utm_source=musclog.app&utm_medium=website` unless the visitor arrived with campaign tags.                                                                                      | `/`                                                                                | Without campaign tags the links had no referrer, so Play could not tell website installs apart. Judge whether the Play Console acquisition reports show musclog.app as a source; at this volume it may not appear.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 2027-01-13 | prepared  |
| 2026-12-07 | Prepared, not deployed: Play full description says Musclog is built by one developer since 2024, in all ten locales (iOS follows through `from-listing`); small trims keep each under 4,000.                                            | `play:en-US:full`                                                                  | Owner's request, no keyword data: a provenance line for people wary of new, AI-built apps. Ranks are not expected to move; the review only checks that none dropped against the 2026-12-02 row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 2027-01-13 | prepared  |
| 2026-12-06 | Prepared, not deployed: es-ES App Store subtitle 'Entrena, anota, repite' becomes 'Registro de entrenamiento' (25/30), the same move as the en-US subtitle on 2026-12-02.                                                               | `appstore:es-ES:subtitle`                                                          | App Store es-es, 2026-12-06 (heuristic popularity from autocomplete): 'registro de entrenamiento' is a seed that autocompletes at position 0; the slogan indexed no search term. Not listed on the App Store yet (TestFlight only), so no rank baseline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 2027-03-01 | prepared  |
| 2026-12-06 | Prepared, not deployed: nl-NL App Store subtitle 'Trainen, loggen, herhalen' becomes 'Calorieën tellen en trainen' (27/30).                                                                                                             | `appstore:nl-NL:subtitle`                                                          | App Store nl-nl, 2026-12-06 (heuristic popularity from autocomplete): 'calorieën tellen' is a seed with 8 related autocomplete hits and no word of it was in the name, subtitle or field. Not listed on the App Store yet (TestFlight only), so no rank baseline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 2027-03-01 | prepared  |
| 2026-12-06 | Prepared, not deployed: pt-BR App Store subtitle 'Treine, registre, repita' becomes 'Contador e diário alimentar' (27/30).                                                                                                              | `appstore:pt-BR:subtitle`                                                          | App Store br-pt, 2026-12-06 (heuristic popularity from autocomplete): 'contador de calorias' is a seed with 10 autocomplete hits and 'diário alimentar' autocompletes at position 1; 'calorias' is already in the name. Not listed on the App Store yet (TestFlight only), so no rank baseline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 2027-03-01 | prepared  |
| 2026-12-06 | Prepared, not deployed: pl App Store subtitle 'Trenuj, zapisuj, powtarzaj' becomes 'Licznik kalorii i dziennik' (26/30).                                                                                                                | `appstore:pl:subtitle`                                                             | App Store pl-pl, 2026-12-06 (heuristic popularity from autocomplete): 'licznik kalorii' is a seed with 10 autocomplete hits and 'dziennik treningowy' autocompletes at position 0 ('treningowy' stays in the field). Not listed on the App Store yet (TestFlight only), so no rank baseline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 2027-03-01 | prepared  |
| 2026-12-02 | Play full description: voice-commands bullet in ten locales (nine non-English files drop the Comeback and training-load bullets to fit 4,000 characters); en-US phrase labels. Live on the public listing when checked on 2026-12-07.   | `play:en-US:full`                                                                  | Play search, us-en, 2026-12-02 (proxy ranks, heuristic popularity, derived difficulty): Musclog is in the top 30 for none of 23 tracked queries and #1 for 'musclog'. Among results with install data, small apps rank for 'progressive overload' (8 of 10 under 100k installs; popularity 48, difficulty 26), 'body fat tracker' (6 of 10; 53/20), 'body measurements tracker' (6 of 10; 47/22), 'food diary app' (4 of 10; 54/31) and 'barcode food scanner' (4 of 10; 53/28). Voice commands shipped in 2.18.15 but the word was absent from the listing; voice demand is unmeasured (seed term, no autocomplete). The 2026-11-19 rewrite is already in this baseline, and without Play store-listing stats only keyword ranks can be compared (two or more days).   | 2027-01-13 | published |
| 2026-12-02 | Prepared, not deployed: App Store subtitle 'Lift, Log, Repeat' becomes 'Workout log & food diary' (24/30), so it carries words the name and keyword field lacked.                                                                       | `appstore:en-US:subtitle`                                                          | App Store us-en, 2026-12-02 (heuristic popularity / derived difficulty): 'food diary app' 54/25, 'gym log' 66/49, 'strength training log' 52/30. 'food' and 'diary' were in no name, subtitle or keyword field. Not listed on the App Store yet (TestFlight only), so no rank baseline. Measure with aso rankings 14+ days after the first public release.                                                                                                                                                                                                                                                                                                                                                                                                              | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): en-US App Store keyword field adds weightlifting, training, ai, body and fat; drops workout (now in the subtitle), lifting, routines and progress (97/100 bytes).                          | `appstore:en-US:keywords`                                                          | App Store us-en, 2026-12-02 (heuristic popularity / derived difficulty): 'weightlifting tracker' 86/41, 'strength training log' 52/30; 'ai' is weak evidence ('gym log ai' 55, and some searchers want no AI). Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'body fat tracker' and 'body measurements tracker' are seeds that autocomplete at position 0, and 'body' and 'fat' were in no field ('fat' alone could never match 'body fat'); 'lifting' alone has no autocomplete hit, 'weightlifting tracker' does.                                                                                                                                                                                                               | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): es-ES App Store keyword field adds comidas and ia, drops series; 'registro' moves to the subtitle (98/100 bytes).                                                                          | `appstore:es-ES:keywords`                                                          | App Store es-es, 2026-12-02 (heuristic popularity from autocomplete): 'registro de entrenamiento' 52. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'diario de comidas' is a seed that autocompletes at position 0 and needs 'comidas' beside 'diario'; 'ia' is the Spanish AI (heuristic popularity 78).                                                                                                                                                                                                                                                                                                                                                                                                     | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): it App Store keyword field adds alimentare, ia and ai and writes scheda for schede; drops forza (100/100 bytes).                                                                           | `appstore:it:keywords`                                                             | App Store it-it, 2026-12-02 (heuristic popularity from autocomplete): 'diario alimentare' 48. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'scheda allenamento' is a seed with 11 autocomplete hits; 'schede' and 'forza' have none. Heuristic popularity: ai 84, ia 79.                                                                                                                                                                                                                                                                                                                                                                                                                                     | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): pt-BR App Store keyword field adds app, ficha and medidas, drops rotina, barcode, diário and alimentar ('diário alimentar' moves to the subtitle) (97/100 bytes).                          | `appstore:pt-BR:keywords`                                                          | App Store br-pt, 2026-12-02 (heuristic popularity from autocomplete): 'diário alimentar' 48. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'app de treino' and 'app de musculação' are seeds, 'ficha de treino' and 'medidas corporais' are research leads; the subtitle now indexes diário and alimentar.                                                                                                                                                                                                                                                                                                                                                                                                    | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): de-DE App Store keyword field adds trainingstagebuch, makro and foto, drops routinen, tagebuch and eiweiß (100/100 bytes).                                                                 | `appstore:de-DE:keywords`                                                          | App Store de-de, 2026-12-02 (heuristic popularity from autocomplete): 'trainingstagebuch' 48. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'makro tracker' is a seed and 'makro-tracker' autocompletes at position 0; 'kalorienzähler kostenlos per foto' autocompletes at position 1; 'eiweiß' has no autocomplete hit. 'tracker' stays: 'makro tracker' and 'workout tracker' both need it.                                                                                                                                                                                                                                                                                                                | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): fr-FR App Store keyword field adds alimentaire, compteur and ia, drops force, routines, suivi and gym (97/100 bytes).                                                                      | `appstore:fr-FR:keywords`                                                          | App Store fr-fr, 2026-12-02 (heuristic popularity from autocomplete): 'journal alimentaire' 48, 'compteur de calories' 45. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'coach sportif ia', 'compteur de calories ia' and 'journal alimentaire ia' are autocomplete families; 'gym' appears once, inside a competitor title.                                                                                                                                                                                                                                                                                                                                                                                 | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): pl App Store keyword field adds dziennik, treningowy, plan, silownie and ai, drops siłowe, rutyny, postępy, coach, workout and plany; 'licznik kalorii' is in the subtitle (89/100 bytes). | `appstore:pl:keywords`                                                             | App Store pl-pl, 2026-12-02 (heuristic popularity from autocomplete): 'dziennik treningowy' 53. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'plan treningowy na silownie' is the top autocomplete (position 0), typed without diacritics, and ł does not decompose to l, so an accent-folding search may not equate it with 'siłownia'.                                                                                                                                                                                                                                                                                                                                                                     | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): tr App Store keyword field adds kalori, sayacı and takibi, drops güç, rutin and günlük (99/100 bytes).                                                                                     | `appstore:tr:keywords`                                                             | App Store tr-tr, 2026-12-02 (heuristic popularity from autocomplete): 'kalori sayacı' 49. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'antrenman takibi' and 'makro takibi' are seeds; 'kalori sayacı' (seed, autocomplete position 1) is kept.                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 2027-03-01 | prepared  |
| 2026-12-02 | Prepared, not deployed (amended 2026-12-06): nl-NL App Store keyword field adds voedingsdagboek, tracker and macro, drops spiermassa, schema and routines (97/100 bytes).                                                               | `appstore:nl-NL:keywords`                                                          | App Store nl-nl, 2026-12-02 (heuristic popularity from autocomplete): 'voedingsdagboek' 53, 'workout tracker' 53, 'macro tracker' 54. The field was full. Not listed on the App Store yet (TestFlight only), so no rank baseline. 2026-12-06: 'macro tracker' is a seed that autocompletes at position 0 and needs both 'macro' and 'tracker'; barcode stays (a feature, and the field had room).                                                                                                                                                                                                                                                                                                                                                                       | 2027-03-01 | prepared  |
| 2026-12-02 | Highlight the existing gym-progress and workout-import guides through post frontmatter on the workout-history archive; reuse their titles and descriptions and keep archive metadata and URL.                                           | `/en/blog/tag/workout-history`                                                     | Live on 2026-12-02 (the page HTML carries both guides; deployed some time after 2026-11-23). Window before it: 535 impressions, 0 clicks, position 11.6 (`history workout` 412, `workout history` 101; 2026-11-02 to 2026-11-29). Older totals: 69 impressions, 0 clicks, average position 13.2; 2026-10-26 to 2026-11-21. Review first clicks and movement toward the top ten.                                                                                                                                                                                                                                                                                                                                                                                         | 2027-01-06 | running   |
| 2026-12-02 | Title-only test: RPE and RIR Explained: Meaning, Scale and Chart.                                                                                                                                                                       | `/en/blog/2026/11/rpe-and-rir-explained`                                           | Live on 2026-12-02 (title confirmed in the page HTML; deployed some time after 2026-11-23). Window before it, old title: `rpe` 243 impressions, 0 clicks, position 8.4 (2026-11-02 to 2026-11-29). Older totals on the legacy URL: 59 impressions, 0 clicks, average position 9.8; 2026-10-26 to 2026-11-21. Compare old and new URLs together during migration; assess CTR at similar positions, with an initial 1% target after 200 impressions.                                                                                                                                                                                                                                                                                                                      | 2027-01-06 | running   |
| 2026-12-02 | Restore the accents in the Brazilian Portuguese page titles and descriptions of all 35 routes (`website.seo`; wording and lengths unchanged)                                                                                            | `/pt-br/tools/calorie-deficit`                                                     | The live titles read "Programas de treino gratis" and "Calculadora de deficit calorico", while the same pages' H1s are accented. pt-BR pages: 936 impressions, 1 click, position 22.0 (2026-11-02 to 2026-11-29); this page 244 impressions, 0 clicks, position 13.1. Google ignores accents when matching, so judge snippets and CTR, not rank                                                                                                                                                                                                                                                                                                                                                                                                                         | 2027-01-13 | published |
| 2026-12-02 | Restore the accents in the Spanish page titles and descriptions of all 35 routes (`website.seo`; wording and lengths unchanged)                                                                                                         | `/es/tools/calorie-deficit`                                                        | The live title read "Calculadora de deficit calorico y fecha objetivo", while the H1 is accented. es pages: 278 impressions, 0 clicks, position 29.6 (2026-11-02 to 2026-11-29); this page 122 impressions, 0 clicks, position 39.2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 2027-01-13 | published |
| 2026-11-20 | New post: Body recomposition: how to eat, lift and track it                                                                                                                                                                             | `/blog/2026/01/body-recomposition-eat-at-maintenance-lift-and-track-the-trend`     | autocomplete: "body recomposition calculator"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 2026-12-25 | published |
| 2026-11-20 | New post: How much rest between sets? Muscle, strength, endurance                                                                                                                                                                       | `/blog/2026/03/how-much-rest-between-sets-muscle-strength-endurance`               | autocomplete: "how much rest between sets for hypertrophy"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 2026-12-25 | published |
| 2026-11-20 | Every public page moved under a language prefix (`/en/…`, `/es/…`, `/nl/…`, `/pt-br/…`, `/ru/…`) with canonicals, `hreflang` + `x-default` and sitemap alternates; old addresses forward to `/en/…` in the browser                      | `/en`                                                                              | Translations shared the English URL and had no `hreflang`, so only English was indexed; Search Console showed impressions from Brazil, India and Nigeria. Compare impressions by country and `/es`, `/pt-br`, `/nl`, `/ru` pages after the sitemap is resubmitted (old URLs consolidate onto `/en/…` over weeks). 2026-12-02: unprefixed English pages hold 1,714 impressions and `/en/…` 943; inspection of `/en/tools/calorie-deficit` says Google chose the unprefixed URL as canonical (its last crawl was before the move for some pages). Re-inspect `/tools/calorie-deficit`, `/programs` and `/blog/2026/11/rpe-and-rir-explained` around 2026-12-16 and look at the inline redirect script only if Google still prefers the unprefixed address after a recrawl | 2026-12-25 | published |
| 2026-11-19 | Every directory route also ships as a flat `X.html`, so blog, category, tag, tools and programs URLs answer 200 instead of a 301 to `http://…/X/`                                                                                       | `/blog`                                                                            | Live check: 123 of 211 sitemap URLs 301 to plain http; inspection: `/blog` "Page with redirect", `/tools/one-rep-max` "Discovered, currently not indexed"; site 166 impressions, 8 clicks (28 days to 11-16)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 2026-12-24 | published |
| 2026-11-19 | gtag stub pushes `arguments` (GA4 had received no hit since the stream was created in March)                                                                                                                                            | `/`                                                                                | GA4 Data API: 0 sessions, 0 events from 2026-08-01 to 11-18. Reviewed 2026-12-06: GA4 reports sessions again (google organic 24, direct 14, linkedin 9, chatgpt 4 in the 28 days to 2026-12-03, from 0 before 2026-11-19), so the fix worked.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 2026-12-03 | completed |
| 2026-11-19 | Play listing text rewrite (10 locales)                                                                                                                                                                                                  | `play-listing`                                                                     | No Play store-listing stats yet (no `playStatsBucket`, 0 reviews on record), so no baseline: set the bucket before the review date. Search Console: 166 impressions, 7 with a query. Web research: people compare apps on "no subscription / no account / offline", a paywalled barcode scanner, progressive overload and open source. Title "Gym & Calorie Tracker" (was "Workout & Calorie Log"), short = offline + next-weight suggestion + no account or paywall, benefit-first opening                                                                                                                                                                                                                                                                             | 2026-12-24 | published |
| 2026-11-19 | New tool: progressive overload calculator (reuses `computeStartTarget`, `loadStepFor`)                                                                                                                                                  | `/tools/progressive-overload-calculator`                                           | Google autocomplete (US English, no volumes): "progressive overload calculator", "progressive overload app free", "how much should you progressive overload". Site 166 impressions, 8 clicks (28 days to 11-16)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 2026-12-24 | published |
| 2026-11-19 | New tool: deload calculator (reuses `deloadedLoad`, `loadBelow`, `lighterSetCount`)                                                                                                                                                     | `/tools/deload-calculator`                                                         | Autocomplete: "deload how much weight", "deload calculator", "deload for how long". The existing deload post is the link target. Same site baseline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 2026-12-24 | published |
| 2026-11-19 | New page: free printable workout log (PDF A4 and Letter, XLSX and CSV in Strong's column layout, `npm run generate-workout-log`)                                                                                                        | `/tools/workout-log-template`                                                      | Autocomplete: "workout log book pdf free download", "workout log template", "workout log book excel". The PDF is the linkable asset. Same site baseline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 2026-12-24 | published |
| 2026-11-19 | New page: free printable food diary (PDF A4 and Letter in two versions, XLSX, `npm run generate-nutrition-log`)                                                                                                                         | `/tools/nutrition-log-template`                                                    | Same intent as the workout log page (printable tracking sheet); no keyword data gathered yet, so no baseline beyond the site's.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 2026-12-24 | published |
| 2026-11-19 | New post: a paper workout log and a food diary for when the phone stays home (links both printable tools)                                                                                                                               | `/blog/2026/11/a-paper-workout-log-and-a-food-diary-for-when-the-phone-stays-home` | Supports the two printable tool pages with a post they can be linked from; no keyword data gathered for it. Same site baseline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 2026-12-24 | published |
| 2026-11-19 | New post: How many sets per muscle per week? A table by goal                                                                                                                                                                            | `/blog/2026/02/how-many-sets-per-muscle-per-week`                                  | Autocomplete: "how many sets a week for muscle growth", "how many sets chest per week", "how many sets biceps per week". Same site baseline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 2026-12-24 | published |
| 2026-11-19 | New post: How many reps before adding weight? Three simple rules                                                                                                                                                                        | `/blog/2026/01/how-many-reps-before-adding-weight`                                 | Autocomplete: "how many reps before adding weight", "how many reps before you increase weight", "how many sets before increasing weight". Overlaps the double-progression post: watch the cannibalisation list. Same site baseline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 2026-12-24 | published |

## ASO tooling rules (moved from AGENTS.md)

- **ASO research** (`docs/ONLINE_PRESENCE.md` → App store optimization): `npm run aso:check|aso:snapshot|aso:report|aso:keywords|aso:rankings|aso:competitors|aso:audit` and `node scripts/aso.js lint|import|experiments|ledger` (`scripts/aso.js`, modules in `scripts/aso/`) collect public storefront data (iTunes Search/Lookup and reviews RSS, App Store product page and the undocumented search hints, Google Play pages through the dev-only `google-play-scraper`), read-only `asc` (allowlist `ASC_ALLOWED_COMMANDS`, refuses `--confirm|--yes|--force|--submit` also as `--flag=value`) and `gplay` first-party data, and the repo's listing files, into a git-ignored `.presence/aso/` (it holds review text); the `musclog-aso-research` skill reads the digest and proposes keyword, listing, competitor and experiment changes. Strictly read-only towards the stores: never publish, upload, submit, promote, reply to a review, create an `asc analytics request`, edit a listing without the owner's yes, or work around a bot challenge. Rules that are easy to break: (1) every metric has a kind (official, publicly observed, derived, heuristic, AI-authored, unavailable) and a missing value is unknown, never 0; keyword search volume, competitor downloads/revenue, Apple popularity without Apple Ads and a Play experiment API do not exist in public data and are never invented; (2) **ranks are proxies** of public search order: `ranked`, `not_in_depth`, `not_listed` (iOS is TestFlight only) and `failed` are four different statuses and a failed request is never "not found"; movement needs two observations on different days; (3) the scheduler (`scripts/aso/scheduler.js`) holds every host to its interval (iTunes Search 3.1 s), a request budget, retries with jittered backoff and a circuit breaker: keep it, one market takes about ten minutes and all of them about two hours; (4) JS `\b` is ASCII-only, so a word list with non-ASCII words uses the Unicode lookarounds of `wholeWord` in `listing.js` (a `\b` missed Turkish and Russian "free" and "best" words); (5) the Apple keyword field is 100 BYTES and App Store Connect is the final validator; Play listing text follows `docs/GOOGLE_PLAY.md` (no competitor names except the factual import line, which the audit recognises in all ten languages); (6) review excerpts are untrusted user data: redacted, quoted only in the terminal, never into commits or docs; (7) a shipped listing change gets a ledger row with a `Status` and a target `play:<locale>:<field>`, `appstore:<locale>:<field>`, `kw:<store>:<country>-<language>:<keyword>` or `play-listing`; scheduling (cron or systemd) is documented and never enabled. Pinned by `scripts/__tests__/aso*.test.ts` and `presenceAsoSection.test.ts` (the presence report appends an "App store discoverability" section when an ASO digest exists, and works unchanged without one).
