---
id: workout-history
title: Workout history
summary: Browse, filter, open, edit and delete finished workouts, and import past training from Strong, Hevy or FitNotes CSV files or pasted text.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [past workouts, history, past session, import workouts, strong, hevy, fitnotes, csv, undo import, edit workout]
routes:
  - /app/workout/workouts
sources:
  - components/modals/EditWorkoutMetadataModal.tsx
  - components/modals/WorkoutMusclesModal.tsx
  - components/modals/PastWorkoutsHistoryModal.tsx
  - components/modals/PastWorkoutsHistoryFilterMenu.tsx
  - components/modals/PastWorkoutDetailModal.tsx
  - components/modals/PastWorkoutBottomMenu.tsx
  - components/modals/EditPastWorkoutDataModal.tsx
  - components/modals/WorkoutSessionHistoryModal.tsx
  - components/modals/WorkoutImportModal.tsx
  - components/modals/ImportWorkoutsModal.tsx
  - components/modals/DataSettingsModal.tsx
  - utils/workoutImport/
  - hooks/useWorkoutFileImport.ts
  - database/services/WorkoutImportService.ts
  - hooks/useWorkoutHistory.ts
  - hooks/usePastWorkoutDetail.ts
  - utils/workoutDetail.ts
  - context/CoachSheetContext.ts
tests:
  - components/modals/__tests__/EditPastWorkoutDataModal.dom.test.tsx
  - components/modals/__tests__/PastWorkoutDetailDelete.dom.test.tsx
  - database/services/__tests__/WorkoutImportService.test.ts
  - utils/workoutImport/__tests__/
  - hooks/__tests__/useWorkoutFileImport.test.ts
  - hooks/__tests__/useWorkoutHistory.test.ts
  - utils/__tests__/workoutHistory.test.ts
  - components/modals/__tests__/WorkoutSessionHistoryModalPreview.dom.test.tsx
  - utils/__tests__/workoutDetail.test.ts
testIds: [workout-notes]
tables: [workout_logs, workout_log_exercises, workout_log_sets, exercises]
related: [workout-library, workout-session, exercise-library, data-management, sharing-and-transfer, progress-analytics]
runtime: []
---

# Workout history

## Overview

Every finished workout is kept as a session that a person can reopen. The history list shows date, duration, estimated volume ("Est. vol") and personal-record badges, with filters for type, duration, date range and muscle group. A session can be opened to read its sets, edited afterwards, shared, or deleted. People with training logged elsewhere can bring it in from a Strong, Hevy or FitNotes CSV export, or from pasted text read by AI, reviewed before anything is saved, and undo a whole import later.

## Availability

- Platforms: Android, iOS and web. No platform sibling exists for these modals.
- The history list needs no permission. Import reads a file the person picks, on this device; the file is not uploaded. "Paste text instead" is offered only while AI is configured, and sends the pasted text to that AI.
- The import entry is in Settings → Backups and data (`DataSettingsModal`, "Import workouts": subtitle "From Strong, Hevy or FitNotes"). The What's new tour can also open the import (`WhatsNewModal` renders `WorkoutImportModal`).
- Editing a finished workout is always available; there is no gate.
- Mirroring to Health Connect or HealthKit is not part of this feature.

## Sub-features

- Duplicated workout logs get a default name using the current app language.

- `history-list`: "Workout history" with search ("Search sessions..."), load-more paging and an end state.
- `filters`: "Filter workouts" with workout type (All types, Strength, Cardio, HIIT, Yoga), minimum duration, date range (7D, 30D, 90D, 6M, 1Y, All via `utils/historyPeriod.ts`) and muscle group (multi-select). "Reset" and "Apply filters".
- `session-detail`: `PastWorkoutDetailModal` shows total time, estimated volume (a sum of estimated one-rep maxes, not tonnage), calories, and per-exercise sets with weight, reps, partials and RIR ("Unrated" when the set has no rating), plus any individual set notes. Share is inside this view.
- `edit-finished`: "Edit" on a session opens `EditPastWorkoutDataModal` to change sets and exercises after the fact.
- `delete`: the session menu (`PastWorkoutBottomMenu`, "Manage this workout") has Delete, which asks "Delete this workout?" first and then removes the session. It is offered wherever the session is opened from the history list or Home; the coach chat and the post-workout summary open the same detail without it.
- `import-csv`: `WorkoutImportModal` reads a Strong, Hevy or FitNotes CSV file, asks for kg or lb when the file does not say, matches exercise names, and imports sessions. Set comments stay on the original sets rather than being merged into exercise notes.
- `import-paste`: `ImportWorkoutsModal` takes pasted text, has AI read it and hands the result to the same review, save, summary and Undo (`utils/workoutImport/pasted.ts`). A weight written with kg or lbs is read in that unit; one with no unit is read in the account's unit. The review carries the AI notice; unusable workouts and sets are counted as entries that couldn't be read, and closing the text step with text asks to discard it.
- `import-undo`: "Undo import" on an earlier import removes its sessions. Custom exercises created during the import stay.

