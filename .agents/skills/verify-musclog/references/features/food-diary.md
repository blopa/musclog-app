---
id: food-diary
title: Food diary
summary: The daily list of everything eaten, grouped by meal or by time, with bulk select, copy and move, and fasting days.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [calories, macros, log, meals, diary, fasting, copy day, increase portion, add more]
gates: [enable_fasted_day]
routes:
  - /app/nutrition/food
sources:
  - components/modals/NutritionSettingsModal.tsx
  - components/settings/FoodDiarySettingsSection.tsx
  - components/DailySummaryBottomMenu.tsx
  - components/nutrition/DiaryInsightsSheet.tsx
  - components/MealSection.tsx
  - components/modals/MealInsightsModal.tsx
  - app/app/(tabs)/nutrition/food.tsx
  - hooks/useDiaryDay.ts
  - components/cards/DailySummaryCard/DailyIntakeCard.tsx
  - components/cards/DailySummaryCard/DailySummaryCard.tsx
  - components/cards/DailySummaryCard/SummaryHeadline.tsx
  - components/cards/DailySummaryCard/utils.ts
  - hooks/useNeedsSetup.ts
  - hooks/useSetupNudge.ts
  - components/onboarding/SetupNudgeCard.tsx
  - components/nutrition/MealSectionsList.tsx
  - components/nutrition/FoodDiarySkeleton.tsx
  - components/nutrition/CategoryGroupedDiary.tsx
  - components/nutrition/TimeGroupedDiary.tsx
  - components/nutrition/DiaryCards.tsx
  - components/nutrition/foodDiaryLayout.ts
  - components/nutrition/foodDiarySelection.ts
  - components/nutrition/diaryActions.ts
  - components/nutrition/DiaryActionPanels.tsx
  - components/nutrition/CopyPortions.tsx
  - components/nutrition/copyPortions.ts
  - hooks/useCopyPortionRows.ts
  - components/modals/IncreasePortionSheet.tsx
  - components/modals/FoodBarcodeSheet.tsx
  - components/nutrition/BarcodeImage.tsx
  - utils/barcodeSymbol.ts
  - utils/portionIncrease.ts
  - components/nutrition/BulkFoodActions.tsx
  - components/nutrition/FoodSelectionBar.tsx
  - components/nutrition/FastingDayCard.tsx
  - components/nutrition/AddFoodSheetModals.tsx
  - hooks/useAddFoodSheet.ts
  - components/nutrition/CopyDayPromptCard.tsx
  - components/DateNavigator.tsx
  - components/modals/CopyDayFromHistoryModal.tsx
  - components/modals/MoveCopyMealModal.tsx
  - hooks/useFoodDiarySelection.ts
  - hooks/useFastingDay.ts
  - hooks/useResolvedDiaryLogs.ts
  - hooks/useKeyedAsync.ts
  - hooks/useNutritionLogs.ts
  - database/nutritionLogsRead.ts
  - database/nutritionDayCoverage.ts
  - database/nutritionDayStatusRange.ts
  - database/repositories/FastedDayRepository.ts
  - database/models/FastedDay.ts
  - utils/foodDay.ts
  - constants/dayStart.ts
  - utils/foodClock.ts
  - utils/dayBoundary.ts
  - hooks/useFoodDay.ts
  - components/settings/DayStartSetting.tsx
tests:
  - utils/__tests__/foodDay.test.ts
  - components/nutrition/__tests__/foodDiaryLayout.test.ts
  - components/nutrition/__tests__/foodDiarySelection.test.ts
  - components/nutrition/__tests__/diaryActions.test.ts
  - components/nutrition/__tests__/copyPortions.test.ts
  - components/modals/__tests__/IncreasePortionSheet.dom.test.tsx
  - utils/__tests__/barcodeSymbol.test.ts
  - utils/__tests__/portionIncrease.test.ts
  - database/services/__tests__/NutritionServiceIncreasePortion.integration.test.ts
  - components/modals/__tests__/CopyDayFromHistoryModal.dom.test.tsx
  - constants/__tests__/foodDiarySettings.test.ts
  - database/__tests__/nutritionDayCoverage.test.ts
  - database/repositories/__tests__/FastedDayRepository.test.ts
  - hooks/__tests__/useFastingDay.test.ts
  - components/__tests__/DailySummaryBottomMenu.dom.test.tsx
  - hooks/__tests__/useResolvedDiaryLogs.test.ts
  - hooks/__tests__/useKeyedAsync.test.ts
  - hooks/__tests__/useNutritionLogs.test.ts
  - components/nutrition/__tests__/foodScreenLoadingGate.test.ts
  - hooks/__tests__/useAddFoodSheet.test.ts
  - components/__tests__/addFoodSheetWiring.test.ts
  - components/nutrition/__tests__/foodMergeDuplicates.test.ts
