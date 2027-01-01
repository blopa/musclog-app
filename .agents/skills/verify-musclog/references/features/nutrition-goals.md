---
id: nutrition-goals
title: Nutrition goals
summary: Set daily calorie and macro targets (manual, daily or dynamic from your weight trend), with safety warnings, check-ins and optional intuitive tracking.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [calorie goal, macros, tdee, targets, deficit, surplus, maintenance, check-in, minimum calories, dynamic goal]
routes: [/app/nutrition/food]
sources:
  - components/modals/NutritionSettingsModal.tsx
  - components/modals/NutritionGoalsModal.tsx
  - components/NutritionGoalsBody.tsx
  - components/nutrition/CalorieTargetCard.tsx
  - components/nutritionGoalsMacroDraft.ts
  - components/health/
  - components/modals/GoalsManagementModal.tsx
  - components/modals/CheckinDetailsModal.tsx
  - components/cards/CurrentGoalsCard.tsx
  - components/modals/NutritionGoalsTabContent.tsx
  - database/services/NutritionGoalService.ts
  - database/services/NutritionTargetService.ts
  - database/services/NutritionCheckinService.ts
  - hooks/useEmpiricalTDEE.ts
  - hooks/useDefaultNutritionGoals.ts
  - utils/nutritionCalculator.ts
  - utils/nutritionSafety.ts
  - utils/nutritionGoalHelpers.ts
  - utils/dynamicNutritionTarget.ts
  - utils/historicalNutritionParams.ts
tests:
  - database/services/__tests__/NutritionGoalService.test.ts
  - database/services/__tests__/NutritionCheckinService.test.ts
  - hooks/__tests__/useDefaultNutritionGoals.test.ts
  - components/__tests__/NutritionGoalsBody.dom.test.tsx
  - components/modals/__tests__/NutritionGoalsTabContent.loadMore.dom.test.tsx
  - components/__tests__/nutritionGoalsMacroDraft.test.ts
  - utils/__tests__/nutritionCalculator.test.ts
  - utils/__tests__/nutritionSafety.test.ts
  - utils/__tests__/dynamicNutritionTarget.test.ts
  - utils/__tests__/historicalNutritionParams.test.ts
tables: [nutrition_goals, nutrition_checkins, user_metrics, fasted_days, nutrition_target_periods]
settings: [disable_minimum_calories, intuitive_eating_mode, enable_fasted_day, use_bf_for_calculations]
related: [weekly-review, food-diary, body-metrics, goals, comeback-mode, profile, progress-analytics]
runtime: []
---

# Nutrition goals

## Overview

A nutrition goal is your daily calorie target and its protein, carbs, fat and fiber split, plus an optional target weight, body fat, BMI or FFMI and a target date. Musclog calculates a starting target from your profile, or, in dynamic mode, moves it as your weight trend and logged food change. The goal drives the calorie bar on the diary and the summary card. Check-ins record your progress against the goal over time.

## Availability

- Platforms: Android, iOS and web, one code path (`NutritionGoalsBody` is shared by the modal and onboarding).
- No subscription or permission is needed.
- Dynamic mode needs enough weight and food history; the form lists the required fields ("Dynamic mode needs more information" in `nutritionGoals.dynamicRequiredFields`).
- The minimum calorie floor is on by default. "Disable minimum calorie floor" in Settings → Food and nutrition lets targets go below the default minimums (1200 / 1500 kcal, per its subtitle).
- Intuitive tracking mode (`intuitive_eating_mode`, Settings → Food and nutrition → Food diary) hides tracked amounts on the daily summary card and states no calorie goal.
- Fasting days (`enable_fasted_day`, Settings → Food and nutrition) count a day you mark as fasting as a real 0-calorie day in averages. See [food-diary](food-diary.md).

## Sub-features

- `current-goal-figures`: the current goal card works out target BMI and FFMI from the target weight and the height on record now, so a height change shows there.
- Retro styling: In both Retro themes the current calorie target uses the italic display face, and goal management uses retro typography for section headings.

- `manual`: you type the calories and macros.
- `daily`: the target is recalculated each day from current stats and the goal timeline ("Daily targets are auto-calculated each day…").
- `dynamic`: the target follows your weight trend and empirical TDEE (`useEmpiricalTDEE`, `utils/dynamicNutritionTarget.ts`).
- `weekly`: the weekly goal mode; weekly periods are approved in [weekly-review](weekly-review.md). Each approved period is a dated target in `nutrition_target_periods`, effective from the day after the approval, and the app reads the target for a given day from these periods.
- `check-ins`: nutrition check-ins listed under "Nutrition check-ins" in Goals management ("Check-ins are created when you set up a nutrition goal").
- `no-body-data`: without a profile, weight and height, "New goal" offers only manual entry and says why, and Daily mode says what is missing instead of a retry. A goal with no calories cannot be saved.
- `safety`: warnings for a target below the minimum, a cut while underweight, or an underweight target goal.
- `intuitive-tracking`: hides numbers on the summary card while you still log food.
- `calculation-sources`: "See sources" under the health disclaimer of the goals form opens a sheet (`CalculationSourcesSheet`) listing the research behind the energy, weight-change, macro, body-composition, one-rep max and daily burn estimates; each row opens the paper or page in the browser. The same link is under the onboarding results, the body charts on Progress and the circadian burn explanation, and Settings → Help & feedback has a "Sources" row. Citations and paper titles stay in English (`components/health/calculationSources.ts`); add a source there when a formula changes, and cite nothing the app does not use.

## User navigation

