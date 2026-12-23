---
id: goals
title: Goals
summary: "Nutrition targets and exercise goals (a lift's 1RM target or weekly workout consistency), managed in one Goals management sheet."
area: body
platforms: [android, ios, web]
status: shipped
keywords: [goal, target, 1rm, one rep max, consistency, calories, macros, weight goal, goal wizard]
sources:
  - components/modals/GoalsManagementModal.tsx
  - components/modals/FitnessGoalsTabContent.tsx
  - components/modals/ExerciseGoalCreationModal.tsx
  - components/modals/ExerciseGoalDetailModal.tsx
  - components/modals/GoalCreationMethodModal.tsx
  - components/modals/GoalWizardModal.tsx
  - components/cards/CurrentExerciseGoalCard.tsx
  - components/cards/ExerciseGoalHistoryCard.tsx
  - database/models/ExerciseGoal.ts
  - database/services/ExerciseGoalService.ts
  - hooks/useExerciseGoals.ts
  - hooks/useExerciseGoalProgress.ts
  - utils/exerciseGoalProjection.ts
tests:
  - database/services/__tests__/ExerciseGoalService.test.ts
  - hooks/__tests__/useExerciseGoals.test.ts
  - utils/__tests__/exerciseGoalProjection.test.ts
  - components/modals/__tests__/GoalWizardModal.limits.dom.test.tsx
tables: [exercise_goals]
related: [fresh-start, nutrition-goals, progress-analytics, weekly-review, workout-library, home, food-diary]
runtime: []
---

# Goals

## Overview

A goal is a target the person sets for themselves and watches progress against. Musclog has two families, both managed from one sheet called Goals management. Nutrition goals are calorie and macro targets for a period, with an optional weight target. Exercise goals are a strength target for one exercise (a one-rep-max goal) or a weekly consistency target (workouts per week). Exercise goals are stored in `exercise_goals`; nutrition goals are covered on their own page, [nutrition-goals](nutrition-goals.md).

## Availability

- Platforms: Android, iOS and web; the sheets are shared code with no `.web.tsx` sibling (no `Platform.OS` branch found in the goal path).
- No permission or subscription is needed. Exercise goals need workout history to project a date; without history the card says so.
- The nutrition half needs no AI. The "Calculate it for me" creation method uses the profile (Mifflin-St Jeor) rather than an AI provider.
- Goals are not gated by a settings flag in the sources read.

## Sub-features

- Retro styling: Both Retro themes emphasize goal titles and totals with the display typeface and show a yellow step label and pink progress bar in the guided nutrition questionnaire.

- `nutrition-goals-tab`: Goals management → "Nutrition & body" tab. Lists nutrition goals; creating one opens the method choice.
- `fitness-goals-tab`: Goals management → "Fitness & exercise" tab. Lists current and historical exercise goals.
- `lift-goal` (1RM): target weight for one exercise. Shows estimated current 1RM and a projected date.
- `consistency-goal`: target sessions per week. `ExerciseGoalService.getActiveConsistencyGoal` returns the single active one.
- `goal-projection`: pure projection in `utils/exerciseGoalProjection.ts` (weighted slope, realistic weekly rate cap, conservative target date). Status copy: ready to achieve, stalling, declining, insufficient data, no history.
- `goal-detail`: `ExerciseGoalDetailModal` shows one goal's progress and history.
- Stored but not offered in the creation picker: `steps_per_day`, `distance_per_session`, `pace`, `duration` exist in the model and in `exerciseGoals.goalTypes` copy; the picker offers only "Lift goal" and "Consistency".

## User navigation

- Goals management is opened from several screens: Home (nutrition and exercise tabs, `index.tsx`), Food (`nutrition/food.tsx`, the summary menu), Workouts (a menu item titled "Exercise goals", description "Track 1RM targets and workout frequency") and Weekly Review (`app/app/(tabs)/weekly-review.tsx`).
- In the sheet: tab "Nutrition & body" or tab "Fitness & exercise".
- Nutrition tab: "New goal" → "New goal" method sheet with "Answer a few questions" (guided wizard), "Calculate it for me" and "Set manually".
- Fitness tab: "New goal" → "New exercise goal" sheet → "What do you want to track?" → "Lift goal" or "Consistency" → for a lift, choose exercise (a search with no match offers `Create "{name}"`) → target → "Set goal". A consistency goal has no exercise step: it goes straight from the type to the target.
- Each goal card has a menu. Exercise goal actions are "Delete goal" (confirm "Delete goal").
- No route of its own; close the sheet with its close control.