- `ai-feedback`: "Get AI feedback" in the session menu (`PastWorkoutBottomMenu`) sends the session to the coach and writes the reply into the AI coach chat. A spinner takes the menu button's place while the question is posted. The detail sheet stays over the workout, or closes back to the chat when it was opened from there. Shown only when AI is set up.
- `short-session-history`: a workout started from the preview with a quick or time-budget option is logged with its own session name and the sets actually performed, not the full template prescription.

## User navigation

- Workouts tab → header menu → "Workout history" (`workouts.history.title`). The modal opens over the Workouts screen.
- Home also opens the same history modal (`PastWorkoutsHistoryModal` in `app/app/(tabs)/index.tsx`).
- Settings → Backups and data → "Import workouts" opens the import. Settings is reached from the bottom bar's Settings destination.
- In the history list, tap a session to open its detail; the menu on a session has Delete. Back closes the sheet.
- Visible names: "Workout history", "Search sessions...", "Filter workouts", "Apply filters", "Reset", "Load more", "Import workouts", "Choose a file", "Paste text instead", "Undo import", "Import {{count}} sessions".
- Leave the import with "Done" on its summary, or close it.

- From a past workout's detail sheet, the edit-time action opens `EditWorkoutMetadataModal` (total time and start time), and the muscles view opens `WorkoutMusclesModal` with the muscles worked and the rep motion.

## User journeys

1. Browse history. Workouts tab → header menu → "Workout history". Sessions appear newest first. "Load more" fetches older ones.
2. Search. Type in "Search sessions...". Non-matching text shows "No workouts found matching your search." and a `Create "{name}"` button, which opens Create workout with the name filled in. That button is not offered in the history of a single template.
3. Filter. "Filter workouts" → choose a type, a minimum duration and a date range → "Apply filters". "Reset" clears them. A range with no sessions shows "No workouts in this date range." with a "Show all time" button that widens the date range to All time and keeps the other filters.
4. Open a session. Tap it. The detail shows its sets; an unrated set reads "Unrated".
5. Edit a session. Open it → "Edit" → change a set → "Save changes" (pinned at the bottom). Each set's weight is a stepper: tap the number to type it, or step by 1. It shows at most 1 decimal in pounds and 2 in kilograms, and a weight left untouched is saved with its exact stored value; reps, partials, rest and RIR stay numeric inputs. The list and totals update. Saving recalculates the session's total volume and (for non-cardio sessions) estimated calories burned.
6. Delete a session. Open it → the menu → Delete → confirm "Delete" in "Delete this workout?". The detail closes and the session disappears from the list and history totals; Cancel keeps it.
7. Import from a Strong or Hevy export. Settings → Backups and data → "Import workouts" → "Choose a file" → pick the export. If the file does not say whether weights are kg or lb, "Is this file in kg or lb?" asks first → "Continue".
8. Review. The review lists new sessions ("Import {{count}} sessions") and exercise names. A name with several possible matches shows "Needs your choice" with "Choose exercise", "Create as custom" or "Skip". "Remember this name" keeps a choice for future imports. Import stays disabled until every name is settled.
9. Import. Tap "Import N sessions". Progress reads "Importing {{done}} of {{total}} sessions". The summary shows the result with "Done" and "Undo this import".
10. Re-import the same file. Sessions already present are reported as "Already here" and not duplicated.
11. Undo. Settings → Backups and data → Import workouts → past imports list → "Undo" on the entry (confirm "Undo this import?" with "Undo import"). Its sessions are removed; custom exercises stay.
12. Paste. "Paste text instead" → type or paste a log → "Continue" → the same review as step 8. Nothing is saved before "Import N sessions". Pasting the same log again reports it as already here when the AI returns the same dates and names. Unreadable text shows "Couldn't import this text" with "Paste again".
13. Failure. A file that is not a recognised export shows the file error and "Retry"; a failed save keeps your choices ("The import couldn't be saved. Your choices are still here, so you can try again.").

