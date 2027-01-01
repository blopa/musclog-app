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
  - services/healthDataSync.web.ts
  - hooks/useSyncTracking.ts
  - services/healthHistoryLimit.ts
  - services/healthHistoryLimit.ios.ts
  - services/healthSyncScopes.ts
  - database/services/ImportedActiveCaloriesPurge.ts
  - services/healthBodyMetricsPrefill.ts
  - services/healthBodyMetricsPrefill.android.ts
  - services/healthBodyMetricsPrefill.ios.ts
  - services/healthSimulation.ts
  - services/healthSimulation.web.ts
  - services/nutritionHealthExport.ts
  - services/nutritionHealthOwnership.ts
  - services/dailyStepsRefresh.ts
  - database/services/dailySteps.ts
  - hooks/useHealthConnectPermissions.ts
  - hooks/useDailySteps.ts
  - utils/healthConnectInstall.ts
  - utils/healthPermissionCancellations.ts
  - utils/healthProfilePrefill.ts
  - utils/healthSyncFreshness.ts
  - hooks/useHealthBodyMetricsPrefill.ts
  - services/healthDataTransform.ts
  - app/app/onboarding/health-connect.tsx
  - components/modals/HealthSettingsModal.tsx
  - components/settings/HealthSyncPanel.tsx
tests:
  - components/modals/__tests__/HealthSettingsModal.dom.test.tsx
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
related: [onboarding, workout-session, nutrition-goals, body-metrics, home, devices-bluetooth, data-management, musclog-cloud]
runtime: []
---

# Health Connect and Apple Health

## Overview

Musclog can read the body and activity data that Health Connect (Android) or Apple Health (iOS) already holds, and it can write the weigh-ins, food, workouts and walk distance it logs back to them. The point is that a weigh-in from a smart scale or another app appears in Musclog, and a meal logged in Musclog appears in the health app. New metric imports use the sample’s recorded offset or timezone when available, or the device’s offset at the sample’s date and time. Nothing is sent to a server by this path; the data moves between the phone's own health stores and the local database.

## Availability

- Platforms: Android (`react-native-health-connect`) and iOS (`@kingstinct/react-native-healthkit`). Each platform has `.ios.ts` or `.android.ts` siblings beside the shared file.
- Web: `services/healthConnect.web.ts` exists, but this pass did not confirm its behaviour, so no web health sync is claimed. For quick-setup UI development and screenshots on web, localStorage `musclog_health_simulation` (`granted`, `partial`, `denied`, `unavailable`) simulates `services/healthBodyMetricsPrefill.ts` via `services/healthSimulation.web.ts` (inactive outside `__DEV__` and screenshot builds; `services/healthSimulation.ts` is the inert native sibling).
- Permissions are asked by the OS. The list of requested types is `REQUIRED_HEALTH_PERMISSIONS` in `services/healthPermissionsShared.ts`; the Android manifest entries come from the `react-native-health-connect` plugin.
- Settings that gate the sync: `connect_health_data` ("Connect health data") is the master switch. "Read health data" and "Write health data" appear only when it is on (`components/modals/HealthSettingsModal.tsx`), with per-category switches beneath them (`read_health_body_metrics`, `read_health_nutrition` under Read; `write_health_body_metrics`, `write_health_nutrition`, `write_health_workouts` under Write; all default on unless explicitly saved as `false`). All are in Settings → "Health Connect" (Android) or "Apple Health" (iOS), a row that web does not list. On native, `HealthSyncPanel` appears underneath with sync freshness ("Last synced" / "Not synced yet"), a "Sync now" button, "Manage access", "Fix double counting", platform-specific notices (Android Health Connect install/update CTA, Android two-dismissal lockout notice, Android battery optimization tip, iOS limited-history notice via `getEarliestAuthorizedSampleDates`, iOS read-opacity hint), and pause-vs-revoke copy.
- Nutrition ownership facts live in `nutrition_health_ownership`; the legacy setting `health_nutrition_takeovers` is only read by a one-time boot migration.

## Sub-features

