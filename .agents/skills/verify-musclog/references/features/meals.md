---
id: meals
title: Meals
summary: Saved meals you build from named sets of foods, logged to the diary in one tap, plus meal groups, save-for-later and AI-estimated meals.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [meal, saved meal, my meals, combine, save for later, meal group, ai meal]
gates: [isAiConfigured]
routes: [/app/nutrition/food]
sources:
  - components/cards/IngredientListModal.tsx
  - components/cards/MealItemCard.tsx
  - components/cards/CardStatRow.tsx
  - components/modals/IngredientAmountSheet.tsx
  - components/modals/SaveForLaterPortionModal.tsx
  - components/modals/TrackSavedForLaterFoodMealModal.tsx
  - components/ZoomableImageModal.tsx
  - components/modals/MyMealsModal.tsx
  - hooks/useMeals.ts
  - hooks/useMealCards.ts
  - components/modals/mealDetailsLoad.ts
  - hooks/useGenerateMealFromAi.ts
  - components/modals/GeneratedMealModal.tsx
  - services/generatedMealSaving.ts
  - utils/mealPhotoFiles.ts
  - hooks/useGalleryCaptureFlow.ts
  - components/nutrition/MealPhotoAttachments.tsx
  - components/modals/MealPhotoCaptureModal.tsx
  - components/modals/AINutritionTrackingContextModal.tsx
  - components/modals/CreateMealModal.tsx
  - components/nutrition/MealFavoriteToggle.tsx
  - components/nutrition/NamesYouUseRow.tsx
  - components/nutrition/NamesYouUseSheet.tsx
  - hooks/useFoodAliases.ts
  - hooks/useEditMealIngredients.ts
  - utils/mealIngredients.ts
  - components/nutrition/AddFoodSheetModals.tsx
  - components/modals/AddMealModal.tsx
  - components/modals/AddFoodItemToMealModal.tsx
  - components/nutrition/mealPicker/pickerSelection.ts
  - services/pickedFoodIngredient.ts
  - components/modals/MealGroupDetailsModal.tsx
  - components/nutrition/FoodLogSummaryCard.tsx
  - components/modals/CombineIntoMealModal.tsx
  - components/modals/SavedForLaterModal.tsx
  - components/modals/LogMealModal.tsx
  - components/modals/ScaleMealPortionModal.tsx
  - components/modals/MealReviewFoodList.tsx
  - database/services/MealService.ts
  - database/services/mealResolution.ts
  - database/services/SavedForLaterService.ts
  - database/services/FoodMealTrackingActionService.ts
  - services/trackedMealLogging.ts
  - services/nutrientFollowUp.ts
  - utils/trackedMealTotals.ts
  - database/models/SavedForLaterItem.ts
  - utils/mealImageFiles.ts
  - utils/mealImageFiles.web.ts
  - components/modals/MealReviewDishList.tsx
  - services/savedItemMatch.ts
  - components/nutrition/IngredientReviewList.tsx
  - components/nutrition/IngredientReviewCard.tsx
  - components/modals/DraftIngredientDetailsModal.tsx
  - components/modals/MealRowEditorModal.tsx
  - utils/trackedIngredientDraft.ts
  - utils/ingredientDraft.ts
tests:
  - components/modals/__tests__/MyMealsModal.archive.dom.test.tsx
  - database/services/__tests__/MealService.test.ts
  - database/services/__tests__/MealRecipes.integration.test.ts
  - database/services/__tests__/SavedForLaterService.test.ts
  - database/services/__tests__/FoodMealTrackingActionService.test.ts
  - components/modals/__tests__/CreateMealModal.dom.test.tsx
  - components/nutrition/__tests__/NamesYouUseSheet.dom.test.tsx
  - components/modals/__tests__/LogMealModal.dom.test.tsx
  - components/modals/__tests__/ScaleMealPortionModal.dom.test.tsx
  - utils/__tests__/trackedIngredientDraft.test.ts
  - components/modals/__tests__/MyMealsModal.generatePhotos.dom.test.tsx
  - components/modals/__tests__/GeneratedMealModal.dom.test.tsx
  - services/__tests__/generatedMealSaving.test.ts
  - services/__tests__/nutrientFollowUp.integration.test.ts
  - components/modals/__tests__/trackedDetailsEdit.dom.test.tsx
  - hooks/__tests__/useAddFoodSheet.test.ts
  - components/__tests__/addFoodSheetWiring.test.ts
  - database/models/__tests__/SavedForLaterItem.test.ts
  - utils/__tests__/mealImageFiles.test.ts
