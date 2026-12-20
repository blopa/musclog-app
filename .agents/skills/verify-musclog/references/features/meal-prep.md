---
id: meal-prep
title: Meal Prep
summary: Track servings from cooked batches, plan cooks and groceries, reserve meals, and review external meal plans without logging them as eaten.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [meal prep, batch, cook plan, grocery list, meal budget, meal plan, chatgpt, claude]
routes: [/app/nutrition/food, /open]
sources:
  - components/modals/MealPrepModal.tsx
  - components/nutrition/mealPrep/
  - components/modals/AdjustBatchPortionSheet.tsx
  - components/modals/MealGroupDetailsModal.tsx
  - components/modals/ExternalMealPlanModal.tsx
  - database/models/MealPrepRecord.ts
  - database/services/mealPrepDiaryGroups.ts
  - services/mealPrep.ts
  - services/mealPrepLedger.ts
  - services/mealPrepSuggestions.ts
  - services/mealPrepDraft.ts
  - services/mealPrepTypes.ts
  - services/mealPlanIngredientResolution.ts
  - services/saveExternalMealPlan.ts
  - utils/mealPrepGroupId.ts
  - utils/mealPlanContract.ts
  - utils/mealPlanExchange.ts
  - utils/mealPlanPublicResources.ts
  - public/schemas/meal-plan/
tests:
  - services/__tests__/mealPrep.integration.test.ts
  - services/__tests__/mealPrepSuggestions.integration.test.ts
  - services/__tests__/mealPrepDraft.test.ts
  - services/__tests__/mealPrepDraft.integration.test.ts
  - services/__tests__/mealPlanIngredientResolution.test.ts
  - services/__tests__/saveExternalMealPlan.integration.test.ts
  - utils/__tests__/mealPlanExchange.test.ts
  - database/services/__tests__/NutritionService.test.ts
  - components/modals/__tests__/MealPrepModal.dom.test.tsx
  - components/modals/__tests__/ExternalMealPlanModal.dom.test.tsx
tables: [meal_prep_records, foods, meals, meal_foods, nutrition_logs]
related: [meals, food-diary, food-logging, food-database, nutrition-goals, sharing-and-transfer]
runtime: []
---

# Meal Prep

## Overview

Keep saved recipes, cook plans, prepared batches, scheduled meals and actual diary entries distinct. Quantities reserved for the future are not food eaten.

## Availability

- Android, iOS and web use shared app UI. Creating a batch, cook plan, shopping list, reservation or budget does not require an AI provider or network connection.
- ChatGPT or Claude runs outside Musclog. A valid plan can be reviewed and saved without an in-app AI subscription or provider.
- The verification pass can use configured Open Food Facts and USDA connections. Offline or unresolved ingredients retain the provided nutrition and are identified in review.

## Sub-features

- `cooked-batch`: record a scaled saved recipe, number of servings and optional measured cooked weight, then track or discard a partial portion.
- `cook-plan`: schedule a cook and generate a checklist across selected upcoming cook plans; confirm actual yield when the cook becomes a batch.
- `planned-meal`: reserve batch servings or place a recipe on selected dates; move, replace, skip, or explicitly log from the plan.
- `meal-budgets`: allocate optional shares of date-specific daily nutrition goals without updating the goals or diary itself.
- `external-meal-plan`: open the assistant instructions, then review the plan from a link, file, or pasted JSON.
- `suggest-meal`: rank available prepared portions and saved recipes on device for one open slot. Optional ingredient preferences and the selected meal budget guide ranking without changing the saved targets.
- `draft-meal`: start an optional unsaved recipe draft for one slot with a compatible AI provider. Review ingredient origins and amounts before deciding whether to save it.

## User navigation

Open **Food → My meals → Meal planning**. Choose **Cooked batches**, **Cook plans**, **Shopping list**, or **Planned meals**. Each opens a separate screen; only Cooked batches has Active batches and History filters. Cook plans also links directly to the shopping list; Back returns to Cook plans and each screen starts at the top. **Log from a batch** in the Food add menu is for active prepared portions. For a linked diary meal, its details offer **Adjust logged portion** and **Unlink from meal prep**. A valid official Open in Musclog link carrying a meal plan opens the Food import review.

## User journeys

1. **Track a batch** from a saved recipe; enter servings and optional cooked grams. The batch is visible immediately without adding calories. Log a portion, then undo to restore it.
2. **Plan to cook**, select a saved recipe and date, and open **Shopping list**. Select the relevant cooks and check or edit items. Confirm **Mark as cooked** only after preparing the food.
3. **Plan a meal**, choose a recipe or a batch, and pick a date and meal slot. Reserved stock is still physically present. Skip the meal to release its reservation, or log an actual quantity.
4. **Build with ChatGPT or Claude**, bring back the plan, review ingredient sources and the starting date, then save. Cancel leaves recipes and diary unchanged.
5. From planned meals, choose **Suggest a meal**, pick an open date and meal slot, then swap or review a recommendation. Saving adds just that planned slot; if someone filled it while you were reviewing, the save leaves it alone. Drafting a new idea and closing the review adds nothing.

## Programmatic interaction

The app entry point is the standard Food route. External payloads use the trusted `/open` bridge with a `meal-plan` fragment. The published v1 JSON Schema defines recipe ingredients, their source and exact provider ID, and nonnegative per-100-g nutrition and positive scheduled serving amounts.

## Verification

Start with four servings and a 1,600 g cooked yield. Log 300 g and verify 3.25 servings remain. Copy, move and undo the diary group and confirm neither a copy nor a failed restore consumes stock. Check that a cook plan, reservation or reviewed import never creates a nutrition log by itself, and that rejected imports leave local data unchanged. Exercise snapshots and the ledger after restart and after backup/restore. Manual prep remains usable offline; external review should distinguish fetched provider values from fallbacks and estimates.

## Implementation references

- Planner: `components/modals/MealPrepModal.tsx` and `services/mealPrep.ts`.
- Diary link: `database/services/mealPrepDiaryGroups.ts` and `components/modals/MealGroupDetailsModal.tsx`.
- External import: `components/modals/ExternalMealPlanModal.tsx`, `utils/mealPlanExchange.ts`, and `services/saveExternalMealPlan.ts`.
- Provider lookup: `services/mealPlanIngredientResolution.ts`.
- Offline ranking and draft: `services/mealPrepSuggestions.ts` and `services/mealPrepDraft.ts`.

## Gotchas

- Intended: cooking and reserving are not logging, and clearing a plan doesn't remove previous nutrition logs.
- Intended: a linked copy is ordinary food: it does not reserve or consume another serving of the batch.
- Intended: a nutrition provider ID does not guarantee a current match. A failed lookup never makes the supplied values verified.
- Intended: changing or pinning a suggestion during preview does not edit an existing plan. Nothing is saved until confirmation.
- Intended: whole-batch nutrition is a snapshot. Later changes to recipes or macro goals do not resize a batch you already cooked.

## Verification status

- Source: Shared planner, diary-group guards, ledger, schema and external import paths traced.
- Tests: Batch and reservation state, diary changes, parse and source resolution, offline ranking, atomic draft saves, and planner and importer UI. Physical-device links are not covered by automated tests.
- Runtime: not exercised.
