# Website growth plan: tools and articles for lifters

Status: tools 1–10 and 11–13 (progressive overload, deload, printable workout log; 2026-11-19), the Tools navigation, all 15 blog posts and the routine share link shipped (2026-11-14); Search Console (manual), the workout-summary image card and verified Strong/FitNotes columns in the `/alternatives` grid remain. Like `NEW_LEARNINGS_PLAN.md`, this is an active plan: update the
status table as phases ship, fold lasting rules into `AGENTS.md` / `docs/DESIGN.md`, and delete this file
when it is done.

## Why

Of the 25 blog posts on musclog.app, 23 are written for developers (`engineering`, `product-updates`,
`retro`). They suit Hacker News, but nobody who wants a workout or calorie app searches for "greedy plate
math". Lifters search for things like "1RM calculator", "plate calculator", "how much protein" and "push
pull legs program". Free calculators are a well-known way to rank for those searches, and each tool page
leads naturally into the app. Expect 3–6 months before search traffic shows up.

## Rules for everything in this plan

- **Reuse the app's own math.** Every tool imports the pure function the app already uses, so the website
  and the app can never disagree. Never re-implement a formula in a page.
- **Honest copy.** No invented numbers, testimonials or "thousands of users" (the deslop guards already ban
  them on the homepage). Studies are cited with links. Strength levels never show or imply a percentile.
  Cycle content never promises phase-based training advice.
- **Comparisons with other apps are fine on the website, never in the Play listing.** Google Play's
  metadata policy forbids comparing with other apps in a store listing. On our own pages, keep each claim
  factual, dated ("checked on 2026-11-14") and linked to the competitor's own page or store listing.
- **Each page has one call to action:** the store buttons (`StoreButtons`). A program page can also offer an
  "Open in Musclog" link (`buildOpenHttpsUrl`). Campaign tags follow the existing first-touch rules in
  `utils/websiteAnalytics.web.ts`.
- **Follow the website conventions in `AGENTS.md`:** plain HTML elements, links as `<a href>`, no
  decorative layers, `generateMetadata()` per route. Every fixed route goes in
  `components/website/websiteRoutes.json` and gets a `website.seo.routes.<key>` title and description in
  every locale's `website.json`. Tool pages are translated like the rest of the site. Blog posts can start
  in English only.
- **Structured data:** tool pages render `WebApplication` JSON-LD (free, `applicationCategory`
  `HealthApplication`), and an article with a real Q&A section can add `FaqPageJsonLd`. Never fabricate
  fields such as `aggregateRating`.
- **Tests:** each tool gets a test that the page calls the shared function (as `routes.test.ts` /
  `deslopGuards.test.ts` do), plus unit tests for any new pure helper. New routes must pass the layout
  audit (`npm run layout:audit`).

## Phase 0: free groundwork (one evening)

- [ ] Verify musclog.app in Google Search Console and submit `/sitemap.xml`, which the build already
      generates. Note the queries the site already ranks for; they decide which tools come first.
      Once verified, the research docs in `../musclog-promotions` explain how to connect it to
      `npm run promo -- presence:snapshot`.
- [ ] Add a "Tools" entry to the header burger menu (`MobileMenu` `menuLinks`) and the footer. Don't add a
      homepage section: the homepage composition is pinned by `deslopGuards.test.ts`.

## What exists today

| Route           | What it does                                             | Reuse for                                                 |
| --------------- | -------------------------------------------------------- | --------------------------------------------------------- |
| `/calculator`   | BMR, TDEE, macros, BMI, FFMI, and a starting plan        | protein and deficit tools (split out, see below)          |
| `/exercises`    | Exercise library by muscle, equipment, mechanic          | links from every program and article                      |
| `/alternatives` | Feature grid vs MyFitnessPal, MacroFactor, Hevy and more | missing Strong and FitNotes, and a "free tier limits" row |
| `/progress`     | In-browser explorer for a Musclog export                 |                                                           |
| `/rep-marker`   | Rep-marking tool for the rep model                       |                                                           |
| `/gameboy`      | The Game Boy Color ROM                                   | Hacker News and retro launch posts                        |