testIds: [food-selection-bar, food-selection-actions, copy-portion-edit-, copy-saved-meal-info, diary-set-goals, diary-finish-setup]
settings: [food_diary_compact, food_diary_grouping, enable_fasted_day, day_start_minutes]
tables: [nutrition_logs, fasted_days]
related: [food-logging, food-database, meals, nutrition-goals, navigation, smart-camera, meal-prep]
runtime: [web]
---

# Food diary

## Overview

The Food tab's main view: one page per day listing every food the person logged, with the day's totals and goal. Entries sit under their meal (Breakfast, Lunch, Dinner, Snacks, Other) or under the hour they were eaten. A person uses it to check what they ate, correct an entry, copy or move a meal to another day, and to mark a day they deliberately fasted so it counts as a real zero-calorie day.

## Availability

- Platforms: Android, iOS and web. The screen is the same on all three; the diary has no `.web.tsx` sibling.
- No permission and no AI provider are needed. Adding food from the diary is always available.
- Fasting days exist only when Settings → Food and nutrition → "Fasting days" turns on `enable_fasted_day` (default off). With it off, no `fasted_days` row is read and the fasting card never appears.
- Compact mode and grouping are display-only settings (`food_diary_compact`, `food_diary_grouping`), default off and `categories`.
- Copy-a-previous-day needs at least one earlier day with logged food; otherwise the list says so.

## Sub-features

- `quick-actions`: choose three ordered Food shortcuts in Settings → Food and nutrition → Food diary; see [food logging](food-logging.md). The loading skeleton uses the same shortcut layout.
- `planned-food`: planned meals are separate from consumed totals. [Meal Prep](meal-prep.md) explains the planner, stock and linked diary entries.
- `no-goal`: with no calculable target and no saved goal, the summary card (`DailyIntakeCard`) shows only what was eaten, with "Set goals" (`diary-set-goals`), or "Finish setup" (`diary-finish-setup`) for someone who skipped onboarding. No target or progress bar is invented. Once that person has logged a food, a setup card takes the place of the button (see [onboarding](onboarding.md)).
- `by-meal`: the default grouping. Cards sit under each meal type; a meal logged as one group shows as one card.
- `by-time`: `food_diary_grouping = time`. Hourly sections from each entry's own time; entries with no usable time go to a trailing "No time" section. Adding from this view pre-fills the category from the hour.
- Retro themes: the diary uses the shared patterned background behind the list; its cards retain their own surfaces (see [appearance](appearance.md)).
- `compact`: `food_diary_compact` on. Empty meals are hidden and one chip row offers "Add food to <meal>" for every category.
- `bulk-select`: long-press a card to select loose entries or whole grouped meals; a bar appears with the selection count and an Actions button. On a phone the long-press vibrates and each tap that adds or removes a card gives a lighter tick.
- `card-actions`: food and meal cards offer screen reader custom actions "Select" and "More options" (`components/cards/FoodItemCard.tsx`, `components/cards/MealGroupCard.tsx`, `utils/customAccessibilityActions.ts`), the same as long-press and the card's menu.
- `copy-or-move`: copy or move food entries to another day, with "Keep their meal types" when the selection spans several meal types. The Time field starts at the entry's recorded time for a single food entry and can be changed independently of the date. For several entries (a selection or a whole meal) it starts as "Keep their times", which keeps each entry's own time; picking a time puts every copied or moved entry at that time, and "Clear time" goes back to keeping their times. Split has no Time field.
- `copy-portions`: the copy sheet (not move or split) can change how much is copied. One food or one saved meal gets an amount input in the sheet; several foods (a section, a selection or a temporary group such as an AI or combined meal) are listed under "Portions", and tapping one opens its amount. A logged saved meal, and a prepared batch, is one row with its total weight: every food in it scales together, and an info button says where to change its foods. The originals are not changed. A single food card's "Copy" opens the food details screen instead, which has its own amount input.
- `copy-previous-day`: copies everything logged on an earlier day into the selected day. A prompt card offers it on empty days.
- `fasting-day`: on an empty, non-future day, the Food summary menu offers "Mark as fasting day" at any time. The unsolicited card still waits until 20:00 for today. Marked days count as 0 kcal in averages, TDEE and streaks.
- `day-status-picker`: the date picker marks each day as tracked or fasted.
- `day-start`: Settings → Food and nutrition → Food diary → "Day starts at" (`day_start_minutes`, midnight by default, up to noon in half hours). Food eaten before that time belongs to the previous day; the recorded time never changes, and switching back restores every day. The diary reloads in place when the setting changes; the tab is not remounted (`hooks/useNutritionLogs.ts`).
- `diary-insights`: "Get day insights" in the daily summary menu (shown only when the day has logged food) and "Get meal insights" in a meal section's or grouped meal's menu, both only when AI is set up. Each opens a sheet with an optional note, posts your question in the nutrition thread of the AI coach chat and writes the coach's reply under it. The coach reads those foods from the diary, with carbs as net carbs, the way the daily carbs target counts them.
- `increase-portion`: add more to a food already logged ("I finished the milk and added 17 g of cereal") without working out the new total. The amount is added in the entry's own unit: grams or ounces, servings for a per-serving food, or the volume it was typed in. The sheet shows what the addition brings (signed calories and macro tiles, captioned "Adding 17 g"), the amount field, chips ("Half again", "Same again", up to three of the food's own portions) and a small table of Now and New total. The entry keeps its id, time and meal.

