---
id: health-integrations
title: Health Connect and Apple Health
summary: Sync weight, body measurements, steps and nutrition between Musclog and Health Connect (Android) or HealthKit (iOS), with local logs kept as the authority.
area: integrations
platforms: [android, ios]
status: shipped
keywords: [health connect, healthkit, apple health, steps, sync, permissions]
gates: [connect_health_data, read_health_data, write_health_data]
routes:
  - /app/onboarding/health-connect
sources:
  - services/healthConnect.ts
  - services/healthConnect.ios.ts
  - services/healthPermissionsShared.ts
  - services/healthConnectFitness.ts
  - services/healthConnectFitness.ios.ts
  - services/healthConnectNutrition.ts
  - services/healthConnectNutrition.ios.ts
  - services/healthConnectWorkout.ts
  - services/healthConnectWorkout.ios.ts
  - services/healthConnectWorkout.web.ts
  - services/healthDataSync.ts
  - services/healthHistoryLimit.ts
  - services/healthHistoryLimit.ios.ts
  - services/healthSyncScopes.ts
  - database/services/ImportedActiveCaloriesPurge.ts
  - services/healthBodyMetricsPrefill.android.ts
  - services/healthBodyMetricsPrefill.ios.ts
  - services/nutritionHealthExport.ts
  - services/nutritionHealthOwnership.ts
  - services/dailyStepsRefresh.ts
  - hooks/useHealthConnectPermissions.ts
  - hooks/useDailySteps.ts
  - utils/healthConnectInstall.ts
  - utils/healthPermissionCancellations.ts
  - utils/healthSyncFreshness.ts
  - app/app/onboarding/health-connect.tsx
  - components/modals/BasicSettingsModal.tsx
  - components/settings/HealthSyncPanel.tsx
tests:
  - database/services/__tests__/ImportedActiveCaloriesPurge.integration.test.ts
  - services/__tests__/healthConnectFitnessSync.test.ts
  - services/__tests__/healthConnectFitnessSync.ios.test.ts
  - services/__tests__/healthConnectNutrition.test.ts
  - services/__tests__/healthConnectNutrition.ios.test.ts
  - services/__tests__/healthDataSync.test.ts
  - services/__tests__/healthHistoryLimit.ios.test.ts
  - services/__tests__/healthPermissionsManifest.test.ts
  - services/__tests__/healthSyncScopes.test.ts
  - services/__tests__/nutritionHealthExport.test.ts
  - services/__tests__/nutritionHealthOwnership.test.ts
  - services/__tests__/dailyStepsRefresh.test.ts
  - utils/__tests__/healthPermissionCancellations.test.ts
  - utils/__tests__/healthSyncFreshness.test.ts
settings:
  - connect_health_data
  - read_health_data
  - write_health_data
  - read_health_body_metrics
  - write_health_body_metrics
  - read_health_nutrition
  - write_health_nutrition
  - write_health_workouts
  - health_nutrition_takeovers
tables: [user_metrics, nutrition_logs, nutrition_health_ownership]
related: [onboarding, workout-session, nutrition-goals, body-metrics, home, devices-bluetooth, data-management]
runtime: []
---

# Health Connect and Apple Health

## Overview

Musclog can read the body and activity data that Health Connect (Android) or Apple Health (iOS) already holds, and it can write the weigh-ins, food, workouts and walk distance it logs back to them. The point is that a weigh-in from a smart scale or another app appears in Musclog, and a meal logged in Musclog appears in the health app. Nothing is sent to a server by this path; the data moves between the phone's own health stores and the local database.

## Availability