tables: [meals, meal_foods, meal_food_portions, meal_subrecipes, saved_for_later_groups, saved_for_later_items, nutrition_logs]
settings: [ai_meal_camera_flow]
related: [food-logging, food-database, food-diary, ai-coach, notes, nutrition-goals, meal-prep]
runtime: [web]
---

# Meals

## Overview

A meal is a named set of foods, with an amount, that you log to the diary as one item. You build it once (for example a breakfast you eat every week, or a meal with its own ingredients) and log it again in one tap. Meals also cover the food the diary groups together: a logged meal is a set of diary rows that share a group, and an AI meal estimate is saved the same way. Save-for-later holds part or all of a logged meal outside the diary until you decide to log it again. A recipe is simply a meal with ingredients and servings; the app calls it a meal everywhere.

## Availability

- Platforms: Android, iOS and web share the same modals. No platform sibling files exist for these modals.
- No permission or subscription is needed to create a meal.
- AI meal entries (`Generate meal with AI`, the AI estimate review, the AI meal camera) appear only while an AI provider is configured (`isAiConfigured`). Without AI, meals still work by hand.
- A meal may contain other meals (`meal_subrecipes`), so a saved meal can hold a meal.
- Saved and logged meals are in the local database only. Sharing a meal to another device is a separate feature (see [sharing-and-transfer](sharing-and-transfer.md)).

## Sub-features

