---
id: data-management
title: Data management
summary: Export and restore a full backup, manage local safety backups, import workout history, check storage and clear app data.
area: system
platforms: [android, ios, web]
status: shipped
keywords: [backup, export, restore, import, csv, strong, hevy, fitnotes, clear data, storage, encryption]
gates: [require export encryption setting]
routes:
  - /app/settings
sources:
  - components/modals/DataLogModal.tsx
  - components/modals/GenericEditModal/entityEditConfig.ts
  - components/modals/dataLogModals.tsx
  - components/modals/dataLogModalCopy.ts
  - components/modals/dataLogActions.ts
  - database/services/dataLogDependencies.ts
  - database/services/WorkoutService.ts
  - components/modals/DataLogFilterSheet.tsx
  - components/modals/DataLogFilterChips.tsx
  - components/modals/DataSettingsModal.tsx
  - components/modals/LocalBackupsModal.tsx
  - components/modals/RestoreConfirmationModal.tsx
  - components/modals/BackupDamageList.tsx
  - components/modals/backupDamageCopy.ts
  - components/modals/StorageUsageModal.tsx
  - components/modals/WorkoutImportModal.tsx
  - components/modals/ImportWorkoutsModal.tsx
  - database/exportDb.ts
  - database/exportDbCore.ts
  - database/importDb.ts
  - database/backupFile.ts
  - utils/rows/
  - utils/file.ts
  - utils/file.web.ts
  - components/modals/DisableEncryptionPhrase.tsx
  - database/preMigrationBackup.ts
  - database/webBackupPayloadStore.ts
  - database/legacyV1Import.ts
  - database/asyncStorageBackup.ts
  - database/services/WorkoutImportService.ts
  - utils/workoutImport/
  - services/storageUsage.ts
  - utils/storageUsage.ts
  - constants/exportImport.ts
  - hooks/useDiscardGuard.ts
  - hooks/useDebouncedValue.ts
  - hooks/usePaginatedDataLog.ts
  - hooks/useAppendedPages.ts
  - hooks/useFoodIconColors.ts
  - utils/foodLogIcon.ts
  - hooks/useFoodDataLogs.ts
  - hooks/useFoodsDataLogs.ts
  - hooks/useExerciseDataLogs.ts
  - hooks/useWorkoutLogDataLogs.ts
  - hooks/useUserMetricDataLogs.ts
  - database/likeSearch.ts
  - components/modals/DiscardChangesModal.tsx
  - utils/dataLogFilters.ts
  - database/models/muscleGroupFamily.ts
  - utils/formDirty.ts
tests:
  - database/__tests__/preMigrationBackup.test.ts
  - database/__tests__/preMigrationBackupWeb.test.ts
  - database/__tests__/webBackupPayloadStore.test.ts
  - database/__tests__/asyncStorageBackupExclusions.test.ts
  - database/__tests__/legacyV1Import.test.ts
  - utils/__tests__/legacyV1Backup.test.ts
  - database/services/__tests__/WorkoutImportService.test.ts
  - utils/workoutImport/__tests__/importFlow.test.ts
  - utils/workoutImport/__tests__/csv.test.ts
  - services/__tests__/storageUsage.test.ts
  - utils/__tests__/storageUsage.test.ts
  - utils/__tests__/formDirty.test.ts
  - hooks/__tests__/useDiscardGuard.test.ts
  - utils/__tests__/dataLogFilters.test.ts
  - hooks/__tests__/usePaginatedDataLog.test.ts
  - database/services/__tests__/dataLogFilters.integration.test.ts
  - database/services/__tests__/dataLogDependencies.integration.test.ts
  - components/modals/__tests__/dataLogActions.test.ts
  - components/modals/__tests__/dataLogModalCopy.test.ts
  - hooks/__tests__/useFoodDataLogs.test.ts
  - components/modals/__tests__/DataLogFilterSheet.dom.test.tsx
  - components/modals/__tests__/GenericEditModal.dom.test.tsx
  - components/modals/__tests__/DataSettingsModal.dom.test.tsx
  - components/modals/__tests__/RestoreConfirmationModal.dom.test.tsx
  - database/__tests__/importDbRestore.test.ts
  - database/__tests__/backupFile.test.ts
  - database/__tests__/damagedBackup.test.ts
  - utils/rows/__tests__/
  - database/__tests__/importDbAsyncStorageOrder.test.ts
  - database/services/__tests__/scaleReadingsBackup.integration.test.ts
settings: [require_export_encryption, advanced_data_management]
tables: [workout_logs, workout_log_sets, nutrition_logs, user_metrics, settings, scale_readings]
related: [settings, sharing-and-transfer, workout-history, cycle-tracking, onboarding, widgets, musclog-cloud]
runtime: []
---

