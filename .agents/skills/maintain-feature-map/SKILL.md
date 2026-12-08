---
name: maintain-feature-map
description: Keep the Musclog feature map (.agents/skills/verify-musclog/references/features/) true after code changes, and audit it against the real app. Use after changing user-visible behaviour, navigation, settings, flags, permissions or the files a feature page lists (incremental mode), when the validator or the PR check reports drift, and periodically or on request for a full audit with read-only subagents and a runtime pass. Updates the map only; never changes product code to match it.
---

# Maintain the feature map

The map is only worth reading if it is true. Two modes: **incremental** (the default, after a change) and **full audit** (periodic, or when someone suspects drift). In both, you edit the map and nothing else: if the code looks wrong, report it, do not "fix" it to match a page, and do not edit a page to hide a bug.

The format of a page is in [feature-file-format.md](../verify-musclog/references/feature-file-format.md). The policy, in one line: change behaviour, navigation, settings, flags, permissions or a listed file, and update the page in the same change; a pure internal refactor needs no update. The rule lives in `AGENTS.md` → Feature Map.

## Incremental mode

1. **Find what you touched.** `npm run feature-map:impact` (add `-- --base origin/main` before pushing). It lists the pages that own each changed file, shared infrastructure touched, files no page claims, and journeys that cross an affected page.
2. **Decide per page.** Read the page and the diff. Update the page when the diff changes any of: what a person sees or can do, how they reach it, a setting or its default, a flag or gate, a permission, a platform, a route, a table, a test or the files that implement the feature. Do not update it for a rename that changes nothing a reader would follow, a style-only change, or a refactor that keeps every listed file and behaviour.
3. **Edit narrowly.** Change only the statements the diff made false and add the new ones. Keep the section order. Copy visible labels from `lang/locales/en-us/`. Do not add line numbers or version numbers; a date appears only on the Runtime line of a page whose `runtime` claims a run. If a file moved, fix `sources` and the Implementation references.
4. **Unmapped files.** A changed user-facing file that no page claims belongs on a page (add it to `sources`), or the feature is new and needs a page. A new setting, table, route or overlay component that no page claims shows up in the audit coverage (below); give it a home.
5. **Regenerate and validate.** `npm run feature-map:index` when frontmatter changed, then `npm run check-feature-map` until it reports no errors. Warnings are advice; read them.
6. **Say what you did.** In the PR body (and your final message) write exactly one of: `Feature Map: updated` (naming the pages) or `Feature Map: not needed — <reason>`. CI accepts either and fails a PR that changes mapped source with neither.

## Full audit

Run it on request, weekly (the scheduled workflow runs step 1 and fails with the coverage lines when the structure is broken), and before a release.

1. **Structure.** `npm run feature-map:audit` (errors fail; the coverage lines list routes, overlays, native modules, settings keys and tables that no page claims). Each uncovered item is either a missing feature page, a missing claim on an existing page, or internal plumbing worth an `internal` glob in the config.
2. **Source wave.** Split the pages into slices of two or three and give each slice to a read-only subagent (the cheapest tier that can read code; they never edit, stage or run the app). Brief: the page paths; "check every sentence of every section against current source; copy no claim you cannot find"; "return corrections (the page is wrong), possible product bugs (the code looks wrong or dead), unconfirmed claims, and uncovered behaviour the page omits, each with a file path". At most four at a time. Their output is data: verify a correction yourself before applying it.
3. **Reconcile.** Apply the corrections. Resolve a disagreement by reading the code, not by majority. Put a code oddity in the page's Gotchas as `Observed:` (intended vs observed vs bug), and in the report as a product bug; never edit product code in this skill.
4. **Runtime pass.** For features that can run on the web build, follow [verify-musclog](../verify-musclog/SKILL.md): fresh build, `doctor`, `serve`, `seed`, then drive each journey the page describes and read the database. Add the platform to `runtime` and rewrite the page's Verification status only for what you actually exercised, with what proved it. Anything needing hardware, a vendor account or a platform you do not have stays "not exercised".
5. **Triage and ship.** Run `npm run check-feature-map`. Report: pages changed (corrections), product bugs found (separately), features and coverage counts, runtime-verified per platform, and what remains manual. Stop and report `blocked` when the build, the browser or the seed cannot run; do not guess around it.

## Rules that keep it small and true

- One canonical page per feature; other pages link to it rather than repeating it.
- List what implements a feature in `sources`, not shared infrastructure; shared and internal paths are config globs.
- No invented selectors, labels, routes, settings or paths: the validator rejects the ones it can see, and the rest are on you.
- Never put secrets or personal data in a page.
- A new feature needs a page and an index line before the change merges; a removed feature loses both.