- `meal-prep`: track cooked batches and planned cooks from saved meals; see [Meal Prep](meal-prep.md) for what differs from Saved for later.
- `saved-meals`: "My meals" lists active saved meals with All / High protein / Breakfast / Lunch / Archived filters and a search box; archived meals appear only under the Archived filter and can be archived or unarchived. Tags are derived from macros and meal type.
- Duplicated meals get a default name in the app language (unless supplied) and copy their favorite state, meal-owned portions and photo file (`utils/mealImageFiles.ts`).
- `create-meal`: a meal built from foods, with a name, an optional description and a total. Opened as "Create new meal" (`food.createMeal.title`) or "Create meal" (`addMeal.createMeal`). An "Add to favorites" switch (`MealFavoriteToggle`) is on the create and edit form (hidden for an archived meal) and on Quick track meal while "Save to My meals" is on; it is saved together with the meal.
- `meal-foods`: "Add food" in the meal builder lists the foods on the phone for multi-select. Every selected food is added, also one a later search no longer shows (it moves to a "Selected" group above the results). "Search online databases" under the results (the main action when nothing is found) opens the food search to choose one food: it is saved to your foods and selected, not added yet; a food with no nutrition values is refused. A scanned barcode of a food already on the phone selects that food; otherwise the online sources are asked, and one no source knows opens "Food not found" with "Search by name" (the same search) and "Create custom food" (barcode filled in; saving selects the new food and tracks nothing), without the AI camera. A lookup that fails (no connection) says so and offers "Try again" instead.
- `names-you-use`: the edit form of a saved meal (also an archived one; not quick track) has a "Names you use" row below the favorite switch. It opens a sheet that lists every name that points to the meal (an estimate that says one of these names uses this meal), each with a remove button, and an "Add a name" field (up to 10 names, 40 characters each). A name that already points to another meal or food asks "{name} already uses {item}. Replace?". An archived meal's names are shown marked "Not used while this meal is archived". The sheet is documented with the food version in [food-database](food-database.md).
- `log-meal`: logging a saved meal writes its foods to the diary, sharing one group id so the diary shows one card.
- `meal-group`: a logged meal in the diary. Its details sheet edits the whole group, can scale its total grams ("Adjust meal serving size" at the bottom there, or in the card's ⋮ menu) and can unpack it into separate foods. The screen is titled "Meal log details" and reads like a single food's log details: a summary card with the meal's name, date and time (of its earliest food), meal type and total portion (grams stay visible in intuitive eating mode, on the ingredient rows too), then the total calories, macro tiles and fiber (when present), shown as 0 and blurred in intuitive eating mode. **Adjust meal serving size** at the bottom opens the serving-size sheet (a meal prep batch has its own two buttons instead). Tapping an ingredient row opens that food's log details (the same screen a single food opens), and **Edit** there opens the amount editor; saving closes both and returns to the diary. Rows of a meal prep batch are not tappable. The serving-size sheet previews the scaled calories, macro tiles and fiber (when present) as the amount changes. Each ingredient row has a + that adds to just that food (Increase portion, see [food-diary](food-diary.md)); the details stay open and their totals update.
- `combine`: select several diary items and combine them into one meal ("Combine into meal").
- `save-for-later`: move a meal or a percentage of it out of the diary into "Saved for later", with an optional note. Track it again from the same sheet. Saving or re-tracking updates mirrored Health Connect / Apple Health nutrition records.
- `reuse-saved-meal`: a meal logged by voice, the coach or the meal camera reuses a saved meal by name (or your earlier pick for that name): it shows tagged "Your meal", takes the amount you said, else the last logged one, else one saved serving, and logs its own ingredients. Archived meals are never matched. The meal generator does not do this.
- `ai-meal`: an AI-generated meal (`Generate meals with AI`) and the AI estimate review (`LogMealModal`, shown with "From your food database", "Saved estimate" or "New food").
- `ai-meal-photos`: the "Generate meals with AI" sheet takes up to five photos of one meal (fewer where the AI provider allows fewer) while the AI can read photos (`isAiMealPhotoEnabled`). The "+" tile opens the camera (shutter or gallery; the system gallery picker alone on a device with no camera) and each picture is cropped. With photos, the text and tags describe that meal and the estimate is the AI meal camera's photo estimate; one meal is saved with the first photo as its picture. The draft stays until a meal is saved from it. Without photos the sheet works from the text alone. "Generate meals" stays disabled, with a line saying what is missing, until there is a photo or the description has at least 10 characters (`data/rules/nutrition.json` → `mealGeneration`); quick tags alone do not count. Before the estimate, byte-identical photos are sent only once; the draft strip and its photo limit still count each attachment.
- `ai-meal-review`: "Building your meal" shows each real step, then "Review your meal" shows the editable name, totals and foods ("Change"), with "Save meal", "Cancel" and "Regenerate". Nothing is saved before "Save meal". A failed or cancelled first estimate reopens the filled input sheet; a failed or cancelled regenerate keeps the previous result.

## User navigation

- Food tab (`/app/nutrition/food`): the meal add menu and the meal section menu. The add menu has "Create meal" and a group's options menu has "Save for later" (and "Get meal insights" when AI is configured). "Create new meal" and "Generate meal with AI" (AI only) are the entries of `AddMealModal`, which My meals' "New meal" button opens (in the header, and under the empty list). A meal in My meals has a "Meal options" menu: "Track", "Edit meal", "Share meal as text" (the text ends with a link that opens the meal in Musclog, see [sharing-and-transfer](sharing-and-transfer.md)), "Send to another phone", "Add to favorites" / "Remove from favorites" (not on archived meals), "Archive meal" (on active meals) / "Unarchive meal" (on archived meals, both with an Undo snackbar), and "Delete meal" (confirm: "Are you sure you want to delete this meal? This action cannot be undone."); the bookmark on the meal card does the same (left out on a card too narrow for it) (`MealService.toggleMealFavorite`).
- My meals (`MyMealsModal`, title "My meals") opens from the food screen (the My meals shortcut, or More options if My meals is displaced) and from Home. Its "Generate meals with AI" entry is shown while AI is configured. Its **Meal planning** card above Search opens the [Meal Prep hub](meal-prep.md); **New meal** stays in the header.
- Saved for later (`SavedForLaterModal`, title "Saved for later", subtitle "Meals you saved for later") opens from the food screen.
- A logged meal's details open from its diary card: "Unpack meal" and "Save for later" are in the group's options menu.
- Leave any sheet with its Close or Cancel button, or the header back action.

- Inside a meal: `IngredientListModal` lists a meal's ingredients from its card, `IngredientAmountSheet` sets an ingredient's amount while building a meal, `SaveForLaterPortionModal` sets the portion of a diary item saved for later, and `TrackSavedForLaterFoodMealModal` logs, copies or moves a saved-for-later item (using the shared `DiaryLogFields` order: split percentage when splitting, meal type, and date). Meal photos open in `ZoomableImageModal`, full screen with pinch zoom.

## User journeys

1. Build a meal. Food tab → add menu → "Create meal" → "Add food" → pick foods and amounts (or "Search online databases") → "Add {count} Selected Foods" → fill "Meal name" → "Save meal". The meal appears in My meals.
2. Log a saved meal. My meals → the meal's options menu → "Track" (described as "Log meal") → choose the meal type and date. The diary shows one group card for it.
3. Adjust a logged meal. Tap the meal group card → "Adjust meal serving size" → enter total grams → save. Each food scales in proportion.
4. Top up one food. Tap the meal group card → + on an ingredient → type an amount or pick a chip → "Add …". That ingredient and the meal's totals grow; the details stay open, so the next ingredient can be topped up too.
5. Unpack. Group options → "Unpack meal" → the foods become separate diary items; a snackbar offers Undo. Unpack is offered only for a group of two or more items.
6. Save for later. Group options → "Save for later" → choose the percentage, add an optional note → save. The meal leaves the diary and appears in "Saved for later". Empty state: "No saved meals yet", with a "Go to the food diary" button that closes the list and opens the diary.
7. Track a saved meal. Saved for later → "Track this meal" → the meal returns to the diary and a "Meal tracked successfully" snackbar shows.
8. Combine. Select diary items → "Combine into meal" → name it → confirm. Cancel leaves the items untouched.
9. AI estimate (AI configured). Type a meal or use the AI camera → review the foods in the estimate sheet → tap a food to open "Ingredient details" (Edit food info, serving size, "Replace ingredient", "Remove ingredient") → "Apply changes" → "Log food". Nothing is logged until you confirm.
10. Archive and unarchive a meal. In My meals, open "Meal options" on an active meal → "Archive meal" → "Meal archived" snackbar with Undo. The meal leaves the active list, searches, favourites, suggestions and nested-meal pickers, and appears under the "Archived" filter. Switch to "Archived" (empty state: "No archived meals" / "Archived meals will appear here") and choose "Unarchive meal" → "Meal unarchived" snackbar with Undo; it returns to active lists.
11. Empty state. My meals with no items shows "No meals yet", "Create your first meal to get started" and a "New meal" button. A search with no match shows "No meals found" and a `Create "{name}"` button that opens the new-meal form with the name filled in; a filter with no match only shows the message.
12. Error. A failed save shows "Failed to update meal portions" or a generic "Something went wrong" snackbar; the sheet stays open. A failed archive or unarchive shows "Failed to archive meal" or "Failed to unarchive meal".
13. Tap the bookmark on the card of an active meal in "My meals". Check the list stays where it is (no loading state, pages already scrolled in remain), `meals.is_favorite` changes without a new diary entry, then open "Track food" on Home and find it in Favorites. Removing the bookmark or archiving the meal hides the shortcut. See [food logging](food-logging.md) for logging and Undo.
14. AI generated meal. My meals → "New meal" → "Generate meal with AI" → describe or add photos → "Generate meals" → check the review (tap a food to edit, replace or remove it in "Ingredient details") → "Save meal". Closing a renamed or changed review asks "Discard your changes?".

## Programmatic interaction

- Route: `/app/nutrition/food`. On web, a fresh profile redirects to onboarding, so seed data first (see the test data notes in the verification skill).
- The only `testID`s are `ingredient-row-<localId>` on a `CreateMealModal` ingredient row, `ingredient-amount-input` in `IngredientAmountSheet`, and `names-you-use-row`, `names-you-use-input` and `names-you-use-add` in the Names you use section. Locate other controls by visible text: "My meals", "Create new meal", "Save meal", "Log meal", "Save for later", "Saved for later", "Unpack meal", "Combine into meal".
- Search box placeholder: "Search meals...".
- Existing automation: the layout audit reaches the modals through the modals fixture (`/app/test/modals`); no end-to-end test drives meal creation.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the meal builder and its food picker to reach the end. Check that the arrow disappears there.

- After saving a meal, `meals` has one new live row (`deleted_at` empty) and `meal_foods` has one row per food with its `amount`.
- Logging a meal adds `nutrition_logs` rows that share one `group_id`; the diary shows one card for them.
- Unpack clears `group_id` on those rows and keeps `logged_meal_name`.
- Save for later creates a `saved_for_later_groups` row and `saved_for_later_items` rows; the diary totals drop by the saved share.
- Archiving sets `is_archived` on `meals` (hiding the meal from active lists, searches, favourites, suggestions and nested-meal pickers until unarchived); deleting a meal is a soft delete (`deleted_at` set) and removes it from My meals.
- After reload, the meal list and the diary groups are unchanged.
- With AI not configured, the generate and AI camera entries are absent.
- Tests: `MealService.test.ts` (save, log, delete), `MealRecipes.integration.test.ts` (nested meals), `SavedForLaterService.test.ts`, `FoodMealTrackingActionService.test.ts`, the `CreateMealModal` and `LogMealModal` DOM tests (the names row is covered there and in `NamesYouUseSheet.dom.test.tsx`), and `ScaleMealPortionModal.dom.test.tsx` (the scaled preview and confirmation). No automated test drives the saved-for-later or unpack UI.

## Implementation references

- Screens and modals: `components/modals/MyMealsModal.tsx`, `CreateMealModal.tsx`, `MealGroupDetailsModal.tsx`, `CombineIntoMealModal.tsx`, `SavedForLaterModal.tsx`, `LogMealModal.tsx`, and `components/nutrition/MealFavoriteToggle.tsx`.
- Data: `database/services/MealService.ts`, `mealResolution.ts` (meal graph resolution), `SavedForLaterService.ts`, `FoodMealTrackingActionService.ts`.
- Logging of AI meals: `services/trackedMealLogging.ts`, totals in `utils/trackedMealTotals.ts`.
- Group writers: `NutritionService.groupNutritionLogs` and `ungroupNutritionLogs`.

## Gotchas

- Intended: in intuitive eating mode Saved for later and its "Track this meal" sheet show no calories or macros.
- Intended: there is no meal-level row. A meal is the set of diary rows that share `group_id`; its portion is the sum of its members.
- Intended: the review of an AI meal shows no vitamins, minerals, sugar, sodium or saturated fat. They are asked for in the background after the meal is logged or saved (`services/nutrientFollowUp.ts`) and appear on the food and its diary entry a few seconds later, or stay absent when the request fails. With on-device AI nothing is asked: a row that took its numbers from the food table inside the app already has its vitamins and minerals in "Ingredient details", and gaps on stored foods are filled from that table after logging (see [food-logging](food-logging.md)).
- Intended: a single food is never a group. An AI estimate with one food is logged as that food.
- Intended: `MealService.getMealSuggestions` counts usage by `logged_meal_name`, not by distinct `group_id`, so repeat loggings are counted correctly.
- Intended: the review sheet's totals and the diary's totals are computed from the same list (`trackedMealTotals`), so they match.
- Intended: closing the edit form of a saved meal (`CreateMealModal`) after a change opens "Discard your changes?" ("Keep editing" / "Discard"); saving never asks. Creating a meal and Quick Track meal keep separate drafts: closing is silent and fresh forms offer "Resume draft" or "Discard". A meal draft expires after seven days and Quick Track after 24 hours. One opened with a name or foods already filled in keeps no draft, leaves the unfinished one as it was, and asks before closing after a change. The "Generate meals with AI" sheet keeps its photos, text and tags for 24 hours and offers the same choices. The ingredient list is compared by content from the state it loaded in, so removing a food and adding it back is no change.
- Observed: in `CreateMealModal` the ingredient list has no seed to compare against, so any ingredient edit, even add-then-remove, counts as a change, while pre-filled ingredients alone do not.
- Intended: the Saved for later list and the Quick track meal form open from the Add food sheet through `AddFoodSheetModals` (`hooks/useAddFoodSheet.ts`) on Home and the Food diary; the "Track from saved for later" row is hidden while nothing is saved.
- Intended: "Track this meal" restores a saved meal by its saved name; the name is the person's own text and is not translated.
- Intended: the "My meals" shortcut can be replaced in Food shortcuts. More options then offers "My meals".

## Verification status

- Source: inspected modals, services and the food screen menu.
- Tests: service and DOM tests exist for create, log, meals, save-for-later and the AI review; no test covers unpack or the meal-group serving-size edit end to end.
- Runtime: exercised 2026-12-14 on web (app-only export with demo data). In Chromium, bookmarked three active meals in My meals and confirmed only those three rows in `meals` had `is_favorite` set.