# Data management

## Overview

Everything Musclog knows is stored on the phone. This feature is where a person saves that data outside the phone and brings it back: a full backup file, a list of automatic safety copies kept before risky changes, import of past workouts from Strong, Hevy or FitNotes, a look at how much storage the app uses, and a full wipe. A restore or wipe replaces data, so every such path makes a safety copy first and asks for confirmation.

## Availability

- Platforms: Android, iOS and web share the same screen. Storage is native only (`isStorageUsageSupported`, `services/storageUsage.ts`); the web build hides the Storage row. Safety backups on web are stored in IndexedDB (`database/webBackupPayloadStore.ts`), native copies live in the documents directory.
- The row "Manage local backups" and "Storage" are in Settings → Backups and data.
- Export encryption: a passphrase is optional by default. The setting "Require export encryption" makes it mandatory (`settings.advancedSettings.requireExportEncryption`). "Include deleted records" adds soft-deleted rows to an export. Export confirmation warns that local photos are not included in the backup.
- No subscription or AI provider is needed.
- Sensitive values (weight, body fat, nutrition logs and cycle data) are stored encrypted in the database. A backup carries them encrypted; the person sees no difference in the screens.
- Excluded from backups: the keys in `ASYNC_STORAGE_EXCLUDED_KEYS` (`constants/exportImport.ts`), including encryption keys and device-local download states, and the settings in `SETTINGS_EXCLUDED_TYPES`, including every AI API key and the local server's custom headers. Those are not in the file and must be set again after a restore.
- App lock: when any area lock is active, exporting a backup, opening "Manage local backups" or opening "Optical transfer" asks to unlock first; unlocking Advanced data management checks for any enrolled device credential (biometrics or PIN/passcode) before prompting.

## Sub-features

- `export-backup`: "Export fitness data" (`settings.advancedSettings.exportFitnessData`, "Download a full backup (JSON)"). Optional passphrase.
- `restore-backup`: "Import fitness data" ("Restore from a backup file"). Accepts a Musclog backup and a 1.x JSON backup (`database/legacyV1Import.ts`, converted through the same migration).
- `damaged-backup`: when a chosen backup holds records that cannot be right, the restore dialog changes to "Part of this backup is damaged" before anything is replaced: "These will be missing" with a count per kind (Workouts, Saved workouts, Workout plans, Saved meals, Food diary entries, Body measurements, Other records), "Records restored without a damaged detail", and "Restore the rest" or "Cancel". The same dialog serves a file, a safety copy, an optical transfer and the landing screen. A file that is not a backup at all is refused as before.
- `local-backups`: "Manage local backups" ("View and restore automatic safety backups") lists the safety copies, with "Export backup" and "Restore database".
- `import-workouts`: "Import workouts" ("From Strong, Hevy or FitNotes") with a file picker or pasted text. Past imports can be undone.
- `storage`: "Storage" ("See what Musclog keeps on this device and free up space") shows the database, photos and caches, and can clear the caches that can be rebuilt. "Downloaded models" covers the on-device AI models and the downloaded label reader (iPhone and Android); clearing it removes both.
- `clear-app-data`: "Clear app data" (red) deletes the database, settings, cached files and saved media after authentication.
- `optical-transfer`: a pointer to [sharing-and-transfer](sharing-and-transfer.md), the device-to-device copy.
- `data-lists`: the "Manage … data" lists (`DataLogModal`) paginate 20 rows per page. Five lists (nutrition logs, foods, exercises, workout logs, body metrics) have a filter button next to the search box that opens `DataLogFilterSheet` (draft edits, Apply/Reset) and renders removable active-filter chips (`DataLogFilterChips`). The exercise list's muscle-group chips are families of stored names (Core also finds `abdomen` and `abs`, Arms `biceps` and `triceps`, Legs `quads`). Food, exercise and workout searches cover the whole filtered list. Food and workout names match mixed case, including Cyrillic and accented letters. Food search includes all matching English and app-language foundation names. Nutrition logs and body metrics group by the day in each entry’s recorded time zone. They search loaded rows only and show a hint when more rows exist. Chat messages show a preview below the sender. A list that fails to load shows "Something went wrong" with a "Try again" button (`data-log-load-failed`) in place of the empty state, whether the first page or a later one failed.

## User navigation

- Settings tab (`/app/settings`) → "Backups and data" group (the advanced settings modal). Rows: "Export fitness data", "Manage local backups", "Storage", "Import fitness data", "Optical transfer", "Import workouts", "Clear app data".
- Each sub-screen is a sheet over the settings screen. Close with the close control.
- Restore reloads the app on web and restarts the data layer on native.