- `read-body-metrics`: weight, height, body fat and lean body mass from the health store into `user_metrics`.
- `read-activity`: total calories burned, basal metabolic rate and daily steps (steps feed the Home footer through `hooks/useDailySteps.ts`). Active calories burned are deliberately not imported or requested: nothing read them, and a tracker's raw records (hundreds a day) only filled Settings → Backups and data → "Manage metrics data" and every backup.
- `write-body-metrics`: a weigh-in or body measurement logged in Musclog is written to the health store (weight, height, body fat, lean body mass).
- `write-workouts`: a finished strength session is written as an exercise session; a logged walk or run writes its distance record (Android `Distance`).
- `nutrition-mirror`: each logged food entry is written as a nutrition record, and edits, moves and deletes follow it. Local logs win. The record carries fiber on both platforms. An Apple Health food import converts each sample from the unit the person prefers (kJ, mg and so on), so the numbers match the health app.
- `prefill-body-metrics`: quick setup (`quick-body-stats.tsx` via `HealthPrefillCard`) and personalized setup/profile (`hooks/useHealthBodyMetricsPrefill.ts`) prefill weight, height and body fat (plus DOB and biological sex on iOS) via `services/healthBodyMetricsPrefill*.ts` and `utils/healthProfilePrefill.ts`. Each metric uses its own lookback window from `data/rules/nutrition.json` → `healthPrefill` (`weightLookbackDays: 365`, `heightLookbackDays: 7300`, `bodyFatMaxAgeDays: 90`, `skipMaxWeightAgeDays: 90`). On Android, `requestHealthProfileAccess` checks `isReadHistoryAvailable()` (`getFeatureStatus(HealthConnectFeature.READ_HEALTH_DATA_HISTORY)` in `services/healthConnect.ts`) and requests `READ_HEALTH_DATA_HISTORY_PERMISSION` when supported so heights older than 30 days can be read. On iOS, `requestProfileAccess` (`services/healthConnect.ios.ts`) requests `HKCharacteristicTypeIdentifierDateOfBirth` and `HKCharacteristicTypeIdentifierBiologicalSex` alongside the standard read types (`fetchHealthProfile` reads them via `getDateOfBirth` and `getBiologicalSex`). Untouched prefilled values keep their Health `externalId` and measured date (`enteredReading` in `utils/healthProfilePrefill.ts`, checked with `UserMetricService.findByExternalId` in `utils/fitnessProfilePersistence.ts`) so Health sync neither writes a duplicate copy back nor re-imports the record as a second weigh-in.
- `onboarding-health`: quick setup offers Health prefill directly on `quick-body-stats.tsx`; personalized setups without training answers get `/app/onboarding/health-connect` after nutrition results, and training setups get the Health prompt once after the first workout summary unless sync is already enabled.

## User navigation

- Settings → "Health Connect" or "Apple Health" → "Connect health data" (switch), then "Read health data" (with "Import body measurements", "Import food") and "Write health data" (with "Export body measurements", "Export food", "Export workouts") beneath it, followed on native by `HealthSyncPanel` ("Last synced", "Sync now", "Manage access", "Fix double counting"). "Health data" is the group title with the subtitle "Sync your workouts and body metrics".
- Onboarding: quick setup offers "Use Apple Health / Health Connect" on `/app/onboarding/quick-body-stats` (`HealthPrefillCard`). The full Health screen `/app/onboarding/health-connect` ("Connect Your Health"; primary button "Allow health access", "Review health access" when some access is granted, "Install Health Connect" on Android when Health Connect is missing/outdated, or "Open Health Connect settings" after two consecutive Android dismissals) shows platform-specific priming text beforehand (reminding iOS users to allow full history), and is shown after nutrition results for personalized setups without training answers; setups with training get it after the first workout summary.
- After the first completed workout, the workout summary may show the Health Connect prompt once (`HEALTH_CONNECT_PROMPT_PENDING` is set by `app/app/onboarding/first-workout.tsx` only when `healthDataSyncService.isSyncEnabled()` is false, and read by `app/app/workout/workout-summary.tsx`).
- Leave the Health screen with its back or skip control; the choice is saved in Settings.

## User journeys

1. Turn on sync. Settings → "Health Connect" or "Apple Health" → turn on "Connect health data". "Read health data" and "Write health data" appear, both on. Expected: the OS permission sheet lists the types; granting them updates the connected count.
2. Read only. Turn "Write health data" off. Logged weigh-ins stay local and are not written; health-store weights still import.
3. Write only. Turn "Read health data" off. Musclog stops reading; logged food still mirrors out.
4. Onboarding Health screen. Choose "Allow health access". Grant some or none; the screen shows the count "Connected {{granted}}/{{total}}" (copy in `onboarding.json`). Whether refusing blocks onboarding was not confirmed.
5. Permission refused. If the OS refuses a type, that row shows as not connected; the rest keeps working. No error screen is shown for a refusal.
6. Turn sync off. Turning "Connect health data" off stops reads and writes. Data already in the health store stays there.
7. Log food with sync on. Add a meal in the diary. Expected: a nutrition record appears in the health app; edit it, and the mirror is replaced; delete it, and the mirror record is deleted.
8. Steps on Home. With steps permitted, the Home footer shows today's steps; tapping it opens the daily steps history.

