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
  - components/modals/CreateMealModal.tsx
  - components/nutrition/mealPrep/
  - components/modals/AdjustBatchPortionSheet.tsx
  - components/modals/MealGroupDetailsModal.tsx
  - components/modals/ExternalMealPlanModal.tsx
  - components/modals/PlannedMealsModal.tsx
  - database/models/MealPrepRecord.ts
  - database/services/mealPrepDiaryGroups.ts
  - services/mealPrep.ts
  - services/mealPrepLedger.ts
  - services/mealPrepSuggestions.ts
  - services/mealPrepDraft.ts
  - services/mealPrepTypes.ts
  - services/mealPlanIngredientResolution.ts
  - services/mealPlanReplacement.ts
  - components/nutrition/mealPrep/ExternalMealPlanReview.tsx
  - components/nutrition/IngredientReviewList.tsx
  - components/modals/DraftIngredientDetailsModal.tsx
  - components/modals/EditFoodModal.tsx
  - tests/draft-ingredient-details.spec.ts
  - utils/ingredientDraft.ts
  - services/saveExternalMealPlan.ts
  - utils/mealPrepBudgetAllocation.ts
  - utils/mealPrepGroupId.ts
  - utils/shoppingListShare.ts
  - utils/mealPlanContract.ts
  - utils/mealPlanExchange.ts
  - utils/mealPlanSummary.ts
  - utils/mealPlanPublicResources.ts
  - public/schemas/meal-plan/
tests:
  - services/__tests__/mealPrep.integration.test.ts
  - services/__tests__/mealPrepSuggestions.integration.test.ts
  - services/__tests__/mealPrepDraft.test.ts
  - services/__tests__/mealPrepDraft.integration.test.ts
  - services/__tests__/mealPlanIngredientResolution.test.ts
  - services/__tests__/mealPlanReplacement.test.ts
  - services/__tests__/saveExternalMealPlan.integration.test.ts
  - utils/__tests__/mealPlanExchange.test.ts
  - utils/__tests__/mealPlanSummary.test.ts
  - database/services/__tests__/NutritionService.test.ts
  - components/modals/__tests__/MealPrepModal.dom.test.tsx
  - components/modals/__tests__/CreateMealModal.dom.test.tsx
  - components/modals/__tests__/ExternalMealPlanModal.dom.test.tsx
  - components/modals/__tests__/PlannedMealsModal.dom.test.tsx
  - components/modals/__tests__/AddFoodModalPlanner.dom.test.tsx
testIds: [meal-planning-entry, planned-meals-card, meal-prep-options, meal-prep-choose-recipe]
tables: [meal_prep_records, foods, meals, meal_foods, nutrition_logs]
related: [meals, food-diary, food-logging, food-database, nutrition-goals, sharing-and-transfer]
runtime: [web]
---

# Meal Prep

## Overview

Keep saved meals, cook plans, prepared batches, scheduled meals and actual diary entries distinct. Quantities reserved for the future are not food eaten.

## Availability

- Android, iOS and web use shared app UI. Creating a batch, cook plan, shopping list, reservation or budget does not require an AI provider or network connection.
- ChatGPT or Claude runs outside Musclog. A valid plan can be reviewed and saved without an in-app AI subscription or provider.
- The verification pass can use configured Open Food Facts and USDA connections. Offline or unresolved ingredients retain the provided nutrition and are identified in review.

## Sub-features

- `cooked-batch`: record a scaled saved meal, number of servings, and optional measured cooked weight (a **Cooked weight** stepper, always shown and prefilled from ingredient weight × multiplier; the weight is saved only once it is edited, like **Prepared weight** when creating a meal), then track or discard a partial portion.
- `cook-plan`: schedule a cook and generate a checklist across selected upcoming cook plans; confirm actual yield when the cook becomes a batch.
- `planned-meal`: reserve batch servings or place a meal on selected dates; move, replace, skip, or explicitly log from the plan.
- `meal-budgets`: allocate optional shares of date-specific daily nutrition goals without updating the goals or diary itself.
- `external-meal-plan`: open the assistant instructions, then review the plan from a link, file, or pasted JSON. The instructions, the checking wait and the review each open at their top.
- `suggest-meal`: rank available prepared portions and saved meals on device for one open slot. Optional ingredient preferences and the selected meal budget guide ranking without changing the saved targets.
- `draft-meal`: start an optional unsaved meal draft for one slot with a compatible AI provider. Review ingredient origins and amounts before deciding whether to save it.