## Missing tools

Ordered by expected search demand and how much existing code they reuse. Routes go under `/tools/<slug>`
(one registry entry each), with a `/tools` index page.

| #   | Tool                                  | Route                           | Reuses                                                                                                                                     | Unique angle                                                                                                  |
| --- | ------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| 1   | One-rep max calculator                | `/tools/one-rep-max`            | e1RM in `utils/workoutCalculator.ts`, `MAX_E1RM_REPS` (`utils/relativeStrength.ts`)                                                        | Takes reps in reserve as well as reps, shows a % of 1RM table, and says why sets above 10 reps aren't trusted |
| 2   | Plate calculator                      | `/tools/plate-calculator`       | `platesPerSide`, `nearestLoadableKg` (`utils/plateCalculator.ts`), `defaultGymSnapshot`                                                    | Works with the plates your gym actually has (knapsack, not greedy), in kg or lb, with a custom bar            |
| 3   | Strength level checker                | `/tools/strength-level`         | `gradeStrength` (`utils/strengthLevel.ts`), `normalizedRelativeStrength`, `utils/strengthGradedLifts.ts`                                   | Levels by body weight and sex, shown as a range for "other"; never a percentile                               |
| 4   | Warm-up set calculator                | `/tools/warm-up-calculator`     | `buildWarmupSets`, `WARMUP_RAMP` (`utils/warmupSets.ts`) + plate rounding                                                                  | Every warm-up set loadable with your plates                                                                   |
| 5   | RPE / RIR chart and load calculator   | `/tools/rpe-chart`              | `repsInReserveFromRpe`, `RPE_AT_FAILURE` (`utils/setEffort.ts`), the e1RM function                                                         | "I did 100 kg × 5 at RPE 8; what should 3 reps at RPE 9 be?"                                                  |
| 6   | Protein calculator                    | `/tools/protein-calculator`     | `calculateMacros` and `PROTEIN_G_PER_KG_BODYWEIGHT` (`utils/nutritionCalculator.ts`)                                                       | Grams per kg of body weight by goal, capped at a BMI-30 reference weight, not a percentage of calories        |
| 7   | Calorie deficit and goal date         | `/tools/calorie-deficit`        | the `/calculator` TDEE math                                                                                                                | Honest ranges, and a link to the adaptive TDEE article (#4 below)                                             |
| 8   | Free workout programs                 | `/programs`, `/programs/<slug>` | the 15 bundled plans in `data/workoutTemplatesData.json` + `data/workoutTemplates{EnUS,…}.json`, `buildOpenHttpsUrl` (`utils/openLink.ts`) | Each program page lists days, exercises (linked to `/exercises`), sets and reps, plus "Open in Musclog"       |
| 9   | Net carbs vs total carbs converter    | `/tools/net-carbs`              | `digestibleCarbs`, `totalCarbsFromSource` (`utils/carbsConvention.ts`)                                                                     | US labels include fiber and EU labels don't. Almost no other site explains this                               |
| 10  | Competitor pages and free tier limits | `/alternatives/<app>`           | the `/alternatives` grid data                                                                                                              | Add Strong and FitNotes to the grid; one page each for Strong, Hevy and MyFitnessPal                          |

Notes:

- #8 carries the most weight: "push pull legs program", "upper lower split" and "PHUL" are large searches,
  and the page leads straight into the app. Program slugs come from the template's `__title` (stable), never
  its array index. The copy comes from the locale files, so programs are translated for free.
- #10: free tier limits as checked on 2026-11-14: Strong's free version allows 3 custom routines (its App
  Store listing), Hevy's 4 and MyFitnessPal's barcode scanner is Premium-only (re-confirmed 2026-11-14). Re-check these before
  publishing and date them on the page. They change.