- Export encryption: Data management → Require export encryption (`require_export_encryption`) makes an encryption phrase mandatory for exports. Turning it off asks you to type a confirmation phrase first (`DataSettingsModal`); the phrase is shown in bold above the field (`components/modals/DisableEncryptionPhrase.tsx`, "Type the phrase above to confirm").

## User journeys

1. Export a backup. Settings → Backups and data → "Export fitness data" → (optional) type a passphrase → "Confirm". Result: a file share sheet or download opens. If the passphrase was left blank, the file is readable by anyone who has it.
2. Export with the setting on. Turn on "Require export encryption". Export asks for a passphrase and says "An encryption phrase is required." Leave it empty: the confirm button does not proceed.
3. Restore a backup. "Import fitness data" → "Replace all data on this phone?" warns that everything is erased and a copy is saved to Local Backups first → if the file was encrypted, type the same passphrase → "Replace my data" → authenticate (skipped when the device has no enrolled credential) → choose the file. A refused authentication leaves the dialog open and nothing happens; a failed import leaves it open for another try; cancelling the file picker claims nothing. Success message: "Your data was restored." (`settings.advancedSettings.restoreConfirm.success`); the restore reloads the app itself, so the message may not be seen. A damaged file first shows what will be missing (`damaged-backup`); "Cancel" there leaves the phone as it was, without a safety copy being made.
4. Restore a safety copy. "Manage local backups" → pick a copy → "Restore database" → the same confirmation (without a passphrase field) → "Replace my data" → authenticate.
5. Import workouts. "Import workouts" → "Choose a file" (or "Paste text instead") → if the file does not say kg or lb, pick one → review the names matched to exercises (unmatched names must be picked, created or skipped) → Import. Result: sessions appear in the workout history, with supported per-set comments retained on their sets; a second import of the same file does not duplicate them, and when part of a mixed strength-and-cardio session was deleted, importing again restores only the missing logs.
6. Undo an import. Past imports → "Undo" → "Undo this import?" → "Undo import". Result: the imported sessions are removed; custom exercises stay.
7. Check storage. "Storage" lists the categories with their sizes. "Clear" on a rebuildable cache asks "Clear {{name}}?". Your photos and the database are shown but never offered for clearing.
8. Clear all data. "Clear app data" → authenticate → "Delete everything". Result: the app returns to first-run state. This cannot be undone.
9. Empty states and errors. No safety copies: "Manage local backups" shows an empty list. A file that is not a readable workout export: "Couldn't import this file" (`workoutImport.pick`). A file that is not a backup: "An error occurred while importing. Please check the file and try again."

## Programmatic interaction

- Route: `/app/settings`. The sheets have no test ids in source. Locate by visible text from `lang/locales/en-us/settings.json` under `advancedSettings`.
- Read the database on web with the verification helpers in `tests/layoutAudit/flowKit.ts` (rows of `workout_logs`, `nutrition_logs`, `user_metrics`).
- Never drive restore, import or clear on a real profile. Use the throwaway demo profile seeded by `/app/onboarding/landing?demoModeEnabled=true` (see [test data](../verification/test-data.md) when it exists).

## Verification
- On a short screen, use the down arrow above the fixed buttons in the record editor to reach the end. Check that the arrow disappears there.

- Export: a file is produced; opening it shows the JSON with the tables (or an encrypted envelope when a passphrase was set).
- Scale reading backup: a payload that cannot be decrypted remains unchanged in the export and is not marked as decrypted.
- Restore: the same data is visible after the reload; a safety copy appears in "Manage local backups" before the replacement.
- Damaged backup: export the demo profile without a passphrase, change one set's `weight` to `-5` and one food's `grams_per_ml` to `-1` in the file, and restore it. The dialog counts 1 workout as missing and 1 record as restored without a detail; after "Restore the rest" that workout is gone whole and the food is there.
- Wrong passphrase on an encrypted file: the import fails with "The backup could not be imported. Check the passphrase or choose a valid backup file, then try again." Nothing is replaced.
- Import workouts: `workout_logs` gains sessions with an import key; undo sets `deleted_at` on them.
- Clear app data: the database and settings are gone; after the restart onboarding shows again.
- Storage: sizes change after clearing a cache; the database size does not drop.
- Test against the demo profile only. Never verify restore or clear against a real backup.
- Jest covers the backup exclusions (`database/__tests__/asyncStorageBackupExclusions.test.ts`), the pre-migration copy (`database/__tests__/preMigrationBackup.test.ts`), the legacy import, the workout import flow and the storage measure.
- Platform: the file share sheet and the document picker need a device; the web build uses a download and IndexedDB.

## Implementation references