## User journeys

1. Set a lift goal. Workouts → Exercise goals → Fitness & exercise → New goal → "Lift goal" → search and choose an exercise → the sheet shows "Your estimated current 1RM" (or "No workout history yet") → enter "Target" weight → optional "Target Date" → "Set goal". The card appears under "Current goals" with a projection line ("At your current rate, ~N weeks").
2. Set a consistency goal. New goal → "Consistency" → enter "Sessions per week" → "Set goal". The earlier active consistency goal stops being current (its `effective_until` is set) and stays in history.
3. Projection states. A lift with a logged history shows a projected date; with a stalled or declining trend the card says so; with no history it shows the no-history line.
4. Delete an exercise goal. Goal card menu → Delete goal → confirm. The goal leaves Current goals; history keeps it only as the ended record.
5. Empty state. With no exercise goals the tab reads "Set your first exercise goal to start tracking strength progress."
6. Nutrition goal from the sheet. Nutrition tab → New goal → choose a method → save; the goal becomes current. Editing and duplicating are in that goal's menu (see [nutrition-goals](nutrition-goals.md)).
7. Cancel. Closing the creation sheet without "Set goal" saves nothing.

## Programmatic interaction

- No `testID` values in the goals sheets. Use visible text from `lang/locales/en-us/goalsManagement.json` and `exerciseGoals.json`: "Goals management", "Nutrition & body", "Fitness & exercise", "New goal", "Lift goal", "Consistency", "Set goal", "Delete goal".
- Rows: the `exercise_goals` table, one live row per goal (`deleted_at` empty).
- Automation: no end-to-end flow drives goals. `hooks/__tests__/useExerciseGoals.test.ts` and `database/services/__tests__/ExerciseGoalService.test.ts` exercise the data layer.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the goal wizard to reach the end. Check that the arrow disappears there.

- After "Set goal" on a lift, `exercise_goals` has one new live row with `goal_type` = `1rm`, `exercise_id` set, `target_weight` set and `baseline_1rm` filled when history existed.
- Creating a consistency goal writes `goal_type` = `consistency` and `target_sessions_per_week`; a second consistency goal sets `effective_until` on the earlier active row instead of deleting it.
- Deleting a goal sets `deleted_at`; the card disappears from Current goals.
- Projection numbers come from `utils/exerciseGoalProjection.ts`; the card's target date is a conservative estimate, not an exact promise.
- Tests cover goal service writes, the goal hook and projection math. No test covers the sheet layout or the nutrition wizard.

## Implementation references

- Sheets: `components/modals/GoalsManagementModal.tsx`, `FitnessGoalsTabContent.tsx`, `ExerciseGoalCreationModal.tsx`, `ExerciseGoalDetailModal.tsx`, `GoalCreationMethodModal.tsx`, `GoalWizardModal.tsx`.
- Cards: `components/cards/CurrentExerciseGoalCard.tsx`, `components/cards/ExerciseGoalHistoryCard.tsx`.
- Data: `database/models/ExerciseGoal.ts`, `database/services/ExerciseGoalService.ts` (`getActiveConsistencyGoal`, 1RM inputs), `hooks/useExerciseGoals.ts`, `hooks/useExerciseGoalProgress.ts`.
- Math: `utils/exerciseGoalProjection.ts` (`projectGoal`, `estimateConservativeTargetDate`, `isProgressionRateRealistic`).

## Gotchas

- Intended: joining a training track in Fresh start writes the weekly consistency goal through `ExerciseGoalService.saveGoal`, superseding the current one (the old goal is not restored afterwards); see [fresh-start](fresh-start.md).
- Intended: a consistency goal is not tied to an exercise. Its creation flow skips the exercise step, saves no exercise, and the summary leaves the exercise out.
- Intended: the Goals management sheet covers both nutrition and exercise goals, switched by tab. Its tab choice decides which "New goal" flow opens.
- Intended: a lift goal's projection uses the realistic weekly rate cap; it does not promise a date.
- Observed: the model and copy list steps, distance, pace and duration goals, but the creation picker offers only lift and consistency. Not confirmed whether the other types are planned or retired.
- Intended: a new lift goal for an exercise supersedes that exercise's active lift goal, and a new consistency goal supersedes the active one (`effective_until` is set on the old row), so there is one active goal of each kind per exercise or overall.

## Verification status

- Source: inspected the sheets, cards, model, service, hooks and projection module.
- Tests: service, hook and projection unit tests exist; the creation sheet and the nutrition wizard have no automated test here.
- Runtime: not exercised.
