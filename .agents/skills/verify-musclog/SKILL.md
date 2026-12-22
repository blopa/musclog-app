---
name: verify-musclog
description: Understand, navigate and independently verify the Musclog app (workouts, food, body, AI coach, cycle tracking, settings, website). Use before changing any user-visible behaviour (read the feature map first), when asked to run, test, check or prove a feature works in the real app, and when you need to know where a feature lives, how a person reaches it and which files implement it. Drives the exported web build headlessly and reads its database; points to Android and iOS procedures.
---

# Verify Musclog

Musclog is an Expo/React Native app with a public website in the same project. This skill holds a **feature map** (what exists, how a person reaches it, how to prove it works, which files implement it) and the procedure to verify a feature in the running app. Use it in this order, and stop reading as soon as you can answer.

## 1. Orient (cheap)

1. Read the index: [references/features/README.md](references/features/README.md). One line per feature, grouped by area.
2. Open only the pages for the features your task touches. Each page has the same sections: Overview, Availability, Sub-features, User navigation, User journeys, Programmatic interaction, Verification, Implementation references, Gotchas, Verification status. Follow its `related` links when the change crosses features.
3. Flows that cross several features are in [references/features/multi-feature-journeys.md](references/features/multi-feature-journeys.md).
4. Nothing in the map is more authoritative than the code. When a page and the source disagree, trust the source, say so, and fix the page.

Looking up where something is: `node scripts/feature-map.js impact --files <path>` shows which pages own a file; `grep -n "<label>" lang/locales/en-us/*.json` finds a visible label.

## Exploratory QA

For an open-ended bug hunt, use [dogfood-musclog](../dogfood-musclog/SKILL.md). It uses the same feature map and web harness, adds native device driving, and defaults to a report rather than edits. Continue below for targeted verification.

## 2. Pick a target

| Target | Use it for | Procedure |
| --- | --- | --- |
| Web export (default) | Anything a feature page lists with `web` | [references/verification/web.md](references/verification/web.md) |
| Android | Health Connect, widgets, notifications, Bluetooth, app lock, release-only behaviour | [references/verification/android.md](references/verification/android.md) |
| iOS | Anything marked `ios` only | [references/verification/ios.md](references/verification/ios.md): not possible from Linux, report it as not verified |

Test data, fakes and what has none: [references/verification/test-data.md](references/verification/test-data.md). Symptoms and fixes: [references/verification/troubleshooting.md](references/verification/troubleshooting.md).

## 3. Verify on the web (the loop)

```bash
V=.agents/skills/verify-musclog/scripts/musclog-verify.mjs
npm run screenshots:build            # once per code change; includes the /app/test fixtures
node $V doctor                       # stale build? browser found? fixtures present?
node $V serve                        # 127.0.0.1:8765, detached
node $V seed                         # demo data, lands on Home: the readiness gate
node $V run my-check.mjs             # drive the UI, then read the database
node $V rows notes                   # live rows of any table
node $V shot /app/notes notes.png    # screenshot a route
node $V stop                         # cleanup (and `reset` to delete the app data)
```

A check script exports `async (app) => {}` with `app.page` (Playwright), `app.goto(route)`, `app.rows(table)`, `app.shot(name)`. Drive the UI like a person, then prove the effect from the table. Evidence goes to `test-results/verify-musclog/evidence/` (git-ignored).

## 4. Rules

- **Synthetic data only.** Never a real backup, account, purchase or personal API key. AI, speech and camera use the fakes in `tests/helpers/voiceFakes.ts`.
- **Never run a store or account-changing command** (`play.sh up`, `release-ios.sh testflight|submit`, `appstore.sh up`, `tofu apply`, a Worker deploy) unless the user asked for it in the conversation.
- **Never change product code to make the map true.** If behaviour looks wrong, record it as an observed discrepancy in the page's Gotchas and in your report; fix the code only when that is your task.
- **Do not claim runtime verification you did not do.** A page's `runtime` frontmatter lists a platform only after a run on it exercised the feature, and its Verification status says source, tests or runtime separately.
- Do not stage or commit unless asked. `npm run lint:all` stages the tree: never run it.

## 5. Report

State, per feature: what you drove, on which target and build (and whether the build was fresh), what you read back from the database, and what you could not verify (hardware, vendor, platform). Then state whether the feature map changed, per the policy in `AGENTS.md` → Feature Map: updated pages, or a one-line reason none were needed. If the task changed behaviour, navigation, settings, flags, permissions or referenced files, use the [maintain-feature-map](../maintain-feature-map/SKILL.md) skill to update the pages and run `npm run check-feature-map`.

## Files

- `.agents/skills/verify-musclog/scripts/musclog-verify.mjs`: the web driver (serve, seed, shot, rows, run, doctor, reset).
- `references/features/`: the pages. `references/feature-file-format.md`: how to write one. `references/feature-map.config.json`: the validator's areas, platforms, statuses, shared and internal path globs.
- `references/verification/`: per-platform procedures, test data and troubleshooting.