- Platforms: Android (`react-native-health-connect`) and iOS (`@kingstinct/react-native-healthkit`). Each platform has `.ios.ts` or `.android.ts` siblings beside the shared file.
- Web: `services/healthConnect.web.ts` exists, but this pass did not confirm its behaviour, so no web health sync is claimed. Health screens are not reachable on web by any evidence found.
- Permissions are asked by the OS. The list of requested types is `REQUIRED_HEALTH_PERMISSIONS` in `services/healthPermissionsShared.ts`; the Android manifest entries come from the `react-native-health-connect` plugin.
- Settings that gate the sync: `connect_health_data` ("Connect health data") is the master switch. "Read health data" and "Write health data" appear only when it is on (`components/modals/BasicSettingsModal.tsx`), with per-category switches beneath them (`read_health_body_metrics`, `read_health_nutrition` under Read; `write_health_body_metrics`, `write_health_nutrition`, `write_health_workouts` under Write; all default on unless explicitly saved as `false`). Both are in Settings → Basic settings. On native, `HealthSyncPanel` appears underneath with sync freshness ("Last synced" / "Not synced yet"), a "Sync now" button, "Manage access", "Fix double counting", platform-specific notices (Android Health Connect install/update CTA, Android two-dismissal lockout notice, Android battery optimization tip, iOS limited-history notice via `getEarliestAuthorizedSampleDates`, iOS read-opacity hint), and pause-vs-revoke copy.
- Nutrition ownership facts live in `nutrition_health_ownership`; the legacy setting `health_nutrition_takeovers` is only read by a one-time boot migration.

## Sub-features

- `read-body-metrics`: weight, height, body fat and lean body mass from the health store into `user_metrics`.
- `read-activity`: total calories burned, basal metabolic rate and daily steps (steps feed the Home footer through `hooks/useDailySteps.ts`). Active calories burned are deliberately not imported or requested: nothing read them, and a tracker's raw records (hundreds a day) only filled Settings → Data → metrics and every backup.
- `write-body-metrics`: a weigh-in or body measurement logged in Musclog is written to the health store (weight, height, body fat, lean body mass).
- `write-workouts`: a finished strength session is written as an exercise session; a logged walk or run writes its distance record (Android `Distance`).
- `nutrition-mirror`: each logged food entry is written as a nutrition record, and edits, moves and deletes follow it. Local logs win.
- `prefill-body-metrics`: onboarding and profile can prefill weight, height and body fat from the health store.
- `onboarding-health`: the onboarding Health screen asks for access (see User navigation).

## User navigation

- Settings → Basic settings → "Connect health data" (switch), then "Read health data" (with "Import body measurements", "Import food") and "Write health data" (with "Export body measurements", "Export food", "Export workouts") beneath it, followed on native by `HealthSyncPanel` ("Last synced", "Sync now", "Manage access", "Fix double counting"). "Health data" is the group title with the subtitle "Sync your workouts and body metrics".
- Onboarding: the Health screen `/app/onboarding/health-connect` ("Connect Your Health"; primary button "Allow health access", "Review health access" when some access is granted, "Install Health Connect" on Android when Health Connect is missing/outdated, or "Open Health Connect settings" after two consecutive Android dismissals). Shows platform-specific priming text beforehand (reminding iOS users to allow full history). It is shown after the nutrition results for setups without training answers; a training setup gets it after the first workout summary.
- After the first completed workout, the workout summary may show the Health Connect prompt once (`HEALTH_CONNECT_PROMPT_PENDING` is set by the first-workout screen and read by `app/app/workout/workout-summary.tsx`).
- Leave the Health screen with its back or skip control; the choice is saved in Settings.

## User journeys

1. Turn on sync. Settings → Basic settings → turn on "Connect health data". "Read health data" and "Write health data" appear, both on. Expected: the OS permission sheet lists the types; granting them updates the connected count.
2. Read only. Turn "Write health data" off. Logged weigh-ins stay local and are not written; health-store weights still import.
3. Write only. Turn "Read health data" off. Musclog stops reading; logged food still mirrors out.
4. Onboarding Health screen. Choose "Allow health access". Grant some or none; the screen shows the count "Connected {{granted}}/{{total}}" (copy in `onboarding.json`). Whether refusing blocks onboarding was not confirmed.
5. Permission refused. If the OS refuses a type, that row shows as not connected; the rest keeps working. No error screen is shown for a refusal.
6. Turn sync off. Turning "Connect health data" off stops reads and writes. Data already in the health store stays there.
7. Log food with sync on. Add a meal in the diary. Expected: a nutrition record appears in the health app; edit it, and the mirror is replaced; delete it, and the mirror record is deleted.
8. Steps on Home. With steps permitted, the Home footer shows today's steps; tapping it opens the daily steps history.

