# Feature Map

The feature map is the one place that says what Musclog does from a person's point of view, how to reach and drive each feature, how to prove it works, and which files implement it. It exists so an agent (or a new maintainer) that has never seen the app can understand, change and verify a feature without reading the whole repository, and so that knowledge stays true because the workflow enforces it.

The adapted idea comes from Cursor's pstack `create-verification-skill` and `maintain-verification-skill`: a project-local verification skill, a feature map of one file per feature, and a loop that keeps the map true.

## Where it lives

```
.agents/skills/verify-musclog/            canonical skill (.claude/skills/ symlinks to it)
  SKILL.md                                orient, pick a target, drive, report
  scripts/musclog-verify.mjs              web driver: serve, seed, shot, rows, run, doctor
  references/
    feature-map.config.json               areas, platforms, statuses, shared and internal globs
    feature-file-format.md                how to write a page
    features/README.md                    the index (block between markers is generated)
    features/<id>.md                      one page per feature
    features/multi-feature-journeys.md    flows that cross pages
    verification/{web,android,ios,test-data,troubleshooting}.md
.agents/skills/maintain-feature-map/      incremental update and full-audit procedures
scripts/feature-map.js, scripts/featureMap/lib.js     validator, index writer, impact detector
scripts/__tests__/featureMap.test.ts                  unit tests for the library
```

The map sits under `.agents/skills/` so every agent tool that reads skills finds it, a Markdown page costs one file read, and the index is the only thing read by default (progressive disclosure: index, then pages, then verification docs).

## A page

Frontmatter (`id`, `title`, `summary`, `area`, `platforms`, `status`, `sources`, `runtime`, optional `routes`, `testIds`, `settings`, `tables`, `tests`, `related`, `keywords`, `gates`) followed by ten sections in fixed order: Overview, Availability, Sub-features, User navigation, User journeys, Programmatic interaction, Verification, Implementation references, Gotchas (intended vs observed vs bug), Verification status (source, tests and runtime reported separately). Full rules in `references/feature-file-format.md`.

Rules that keep pages honest: written from the user's perspective, no invented selectors or labels, no line numbers, and a date only on the Runtime line of a page that claims a run, `runtime` lists a platform only after a run on it exercised the feature, and `sources` names what implements the feature, not shared infrastructure (that is the config's `shared` globs).

## Commands

| Command                                        | What it does                                                                                                |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run check-feature-map`                    | Structural validation; exit 1 on any error                                                                  |
| `npm run feature-map:audit`                    | The same plus coverage: routes, overlays, native modules, setting keys and tables no page claims            |
| `npm run feature-map:index`                    | Rewrites the generated index in `features/README.md`                                                        |
| `npm run feature-map:impact`                   | Which pages own the files changed since `HEAD` (add `-- --base origin/main`, `-- --files a,b`, `-- --json`) |
| `node scripts/feature-map.js impact --enforce` | The PR rule below; reads the PR description from `$PR_BODY`                                                 |

## What is enforced, and what is not

The validator hard-fails only on structure it can prove:

- frontmatter fields, types, allowed `area`, `platform`, `status`, `runtime` of a listed platform, a summary of at most 160 characters, an id equal to the file name and unique;
- every `sources` and `tests` glob matches a tracked file; every `routes` entry resolves against `app/` (route groups and platform suffixes understood); every `testIds` literal appears in source; every `settings` key is a `*_SETTING_TYPE` literal; every `tables` entry is in `database/schema.ts`;
- the ten sections exist, in order; markdown links resolve; `related` ids exist; paths and `npm run` commands named in prose exist; no secret-shaped strings;
- the generated index is current, and journeys list the features they link.

It does not judge whether a sentence is true. Truth is the job of the audit (below) and of review. Heuristic findings (page size, uncovered routes) are warnings, never failures, so the check stays quiet enough to be believed.

### Impact detection and the PR rule

`feature-map:impact` classifies every changed file: **direct** (a page lists it in `sources`; many-to-many, one file can belong to several pages), **shared** (matches the config's shared globs, or is owned by more than five pages: read the index), **test only**, **internal** (docs, scripts, CI, assets, native projects), **unmapped** (nobody claims it), plus the journeys that cross an affected page. It also lists **new and not on any page**: a route under `app/app/`, an overlay component (`*Modal`, `*Sheet`, `*Menu`, `*PopUp`) or a native module folder that the diff adds and no page claims (`--added a,b` overrides the detected additions). With `--enforce` the rule passes when the PR changes a page, or declares `Feature Map: not needed — <reason of at least ten characters>`, and when only internal, shared or test files changed; it fails when mapped source changed, or something new went undocumented, with neither. A PR that says `Feature Map: updated` but touches no map file fails too.

### Where it runs

- **PR checks** (`.github/workflows/pr-checks.yml`, job `feature-map`): `npm run check-feature-map`, the library tests, and the impact rule with the PR body. The PR template carries the declaration line.
- **Weekly** (`.github/workflows/feature-map-audit.yml`): `npm run feature-map:audit` on the default branch; a structural error fails the run, coverage lines appear in the log.
- **Agents**: `AGENTS.md` → Feature Map makes consulting and updating mandatory; the `maintain-feature-map` skill is the procedure.

## Maintenance

- **Incremental** (default, after a change): impact, read the affected pages against the diff, edit narrowly, regenerate the index, validate, declare in the PR.
- **Full audit** (weekly, before a release, or on suspicion): validator audit, a wave of read-only subagents that check each page against source, reconcile corrections, a runtime pass on the web build, then a report that lists page corrections and product bugs separately. The audit never edits product code.

## Runtime verification

`verify-musclog` drives the exported web build (`npm run screenshots:build`) in headless Chromium, seeds demo data, reads the LokiJS database, and saves evidence under `test-results/verify-musclog/` (git-ignored). Android procedures reuse `adb`, `agent-device` and the existing layout-audit tooling. iOS needs macOS and is documented, not automated. Nothing uses real data, accounts or keys; AI, speech and camera come from `tests/helpers/voiceFakes.ts`. Details: `references/verification/`.

## Known limits

- Pages are source-read until a run exercises them: the `runtime` field and each page's Verification status say which, and every page started with none.
- The validator cannot check visible labels, behaviour or navigation paths against the running app; the audit and review do.
- iOS and hardware features (Bluetooth, Health Connect, widgets, notification delivery) cannot be proven from a laptop.
- Journeys describe flows the source supports; none has been run end to end.
