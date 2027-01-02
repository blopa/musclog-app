---
id: gyms-and-plates
title: Gyms and plates
summary: Describe the equipment and plate sets of each gym, then use them for the plate calculator and weight steps.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [gym, equipment, plates, bar weight, plate calculator, weight step]
gates: []
routes: [/app/settings]
sources:
  - components/modals/EditGymModal.tsx
  - components/modals/WorkoutSettingsModal.tsx
  - components/workout/PlateCalculatorSheet.tsx
  - database/services/GymService.ts
  - hooks/useActiveGym.ts
  - utils/gym.ts
  - utils/plateCalculator.ts
  - utils/loadIncrement.ts
tests:
  - database/services/__tests__/GymService.test.ts
  - components/modals/__tests__/editGymModal.test.ts
  - utils/__tests__/gym.test.ts
  - utils/__tests__/plateCalculator.test.ts
  - utils/__tests__/loadIncrement.test.ts
testIds: [plate-calculator, edit-gym-form]
settings: [active_gym_id]
tables: [gyms]
related: [workout-session, exercise-library, settings, widgets]
runtime: []
---

# Gyms and plates

## Overview

A gym is a named set of equipment: its bar weight, the plate sizes it has, the smallest weight step and the equipment types it offers. The active gym drives the plate calculator in a live session and the weight steps and rounding of loads. A person sets up a gym once and picks it as the one they train in.

## Availability

- Platforms: Android, iOS and web, the same screens.
- No flag, permission or subscription.
- Gym setup is in Settings → Workout settings → "My gyms". The plate calculator is shown only for bar-loaded exercises in a live session.

## Sub-features

- `gym-profile`: name, optional per-gym weight unit, bar weight, smallest weight step, plates and equipment.
- `active-gym`: "Use this gym" marks one gym active; "Don't use a gym" clears it. A screen reader gets a "Make active" action on each inactive gym in My gyms, and a double tap on a gym opens its editor (`components/modals/WorkoutSettingsModal.tsx`).
- `plate-calculator`: the plates for a target load, per side, with the closest loadable weight when exact is not possible.
- `equipment`: the types a gym has; bodyweight and "other" are always available.
- `weight-steps`: the step used for the weight stepper and the rounding of progressions.

## User navigation

- Settings (`/app/settings`) → "Workout settings" → "My gyms" → "Add a gym" or tap a gym to edit it.
- In a live workout, a bar-loaded set's progression sheet lists "Plate calculator" (`workoutSettings.plateCalculator.title`), which opens the calculator sheet for that set's load.
- Leave a gym editor with its close control or the back action; "Delete gym" asks first.

## User journeys

1. Add a gym: Settings → Workout settings → "Add a gym". Enter "Name", "Bar weight", "Smallest weight step", then add plates with "Add plate" and equipment. "Save gym" stores it.
2. Make it active: in "My gyms" tap "Use this gym". The row shows "Active".
3. Plate math: start a workout with a barbell exercise, open its progression sheet, choose "Plate calculator". It lists the plates "On each side" for the target weight, with "Bar" and "Loaded: exactly …" or "Closest you can load: … short". When the load is exact within tolerance, the footer shows the requested weight, not the plate sum, so a target of 94.96 lb reads 94.96 lb rather than "exactly 95". A target equal to the bar (45 lb) is the bar alone, not "below the bar", and 95 lb with 25 lb plates takes one plate per side despite unit-conversion rounding.
4. Below the bar: a target lighter than the bar says "That's lighter than the … bar.".
5. Defaults: with no gym the sheet says "Using standard plates. Set up your gym in Workout Settings for exact results.".
6. Per-gym unit: "Weight unit" set to kg or lbs overrides the account unit for this gym; "Account setting" follows the account.
7. Delete: "Delete gym" asks for confirmation; deleting the active gym leaves no gym active.
8. Empty state: "No gym set up yet" with "Add one to get plate math and weight steps that match your equipment.".

## Programmatic interaction

- `edit-gym-form` wraps the gym editor; `plate-calculator` wraps the calculator sheet.
- Visible text from `lang/locales/en-us/workoutSettings.json`: "My gyms", "Add a gym", "Use this gym", "Edit gym", "New gym", "Save gym", "Plate calculator".
- Existing automation: `components/modals/__tests__/editGymModal.test.ts` tests the editor logic; no end-to-end driver.

## Verification

- A saved gym adds or updates one `gyms` row; the bar, plate and step values are stored in kilograms.
- Setting the active gym writes the `active_gym_id` setting; "Don't use a gym" clears it.
- The plate calculator's per-side plates add up to the closest loadable weight for the target (checked by `plateCalculator` tests).
- A progression step with a gym changes by that gym's step; with no gym it uses the default for the unit.
- A deleted active gym reads as no gym (`useActiveGym`).

## Implementation references

- Editor and list: `components/modals/EditGymModal.tsx`, `components/modals/WorkoutSettingsModal.tsx`.
- Calculator: `components/workout/PlateCalculatorSheet.tsx`, `utils/plateCalculator.ts` (`platesPerSide`, `roundToLoadable`).
- Steps and rounding: `utils/loadIncrement.ts` (`loadStepFor`, `incrementFor`), `utils/gym.ts` (`defaultGymSnapshot`, `snapshotFromGymRow`).
- Data: `database/services/GymService.ts`, `hooks/useActiveGym.ts`.

## Gotchas

- Intended: plates load in pairs; a stored count of 3 is one pair per side.
- Intended: the calculator uses an exact knapsack, not a greedy pick.
- Intended: bodyweight and "other" equipment are always available to any gym.
- Observed: the gym's weight unit only stores a choice made in the picker; "Account setting" keeps it following the account.
- Observed: the calculator's entry point is the progression sheet, not the set row; this page did not confirm other entry points.

## Verification status

- Source: inspected the editor, the list, the calculator, the gym service, the hook and the rounding utilities.
- Tests: service, editor-logic, gym, plate and step unit tests exist; no test drives the Settings list or the live sheet.
- Runtime: not exercised.