## Programmatic interaction

- Route: `/app/onboarding/health-connect`. Settings toggles are in `HealthSettingsModal`, reached from Settings → "Health Connect" or "Apple Health".
- Test ids: none in the Health screens or the health settings rows were found in source. Locate controls by label text from `lang/locales/en-us/settings.json` ("Connect health data") and `lang/locales/en-us/onboarding.json` ("Allow health access").
- Real hardware is required for every real read and write: a phone with Health Connect installed (Android) or HealthKit (iOS, a device or simulator with Health data), the OS permission sheet, and existing health records.
- Without hardware: the service and ownership tests run in Jest with mocked platform modules.

## Verification

- Overlapping Home and full sync refreshes leave one `daily_steps` row for a new day. Both platforms skip buckets before the requested start or at or after the end.
- Android release smoke test: install a native build over an existing installation with Health Connect enabled. Open Settings → "Health Connect" and check that granted types still show as connected. Import a test weigh-in from Health Connect, then log a test meal in Musclog and confirm one nutrition record appears in Health Connect. Delete the test meal and confirm its mirror is removed. On a clean install, also check that the OS permission sheet opens.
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
- `services/dailyStepsRefresh.ts` throttles Home refreshes after a successful sync. Both platforms use `saveDailySteps` in `database/services/dailySteps.ts` to check for existing rows inside the writer and commit the days in one batch. `hooks/useDailySteps.ts` observes the result.
- Body metrics prefill: `services/healthBodyMetricsPrefill.ts`, `services/healthBodyMetricsPrefill.android.ts`, `services/healthBodyMetricsPrefill.ios.ts`, `services/healthSimulation.ts`, `services/healthSimulation.web.ts`, `utils/healthProfilePrefill.ts`, `hooks/useHealthBodyMetricsPrefill.ts`.
- Permissions UI: `hooks/useHealthConnectPermissions.ts`, `app/app/onboarding/health-connect.tsx`.

## Gotchas

- Intended: a local nutrition log is authoritative; a mirror record that disappears never removes it.
- Intended: an imported record from another app is never overwritten; a corrected copy is written beside it.
- Intended: Apple Health keeps body fat as a fraction from 0 to 1 and Health Connect as a percentage; iOS converts through `HealthKitBodyFatConverter`, which reads a sample above 1 (written by an earlier build) as already a percentage.
- Intended: each day's step count is the total the health store works out (Health Connect aggregate, HealthKit statistics), so a phone and a watch counting the same walk are not added together. Days older than the sync lookback are not rewritten.
- Intended: the daily steps refresh stamps its clock only on success, so one declined permission does not block retries for a long time.
- Intended: `health_connect_last_sync` records successful full syncs only; failed or partial syncs leave the previous successful time intact.
- Intended: `useSyncTracking` refreshes the shared sync status while mounted, including syncs started by another screen or at launch, because `healthDataSyncService.subscribe` announces when a sync starts, finishes, or is enabled or disabled; there is no timer. The Settings switch writes `connect_health_data` directly, so the hook's `isSyncEnabled` is not refreshed by it (no screen reads that field).
- Intended: old imported `active_calories_burned` rows are destroyed at boot by `ImportedActiveCaloriesPurge` (`database/services/ImportedActiveCaloriesPurge.ts`), only rows that carry an `external_id`; rows typed in by hand stay, and a restored old backup is cleaned on the next launch. Cleanup removes attached notes before their imported measurements so the next launch can safely retry an interrupted batch.
- Intended: scale weigh-ins read from Health are matched against existing weigh-ins and a twin is skipped (`database/services/weighInTwins.ts`).
- Intended: Android uses the Health Connect TurboModule in a native build. The permissions manifest test checks the declared record permissions; Jest mocks the module and cannot catch native registration or permission-sheet failures.
- Observed: the "Read health data" and "Write health data" rows only appear while "Connect health data" is on (`HealthSettingsModal.tsx`); what happens to their stored values when it is turned off was not confirmed.

## Verification status

- Source: inspected the shared permission list, the Android and iOS services, the ownership and export services, the onboarding screen and the health settings rows.
- Tests: service tests for Health Connect and HealthKit fitness sync, nutrition mirroring, ownership and the daily steps throttle exist (see frontmatter). No automated test drives the Health screens.
- Runtime: not exercised.
