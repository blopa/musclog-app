---
id: food-logging
title: Food logging
summary: Every way to put a food or meal into the diary, from search, barcode, AI photo, a custom food or a ChatGPT/Claude hand-off.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [track food, add food, log meal, search food, barcode, ai photo, chatgpt food]
gates: [isAiConfigured, hasCamera]
sources:
  - components/modals/RecentNutritionHistoryModal.tsx
  - hooks/useRecentFoodHistory.ts
  - components/cards/FoodInfoCard.tsx
  - components/cards/FoodNutritionSectionCard.tsx
  - components/cards/AdditionalNutritionCard.tsx
  - components/modals/FoodNotFoundModal.tsx
  - components/aiOnboarding/PasteJsonSheet.tsx
  - components/modals/AddFoodModal.tsx
  - components/modals/FoodSearchModal.tsx
  - components/modals/foodSearchRows.ts
  - hooks/useFavoriteFoods.ts
  - components/modals/BarcodeTextSearchSheet.tsx
  - components/BarcodeInput.tsx
  - components/nutrition/FoodQuickActions.tsx
  - components/nutrition/foodQuickActionOptions.ts
  - components/settings/FoodQuickActionsPicker.tsx
  - components/modals/CreateCustomFoodModal.tsx
  - hooks/useAddFoodSheet.ts
  - components/nutrition/AddFoodSheetModals.tsx
  - components/nutrition/FavoriteMealShortcuts.tsx
  - utils/mealPortion.ts
  - utils/defaultMealType.ts
  - utils/mealTypeForHour.ts
  - services/recentMealTypeWatcher.ts
  - hooks/boot/useRecentMealTypeWatch.ts
  - components/modals/ScannedFoodDetailsModal.tsx
  - components/modals/FoodMealTrackingDetailsModal.tsx
  - utils/productIdentity.ts
  - components/nutrition/DiaryLogFields.tsx
  - components/nutrition/FoodAmountInput.tsx
  - components/nutrition/FoodDensityRow.tsx
  - components/nutrition/UnitChipRow.tsx
  - utils/foodQuickSizes.ts
  - components/modals/mealDetailsLoad.ts
  - components/modals/FoodMealDetailsModal.tsx
  - components/nutrition/FoodLogSummaryCard.tsx
  - components/nutrition/FoodLogDateTime.tsx
  - components/nutrition/PlatedFoodLogSummary.tsx
  - components/modals/LogMealModal.tsx
  - components/modals/MealReviewBody.tsx
  - hooks/useMealReview.ts
  - components/nutrition/IngredientReviewList.tsx
  - components/modals/DraftIngredientDetailsModal.tsx
  - components/modals/EditFoodModal.tsx
  - tests/draft-ingredient-details.spec.ts
  - utils/ingredientDraft.ts
  - components/modals/RetrospectiveNutritionModal.tsx
  - services/trackedMealLogging.ts
  - database/services/FoodAliasService.ts
  - database/services/NutritionService.ts
  - hooks/useMealUi.ts
  - utils/coachMealEstimate.ts
  - utils/aiMicros.ts
  - services/nutrientFollowUp.ts
  - database/services/EstimatedNutrientsService.ts
  - utils/coachNutrients.ts
  - utils/nutrientEstimate.ts
  - utils/coachMealFoods.ts
  - utils/foodTable/*.ts
  - data/cnfFoodTable.json
  - data/cnfFoodNames*.json
  - scripts/generate-cnf-food-names.js
  - scripts/lib/cnfFoodNames.js
  - scripts/cnf-food-name-overrides.json
  - utils/foodTable/composeFoodName.js
  - components/FoodSourceCredit.tsx
  - components/modals/MealReviewDishList.tsx
  - components/modals/MealReviewFoodList.tsx
  - components/modals/MealRowEditorModal.tsx
  - hooks/useMealReviewFoods.ts
  - hooks/useStoredFoods.ts
  - utils/mealReviewDishes.ts
  - services/savedItemMatch.ts
  - utils/coachMealItems.ts
  - utils/mealItems.ts
  - utils/mealItemPrompts.ts
  - database/models/FoodAlias.ts
  - components/nutrition/IngredientReviewCard.tsx
  - components/modals/GeneratedMealModal.tsx
  - utils/trackedIngredientDraft.ts
tests:
  - components/nutrition/__tests__/FavoriteMealShortcuts.dom.test.tsx
  - utils/__tests__/mealPortion.test.ts
  - database/services/__tests__/FoodAliasService.integration.test.ts
  - utils/__tests__/trackedIngredientDraft.test.ts
  - database/services/__tests__/NutritionService.test.ts
  - components/modals/__tests__/FoodSearchModalPickMode.dom.test.tsx
  - components/modals/__tests__/FoodSearchModalCreate.dom.test.tsx
  - components/modals/__tests__/CreateCustomFoodModal.dom.test.tsx
  - hooks/__tests__/useAddFoodSheet.test.ts
  - components/__tests__/addFoodSheetWiring.test.ts
  - components/modals/__tests__/foodSearchRows.test.ts
  - hooks/__tests__/useFavoriteFoods.test.ts
  - components/modals/__tests__/FoodMealTrackingDetailsModal.dom.test.tsx
  - components/modals/__tests__/ScannedFoodDetailsModal.dom.test.tsx
  - components/modals/__tests__/trackedDetailsEdit.dom.test.tsx
  - components/modals/__tests__/LogMealModal.dom.test.tsx
  - components/modals/__tests__/DraftIngredientDetailsModal.dom.test.tsx
  - components/nutrition/__tests__/DiaryLogFields.dom.test.tsx
  - components/nutrition/__tests__/FoodAmountInput.dom.test.tsx
  - components/nutrition/__tests__/foodQuickActions.test.ts
  - components/nutrition/__tests__/FoodQuickActions.dom.test.tsx
  - constants/__tests__/foodQuickActionsSettings.test.ts
  - components/settings/__tests__/FoodQuickActionsPicker.dom.test.tsx
  - hooks/__tests__/useMealUi.test.ts
  - components/modals/__tests__/mealDefaults.dom.test.tsx
  - components/modals/__tests__/AddFoodModalQuickTrack.dom.test.tsx
  - components/modals/__tests__/AddFoodModalMeals.dom.test.tsx
  - utils/__tests__/coachMealEstimateRegressions.test.ts
  - utils/__tests__/coachAIFoodTable.test.ts
  - utils/foodTable/__tests__/cnfFoodTable.test.ts
  - utils/foodTable/__tests__/foodTableMatch.test.ts
  - scripts/__tests__/cnfFoodNames.test.ts
  - utils/foodTable/__tests__/cnfFoodNames.test.ts
  - services/__tests__/foodTableDiary.integration.test.ts
  - services/__tests__/foodTableGaps.integration.test.ts
  - utils/__tests__/mealItems.test.ts
  - utils/__tests__/coachMealItems.test.ts
  - services/__tests__/savedItemMatch.integration.test.ts
  - utils/__tests__/mealReviewDishes.test.ts
settings: [food_search_source, ai_meal_camera_flow, always_allow_food_editing, food_quick_actions]
tables: [nutrition_logs, foods, food_aliases, meals]
related: [external-food-log, food-diary, food-database, smart-camera, meals, ai-coach, ai-providers, voice-commands, sharing-and-transfer, meal-prep]
runtime: [web]
---

# Food logging

## Overview

The set of entry points that write a food into the diary. The person taps "Add food" on a meal, chooses how the food is identified (typed search, barcode, photo, a food they made, a saved meal, or a ChatGPT/Claude hand-off), reviews the numbers, and saves. Each path ends in a diary entry with a date, a time and a meal type. The food records themselves (search sources, portions, the food database) belong to [food-database](food-database.md); the camera belongs to [smart-camera](smart-camera.md).

## Availability

- Platforms: Android, iOS and web. Barcode and AI photo need a camera (hardware check `useHasCamera`); on web the browser asks for permission when the page opens the camera.
- "AI camera" in the add-food sheet is shown only when the food screen supplies its handler, which it does only on a device with a camera and when the active AI provider can read photos (`isAiMealPhotoEnabled`). With Apple's on-device model the option is hidden even though AI is configured.
- "Scan barcode" is shown only when the owning screen supplies its handler; the food screen supplies it only when a camera exists.
- "Track with ChatGPT or Claude" needs no in-app AI provider; it appears whenever the sheet is given its handler.
- "Quick track meal", "Track meal", "Create custom food" and "Track from saved for later" need no AI and no camera. "Quick track meal", "Track with ChatGPT or Claude" and "Track from saved for later" are supplied by `useAddFoodSheet` on both the Food diary and Home, so the two sheets share these rows; "Track from saved for later" shows only while saved-for-later items exist and is re-read each time the sheet opens.
- Food search sources follow the independent Open Food Facts, USDA, Canadian Nutrient File and Musclog switches stored in `food_search_source`; local foods remain available.

## Sub-features

- `batch-portion`: log what you ate from a prepared batch; the grouped entry tracks stock through [Meal Prep](meal-prep.md).
- `search-food`: typed search over local and online foods, with "Common foods" and "Recent history" when the query is empty (placeholders while loading). The common foods are the five most logged for the chosen meal type (all meals when that type has none), over the 90 days ending at the newest matching log (`frequentFoods.lookbackDays` in `data/rules/nutrition.json`), so a break does not empty the list.
- `scan-barcode`: camera barcode scan; a text barcode search sheet is the fallback for a code typed by hand.
- `ai-photo`: meal photo or label scan through the AI camera (see [smart-camera](smart-camera.md)). With All-in-one camera on, an unnamed opening starts in Auto.
- `create-custom-food`: a food the person defines (name, portion, macros); saved as a food for later use.
- `favorite-meals` shows active bookmarked meals, sorted by name, between the meal chips and the tracking methods. The row is hidden when empty. It scrolls sideways with part of the next card showing; "See all" stacks the cards and "Show less" restores the row. At large text the cards are always stacked. The Favorites tab in food search still lists individual foods.
- `quick-track-meal`: builds one meal from ingredients and logs it now (using the shared `DiaryLogFields` order: amount, meal type, date and time, with the chosen time persisted in the draft); optionally saves it to My Meals.
- `track-from-saved`: logs a meal saved earlier under "Saved for later".
- `external-ai-log`: a ChatGPT or Claude hand-off for one meal or a whole day, reviewed before anything is saved (see [external-food-log](external-food-log.md)).
- `ai-meal-estimate`: a coach-chat or camera estimate, reviewed in `LogMealModal` before logging.
- `quick-actions`: three configurable buttons in `FoodQuickActions` (default Scan barcode, Search food, My meals). Settings → Appearance and home → Food diary → Food shortcuts assigns any method or My meals; choosing an assigned method swaps slots. Each option has a description. Only available shortcuts appear. What's New 2.22.2 ends with a noninteractive default preview. Food's More options hides the visible shortcuts; other Add food entry points promote available configured shortcuts in order, then list the rest. My meals and Track meal remain distinct.
- `details-edit`: editing an entry after it is logged, in `FoodMealTrackingDetailsModal` and `FoodMealDetailsModal`, which a single food in the diary or on Home and an ingredient row of a grouped meal both open first. The logged entry shows its date and time with a clock directly under the name. Details show everything. Plated mode adds a short side rule; unplated mode uses a muted subtitle with no enclosing panel. The Edit button opens the full `EditFoodModal` in draft mode (including brand, barcode, description, photo, favorite, net/total carbs and micronutrients); the same editor is used from `ScannedFoodDetailsModal`. Diary logging controls share `DiaryLogFields` (amount, meal type, date, time) and the unified `FoodAmountInput` (grams/oz, servings, quick portions, ½×–2× meal multipliers, and volume with density for local, scanned, external and draft foods). The unit chips scroll sideways in one row, with a fade when more choices are offscreen. Copying or moving food from the diary also lets the person pick the time it lands at (one time for every entry copied or moved).

## User navigation

A home screen widget also reaches this: the Log Food widget opens the food diary on today with the "What did you eat?" sheet open (`com.werules.logger://?action=open-add-food`). See [widgets](widgets.md).

- From the Food diary, tap "Add food to <meal>" (the chip row in compact mode, or a meal section). This opens `AddFoodModal` with no meal chips, because the meal was already chosen and every method below uses it (`lockMealType`, set by `food.tsx` only when the add started from a meal). The title names the meal instead ("What did you eat for breakfast?", "…for lunch?", "…for dinner?", "What did you have as a snack?", from `food.addFoodModal.titleForMeal.*`); "Other" has no such sentence, so it keeps "What did you eat?" with the subtitle "Add food to Other".
- Opened from the Food screen's "More options", the sheet is titled "More tracking methods"; other unlocked entry points keep "What did you eat?" with the subtitle "Choose a method to track your meal" and, under "Meal", a row of chips (Breakfast, Lunch, Dinner, Snacks, Other; in one sideways-scrolling row) preselected from the meal the add started from, otherwise from the default meal (below), never from a chip picked without saving anything (the one exception is the sheet coming back after a method was closed unfinished, below); every method below uses the chosen meal.
- Options in that sheet, in order: "Search for food" (Search food databases and your own foods), "Scan barcode" (Quickly add packaged foods), "AI camera" (Instant recognition & macro estimation), "Track with ChatGPT or Claude" (Describe or photograph your food in your own AI app), "Create custom food", "Track meal", "Quick track meal", "Log from a batch", "Meal planning", "Track from saved for later", and "My meals", omitting the methods without a handler. The full sheet promotes its available configured shortcuts into the same button grid as the diary, with no duplicates in the "Other methods" list; More options omits the already visible direct shortcuts entirely and retains the list layout.
- Back from a method: closing "Search for food", "Track meal", "Create custom food", "Quick track meal", "Track from saved for later", "Track with ChatGPT or Claude" or a favorite meal's amount editor without saving makes the sheet return after a short pause, on the same meal chip (and still without chips when the add started from a meal, or filtered when it started from More options). Logging a food, saving a custom food or logging a meal ends the flow and leaves the sheet closed. "Scan barcode" and "AI camera" do not return to the sheet yet, and neither does a barcode scan started from inside the search screen.
- Search screen: `FoodSearchModal` with the tabs "All results", "Open Food Facts", "USDA", "Meals", "Favorites" (ids in `foodSearch.filters`). The "Favorites" tab lists favorited individual foods (and filters to matching favorites when a search query is typed). Picking a row opens the amount step; "Add to <meal> · <day>" saves (reusing an existing local food when an Open Food Facts, USDA, Musclog, or CNF product already matches by barcode or external ID, and allowing foods to be favorited or un-favorited from the header button). A search with no result offers `Create "{name}"`, which opens "Create custom food" with the name filled in; the header's "Create food" does the same with whatever is typed.
- The meal sheet's "Other" button is the entry for meals outside the four main types.
- Home's "Track food" action opens the same full sheet; its My meals method opens the existing Home My Meals modal on the selected meal. The camera and other entry points highlight only the methods they already support.
- Food shortcuts open their respective method directly. Logging methods use the selected diary date and default meal. Closing a method opened directly returns to Food.
- Meal: an add started on a meal goes to that meal. One started without a meal (search, Home, camera, quick track, voice) takes the default meal: the meal of the newest diary entry saved in the last 20 minutes (`mealTypeInference.recentLogWindowMinutes` in `data/rules/nutrition.json`; the save time, not the eaten time, on any day of the diary), otherwise the time of day (breakfast 05–11, lunch 11–15, dinner 15–22, snack otherwise). Health Connect and HealthKit imports do not count, and one save that covers several meals (a copied day) gives no hint. A meal the person names, or one an assistant or the coach model returns, wins over the default. A food's detail screen shows the "Meal type" chips above the date and time, in the scrolling body, and its pinned button reads "Add to <meal> · <day>" ("Update food" when editing).
- Coach: asking the coach to log a meal (see [ai-coach](ai-coach.md)) writes through the same entry logic.
- Leave: close the sheet or back; nothing is saved until the final button.

- Search and scan fallbacks: `RecentNutritionHistoryModal` lists recently logged foods inside food search (50 at a time; "Load more" appends), and `FoodNotFoundModal` opens when a barcode gives no food: it shows the code read and offers "Search by name", "Create custom", in the smart camera "Read the label" (AI set up), and "Try again" after a failed lookup. `PasteJsonSheet` is the paste step of the ChatGPT/Claude hand-off in `ExternalFoodLogModal`. Advanced settings → Always allow food editing (`always_allow_food_editing`) lets you edit a scanned product or a logged food entry, but not a whole meal.

## User journeys

1. Search and track. Diary → Add food to Lunch → Search for food → type "chicken" → pick a row → set grams → "Add to Lunch · Today". Expected: the entry appears under Lunch with the amount.
2. Barcode. Add food → Scan barcode → align the code in the frame. A match opens the product details; "Add to <meal> · <day>" logs it. A code with no match is handled by the not-found sheet (see [food-database](food-database.md)).
3. Custom food. Add food → Create custom food, or search a name that finds nothing and tap `Create "{name}"` → fill name and macros → save; the new food is then searchable. Closing the form keeps a draft of what was typed. The next fresh form offers "Resume draft" or "Discard" for up to seven days. With a carried name there is no draft: closing a changed form asks.
4. Quick track meal. Add food → Quick track meal → "Add ingredient" for each item → name it (required only when "Save to my meals" is on) → "Track meal". Expected: the ingredients appear as separate diary rows in the chosen meal (quick track writes loose rows, not a group).
5. Track from saved. Add food → Track from saved for later → pick a saved meal and track it (the screen's own confirm button). Expected: entries appear in the diary and the saved item is removed from "Saved for later" (the group and its items are soft-deleted in the same batch).
6. ChatGPT or Claude hand-off. Add food → Track with ChatGPT or Claude; the steps and expected results are in [external-food-log](external-food-log.md).
7. Edit a logged entry. Tap a card → details sheet → change amount, meal type, date or time → save. The diary updates in place.
8. Error. A failed save shows a snackbar ("Failed to track food. Please try again.") and keeps the sheet open with the draft.
9. Bookmark a meal in [My meals](meals.md). On a past date, tap "Add food to Dinner" and use "Add" on that favorite. Check the displayed portion appears under Dinner on the selected date. Repeat and tap "Undo". Only the new ingredient rows should disappear. Tap the card itself to open the amount editor without logging. In intuitive eating mode check that no energy amount appears on the card.
10. Back to the sheet. Diary → Add food to Lunch → Create custom food → close the form without saving (confirm the discard if asked). Expected: the "What did you eat for lunch?" sheet reappears after a moment. Repeat from Home with the chip set to Dinner and "Search for food": the sheet returns with Dinner still selected. Save a custom food instead and the sheet stays closed.

11. Reuse something saved. With a cloud AI and at least one saved meal or food of your own, log by voice, the coach's "Track meal" or the meal camera something that includes a saved meal ("a coffee and my oatmeal and berries"). Expected: the review shows one card per dish, the saved one tagged "Your meal" with its own amount and "Change" (a dish with one food is just its tappable row; tap a food row to open "Ingredient details"); each dish becomes its own diary entry, and a saved meal logs its own ingredients scaled to that amount. With a single dish the usual review and portion selector show instead.

12. Customize shortcuts. Settings → Appearance and home → Food diary → Food shortcuts → Button 1 → Quick track meal; Button 2 → Meal planning. On Food, open both shortcuts and close them. More options is still available; verify the visible shortcuts are absent there. Close it and open Add food to Dinner, where those methods are highlighted as buttons exactly once, with the remaining methods in the list. Choose a meal chip and open a highlighted action; verify it receives that meal. Replace My meals and find My meals inside More options. Reload and verify the chosen order persists.
13. Same rows everywhere. The ChatGPT or Claude food review (journey 6) is the AI meal estimate screen (journey 11); it, the My Meals AI generator and the external meal plan review all list foods the same way: tap a row → "Ingredient details" → "Apply changes". Check the row looks and behaves the same in each, in the dark and a plated theme, and that Remove asks for confirmation and is missing when only one food is left.

## Programmatic interaction

- No route of its own: every path opens a modal over `/app/nutrition/food`. Open the diary first, then tap "Add food to …" or the add-food control.
- testIDs: amount controls in `FoodAmountInput.tsx` (`amount-unit-<unit>`, `amount-weight-hint`, `density-input`); the food rows of the AI estimate review (`meal-review-edit-<position>`), the external meal plan (`external-plan-change-<recipe>-<n>`). The add-food options have no testIDs. Use accessible names or visible text such as "Search for food", "Add to", "Log food".
- Required state: a seeded day (demo seeding works); AI configured for the AI camera option; a camera for barcode.
- Stored result: new rows in `nutrition_logs` (`food_id`, `logged_food_name`, `logged_meal_name` for a group, `group_id`); a new `foods` row for custom or AI-created foods; `food_aliases` for a food or saved meal (`meal_id`) the person picked for an AI estimate.
- Web: wait about 500 ms after a save before reading the LokiJS store.

## Verification

- For a food logged by weight, enable Settings → Tracking preferences → Nutrition → "Show grams and ounces" if the account uses metric, then switch between "By grams" and "By oz" after a search or barcode scan. The step size changes between 10 g and 0.5 oz. Check that the saved weight in grams matches the amount entered and the next food opens in the account unit.
- On a short screen, use the down arrow above the fixed buttons in the custom food form to reach the end. Check that the arrow disappears there.

- After "Add to <meal> · <day>", the diary shows the entry under the chosen meal and the day total moves by its calories.
- `nutrition_logs` gets a row with the chosen `date`, `consumedTime` and `meal_type`; the `food_id` points at the food used.
- A quick-tracked meal (Create meal modal, "Track meal") writes its rows through `NutritionService.logFoods` with no `group_id` and no `logged_meal_name`; an AI estimate or a saved meal logged through the meal path gets a shared `group_id`. A single food never gets a group.
- Review totals equal the diary totals for the same items (carbs use the stored total convention; see `storedMealCarbs` in `utils/carbsConvention.ts`). Tap an ingredient row to review its details, adjust the portion, edit name and per-100 g nutrients (with the calorie/macro mismatch warning), replace with a local or provider pick while preserving the amount, or remove. Apply changes and check updated totals; Back discards unapplied edits. Verify no food or diary row is added during review. Log explicitly and verify the picked food ID and nutrient snapshot in the new diary row.
- A picked food or saved meal is remembered: `food_aliases` gets one live row per normalized name (with `display_name`, the wording as typed or said); deleting the food or the meal soft-deletes its picks. The picks can be reviewed, added and removed from "Names you use" in Edit food and Edit meal (see [food-database](food-database.md)).
- Saved meals and foods are reused before an estimate (voice, coach, meal camera): the dishes are listed, matched and only the rest estimated. Rules and requests: `docs/THINKING_LEVELS.md` → Saved meals and foods first. With nothing saved, or on the phone's own AI (camera excepted), there is no list request.
- On-device AI (Android and iOS): the AI only names foods and grams. A food you have wins; else a match in the Canadian Nutrient File copy inside the app gives calories, macros, vitamins and minerals; else the AI's own calories and macros stay, with no vitamins. The copy is searched by the English name the AI gives and by the food's name in the app's language. When a row uses that copy, one line crediting Health Canada shows under the food list of the review. The row names that entry instead of "Estimate", as does "Ingredient details". After logging, vitamins and minerals missing on a stored food are filled from the same copy, foods typed by hand included; a value already there, zero included, is never replaced. Cloud providers and local servers do not use it.
- Covered by tests: food picks (`FoodAliasService.integration.test.ts`), entry editing (`trackedDetailsEdit.dom.test.tsx`), the AI meal review (`LogMealModal.dom.test.tsx`), search picking (`FoodSearchModalPickMode.dom.test.tsx`). Shortcut selection, ordering, availability and persistence writes are covered by `FoodQuickActionsPicker.dom.test.tsx`, `FoodQuickActions.dom.test.tsx` and `foodQuickActionsSettings.test.ts`. No test drives the add-food sheet end to end.

## Implementation references

- Entry sheet: `components/modals/AddFoodModal.tsx` (option gating on its props); the diary passes handlers from `app/app/(tabs)/nutrition/food.tsx`.
- Search: `components/modals/FoodSearchModal.tsx`, `components/modals/BarcodeTextSearchSheet.tsx`, `components/BarcodeInput.tsx`.
- Quick actions: `components/nutrition/FoodQuickActions.tsx`, shared method metadata `components/nutrition/foodQuickActionOptions.ts`, `components/settings/FoodQuickActionsPicker.tsx` and `SETTINGS.foodQuickActions` (ordered comma-separated ids in `food_quick_actions`).
- Custom food: `components/modals/CreateCustomFoodModal.tsx` (autosaved as a draft through `hooks/useFormDraft.ts`; off for a carried name, so an older draft stays as it was).
- Add food sheet rows and their modals (Quick track meal form, external food log, Saved for later list): `hooks/useAddFoodSheet.ts`, `components/nutrition/AddFoodSheetModals.tsx`, used by Home and the Food diary.
- Scanned product: `components/modals/ScannedFoodDetailsModal.tsx`.
- Logged entry details: `components/modals/FoodMealTrackingDetailsModal.tsx`, `components/modals/FoodMealDetailsModal.tsx`.
- AI meal review: `components/modals/LogMealModal.tsx`, `components/modals/MealReviewBody.tsx`, `hooks/useMealReview.ts`, `components/modals/MealReviewDishList.tsx`, `components/modals/MealReviewFoodList.tsx`, `hooks/useMealReviewFoods.ts`, `components/modals/MealRowEditorModal.tsx`, `services/trackedMealLogging.ts`.
- Food table for on-device estimates: `utils/coachMealFoods.ts` (order: own food, table, AI), `utils/foodTable/cnfFoodTable.ts`, `utils/foodTable/foodTableMatch.ts`, the names per language (`utils/foodTable/cnfFoodNames.ts`, composed by `utils/foodTable/composeFoodName.js`), gaps in `database/services/EstimatedNutrientsService.ts`.
- Saved meals and foods in an estimate: `utils/coachMealItems.ts`, `utils/mealItems.ts`, `services/savedItemMatch.ts`.
- ChatGPT/Claude hand-off: see [external-food-log](external-food-log.md).
- Writes: `database/services/NutritionService.ts` (`logCustomMeal`, `logCustomMealsBatch`, `logTrackedGroups`), `database/services/FoodAliasService.ts`.

## Gotchas

- Intended: search rows label a food without a brand by origin ("Built-in food", "Imported food" or "Custom food"), and imperial rows state the amount per 3.5 oz; see [food-database](food-database.md).
- Intended: "Track with ChatGPT or Claude" is not gated on AI being configured, so it works for a person with no in-app provider.
- Intended: a draft is saved only once something was typed; the carried `Create "{name}"` name is not a change.
- Observed: `RetrospectiveNutritionModal.tsx` is reached in source only from the `/app/test/modals` fixture (`app/app/test/modals.tsx`); I found no user-facing entry point for it.
- Observed: quick tracking a multi-ingredient meal from `CreateMealModal` leaves the rows ungrouped, while the AI and saved-meal paths group them (`components/modals/CreateMealModal.tsx`). I did not confirm whether that is intended.
- Observed: the locale keys `food.addFoodModal.aiCamera.badge` ("NEW") and `food.meals.trackOther` are not read by any source file.
- Observed: the search screen's "Recent history" button opens `RecentNutritionHistoryModal`.
- Observed: the barcode button and the AI camera option depend on the owning screen passing a handler; a new caller that forgets to pass one silently hides the option.

## Verification status

- Source: inspected the add-food sheet, search, quick actions, detail sheets, and the review modal.
- Tests: service, contract and review rules are unit or integration tested; no test drives the sheet.
- Runtime: exercised 2026-12-14 on web (app-only export with demo data). In Chromium, used Add from the diary and opened the editor from Home. Checked the date, meal and Undo in `nutrition_logs` and expanded Favorites in Retro Dark. On 2026-12-21, a fresh web export saved 30 g with imperial defaults and 2 oz with metric defaults. The new `nutrition_logs` rows held 30 g and 56.69904625 g. A new search used the account default again.
- The external AI ingredient review reuses the regular portion selector and food editor in draft mode; name, macro and micronutrient edits are applied only upon confirmation. The compact food summary retains both macro carousel pages.