## Programmatic interaction

- Route: `/app/onboarding/health-connect`. Settings toggles are in the Basic settings modal, reached from Settings.
- Test ids: none in the Health screens or the Basic settings rows were found in source. Locate controls by label text from `lang/locales/en-us/settings.json` ("Connect health data") and `lang/locales/en-us/onboarding.json` ("Allow health access").
- Real hardware is required for every real read and write: a phone with Health Connect installed (Android) or HealthKit (iOS, a device or simulator with Health data), the OS permission sheet, and existing health records.
- Without hardware: the service and ownership tests run in Jest with mocked platform modules.

## Verification

- Android release smoke test: install a native build over an existing installation with Health Connect enabled. Open Basic settings and check that granted types still show as connected. Import a test weigh-in from Health Connect, then log a test meal in Musclog and confirm one nutrition record appears in Health Connect. Delete the test meal and confirm its mirror is removed. On a clean install, also check that the OS permission sheet opens.
- Database: `nutrition_health_ownership` gains a row for each log Musclog owns; deleting the log keeps the fact.
- Safety rule (intended): a missing mirror record never deletes a local log. Pulls check owned log ids first.
- Persistence: the three toggles and the master switch survive restart (stored in settings).
- Error handling: a failed platform write keeps the local log and its earlier id for retry; the failure is reported, not shown as data loss.
- Platform difference: the permission list is shared, and it asks for write access to `Distance` (a walk or run's distance record); this pass did not confirm how the iOS side writes distance, so check that on a device before relying on it.

## Implementation references

- Shared permissions and types: `services/healthPermissionsShared.ts`, `services/healthConnect.ts`, `services/healthConnect.ios.ts`.
- Reads: `services/healthConnectFitness.ts` (Weight, Height, BodyFat, LeanBodyMass, calories, BMR, Steps), `services/healthDataSync.ts` (the sync orchestration and the last-sync setting `health_connect_last_sync`).
- Writes: `services/healthConnectNutrition.ts`, `services/healthConnectWorkout.ts`, and the metric write in `services/healthConnectFitness.ts`.
- Nutrition ownership: `services/nutritionHealthExport.ts`, `services/nutritionHealthOwnership.ts`, `database/repositories/NutritionHealthRepository.ts`.
- Steps: `services/dailyStepsRefresh.ts` (refresh throttle, success-only timestamp), `hooks/useDailySteps.ts`.
- Permissions UI: `hooks/useHealthConnectPermissions.ts`, `app/app/onboarding/health-connect.tsx`.

## Gotchas

- Intended: a local nutrition log is authoritative; a mirror record that disappears never removes it.
- Intended: an imported record from another app is never overwritten; a corrected copy is written beside it.
- Intended: the daily steps refresh stamps its clock only on success, so one declined permission does not block retries for a long time.
- Intended: old imported `active_calories_burned` rows are destroyed at boot by `ImportedActiveCaloriesPurge` (`database/services/ImportedActiveCaloriesPurge.ts`), only rows that carry an `external_id`; rows typed in by hand stay, and a restored old backup is cleaned on the next launch. Cleanup removes attached notes before their imported measurements so the next launch can safely retry an interrupted batch.
- Intended: scale weigh-ins read from Health are matched against existing weigh-ins and a twin is skipped (`database/services/weighInTwins.ts`).
- Intended: Android uses the Health Connect TurboModule in a native build. The permissions manifest test checks the declared record permissions; Jest mocks the module and cannot catch native registration or permission-sheet failures.
- Observed: the "Read health data" and "Write health data" rows only appear while "Connect health data" is on (`BasicSettingsModal.tsx`); what happens to their stored values when it is turned off was not confirmed.

## Verification status

- Source: inspected the shared permission list, the Android and iOS services, the ownership and export services, the onboarding screen and the Basic settings rows.
- Tests: service tests for Health Connect and HealthKit fitness sync, nutrition mirroring, ownership and the daily steps throttle exist (see frontmatter). No automated test drives the Health screens.
- Runtime: not exercised.