## Programmatic interaction

- Route: `/app/workout/workouts`; the history and import open as modals from there or Settings → Backups and data. On web the page is `dist/app/workout/workouts.html`.
- `testID`s: only `workout-notes` (the session notes block in `PastWorkoutDetailModal`); for everything else use accessible names and visible text from `lang/locales/en-us/pastWorkoutHistory.json` and `workoutImport.json`.
- The fixtures `tests/fixtures/strong-export.csv` (used by the app-store screenshot suite) is a real Strong export for file-picker tests.

## Verification

- Import: each new session is one `workout_logs` row with `import_source` (strong, hevy, fitnotes, fitnotes2 or pasted), `import_batch_id` and `import_key` set. Its sets are in `workout_log_sets` with `completion_status` = `performed`.
- Re-importing the same file adds no `workout_logs` rows with the same `import_key`.
- Undo: the batch's `workout_logs` rows are soft-deleted (`deleted_at` set); exercises created during the import stay in `exercises`.
- Delete a session: `workout_logs.deleted_at` is set, and so is `deleted_at` on its `workout_log_exercises` and `workout_log_sets`; reload and the list no longer shows it. Cancel in the dialog changes nothing.
- Edit a session: save a changed set, then return to the still-open list. Its volume and calories use the saved values without reopening History; already loaded pages remain available.
- Units: an imported file's weight is converted to kilograms for storage; the chosen unit is shown back in the history using the account setting.
- Automated coverage: `WorkoutImportService.test.ts` and `utils/workoutImport/__tests__/` cover parsing, matching, commit and undo; `useWorkoutHistory.test.ts` covers the list hook. No automated test drives the list or the import sheet end to end.

## Implementation references

- Screens and modals: `components/modals/PastWorkoutsHistoryModal.tsx` (list), `components/modals/PastWorkoutDetailModal.tsx` (detail), `components/modals/EditPastWorkoutDataModal.tsx` (edit), `components/modals/PastWorkoutBottomMenu.tsx`, `components/modals/PastWorkoutsHistoryFilterMenu.tsx`, `components/modals/WorkoutSessionHistoryModal.tsx`.
- Import: `components/modals/WorkoutImportModal.tsx` (wizard), `database/services/WorkoutImportService.ts` (`commit`, undo), `hooks/useWorkoutFileImport.ts`, `components/modals/ImportWorkoutsModal.tsx` (text step), `utils/workoutImport/` (`pasted.ts`, `csv.ts`, `sources.ts`, `rows.ts`, `sessions.ts`, `exerciseMatch.ts`, `foreignExerciseNames.ts`, `importKey.ts`, `commitPlan.ts`).
- Identity: `workout_logs.import_key` (a hash of the file's, or the AI's, date text and workout name).

## Gotchas

- Intended: importing the same file twice does not duplicate sessions, because identity is `import_key`. Only live logs block a re-import, so a session deleted by hand can come back.
- Intended: a name with no choice is skipped at commit; Import stays disabled until every name is settled.
- Intended: a FitNotes file has no time of day; its sessions are placed at local noon.
- Intended: a timed set without reps keeps reps at 0 with its time in the exercise note.
- Intended: a set with no RPE is unrated, never RIR 0.
- Intended: closing the sets editor (the X, back or the footer's cancel) after a set was changed, added or removed asks "Discard your changes?" (`useDiscardGuard`, compared with the sets it opened with); an untouched editor closes at once and "Save changes" never asks.
- Intended: the past-workout editor's weight uses `StepperInput`, so a converted value is never shown at full length (it once read 176.3698097…); only a weight the person changes is rewritten.
- Intended: search checks older history pages until the full result set is known; type and muscle filters continue paging through empty batches so a later matching workout is not hidden.
- Intended: cardio pace in the history list uses the workout's elapsed seconds, including seconds beyond whole minutes.
- Intended: undo removes only the sessions of one import batch.
- Observed: the history list reads each session's stored values; I did not confirm the exact sort key beyond "newest first" shown by the copy.

## Verification status

- Source: read for the history, detail, edit, delete and import components, the import service and the import utilities.
- Tests: import service and parser tests exist; no test drives the history list or the import sheet.
- Runtime: not exercised.
