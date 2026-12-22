---
id: workout-session
title: Workout session
summary: Log sets during a live workout with rest and work timers, automatic starting targets, swaps, warm-ups, and a summary when you finish.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [log set, live workout, rest timer, reps, weight, finish workout, guided, inline, progression]
gates: [workout_autonomy]
routes:
  - /app/workout/workout-session
  - /app/workout/workout-summary
sources:
  - components/workout/ExerciseNotesSheet.tsx
  - app/app/workout/workout-session.tsx
  - app/app/workout/workout-summary.tsx
  - components/workout/WorkoutTrainingView.tsx
  - components/workout/RestAlertsPrompt.tsx
  - components/workout/session/
  - components/modals/EndWorkoutModal.tsx
  - components/modals/ReplaceExerciseModal.tsx
  - components/modals/AddExerciseToSessionModal.tsx
  - components/modals/SessionFeedbackModal.tsx
  - components/modals/WorkoutSettingsModal.tsx
  - components/modals/WorkoutSessionOverviewModal.tsx
  - components/workout/PlatedSessionOverview.tsx
  - database/services/WorkoutSessionService.ts
  - database/services/WorkoutProgressionService.ts
  - database/services/WorkoutLogExerciseService.ts
  - hooks/useWorkoutSessionController.ts
  - utils/setAdjustment.ts
  - utils/restTimer.ts
  - utils/workTimer.ts
  - components/workout/CreateExerciseButton.tsx
  - hooks/useCreatableExercises.ts
  - utils/setPrescription.ts
  - components/workout/WorkoutSessionInsights.tsx
  - hooks/useWorkoutFueling.ts
  - hooks/useSessionTotalTime.ts
  - hooks/useWorkTimer.ts
  - utils/activeWorkoutStorage.ts
  - utils/workoutSummaryHaptic.ts
  - utils/workoutCalculator.ts
tests:
  - hooks/__tests__/useWorkoutSessionController.test.ts
  - utils/__tests__/workoutSummaryHaptic.test.ts
  - database/services/__tests__/WorkoutSessionService.test.ts
  - database/services/__tests__/WorkoutProgressionService.test.ts
  - database/services/__tests__/WorkoutLogExerciseService.test.ts
  - components/workout/session/__tests__/SessionVoiceRow.dom.test.tsx
  - components/workout/session/__tests__/sessionModel.test.ts
  - components/workout/session/__tests__/setDraft.test.ts
  - components/workout/session/__tests__/RestGame.dom.test.tsx
  - components/workout/session/__tests__/InlineSetRow.dom.test.tsx
  - hooks/__tests__/useWorkoutFueling.test.ts
  - hooks/__tests__/useSessionTotalTime.test.ts
  - hooks/__tests__/useWorkTimer.test.ts
  - utils/__tests__/activeWorkoutStorage.test.ts
  - utils/__tests__/workoutCalculator.test.ts
testIds: [session-rest-timer, session-work-timer, session-voice-button, voice-log-set-sheet, voice-log-set-save, set-adjustment-notice, set-adjustment-revert, replace-now, replace-reason-step, progression-why, guidance-why, rest-timer-settings, exercise-actions-more]
settings: [workout_autonomy, auto_start_rest_timer, rest_timer_haptics, rest_game, workout_view, default_rest_seconds]
tables: [workout_logs, workout_log_exercises, workout_log_sets]
related: [workout-library, workout-history, exercise-library, notifications, weekly-review, devices-bluetooth]
runtime: []
---

# Workout session

## Overview

The live screen where a person does a workout: for each exercise they see the planned sets, type or adjust weight and reps, tap a set done, and rest between sets. Musclog starts each exercise from how the last session went (more load, more reps, a deload, or the plan), says so when it changed a number, and saves each set as it is completed. Finishing shows a summary.

## Availability

- Platforms: Android, iOS and web. The screen has no platform sibling. The rest-over alert prompt skips web (`Platform.OS === 'web'` in `components/workout/RestAlertsPrompt.tsx`), so web shows the on-screen timer only.
- No permission is needed. Rest and work timers are local. Notifications for rest-over need the notification permission, asked in context after the first completed set.
- Automatic starting targets follow the setting `workout_autonomy`: `suggest` (default) progresses from history; `manual` copies the plan. A chosen Weekly Review repeat or lighter week still applies under `manual`.
- The rest game is opt-in (`rest_game`, default off) and appears only while resting.
- Only one workout may be in progress; starting another while one is active is refused with "You already have a workout in progress. Resume or discard it first."