## User navigation

- Tab "Food" in the bottom bar (route `/app/nutrition/food`). The date navigator at the top moves between days; the picker opens from the date.
- Daily summary card menu (its menu button; testID `daily-summary-menu`) holds the day-level actions.
- A meal section's menu → "Move to another day", "Copy to another day", "Copy a previous day" (the last opens `CopyDayFromHistoryModal`).
- A food's, a meal section's and a grouped meal's menus also hold "Send to another phone" and "Share link" (see [sharing-and-transfer](sharing-and-transfer.md)). A link that someone shared with you opens "Shared with you" on this screen.
- A food's ⋮ menu → "Show barcode" opens a sheet with the food's barcode, black on white with its digits, for another phone or app to scan. Offered only when the food has a valid EAN-13, UPC-A, EAN-8 or UPC-E code. A logged food's details screen shows the same barcode under its nutrition information (see [food logging](food-logging.md)).
- A food's ⋮ menu → "Increase portion" (right under Edit; shown when the entry has an amount to add to). Inside a grouped meal's details, each ingredient row has a + button (accessibility label "Increase portion of <name>") that opens the same sheet.
- Long-press a diary card to start selection; the selection bar shows "Cancel selection" (accessibility label) and "Actions".
- Bulk actions sheet titles: "Copy to another day", "Move to another day", "Change portion", "Combine into meal", "Create meal", "Delete selected".
- Day start: `utils/foodDay.ts` (day keys and ranges for food, water and fasting), `constants/dayStart.ts` (the offered times), `utils/foodClock.ts` (`getDayStartMinutes` and the one subscription), `utils/dayBoundary.ts` (midnight of the food day changes), `hooks/useFoodDay.ts` for components, and `components/settings/DayStartSetting.tsx` for the row.
- Fasting: Food daily summary menu or fasting card → "Mark as fasting day", confirmation title "Mark as fasting day?", button "Unmark fasting day" on the card once marked.
- Deep links: the screen accepts `?date=yyyy-MM-dd` (opens that day) and `?open=myMeals|copyDay` (opens My Meals or the copy-day sheet).
- Leave: back goes to Home; the Food tab stays mounted and follows midnight.

- The summary card's menu (`components/DailySummaryBottomMenu.tsx`, on the diary and on Home) offers Edit goal, Copy day from history and Weekly Review. `DiaryInsightsSheet` asks about a day or one meal of it through `MealInsightsModal`, with an optional context field before it runs.

## User journeys

0. Late-night food. Set "Day starts at" to 04:00 in Settings → Food and nutrition → Food diary. A meal logged at 01:00 now shows under yesterday, and today's Food screen starts at 04:00. Set it back to midnight and the meal returns to its own day with its time unchanged.
1. Log and review. Open Food, see Breakfast/Lunch/Dinner/Snacks sections with totals. Tap a card to open its details.
2. Switch grouping. Turn on "by time" in Settings → Food and nutrition → Food diary. Cards regroup into hour sections; the day total does not change.
3. Compact view. Turn on compact in the same settings. Empty meals disappear; "Add food to …" chips stay available.
4. Bulk move. Long-press a card, tap more cards, open Actions → "Move to another day", pick a day. The cards leave this day. Cancel: "Cancel selection" clears the selection without changes.
5. Copy a previous day. Open the day menu → "Copy a previous day", pick a recent day, tick items (Select all / Deselect all), confirm. Expected: items added on top of today; if the target already has items, the sheet warns the copy is added on top. With no recent day that has logged food, the sheet shows its empty message and Confirm stays disabled until a source date is picked manually; a manually picked older day then previews and copies like a recent one.
6. Mark a fasting day. With fasting enabled, open an empty past day or today, open the Food daily summary menu → "Mark as fasting day", confirm. Before 20:00 today the menu action is available but the card does not offer a mark. The card changes to "Fasting day" and averages count it as 0 kcal. Unmark: "Unmark fasting day". The menu action is absent for future days, days with food, already marked days and while loading.
7. Empty day. A day with nothing logged shows the add-food actions and, if the setting is on and the day is past or it is evening, the fasting card.
8. Date picker status. Open the date picker: tracked and fasted days are marked; logged food wins when a day is both.
9. Increase a portion. Food ⋮ → "Increase portion" → type 17 (or tap "Half again") → the card reads "Adding 17 g" with the added kcal and macros and the table shows Now and New total → "Add 17 g". The entry shows the new amount and the meal total grows. With nothing typed the button reads "Add" and does nothing; Cancel or the X closes without changes; a failed save keeps the sheet open with an error snackbar.