- Settings → Profile (or the goal card) → "Set nutrition & body goals" (new goal) or "Edit goal" (`nutritionGoals.editTitle`).
- Goals management (`GoalsManagementModal`) from the food screen, Home, Workouts and Weekly Review. Its tabs are "Nutrition & body" and "Fitness & exercise". The nutrition tab shows "Current goals", "Goals history" (with "Load more" while older goals remain), "New goal" and the check-in list.
- From the day summary card, the empty state button "Set goals" (`dailySummaryCard.setGoals`) opens the goal form.
- Goal form buttons: "Save goals" for a new goal, "Update goal" when editing; "Adjust goals manually" switches to manual fields.
- Leave with the Close button or the header back action.

- Settings → Food and nutrition → Use body fat for calculations (`use_bf_for_calculations`, off by default) makes the calorie and protein formulas use your latest body-fat reading. When it is off they ignore body fat.

## User journeys

1. Set a first goal. No goal → food screen summary card → "Set goals" → choose the goal mode (Manual, Daily or Weekly) → fill the fields or accept the calculated ones → "Save goals". The summary card shows the calorie target.
2. Edit a goal. Goals management → Nutrition & body → "Current goals" → Edit → change values → "Update goal". Earlier values stay in "Goals history".
3. Manual values. In the form choose "Adjust goals manually" → type calories or macros → "Save goals". Macros that do not add up to the calories show a warning.
4. Dynamic goal. Goal mode "Dynamic" → confirm the fields it lists → "Accept and continue". Missing fields show "Dynamic mode needs more information" and nothing is saved.
5. Safety warning. Enter a calorie target below the minimum → the form shows "This is below the minimum Musclog recommends for you…". Saving is still possible; the warning says to ask a doctor.
6. Minimum floor off. Settings → Food and nutrition → "Disable minimum calorie floor" → confirm → targets may go below 1200 / 1500 kcal.
7. Check-in. Goals management → Nutrition & body → a check-in row → "Edit check-in" changes its target weight or body fat. "Delete check-in" removes it.
8. Intuitive tracking. Settings → Food and nutrition → "Intuitive tracking mode" on → the summary card shows "0" and hidden macros instead of numbers.
9. Error. If a save fails, the form shows "Error saving goals" in a snackbar and keeps your input.

## Programmatic interaction

- Route: `/app/nutrition/food` (goal form and goals management open as modals from it). Seed data first on a fresh profile (see the test data notes in the verification skill).
- No `testID` attributes in these components. Locate by visible text: "Set nutrition & body goals", "Save goals", "Update goal", "Adjust goals manually", "Goals management", "Current goals", "Goals history", "Nutrition check-ins".
- Existing automation: `components/__tests__/NutritionGoalsBody.dom.test.tsx` renders the form; no end-to-end test drives it.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the nutrition goal form to reach the end. Check that the arrow disappears there.

- Saving a goal writes a `nutrition_goals` row with the calories, macros and mode. Updating a goal keeps the previous row for history.
- Check-ins appear as `nutrition_checkins` rows created when a goal is set.
- The summary card's calorie target equals the saved goal calories (or the calculated daily value in daily and dynamic modes).
- Disabling the minimum floor changes the warning text for a low target; the floor value itself is not stored.
- Intuitive tracking changes only the display; the diary rows are unchanged.
- Tests: `NutritionGoalService.test.ts`, `NutritionCheckinService.test.ts`, `NutritionGoalsBody.dom.test.tsx`, `nutritionCalculator.test.ts`, `nutritionSafety.test.ts`, `dynamicNutritionTarget.test.ts`, `historicalNutritionParams.test.ts`. The tests pin the formulas and writers, not the modal flow.

## Implementation references

- Form and modals: `components/NutritionGoalsBody.tsx`, `components/modals/NutritionGoalsModal.tsx`, `components/modals/GoalsManagementModal.tsx`, `components/modals/CheckinDetailsModal.tsx`. Target weight (30–300 kg / 67–661 lbs) and target body fat (5–60%) are clamped through `utils/bodyLimits.ts`.
- Writers: `database/services/NutritionGoalService.ts` (`updateGoal` is the one edit path), `NutritionTargetService.ts` (resolves the target on every consumer), `NutritionCheckinService.ts`.
- Calculation: `utils/nutritionCalculator.ts` (`getMinCalories`, the formula), `utils/nutritionSafety.ts` (`goalSafetyWarnings`), `utils/dynamicNutritionTarget.ts`.
- Empirical TDEE: `hooks/useEmpiricalTDEE.ts`, `utils/historicalNutritionParams.ts`. The formula plan Home, Progress and the goal sheets read is `hooks/useDefaultNutritionGoals.ts`, which reloads when the latest weight, height or body fat changes and reports `needsBodyData` while there is no weight and height.
- Fasted-day coverage: `database/nutritionDayCoverage.ts`.

## Gotchas

- Intended: fiber is a separate additive macro in goals; total calories are protein × 4 + carbs × 4 + fat × 9 + fiber × 2. Goal carbs are net carbs.
- Intended: goal edits go through `NutritionGoalService.updateGoal`, which closes or replaces periods and updates the goal in one batch. Do not write the goal row and periods separately.
- Intended: the empirical TDEE uses the 30 days ending today, or a past window with a visible note when recent data is too thin. It never spans a gap in food logs.
- Intended: with fasting days enabled, a fasted day counts as 0 kcal in averages; an unflagged empty day is skipped.
- Intended: weeks 1–2 of a comeback use the formula only (see [comeback-mode](comeback-mode.md)).
- Observed: the minimum floor values (1200 / 1500 kcal) appear in copy only; the code path is `getMinCalories(gender, bmr)`.
- Observed: the Weekly Review is where a weekly goal change is approved; this page does not show that flow.

## Verification status

- Source: inspected the goal form, goals management, the goal and check-in services and the calculator and safety utilities.
- Tests: service, calculator, safety and form tests exist; no test drives the modal flow end to end.
- Runtime: not exercised.