- A time-budget or quick session counts toward the next workout: its loads and reps carry forward, but its smaller set count does not reduce the sets the next full workout asks for.

## Sub-features

- Retro styling: In both Retro themes the session header has an outlined pink progress meter, exercise headings use the display face, set progress is plated and the current set is outlined in yellow; completion buttons are tactile plated keys and guided set badges are yellow slabs. Work-timer numerals also use the display face. The guidance panel uses a colored slab and the exercise actions use plated keys. Secondary session buttons ("Finish workout" mid-session and "Reopen set for correction") render as plated colored slabs with tilted icon stickers and the display face.

- `inline` view: every exercise is a card with a row per set. Type weight and reps, tap the check to log. "Last time" repeats the previous numbers. Setting `workout_view`; labels "Inline" and "Guided".
- `guided` view: one exercise at a time with large steppers and "Complete set" (`GuidedCompleteButton`).
- `fueling-tip`: the Inline view's "Fueling insight" card compares carbs logged before the workout with body weight; no weigh-in, no card.
- `rest-timer`: starts after each completed set when `auto_start_rest_timer` is on, otherwise "Start rest" is offered. Shows "Skip rest" and a heads-up before it ends.
- `work-timer`: counts a timed set separately from rest (`session-work-timer`).
- `rest-game`: an optional game shown while resting (`RestGame`).
- `effort-details`: optional RIR or RPE and partial reps for a set, in "Effort and details". Empty means unrated. The same sheet accepts optional notes specific to that set, including already completed sets; Done, Skip or dismissing the sheet saves them, and a failed save shows "Couldn't save the note. Please try again." with the sheet kept open (dismiss again to discard). Notes are shown beneath the set in Inline and Guided views.
- `progression-why`: "Why?" explains a target; "Why these targets?" sheet.
- `warm-ups`: "Add warm-up sets" / "Remove warm-ups". Warm-up sets are marked W and do not count as working sets.
- `replace-exercise`: "Replace" swaps an exercise for a substitute; the change stays in this session.
- `add-exercise`: "Add exercise" adds an exercise to the running session.
- `add-set`: "Add set" under an exercise (both views) copies its last working set. Once every set is done, Guided offers "Add set to {name}" for the last exercise.
- `remove-set`: a set added that way and not yet done has "Remove set" in "Effort and details", in place of "Skip set".
- `create-exercise`: searching in the add or swap sheet for a name that is not listed offers `Create "{name}"`; the new exercise comes back selected.
- `notes`: session note and per-exercise note ("Add note", "Save notes").
- `skip-set`: "Skip this set" (under the current set in Inline, in "Effort and details" in both views) skips at once and shows a "Set skipped" snackbar with "Undo". A skipped set's check button then reads "Undo skip" and puts the set back to planned; it never logs the planned numbers as performed. The voice command `skip_set` still asks "Skip this set?" first.
- `haptics`: logging a set gives one success tap once the save went through, re-opening a logged set a light tick and skipping a set a light tap; a failed save gives none. Finishing a workout gives a stronger pattern on the summary when the workout ended in the last 15 minutes, stronger still with a personal record; re-opening an older summary stays silent. All of it follows "Haptic feedback" in Appearance and home (see [appearance](appearance.md)); the rest countdown has its own settings.
- `plate-calculator`: a sheet for loading a bar (`PlateCalculatorSheet`, `components/workout/PlateCalculatorSheet.tsx`, opened from `app/app/workout/workout-session.tsx`).
- `rir-quick-pick`: a quick "Reps left in the tank?" picker for a set's reps in reserve (`RirQuickPick`).
- `first-session-tip`: a one-time "How a session works" card with a "Got it" button (`FirstSessionTip`).
- `overview`: the "View overview" recovery action opens `WorkoutSessionOverviewModal`, titled "Workout in progress".
- `finish`: "Finish workout" → End workout sheet → "Finish and save" or "Finish and discard"; then the summary.
- `voice-commands`: hold-to-talk control (`WorkoutVoiceControl`, `session-voice-button`) beside "Complete set" in Guided view and above the rest bar in Inline view (on the right, or on the left when the profile's handedness is "Left"), shown only when the Smart routing model is installed and `data/workoutVoiceHead.json` holds a trained head, supporting in-session commands (`log_set` via `VoiceLogSetSheet`, `skip_set`, `next_exercise`, `rest_timer`, `session_note`) with fallback to general voice commands (see [voice-commands](voice-commands.md)).
- `summary`: `workout-summary` shows the total time with estimated volume, calories and the record count, goal progress, one card per exercise with a personal record, the progression changes for next time, and at the end "Session feedback" (`SessionFeedbackModal`, "Submit feedback"), "Get AI feedback" (only while AI is set up), "Go home" and "Share summary". Phone and web draw the same component (`components/WorkoutSummaryCelebration.tsx`). After a skipped onboarding a setup card sits above those changes (see [onboarding](onboarding.md)).

## User navigation

- Start: Workouts tab → card's Start button, or Home's start action (see [workout-library](workout-library.md)). A started workout opens `/app/workout/workout-session`.
- Resume: Home or the Workouts tab shows "Resume workout" while a session is active (`trainingFlow.resumeWorkout`).
- Header: the session top bar has "Pause" and a "More" control (`trainingFlow.actions.more`), and the Inline and Guided view switch.
- Exercise actions: each exercise has the "Warm-up", "Swap" and "Notes" chips; actions for the whole workout are behind the top bar's "More".
- Set row: tap "Last time" to repeat it; tap the set number for effort and partial reps ("Effort and details").
- Settings for the session: "Workout settings" modal (`WorkoutSettingsModal`), with "When a workout starts" → "Suggest weights and reps", "Rest timer" → "Start automatically", "Haptic countdown", "Alert sound", "Heads-up before rest ends", "Rest game".
- Leave: finish or discard from the End workout sheet, or leave with the back button. Leaving does not end the session; it is resumed from Home.
- Route params: `/app/workout/workout-session` reads its workout log from the route parameters; a missing or unknown id shows "Unable to load workout session. Please try again."

- Default rest (`default_rest_seconds`, Workout settings → Default rest) is the rest used for sets that do not name their own. `ExerciseNotesSheet` edits an exercise's note during a session.

## User journeys

1. Log a planned set (inline). Type the weight and reps, tap the check. The set is saved; the rest timer starts if auto-start is on.
2. Log a set (guided). Adjust weight and reps with − and +, tap "Complete set".
3. Repeat last time. Tap "Last time" on a row. Its numbers fill the draft.
4. Effort. Tap the set number, enter RIR (0–9) or RPE (1–10), tap Done. Leaving it empty keeps the set unrated.
5. Invalid input. Clear the weight and tap the check: the field is outlined with "Enter the weight you lifted (0 for bodyweight only)." and the set is not saved.
6. Skip a set. Choose "Skip this set". The set is marked skipped at once and not counted as performed; "Set skipped" offers "Undo" for a few seconds, and the set's check button ("Undo skip") restores it to planned afterwards.
7. Rest. After a set the rest bar counts down. "Skip rest" ends it early. With auto-start off, tap "Start rest".
8. Starting target explained. A row shows a change note (for example "Up to … from last time's …"). Tap "Use the plan's" to restore the plan's numbers for that set.
9. Swap an exercise. Exercise "Replace" → pick a substitute → "Replace" confirm. Only the rest of this session changes; the saved workout keeps its exercise.
10. Add an exercise. "Add exercise" → choose one → sets are added to the session. If it does not exist yet, search its name, tap `Create "{name}"`, pick the muscle and save.
11. One more set. "Add set" → a planned row appears with the last working set's weight and reps. "Remove set" in "Effort and details" takes it back while it is not done.
12. Warm-ups. "Add warm-up sets" adds warm-up rows before the working sets; "Remove warm-ups" deletes them.
13. Finish. "Finish workout" → "Finish and save" → the summary opens. The summary shows the sets and what changes next time.
14. Discard. End workout sheet → "Finish and discard". The log is deleted, the stored active workout and rest timer are cleared, and the screen returns to the Workouts tab.
15. Empty or unready state. With no current exercise the screen shows "Session data issue" and "View overview"; finishing or the overview recovers it.
16. Recovery after restart. Relaunch the app: "Resume workout" reopens the same sets, drafts and timers.

## Programmatic interaction

- Routes: `/app/workout/workout-session` and `/app/workout/workout-summary`. A session needs an active workout log in the database. The seeded progression fixture `/app/test/progression-flow` drives a real session (`playwright.progression.config.ts`).
- `testID`s present in the session files: `session-rest-timer`, `session-work-timer`, `session-voice-button`, `voice-log-set-sheet`, `voice-log-set-save`, `set-adjustment-notice`, `set-adjustment-revert` ("Use the plan's"), `replace-now`, `replace-reason-step`, `progression-why`, `guidance-why`, `rest-timer-settings`, `exercise-actions-more`. The `workout-notes` id belongs to the past-workout detail modal, not the live session (see [workout-history](workout-history.md)).
- Accessible names: "Complete set", "Undo skip" (the check button of a skipped set), "Start rest", "Skip rest", "Finish workout", "Pause", "Last time".
- Existing automation: `playwright.progression.config.ts` (see above); `hooks/__tests__/useWorkoutSessionController.test.ts`.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the workout overview to reach the end. Check that the arrow disappears there.

- A logged set: `workout_log_sets` row gains `completion_status` = `performed` with the typed weight and reps; `workout_logs` is unchanged until finish.
- An added set: one more `workout_log_sets` row with `completion_status` = `planned` and `extra` in its prescription; the sets after it move down one `set_order`. "Remove set" soft-deletes it.
- A skipped set has `completion_status` = `skipped` and does not add to volume.
- Finish: `workout_logs.completed_at` is set; the summary lists the sets.
- Discard: the `workout_logs` row is soft-deleted (`deleted_at` set) and the Resume card disappears after reload.
- Automatic target: the set's planned values change and a note explains the change; "Use the plan's" restores the planned values (`workout_log_sets.adjustment_json`).
- After reload or app restart the session resumes with the same sets.
- Automated coverage: `WorkoutSessionService` and `WorkoutProgressionService` tests cover the target rules; `sessionModel` and `setDraft` tests cover the screen model and input parsing; `RestGame.dom.test.tsx` covers the game. No automated test drives the full screen.

## Implementation references

- Screens: `app/app/workout/workout-session.tsx`, `app/app/workout/workout-summary.tsx`.
- Views: `components/workout/WorkoutTrainingView.tsx`, `components/workout/session/` (`InlineExerciseCard`, `InlineSetRow`, `GuidedExerciseView`, `RestTimerBar`, `WorkTimerBar`, `SetDetailsSheet`, `ProgressionWhySheet`, `SessionTopBar`, `RestGame`).
- Controller: `hooks/useWorkoutSessionController.ts` (`discard`, rest clock, completion).
- Logic: `database/services/WorkoutSessionService.ts` (`saveSet`), `database/services/WorkoutProgressionService.ts` (start targets), `database/services/WorkoutLogExerciseService.ts` (swap, add exercise, add and remove set, warm-ups), `utils/setAdjustment.ts`, `utils/restTimer.ts`, `utils/workTimer.ts`.

## Gotchas

- Intended: a set is saved as completed by the person's tap, not by a timer.
- Intended: the set haptic comes from `useWorkoutSessionController` only, so the inline row, the Guided button and the voice sheet buzz once each, never twice.
- Intended: an automatic change to weight or reps is never shown as the person's own choice; it is labelled and can be reverted with "Use the plan's".
- Intended: an added set that was never done is left out of the next session's progression, so it cannot count as a missed set.
- Intended: only a set added in the session can be removed; a planned one is skipped.
- Intended: skipping asks for no confirmation because it can be put back (the snackbar's Undo, or "Undo skip" on the set); only the voice command asks first.
- Intended: a warm-up set is never the "previous set" for a working set and does not count toward volume or personal records.
- Intended: `workout_autonomy = manual` makes no changes on the app's own, but a Weekly Review repeat or lighter week still applies.
- Intended: rest-over and work-over alerts are the only time-sensitive notifications and are not silenced by quiet hours.
- Bug: `WorkoutService.getWorkoutWithDetails` must pass each exercise's `progressionJson` into the enriched sets, otherwise every set after the first reads as rule-free (`docs/FIXES.md`).
- Observed: discard runs from the End workout sheet ("Finish and discard") and has no separate confirmation in the session screen; the "Discard workout?" dialog copy belongs to the Workouts tab's resume flow. Not confirmed whether a second confirmation is expected.
- Observed: `components/modals/ReplaceExerciseModal.tsx` and `components/modals/AddExerciseToSessionModal.tsx` are the session's swap and add sheets; the workout library uses other pickers.

## Verification status

- Source: read for the session and summary screens, the session components, the services, the controller and the copy tables.
- Tests: service, hook, model and input tests exist; no test drives the full session screen.
- Runtime: not exercised.