- Screens: `components/modals/DataSettingsModal.tsx` (entry), `DataLogModal.tsx` (one launcher per list in `dataLogModals.tsx`, each list's wording in `dataLogModalCopy.ts`), `DataLogFilterSheet.tsx`, `DataLogFilterChips.tsx`, `LocalBackupsModal.tsx`, `RestoreConfirmationModal.tsx` (the one restore confirmation, also used by optical receive and the onboarding landing), `StorageUsageModal.tsx`, `WorkoutImportModal.tsx`, `ImportWorkoutsModal.tsx`.
- Each list pairs its own row type with a subtitle formatter. `components/modals/dataLogActions.ts` defines the supported actions and builds deletion warnings from the live counts in `database/services/dataLogDependencies.ts`. The food, portion and exercise dialogs list those counts above "This action cannot be undone"; the food one says how many saved meals lose it.
- Data-list paging and filters: `utils/dataLogFilters.ts`, `database/models/muscleGroupFamily.ts` (`MUSCLE_GROUP_FILTER`), `hooks/usePaginatedDataLog.ts`, `hooks/useAppendedPages.ts`, `hooks/useDebouncedValue.ts`, `hooks/useFoodDataLogs.ts`, `hooks/useFoodsDataLogs.ts`, `hooks/useExerciseDataLogs.ts`, `hooks/useWorkoutLogDataLogs.ts`, `hooks/useUserMetricDataLogs.ts`, `database/likeSearch.ts`.
- Export and restore: `database/exportDb.ts`, `database/exportDbCore.ts`, `database/importDb.ts`, `database/backupFile.ts` (`readBackup`: reads the file and says what is damaged), `utils/rows/` (what a value may be, what belongs together), `database/legacyV1Import.ts`. The summary is `components/modals/BackupDamageList.tsx`.
- Safety copies: `database/preMigrationBackup.ts` (`createPreRestoreBackup`), `database/webBackupPayloadStore.ts`.
- Exclusions: `constants/exportImport.ts`, `database/asyncStorageBackup.ts`.
- Workout import: `database/services/WorkoutImportService.ts`, `utils/workoutImport/`.
- Storage: `services/storageUsage.ts`, `utils/storageUsage.ts`.

## Gotchas

- Intended: in intuitive eating mode the meal, food and food log lists show each name without its calories and macros. The record editor still shows the stored values.
- Workout logs can store their quick or time-budget variant in the optional `session_variant` column. Existing sessions are not reclassified.

- Intended: form drafts (`formDraft.*`) are never part of a backup and a restore removes them; draft photos under `drafts/` count as your photos in Storage.
- Intended: the record editors in Settings → Data (`DataLogModal`) open `GenericEditModal`, except the food library, whose Edit opens the Edit food form (`CreateCustomFoodModal` with a stored food, see [food-database](food-database.md)); closing one after a change asks "Discard your changes?" ("What you typed here has not been saved."), with "Keep editing" or "Discard". The check is `useDiscardGuard` over `isFormDirty` (undefined, null and "" are the same blank; 0 and false are real values) and the confirmation is `DiscardChangesModal`. Saving never asks.
- Intended: a restore or clear always writes a safety copy first (`createPreRestoreBackup` throws if it cannot, and the restore stops).
- Intended: in a damaged backup a workout, meal or template goes whole, never in part, while a food or exercise is kept without its wrong detail, because other records point at it. Deleted records that are damaged are not counted. A column of a newer app is ignored, not damage.
- Intended: a restore, a 1.x import or a clear turns [Musclog Cloud](musclog-cloud.md) off on this phone, so old data cannot overwrite the newer copy on the server. What Cloud knows about this phone (`cloud_rows`, its sign-in) is never in a backup.
- Intended: safety copies are written to the documents directory, not the cache the system may empty.
- Intended: a passphrase is optional unless the setting requires one; a backup without one is not private.
- Intended: encryption keys and API keys are never in a backup; a restored phone needs them entered again.
- Intended: importing the same workout file twice does not duplicate sessions (the import key is the file's own date text and workout name).
- Observed: the web build has no Storage screen; restoring on web flushes the LokiJS adapter before reloading.
- Observed: the clear action asks for device authentication; on devices without a lock it may proceed without one (not confirmed).

- Observed: `advanced_data_management` is set to on by `DataSettingsModal` after certain data actions succeed. No screen in the code explains what it unlocks, so treat its visible effect as unconfirmed.

## Verification status

- Source: inspected the Settings entry points, the export and import modules, the safety-copy code, the workout import service and the storage measure.
- Tests: backup, exclusion, legacy import, workout import and storage tests exist (see Frontmatter `tests`); no automated test drives the sheets or the file picker.
- Runtime: not exercised.