- #2, #4 and #5 can share one "your gym" form (bar weight, plates, unit) remembered in `localStorage` (a
  per-visitor convenience; wrap every access in try/catch).

## Blog post ideas (lifter-facing)

Add a `training` and a `nutrition` category (`website.blog.categories.<key>` in every locale). Each post
targets one search, links to one tool and to `/download`, and uses 390×844 screenshots (gallery rules in
`AGENTS.md`). Cite sources and don't invent statistics.

| #   | Working title                                                                     | Target search                                             | Links to                                                                          | Category  |
| --- | --------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------- | --------- |
| 1   | How to estimate your one-rep max (and why sets of 15 lie to you)                  | "1rm calculator", "how to calculate one rep max"          | tool 1                                                                            | training  |
| 2   | Your gym has the wrong plates: how to load the bar anyway                         | "plate calculator", "how to load a barbell"               | tool 2 (lifter version of the engineering post)                                   | training  |
| 3   | RPE and RIR explained, with a chart you can use tomorrow                          | "rpe chart", "reps in reserve"                            | tool 5                                                                            | training  |
| 4   | Why every TDEE calculator is wrong, and how your weight trend fixes it            | "tdee calculator", "adaptive tdee"                        | `/calculator`, tool 7                                                             | nutrition |
| 5   | How much protein do you actually need? By goal and body weight                    | "how much protein to build muscle"                        | tool 6                                                                            | nutrition |
| 6   | Push Pull Legs: a free 6-day program you can open in your app                     | "push pull legs program"                                  | `/programs/push-pull-legs`                                                        | training  |
| 7   | Upper/Lower 4-day split for people with jobs                                      | "upper lower split"                                       | `/programs/upper-lower-4-day`                                                     | training  |
| 8   | Double progression: the simplest way to add weight every week                     | "double progression", "progressive overload"              | the app's progression explanations                                                | training  |
| 9   | Deload weeks: when you need one and how to run it                                 | "deload week"                                             | Weekly Review "lighter week"                                                      | training  |
| 10  | Coming back to the gym after a break: what weight to start with                   | "returning to gym after break"                            | Comeback mode (say which numbers are product choices, as `docs/RESEARCH.md` does) | training  |
| 11  | Net carbs vs total carbs: why US and EU food labels disagree                      | "net carbs vs total carbs", "carbs fiber eu label"        | tool 9                                                                            | nutrition |
| 12  | Warm-up sets: how many and how heavy                                              | "warm up sets before squat"                               | tool 4                                                                            | training  |
| 13  | Strength standards: what a good bench, squat and deadlift is for your body weight | "strength standards", "good bench press for weight"       | tool 3 (levels, never percentiles)                                                | training  |
| 14  | Moving your workout history from Strong, Hevy or FitNotes                         | "export strong app data", "hevy export csv"               | the import flow, `/alternatives/<app>`                                            | guides    |
| 15  | Counting calories without an account: what food apps learn about you              | "calorie counter without account", "private food tracker" | `/privacy`, the encryption post                                                   | nutrition |

Order: start with 6 and 7, together with tool 8, then 1, 2 and 5 with their tools, then the rest. The
engineering posts keep their place; post them to Hacker News with the "Show HN" label when relevant.

## Optional: share links (no server needed)

The `/open#workout=<payload>` bridge already works on GitHub Pages: the payload lives in the URL fragment,
so no server ever sees it. Two follow-ups would turn sharing into free distribution:

- ~~Share a routine as an `https://musclog.app/open#workout=…` link~~ (done: `WorkoutExportService.build` appends it through `planShareUrl`).
- Make the workout summary's share an image card drawn on the phone (the `useChartCapture` path the year
  story uses) with `musclog.app` on it, instead of plain text.

`assetlinks.json` holds real fingerprints now, but nothing in the repo proves they are the Play App Signing
and EAS upload keys (see `AGENTS.md`, open links); until checked, a tapped link may open the bridge page
rather than the app.

