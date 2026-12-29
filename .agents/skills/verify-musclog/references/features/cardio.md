---
id: cardio
title: Cardio walk or run
summary: Log a walk or run by distance and time without starting a workout, and see it in history.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [walk, run, cardio, distance, pace, calories, treadmill]
gates: []
routes: [/app/workout/workouts, /app]
sources:
  - components/modals/LogCardioModal.tsx
  - components/modals/PastWorkoutDetailModal.tsx
  - components/workout/CardioSummaryCard.tsx
  - database/services/CardioLogService.ts
  - utils/cardioEnergy.ts
  - utils/cardioFormat.ts
  - utils/cardioDraft.ts
  - utils/healthWorkoutActivity.ts
  - components/home/homeActions.ts
tests:
  - components/modals/__tests__/LogCardioModal.dom.test.tsx
  - database/services/__tests__/CardioLogService.test.ts
  - utils/__tests__/cardioEnergy.test.ts
  - utils/__tests__/cardioFormat.test.ts
  - utils/__tests__/cardioDraft.test.ts
  - utils/__tests__/healthWorkoutActivity.test.ts
  - utils/voiceCommand/__tests__/spokenCardio.test.ts
testIds: [cardio-preview, log-cardio-form]
settings: []
tables: [workout_logs, workout_log_exercises]
related: [workout-session, workout-history, health-integrations, voice-commands, home, progress-analytics]
runtime: []
---

# Cardio walk or run

## Overview

A walk or a run that has no sets: a distance, a duration and an end time. It is saved as a workout that carries its distance and estimated energy, so the history shows it beside strength sessions. A person uses it for a walk, a jog or a treadmill session they did not track as a workout.

## Availability

- Platforms: Android, iOS and web share `LogCardioModal`. Health Connect or HealthKit export happens only on native (through `writeWorkoutToHealthConnect`, which the service calls after saving and which may fail silently; see Gotchas).
- No permission is needed to log a walk or run. Calorie estimates use the body weight in the profile; without it the form says so.
- Not gated by a flag or AI.

## Sub-features

- `walk` and `run`: the activity, with its own coefficient in the estimate.
- `outdoor` and `treadmill`: "On a treadmill" switches the catalogue entry used for the log.
- `watch-calories`: optional calories from a watch; 0 means use the estimate.
- `distance-unit`: the distance label follows the account unit.
- `per-session-health-export`: on native when "Connect health data" is on, an "Export to Apple Health" / "Export to Health Connect" switch defaults to the `write_health_workouts` setting and lets the user override export for that single cardio session.

## User navigation

- Home action "Log walk/run" (`home.actions.logCardio`), when the person has added it to Home (`log_cardio` in `constants/homeActions.ts`).
- Workouts screen (`/app/workout/workouts`): the header plan menu item "Log walk or run" (`cardio.menuItem`).
- Voice: "Log a walk or run" opens the same form prefilled (see voice-commands).
- Leave the form with its close control or the device back action.

## User journeys

1. Log a run: Home or Workouts → "Log walk or run". Choose "Run", enter Distance, then Duration in Hours, Minutes and Seconds. Both start blank (0), so nothing is pre-filled. "Pace" and "Estimated calories" update as you type. Press "Save". The sheet confirms with "Run logged".
2. Treadmill: switch "On a treadmill" on before saving; the entry is stored under the treadmill catalogue variant.
3. Watch calories: type a figure in "Calories from my watch (optional)". It replaces the estimate.
4. Missing weight: "Add your weight in your profile to estimate calories." appears; the log still saves without calories.
5. Empty input: with no distance or duration, "Enter a distance and a duration to save." appears and nothing is saved.
6. Future end time: "That's in the future. Pick when you finished." blocks saving.
7. Failure: "Couldn't save this. Please try again." appears and the form keeps its values.
8. History: the logged session appears in the workouts history with its distance and pace; open it to see the cardio summary.
9. Progress: walks and runs can add up to 10 points to the Training balance score and never lower it; a person who only logs walks and runs sees minutes, days and distance there with no score (see [progress-analytics](progress-analytics.md)).

## Programmatic interaction

- Modal testIDs in source: `log-cardio-form` (the form) and `cardio-preview` (the live estimate block).
- Visible text from `lang/locales/en-us/cardio.json`: "Log walk or run", "Walk", "Run", "On a treadmill", "Distance", "Duration", "Save".
- Existing automation: `components/modals/__tests__/LogCardioModal.dom.test.tsx` renders the modal; no end-to-end driver.

## Verification

- Backdated sessions keep the device’s UTC offset at the session start, rather than at save time.

- A saved log adds one `workout_logs` row with `type` `cardio`, `activity` `walk` or `run`, `distance_m` set, and `total_volume` 0.
- It adds one `workout_log_exercises` row pointing at the walk or run catalogue exercise, with no sets.
- `calories_burned` is set only when the estimate or watch figure is above 0.
- The history shows distance and pace, not a set list.
- Reloading keeps the log. It is not affected by data restore beyond normal backups.

## Implementation references

- Form: `components/modals/LogCardioModal.tsx`; draft and totals: `utils/cardioDraft.ts`.
- Write path: `database/services/CardioLogService.ts` (`logCardioSession`).
- Energy: `utils/cardioEnergy.ts` (`estimateCardioKcal`, ACSM-style, level ground).
- Display: `utils/cardioFormat.ts`, `components/workout/CardioSummaryCard.tsx`, `components/modals/PastWorkoutDetailModal.tsx`.
- Health mapping: `utils/healthWorkoutActivity.ts`.

## Gotchas

- Intended: the walk or run form starts with distance and duration at 0, shown blank, not a sample distance or time.
- Intended: a cardio log has no sets and is never given a fake set.
- Intended: the estimated energy is not added to the daily balance.
- Observed: `CardioLogService` writes the Health Connect record after the local save and only logs a warning and a handled error on failure; the log stays saved. Check the health-integrations page for the platform details.
- Observed: the estimate assumes level ground and gross energy; a watch figure always wins.

## Verification status

- Source: inspected the form, the service, the energy and format utilities and the history card.
- Tests: the modal DOM test and the service, energy, format, draft and health-mapping unit tests exist; no test drives the Home or Workouts entry points.
- Runtime: not exercised.