## User navigation

- **Entry points**: On **Food** (`/app/nutrition/food`), when planning is not paused, **More options** (under the quick actions) lists a **Meal planning** option that opens the planner on **Plan** (it can also be assigned to a Food shortcut); a **Planned today** (or **Planned for this day**) compact card (`testID="planned-meals-card"`) sits directly under the daily summary only when the selected day has still-planned meals and opens the `PlannedMealsModal` sheet (**Planned meals**) with one row per meal (`testID="planned-meal-<id>"`), a **Log portion** button on rows for today or a past day (not on a fasted day, where the card is not shown, and not for a future day) and a **See plan** button that opens the planner. **Food → My meals** always shows the **Meal planning** row (`testID="meal-planning-entry"`), and each active meal's overflow menu also offers **Track a batch** and **Plan to cook**.
- **Planner modal (`MealPrepModal`)**: Opens as a single full-screen modal titled **Meal planning** with a four-item navigation bar—**Plan**, **Batches**, **Cooks**, and **Shopping**. Switching items resets scroll to the top. The header overflow menu (`testID="meal-prep-options"`) holds **Meal budgets** and **Pause meal planning** / **Resume meal planning**.
- **Tab footer CTAs & controls**:
  - **Plan**: **Add to plan** opens a menu with **Plan a meal**, **Suggest a meal**, and **Build with ChatGPT or Claude** (disabled while planning is paused).
  - **Batches**: **Track a batch**; active stock appears under **Active batches**, followed by **History** when finished batches exist.
  - **Cooks**: **Plan to cook**; a **Shopping list** link below upcoming cooks switches to the **Shopping** tab.
  - **Shopping**: **Add shopping item**. The **To get** heading has its own overflow button (`testID="shopping-list-menu"`, shown only while something is still to get) whose **Shopping list** sheet offers **Share shopping list**: it opens the system share sheet with the unchecked items as plain text (the title, then one `• Name (amount unit)` line each; items already ticked off are left out), so the list can go to a partner or friend by SMS, Telegram and the like. On web it needs the browser's share support.
- **Cards & forms**: Card actions (**Move or replace meal**, **Skip meal**, **Edit batch**, **Discard portion**, **Close batch**, **Edit cook plan**, **Cancel this cook**) live in each card's overflow menu; the primary action (**Log portion** or **Mark as cooked**) is a button on the card. Forms use a searchable meal picker modal (`testID="meal-prep-choose-recipe"`), steppers for meal multiplier, servings, portions, and budgets, and an optional **Cooked weight** stepper (prefilled from ingredient weight × multiplier, unit-aware, saved only once edited). Logging a portion (`PortionForm`) uses the shared `DiaryLogFields` order: amount, meal type, date (capped at today) and time.
- **Ingredients preview** appears after you choose a meal in **Plan to cook** and when you select **Mark as cooked** on a cook plan. Changing **Meal multiplier** updates the gram amounts. With **Plated style** on, long ingredient names wrap beside the right-aligned weights.
- **Diary & deep links**: **Log from a batch** in the Food add menu opens **Batches** for available unassigned prepared portions. For a linked diary meal, its details offer **Adjust logged portion** and **Unlink from meal prep**. A valid official Open in Musclog `/open` link carrying a `meal-plan` fragment opens the Food import review.

## User journeys