## Programmatic interaction

- Route `/app/nutrition/food`. On web the export is `dist/app/nutrition/food.html`; a fresh profile redirects to onboarding, so seed data first.
- testIDs: `food-selection-bar` (the selection bar) and `food-selection-actions` (its action button), `copy-portion-edit-<n>` (a row of the copy sheet's portion list) and `copy-saved-meal-info`. Everything else has no testID; locate by visible text such as "Copy a previous day", "Mark as fasting day", "Cancel selection".
- Long-press on a card is the only way into selection; use a mouse long press on web after scrolling the card into view.
- State needed: a seeded day with entries (demo seeding works); for fasting, `enable_fasted_day` on and an empty past day.
- Stored data is readable from the web database rows `nutrition_logs` and `fasted_days` (LokiJS; wait about 500 ms after writes).

## Verification

- Entry moved or copied: `nutrition_logs` has the new rows with `date` on the target day and `deleted_at` empty; moved originals have `deleted_at` set.
- Fasting day marked: a live `fasted_days` row for that day (`deleted_at` empty); unmarking soft-deletes it.
- Grouping and compact settings change only the layout; the day total is the same in every combination.
- After reload, the same entries and fasted days are shown.
- Copy a previous day with zero recent days shows "No food was logged on that day." or "No recent days with logged food." instead of an empty sheet.
- Increase portion: the same `nutrition_logs` row (same id, `date` and `type`) has the new `amount` and a later `updated_at`; a per-100 g entry logged in portions becomes grams (`portion_id` cleared); a volume entry keeps its unit and `entered_amount` grows by what was added; a per-serving entry gains servings.
- Averages: with fasting on, a flagged fasted day is a real day in the average (0 kcal); with it off, an empty day is ignored.
- Covered by tests: layout (`foodDiaryLayout.test.ts`), selection derivation (`foodDiarySelection.test.ts`), action rules (`diaryActions.test.ts`), copy sheet (`CopyDayFromHistoryModal.dom.test.tsx`), coverage denominator (`nutritionDayCoverage.test.ts`), fasted rows (`FastedDayRepository.test.ts`), fasting card state (`useFastingDay.test.ts`), settings defaults (`foodDiarySettings.test.ts`). No automated test drives the screen end to end.

## Implementation references

- Screen and orchestration: `app/app/(tabs)/nutrition/food.tsx` (reads `date`, `open`, `openKey`).
- Grouping: `components/nutrition/MealSectionsList.tsx` dispatches to `CategoryGroupedDiary.tsx` or `TimeGroupedDiary.tsx`; time buckets in `foodDiaryLayout.ts`; shared cards in `DiaryCards.tsx`.
- Loading: `hooks/useResolvedDiaryLogs.ts` resolves each log's food, nutrients and name and reports `isResolving` derived in render through `hooks/useKeyedAsync.ts` (switching days and returning before the next load settles starts a fresh load, even for the same array), and `hooks/useNutritionLogs.ts` derives its own `isLoading` the same way from the request it last loaded (a reload of the same day, from an edit or `refresh`, still reports loading; a `refresh` during a load supersedes it) and reads through `database/nutritionLogsRead.ts`, so the screen's loading flag has no gap between the data arriving and the skeleton leaving, and none when the day changes; `platework/src/components/SkeletonCrossfade` fades the loaded diary in over the skeleton, which stays mounted until the fade ends.
- Selection: `hooks/useFoodDiarySelection.ts` stores keys only; `foodDiarySelection.ts` derives the selection from the lists each render.
- Bulk actions: `BulkFoodActions.tsx`, `FoodSelectionBar.tsx`, `diaryActions.ts`, `MoveCopyMealModal.tsx`, `CopyPortions.tsx`, `copyPortions.ts`, `useCopyPortionRows.ts`.
- Fasting: `hooks/useFastingDay.ts`, `FastingDayCard.tsx`, `database/repositories/FastedDayRepository.ts`, `database/models/FastedDay.ts`, `database/nutritionDayCoverage.ts`, `database/nutritionDayStatusRange.ts`.
- Writes: `database/services/NutritionService.ts` (copy, move, regroup, delete, `increaseNutritionLogAmount`). When an external AI draft is edited, its per-100 g micronutrient changes are saved in the nutrition log snapshot alongside the reviewed macros.
- Increase portion: `components/modals/IncreasePortionSheet.tsx` (the sheet), `utils/portionIncrease.ts` (which unit an entry is added in and the arithmetic), `NutritionService.increaseNutritionLogAmount` (reads and writes inside one writer), opened as the `increase` panel of `components/nutrition/DiaryActionPanels.tsx` and from `MealGroupDetailsModal`.

## Gotchas

- Intended: in intuitive eating mode the copy-a-day sheet shows foods and amounts without calories or macros, like the diary.
- Carbs wording: the daily summary card (`components/cards/DailySummaryCard/DailySummaryCard.tsx`) and the intake card (`DailyIntakeCard.tsx`) label the daily carbs figure "Net carbs" (`dailySummaryCard.carbsNet`; a narrow window uses the short "Net C", `carbsNetShort`), because the daily goal counts digestible carbs (carbs minus fiber). The weekly-average tiles show raw carbs and say "Total carbs" (`dailySummaryCard.carbsTotal`; short form `carbsShort`). The meal section header (`components/MealSection.tsx`) and the food entries show total carbs including fiber, and the header's accessible name lists "Total carbs" (`food.macros.carbsTotal`).
- Intended: opening the diary shows the skeleton, then the skeleton fades out over the content (about 220 ms), which is already at full opacity underneath; there is no blank frame between them and the content is never left dimmed (`foodScreenLoadingGate.test.ts`, `SkeletonCrossfade.dom.test.tsx`). Changing the day shows the skeleton on the first render of the new day (`useNutritionLogs.test.ts`); it never paints the previous day's logs as loaded under the new date. Not measured in a browser (`docs/FIXES.md`).
- Intended: a saved barcode does not say which kind it was, so an 8-digit code starting with 0 whose check digit is right for UPC-E is drawn as UPC-E, even when it is also a valid EAN-8. Either way a scanner reads the same 8 digits.
- Intended: the day start moves only food, water and fasting days. Workouts, weight, body metrics, steps, heatmaps, cycle and mood stay on calendar days, and Health Connect or Apple Health keep real times, so their daily totals can differ for late meals.
- Intended: a fasting day counts as 0 kcal in averages only when `enable_fasted_day` is on; with it off, `fasted_days` is not consulted at all.
- Intended: exactly local midnight means "no usable time" in time grouping and goes to "No time", not to 00:00.
- Intended: a copied day is added on top of the target's existing items, never replacing them.
- Intended: long-pressing a grouped meal selects the whole group, never one member of it.
- The [favorite meal shortcuts](food-logging.md) in the Add food sheet use the diary date and selected meal. The card opens the portion editor. "Add" logs the displayed amount and offers Undo.
- Intended: the Add food sheet's extra rows ("Quick track meal", "Track with ChatGPT or Claude", and "Track from saved for later" while something is saved) come from `useAddFoodSheet` and `AddFoodSheetModals`, the same pair Home uses; the diary does not hold that state itself.
- Intended: Increase portion only adds. Lowering an amount is Edit.
- Intended: the amount field takes focus 450 ms after the sheet opens, because react-native-web gives focus back to the ⋮ menu as that menu fades out.
- Observed: Increase portion is not on the single food details screen (`FoodMealDetailsModal`), only in the ⋮ menu and inside a grouped meal.
- Observed: the selection clears on day change, blur and Android back; I did not confirm it from a test.
- Observed: `food.tsx` is over 1,800 lines and holds most of the screen's state; a change here should follow the owning hook or component.

## Verification status

- Source: inspected the screen, diary components, selection and fasting hooks, and the coverage and repository files.
- Tests: pure layout, selection, action and coverage rules, the copy sheet and the Increase portion sheet, rule and write are unit-tested; no test drives the screen.
- Runtime: exercised 2026-12-14 on web (app-only export with demo data). In Chromium, added Oatmeal & Berries to yesterday’s Dinner, checked the three new `nutrition_logs` rows and confirmed Undo restored the original row IDs.