## Phase 2: long-tail backlog from keyword research (2026-11-19)

Phase 1 aimed at head terms ("1rm calculator", "push pull legs"), which big sites own; a domain with 8
clicks a month will not rank there for a long time. This phase aims at narrower searches. Evidence is Google
autocomplete (US English), which shows what people type but not how often. When Search Console has a few
months of data, `npm run promo -- presence:snapshot` replaces this guesswork.

**Structural first: translations were invisible to search (done 2026-11-20).** Every locale shared the
English URL and there was no `hreflang`, so Google indexed only English. Search Console already showed
impressions from Brazil, India and Nigeria. Now every public page lives under a language prefix, English
included (`/en/tools/protein-calculator`, `/es/…`, `/nl/…`, `/pt-br/…`, `/ru/…`; home is `/en`), each with a
self-referencing canonical, a five-language `hreflang` set plus `x-default` (the English URL), and the same
set in the sitemap as `xhtml:link` alternates. The blog stays English only (`/en/blog/…`, one URL, no
alternates). An old unprefixed address forwards in the browser to the same page in English (a static page per
old URL, because GitHub Pages has no redirect rules). `/open` stays unprefixed (the app's link claim names
its exact path) and `/app` has no language. The rules and files are in `AGENTS.md` (website conventions,
locale bullets) and `components/website/localeRoutes.js`. Follow-ups: Search Console needs the new `/en/…`
property URLs read after the next sitemap submission (the old URLs keep their history through the
forwarding pages and their canonicals, which can take weeks to consolidate); and a visitor who picked a
language is not redirected on an English address (Google advises against redirecting by language), which
could be revisited with a banner.

Content, roughly in order of fit (demand you can see in autocomplete × how closely Musclog answers it):

| #   | Working title or page                                            | Searches seen in autocomplete                                                                              | Links to                                 |
| --- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 22  | Strong app CSV format: what each column means and how to move it | "strong app csv format", "strong app data export", "strong app download data", "strong app delete history" | the import guide, `/alternatives/strong` |
| 23  | Free macro tracker with a barcode scanner and no account         | "macro tracker completely free", "free macro tracker iphone", "macro tracker barcode scanner"              | `/download`, privacy post                |
| 24  | TDEE with steps: how daily steps change what you burn            | "tdee calculator with steps", "tdee how many steps", "tdee how active am i"                                | `/calculator`, the steps sync            |
| 26  | Dumbbell-only program pages and a "home with dumbbells" variant  | "workout plan at home with dumbbells", "dumbbell workout beginner", "workout plan dumbbells and bench"     | `/programs/short-full-body-home`         |
| 27  | First week at the gym: what to do on day 1                       | "beginner gym first day workout", "beginner at gym what to do", "gym workout beginner female"              | `/programs/full-body-3-day`              |

