---
id: exercise-library
title: Exercise library
summary: Browse, search and open the built-in and custom exercises, with per-exercise units, notes, restrictions and rep ceilings.
area: workouts
platforms: [android, ios, web]
status: shipped
keywords: [exercises, catalogue, search, custom exercise, muscles, restrictions]
gates: []
routes: [/app/workout/workouts]
sources:
  - components/modals/ExercisesModal.tsx
  - components/modals/exerciseGroupRows.ts
  - components/modals/ViewExerciseModal.tsx
  - components/modals/ExerciseFactChips.tsx
  - components/modals/AddExerciseModal.tsx
  - components/modals/exercisePicker/*.ts*
  - components/modals/CreateExerciseModal.tsx
  - components/workout/ExerciseRestrictionSection.tsx
  - components/workout/ExerciseUserSettingsSection.tsx
  - components/workout/BodyweightRepCeilingPicker.tsx
  - components/workout/CreateExerciseButton.tsx
  - hooks/useCreatableExercises.ts
  - database/services/ExerciseService.ts
  - database/services/ExerciseAliasService.ts
  - database/services/ExerciseRestrictionService.ts
  - database/services/ExerciseUserSettingsService.ts
  - database/services/ExerciseSuggestionService.ts
  - database/services/AppExerciseCatalogueService.ts
  - utils/exerciseSearch.ts
  - utils/exerciseImage.ts
  - utils/exerciseSubstitution.ts
  - data/exercisesData.json
  - data/exercisesEnUS.json
  - database/repositories/ExerciseUsageRepository.ts
  - utils/exerciseUsage.ts
  - data/rules/training.json
  - hooks/useExercises.ts
  - database/models/Exercise.ts
tests:
  - components/modals/exercisePicker/__tests__/ExercisePicker.dom.test.tsx
  - components/modals/exercisePicker/__tests__/exercisePickerModel.test.ts
  - utils/__tests__/exerciseUsage.test.ts
  - database/services/__tests__/ExerciseServiceFrequent.integration.test.ts
  - hooks/__tests__/useExercises.test.ts
  - database/services/__tests__/ExerciseService.search.test.ts
  - database/services/__tests__/ExerciseAliasService.test.ts
  - database/services/__tests__/ExerciseRestrictionService.test.ts
  - database/services/__tests__/ExerciseUserSettingsService.test.ts
  - database/services/__tests__/CatalogueTranslationService.test.ts
  - database/services/__tests__/exerciseCatalogueServices.test.ts
  - hooks/__tests__/useExerciseUserSettings.test.ts
  - utils/__tests__/exerciseSearch.test.ts
  - utils/__tests__/exerciseImage.test.ts
  - utils/__tests__/exerciseSubstitution.test.ts
  - data/__tests__/exerciseCatalogue.test.ts
  - components/modals/__tests__/CreateExerciseModal.dom.test.tsx
  - database/services/__tests__/ExerciseService.secondaryMuscles.test.ts
  - components/modals/__tests__/AddExerciseModal.test.ts
  - database/models/__tests__/Exercise.test.ts
  - database/services/__tests__/ExerciseDeleteCascade.integration.test.ts
testIds: []
settings: []
tables: [exercises, exercise_aliases, exercise_restrictions, exercise_user_settings, muscles, exercise_muscles]
related: [workout-library, workout-session, gyms-and-plates, workout-history, settings]
runtime: []
---

# Exercise library

## Overview

The list of movements a person can put in a workout. It ships with about 870 built-in exercises (free-exercise-db, localized into the app's languages), and a person can add their own. From an exercise a person can see its muscles and history, set a personal weight unit, note, rep ceiling, and say whether the app may suggest it (never, injury, dislike).

## Availability

- Platforms: Android, iOS and web. The screens are shared modals with no `.web.tsx` or `Platform.OS` split.
- No flag or subscription gates the library.
- The "Translate exercises" row (`components/modals/BasicSettingsModal.tsx`) renames built-in exercises to the app language. It asks first and is never automatic.
- Injury and dislike restrictions are read by suggestions (swaps and generated workouts) only.

## Sub-features

- `browse-by-muscle`: exercises grouped by muscle group, with an "Exercises" title and search field.
- `muscle-links`: each exercise links to its muscles (`muscles`, and `exercise_muscles` with a primary or secondary role). These links are catalogue data written by the sync, so a person sees them on the exercise sheet, not as an editable list.
- `search`: matches names in every bundled language, with plural and abbreviation handling.
- `view`: the exercise sheet with muscles, equipment, mechanic, personal best and the workouts using it.
- `custom-exercise`: create, edit, duplicate or delete an exercise you own.
- Duplicated exercises get a default name using the current app language.
- `frequent`: a Frequent tab in the exercise pickers (Add exercise, Add exercise to a session, and the exercise goal wizard) lists the exercises you did most in the 90 days up to your newest finished workout, with recent sessions counting more. Typing in the search field searches all exercises, as All does.
- `create-from-picker`: the exercise pickers (add to workout, add to session, swap, exercise goal, and the library's own search, which also says "No exercises found" when nothing matches) offer `Create "{name}"` under a search that has no exercise of exactly that name. It opens "Create exercise" with the name filled in and picks the result.
- `weight-unit`: a per-exercise kg or lbs override (`Weight unit`, default `Account setting`).
- `note`: one note per exercise, under "Your preferences".
- `suggestions`: Suggest normally, Dislike, Injury (with an "Avoid for" expiry), Never suggest.
- `rep-ceiling`: for bodyweight movements, the reps a session may climb to before it holds.

## User navigation

- Reach it from Workouts (`/app/workout/workouts`). The create-workout flow (`components/modals/CreateWorkoutModal.tsx`) mounts "Add exercise" (`AddExerciseModal`); this page did not confirm which screen opens `ExercisesModal` for a person (only the workout-import and data-log flows and the test fixture were found).
- The exercise sheet (`ViewExerciseModal`) opens from a picked exercise. Its "Exercise options" lead to "Edit exercise" and "Share".
- "Manage exercise data" (`DataLogModal`) lists exercises newest first with query-backed search (via `exerciseSearchCondition`), muscle group (a chip covers every stored name of its family, so Core finds `abdomen`) / equipment / source filters (`DataLogFilterSheet`), and "Duplicate exercise" and "Edit exercise".
- Leave the sheets with their close control or the device back action; the library has no separate route of its own.

## User journeys

1. Find an exercise: Workouts → create a workout → add exercise (route to the picker not fully traced). Type in "Search exercises...". Results narrow as you type. The library groups every matching exercise by muscle group, with the full count on each collapsible header. A picker lists exercises flat and loads the next page as you scroll; "Add exercise" shows its set form once an exercise is picked.
2. Open an exercise: tap it. The sheet shows "Your preferences" and "Suggestions".
3. Set a weight unit: open the exercise → "Weight unit" → pick kg, lbs or "Account setting". Weights in its sessions follow that unit.
4. Note: type in "Note" and press "Save" (the note label is `exercises.viewExercise.preferences.noteLabel`). Saving an empty note clears it.
5. Restrict: under "Suggestions" choose "Injury", set "Avoid for", or "Never suggest". The exercise then stops appearing in swaps and generated workouts. "Dislike" only ranks it last.
6. Custom exercise: create one with "Create exercise" (name and primary muscle are required; optional secondary muscles are saved to `exercise_muscles` with role `secondary`, and an optional image can be uploaded). It appears in search like a built-in.
7. Create while picking: in a picker, search a name that is not listed → `Create "{name}"` → choose the primary muscle → save. The picker shows it selected (the goal picker moves on to the target).
8. Pick a frequent exercise: in a picker, tap "Frequent". The list is the exercises you trained most. With no finished workout it shows "The exercises you use most will show up here once you've finished a workout."
9. Failure: a save that fails shows "Couldn't save that. Please try again." under the restriction or preference section.

## Programmatic interaction

- Route: `/app/workout/workouts` (the library the modals open from).
- No `testID` in the exercise modals. Locate controls by visible text from `lang/locales/en-us/exercises.json`: "Exercises", "Search exercises...", "Exercise options", "Edit exercise", "Your preferences", "Suggestions".
- Existing automation: none drives these modals end to end. Layout audit covers only the modal fixture at `app/app/test/modals.tsx`.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the custom exercise form to reach the end. Check that the arrow disappears there.

- Search: typing a word of a built-in name in any bundled language finds it (`exerciseSearch` tests).
- A restriction saved as "Never suggest" is stored in `exercise_restrictions` (one live row per exercise) and the exercise disappears from swap lists.
- A weight-unit change is stored in `exercise_user_settings` and the exercise's sessions show that unit.
- Frequent tab: a finished workout with performed sets puts its exercises in the tab (not runtime-verified).
- A custom exercise adds one row in `exercises` with its own id (not the `fx-` built-in form).
- Renaming built-ins through "Translate exercises" changes names only; the rows keep their ids.
- Platforms: the same behavior on all three; no platform-specific code was found.

## Implementation references

- Screens and sheets: `components/modals/ExercisesModal.tsx`, `ViewExerciseModal.tsx`, `AddExerciseModal.tsx`, `CreateExerciseModal.tsx`. Add exercise, Add exercise to a session and the goal wizard share one search, muscle tabs and create row (`components/modals/exercisePicker/`: `useExercisePicker`, `ExercisePickerList`, `ExercisePickerCreate`). A muscle tab filters in the database through `PICKER_MUSCLE_GROUPS` (`exercisePickerModel.ts`), so each page of a tab holds only that tab's exercises; core and abdomen exercises appear only under All. The library loads every match and flattens its groups with `components/modals/exerciseGroupRows.ts`; both lists are a `FlatList`, the picker's being the full-screen sheet's own scroller (`renderScroller`).
- Per-exercise settings: `components/workout/ExerciseUserSettingsSection.tsx`, `ExerciseRestrictionSection.tsx`, `BodyweightRepCeilingPicker.tsx`.
- Data: `database/services/ExerciseService.ts`, `ExerciseUserSettingsService.ts`, `ExerciseRestrictionService.ts`, `ExerciseAliasService.ts`, `AppExerciseCatalogueService.ts`.
- Search and images: `utils/exerciseSearch.ts`, `utils/exerciseImage.ts` (`appExerciseId` builds `fx-<slug>`).
- Frequent tab: `ExerciseService.getFrequentlyUsedExercises` (`database/services/ExerciseService.ts`) reads the counts from `database/repositories/ExerciseUsageRepository.ts`, ranks them with the pure function in `utils/exerciseUsage.ts`, and `hooks/useExercises.ts` (`mode: 'frequent'`) keeps that order. The 90-day window and 28-day half-life are `frequentExercises` in `data/rules/training.json`.
- Suggestions: `database/services/ExerciseSuggestionService.ts`, `utils/exerciseSubstitution.ts` (`exerciseExclusionReason`).

## Gotchas

- Intended: a built-in exercise's id is `fx-<slug>` and never changes; custom exercises have their own ids.
- Intended: an injury restriction with an expiry stops counting once the expiry passes, without being deleted.
- Intended: a new exercise (`CreateExerciseModal`) keeps a draft on close. A new form opens fresh and offers "Resume draft" or "Discard" for up to seven days. Creation clears the draft; one opened with a searched name keeps none and asks before closing after a change. The exercise editor in `ViewExerciseModal` asks "Discard your changes?" ("Keep editing" / "Discard") through `GenericEditModal`; an untouched form closes at once and saving never asks.
- Intended: "Dislike" ranks an exercise last but still allows it.
- Intended: the pickers' tabs are All, Frequent, chest, back, legs and arms; an exercise of any other muscle group (core, abdomen, full body) is listed under All and in search only.
- Intended: the Frequent tab counts an exercise once per finished workout, and only when at least one of its sets was performed (planned and skipped sets, unfinished and deleted workouts do not count). A swap that splits a block still counts once. It shows at most 20 exercises with no "Load more", and it ignores the muscle filters.
- Intended: restricted exercises (injury, dislike, never) still appear in the Frequent tab, tagged like everywhere in the pickers; the pickers do not hide them.
- Intended: deleting an exercise soft-deletes its live rows and sets in saved workout templates in the same write, while past finished workouts still display soft-deleted exercises.
- Observed: the library has no testIDs, so scripted checks must match visible text in the locale in use.
- Observed: the weight-unit precedence (exercise, then gym, then account) is implemented in `utils/unitConversion.ts` (`resolveWeightUnits`); this page did not trace every caller.

## Verification status

- Source: inspected the modals, the three services, the sections and the search and suggestion utilities.
- Tests: service, search, substitution and catalogue tests exist; no automated test drives the modals.
- Runtime: not exercised.
