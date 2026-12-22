---
name: dogfood-musclog
description: Boot Musclog and explore real user journeys to find reproducible bugs, UX regressions, and data problems on web, Android, or iOS. Use for exploratory QA, app walkthroughs, or a report-only bug hunt, rather than a code review or an existing test-suite run.
---

# Dogfood Musclog

Drive a running build through the UI. Default to **report only**: no product edits, feature-map edits, commits, GitHub issues, store actions, or releases unless requested. A suspicious line of code is a lead, not a confirmed finding.

## Pick the target and prove readiness

Read the [feature index](../verify-musclog/references/features/README.md) and only the pages that cover the requested journeys. Use a disposable checkout/profile or test device with synthetic records; never clear a personal install, import real backups, make purchases, or use real health records or credentials. Record the platform, device/viewport, build or commit, locale, timezone, theme, and whether the profile is fresh or seeded.

| Target | Drive it with | Readiness gate |
| --- | --- | --- |
| Web app (default for shared features) | [Verify Musclog's Playwright harness](../verify-musclog/references/verification/web.md): build, doctor, serve, then run a journey script. | The intended export opens. For onboarding, start with a clean dedicated profile and do not seed; for later flows, seed or create synthetic records through the UI. |
| Android or iOS | Follow the [Android](../verify-musclog/references/verification/android.md) or [iOS](../verify-musclog/references/verification/ios.md) setup, then the repo's [native dogfood driver](../../../.claude/skills/dogfood/SKILL.md). Use the existing trusted `agent-device` CLI and its version-matched guidance. | Open `com.werules.logger` on the intended test target and confirm which build/profile is running before interacting. |

If a requested target is unavailable, state why. Run any useful web equivalent separately, but never count it as a native pass. Fakes can test app behavior around a permission or integration, not the integration itself. Physical QR transfer, BLE devices, and real camera behavior need suitable hardware. iOS simulator coverage needs a Mac or an explicitly available remote target.

## Explore, then verify

1. Pick a few [journeys](references/charters.md) based on risk or the user's scope. For a broad pass, cover one path from each major area before going deeper. List what you skipped; do not imply exhaustive coverage.
2. Run the normal path once through visible controls, then vary one condition at a time: cancel/undo, repeated taps, interruptions, offline, relaunch, or a short screen. Use direct routes only when the scenario itself starts with a link or when preparing a separate isolated check.
3. Check what persisted after leaving and reopening the screen. On web, use `app.rows(table)` as a read-only cross-check after the UI action, not as a substitute for it. The web harness uses reduced motion by default; switch the test page to normal motion for animation checks and check reduced motion separately.
4. Reproduce each candidate from a known state, then save the shortest path and evidence. A screenshot is enough for a static defect; use a recording or timestamped before/during/after frames for flicker or resizing. If it only happened once, label it intermittent or unconfirmed.
5. Clean up only the test resources you created. Stop the local harness or close the device session; keep evidence under an ignored `test-results/` directory and never commit screenshots or raw logs by default.

## Report

Lead with findings ordered by user impact. For each, include **severity, title, target/build, preconditions, numbered steps, expected vs. actual, reproduction attempts, and evidence**. Distinguish broken behavior from UX suggestions. End with passed journeys, skipped/blocked targets, and a suggested regression test for each confirmed bug. Save a Playwright regression for shared behavior or a [Maestro flow](https://github.com/mobile-dev-inc/maestro) for native behavior only when asked to add tests.

Example request: “Dogfood Musclog on Android. Start from a clean test profile, import a meal plan, edit meal ratios in Plated and flat, go offline, then relaunch and check the data. Report only.”