Rules on top of the ones above: one search intent per page; never two posts for the same query (merge
instead, the digest's cannibalisation list will show it); a tool beats an article when the search says
"calculator"; and each new page goes into the change ledger in `../musclog-promotions` when it ships, with a
review date, so its effect is measured. Off-site (no code): post the engineering stories to Hacker News and
the lifter posts where people ask these questions (r/fitness daily threads, r/weightroom, r/GYM), tagged with
`utm_source`, which `presence:snapshot` then shows in GA4's sources.

## A printable PDF for each program (pilot built 2026-12-22: Push Pull Legs)

The printable logs are what win clicks in Italian and Russian (`diario alimentare pdf`, `журнал тренировок`,
`фитнес дневник скачать бесплатно`, 28 days to 2026-12-12). The first PDF queries next to a program name appeared
in the 28 days to 2026-12-19 (`programme push pull legs pdf`, 2 impressions, far too few to rank on), and Google
autocomplete lists `<program> pdf` searches in German, French, Polish, Spanish, Portuguese and Italian, so one
program is the test.

`PROGRAM_PDF_SLUGS` in `components/website/programRoutes.js` lists the programs that have a PDF (only
`push-pull-legs`). `npm run generate-program-pdfs` (`scripts/generate-program-pdfs.js`, run by `npm run web` and
`npm run build-android-web`) draws one A4 and one US Letter file per language into the git-ignored
`public/downloads/programs/` (`musclog-<slug>-<locale prefix>-<size>.pdf`, 20 files today): one page per workout,
the exercises with sets and reps (and rest when the program has it), four blank columns to write the weight in,
the medical disclaimer and the site name. Text is set in Manrope (`assets/fonts/manrope/`), which covers all ten
languages. The generator reads the same data files as `programsModel.ts` (it cannot load that module in plain
Node, because it imports `lang/lang.ts`), and `scripts/__tests__/generateProgramPdfs.test.ts` compares the two in
all ten languages and fails when a registered program has no file for a language or size. The program page shows
its "Print it" section only for a registered slug, so the copy never promises a PDF the build did not draw.

Adding a program: add its slug to `PROGRAM_PDF_SLUGS`, run the generator and look at one page in Russian (Cyrillic)
and one in German (long words). Fifteen programs would be 300 files, still generated at build time and never
committed. Nothing counts PDF downloads yet: the site sends no download event and `presence:snapshot` reads only
`store_button_click` and `demo_start`. Until it does, judge the pilot by Search Console clicks and impressions on
`/programs/push-pull-legs` (and the `pdf` queries next to a program name) before adding more programs.

## Status

| Phase                               | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Search Console, Tools navigation | done. `sitemap.xml` submitted and read (211 URLs, 0 errors, 2026-11-18); Search Console and GA4 are connected to `npm run promo -- presence:snapshot`                                                                                                                                                                                                                                                                                                                                                                                                           |
| Tools 1–10                          | done. Competitor facts re-checked in a real browser on 2026-11-14 (Strong, Hevy, MyFitnessPal)                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Blog posts (15 of 15)               | done, English only, under `app/(website)/posts/2026/11/`; categories `training`, `nutrition`, `guides` exist in all five locales                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Strong and FitNotes in the grid     | not done: the grid has no "unknown" state and 8 of its ~65 rows could be sourced for either app (verified quotes: Strong App Store listing, FitNotes Google Play listing). Needs a design decision first                                                                                                                                                                                                                                                                                                                                                        |
| Share links (optional)              | routine link done; the image card from the workout summary is not started                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Phase 2 (long-tail backlog)         | researched 2026-11-19. Done 2026-11-19: #19 `/tools/progressive-overload-calculator`, #25 `/tools/deload-calculator`, #20 `/tools/workout-log-template` (PDF and spreadsheet from `npm run generate-workout-log`). Also done 2026-11-19: a free printable food diary at `/tools/nutrition-log-template` (PDF in two versions, XLSX; `npm run generate-nutrition-log`). Rest of the table not written. Per-locale URLs (`/es/…`, `hreflang`, sitemap alternates) done 2026-11-20                                                                                 |
| Phase 2 posts                       | "How many sets per muscle per week? A table by goal" (`/blog/2026/02/how-many-sets-per-muscle-per-week`, #16) and "How many reps before adding weight? Three simple rules" (`/blog/2026/01/how-many-reps-before-adding-weight`, #17) written 2026-11-19; "How much rest between sets? Muscle, strength, endurance" (`/blog/2026/03/how-much-rest-between-sets-muscle-strength-endurance`, #18) and "Body recomposition: how to eat, lift and track it" (`/blog/2026/01/body-recomposition-eat-at-maintenance-lift-and-track-the-trend`, #21) written 2026-11-20 |
| Program pages (2026-12-15)          | guide links on Push Pull Legs and Upper/Lower 4-Day; pilot of an about section, FAQ and related programs on Bro Split, PHUL and Arnold Split (ten languages). Push Pull Legs also offers a printable PDF in A4 and US Letter (pilot, 2026-12-22, section above)                                                                                                                                                                                                                                                                                                 |