1. **Track a batch**: On **Batches**, tap **Track a batch** (or **Track a batch** from a meal's menu in **My meals**), pick a meal via the searchable meal picker, adjust multiplier and servings with steppers, and optionally edit **Cooked weight**. The batch appears immediately without adding calories. Tap **Log portion** on the card (or **Log from a batch** from Food), log a portion, then undo from the snackbar to restore it; use the card overflow menu to edit, discard a portion, or close the batch.
2. **Plan to cook & shop**: On **Cooks**, tap **Plan to cook**, select a saved meal and date, and save. Open **Shopping** (directly or via the **Shopping list** link on **Cooks**), filter cooks if multiple exist, check off items (edits and checkmarks on partial ingredient totals do not change totals for other selections), tap **Add shopping item** / edit an item, or open the **To get** menu and **Share shopping list**. Tap **Mark as cooked** on the cook card only after preparing the food to create a batch.
3. **Plan a meal & log**: On **Plan**, tap **Add to plan → Plan a meal**, choose a prepared batch or saved meal, date(s), meal slot, and servings, then save. Reserved stock remains physically present. From the **Planned today** card on **Food** (or on **Plan**), tap **Log portion** on a day up to today to log an actual quantity, or use the card menu to **Move or replace meal** or **Skip meal** (releasing its reservation without editing the diary).
4. **Budgets & pausing**: Open the header menu (`testID="meal-prep-options"`) for **Create new meal** (save a meal and return to the same tab, with the new meal ready to pick), **Meal budgets** (date-specific percentage steppers, an allocated-budget summary that updates without reloading on ratio edits and a split-across-main-meals action) or **Pause meal planning**, which hides the **Planned today** card, the **Meal planning** option in **More options** and its configured Food shortcut on Food without deleting plans or diary logs; resume via **Food → My meals → Meal planning**.
5. **Build with ChatGPT or Claude**: On **Plan**, tap **Add to plan → Build with ChatGPT or Claude** (or open an `/open` `meal-plan` link), bring back the plan, review ingredient sources and the starting date, then save. Cancel leaves meals and diary unchanged.
6. **Suggest a meal**: On **Plan**, tap **Add to plan → Suggest a meal**, pick an open date and meal slot, then swap or pin recommendations and review. Saving adds just that planned slot; if someone filled it while you were reviewing, the save leaves it alone. Drafting a new idea and closing the review adds nothing.

## Programmatic interaction

The app entry point is `/app/nutrition/food` (and **Food → My meals**). Stable test IDs in the planner and entry points include `meal-planning-entry` (My meals), `planned-meals-card`, `planned-meal-<id>`, `meal-prep-options`, `meal-prep-choose-recipe`, and per-card `plan-<id>`, `batch-<id>`, and `cook-<id>` (with `-menu` suffixes). External payloads use the trusted `/open` bridge with a `meal-plan` fragment; the published v1 JSON Schema defines recipe ingredients, their source and exact provider ID, and nonnegative per-100-g nutrition and positive scheduled serving amounts.

## Verification

- While an imported plan is checked against its food databases (up to 12 s), the screen shows a thinking Loggy (with Show Loggy off, nothing in his place), the plan's own name, **Checking ingredients against their food databases…** with a spinner, a strip of the plan's meals, planned meals and ingredients counts, and, when any ingredient carries a database id, a progress bar with "Foods checked  N of M" (finished lookups out of the unique foods, failures included; no bar when every ingredient is an AI estimate). Replacing the link or closing the screen cancels the check and a late answer never changes the screen. **Paste JSON** with a plan on the clipboard starts the check at once, with no paste sheet; a plan submitted from the sheet closes it as soon as the check starts. If the check fails, the sheet opens with the error and the pasted text.
- In the external plan preview, review meal slots grouped by date (each date's icon and day sit in a narrow left column beside its meals, stacked above them only on a cramped screen; `testID="external-plan-day-<day>"` is the row), per-serving nutrition, and ingredient quantities with their individual source labels. The schedule is read-only (one plated list in Plated, a plain card in flat themes) and each meal is a plated band card in Plated. The ingredient rows are the ones the AI meal reviews use. Tap a full-width ingredient row (`testID="external-plan-change-<recipeId>-<index>"`) to open **Ingredient details**. Change its portion, edit its name or per-100 g nutrients (including the calorie/macro mismatch warning), tap **Replace food** to search for a replacement (the amount stays), or remove it unless it is the last ingredient of a meal (a rose outline **Remove ingredient** button above **Apply changes**; it asks "Remove this ingredient?" first and only the confirmation removes it). **Apply changes** updates only the draft; Back discards unapplied changes. Unsupported picks are refused. Nothing is written until **Save meal plan**.

Start with four servings and a 1,600 g cooked yield. Log 300 g and verify 3.25 servings remain. Copy, move and undo the diary group and confirm neither a copy nor a failed restore consumes stock. Check that a cook plan, reservation or reviewed import never creates a nutrition log by itself, and that rejected imports leave local data unchanged. Exercise snapshots and the ledger after restart and after backup/restore. Manual prep remains usable offline; external review should distinguish fetched provider values from fallbacks and estimates.

On a short screen, open **Edit batch**. When the form overflows, tap the down arrow above **Save batch**. Check that the last field comes into view, the arrow disappears and the save button stays in place. Scroll up to bring the arrow back.

## Implementation references

- Planner & UI: `components/modals/MealPrepModal.tsx`, `components/modals/PlannedMealsModal.tsx`, `components/nutrition/mealPrep/` (`MealPlanningEntry.tsx`, `PlannedMealsCard.tsx`, `PrepNavigation.tsx`, `PlanTab.tsx`, `BatchesTab.tsx`, `CooksTab.tsx`, `ShoppingTab.tsx`, `MealPrepFields.tsx`, `MealPrepForms.tsx`, `MealPrepSuggestions.tsx`), `app/app/(tabs)/nutrition/food.tsx`, `components/modals/MyMealsModal.tsx`, and `services/mealPrep.ts`; the shared shopping text is built by `utils/shoppingListShare.ts`.
- Diary link: `database/services/mealPrepDiaryGroups.ts`, `components/modals/MealGroupDetailsModal.tsx`, and `components/modals/AdjustBatchPortionSheet.tsx`.
- Draft ingredients use the unified `FoodAmountInput` (including volume and density) and `EditFoodModal`; applied volume fields and micronutrients are carried into saved meal foods, without logging intake.
- External import: `components/modals/ExternalMealPlanModal.tsx`, `utils/mealPlanExchange.ts`, and `services/saveExternalMealPlan.ts`.
- Provider lookup: `services/mealPlanIngredientResolution.ts` (`onProgress` reports finished lookups); the wait screen is `components/nutrition/mealPrep/ExternalMealPlanChecking.tsx` over `utils/mealPlanSummary.ts`.
- Offline ranking and draft: `services/mealPrepSuggestions.ts` and `services/mealPrepDraft.ts`.

## Gotchas

- Intended: closing the ChatGPT or Claude plan review after a change, or an AI meal suggestion after changing it, asks "Discard your changes?".
- Intended: cooking and reserving are not logging, and clearing or pausing a plan doesn't remove previous nutrition logs.
- Intended: a linked copy is ordinary food: it does not reserve or consume another serving of the batch.
- Intended: on web, a snackbar shown while the planner or another modal is open (for example the Undo after logging a portion) is drawn inside the topmost modal, so the modal cannot cover it. The app-level snackbar only shows when no modal is on top.
- Intended: a nutrition provider ID does not guarantee a current match. A failed lookup never makes the supplied values verified.
- Intended: changing or pinning a suggestion during preview does not edit an existing plan. Nothing is saved until confirmation.
- Intended: whole-batch nutrition is a snapshot. Later changes to meals or macro goals do not resize a batch you already cooked.

## Verification status

- Source: Planner modal, entry points (`MealPlanningEntry`, `PlannedMealsCard`, `PlannedMealsModal`, `AddFoodModal`, `MyMealsModal`), tab/form components, diary-group guards, ledger, schema, and external import paths traced.
- Tests: Batch and reservation state, diary changes, parse and source resolution, offline ranking, atomic draft saves, planner and importer UI, and budget preview updates. Physical-device links are not covered by automated tests.
- Runtime: web (dev server), 2026-12-29, the external meal plan import only: on the demo profile in Russian at 360×640, a plan file with one Open Food Facts ingredient (the lookup held, then answered 404) was imported after scrolling to the import button. The instructions, checking wait, review and the instructions reached through "Use another plan" each opened at their top, as did the review from pasted JSON. Opening the ingredient details and picking a start date kept the review's position, and Back on the changed review asked before discarding. The plan was not saved. Not exercised: the rest of Meal Prep, links, Android, iOS.
