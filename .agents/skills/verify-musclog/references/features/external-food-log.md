---
id: external-food-log
title: Food log from ChatGPT or Claude
summary: Ask ChatGPT or Claude what you ate, one meal or a whole day, then open the link in Musclog and review it before logging.
area: food
platforms: [android, ios, web]
status: shipped
keywords: [chatgpt food, claude food, track my day, import meals, food json, open in musclog]
routes: [/app/nutrition/food]
sources:
  - components/modals/ExternalFoodLogModal.tsx
  - components/modals/FoodDayReviewModal.tsx
  - components/modals/EditMealModal.tsx
  - utils/foodDayReview.ts
  - utils/mealNameFromFoods.ts
  - services/reviewPicks.ts
  - services/externalFoodLog.ts
  - utils/aiFoodLog/
tests:
  - utils/aiFoodLog/__tests__/aiFoodLog.test.ts
  - services/__tests__/externalFoodLog.test.ts
  - services/__tests__/externalFoodLog.integration.test.ts
  - services/__tests__/trackedMealLogging.test.ts
  - utils/__tests__/foodDayReview.test.ts
  - components/modals/__tests__/ExternalFoodLogModal.dom.test.tsx
  - components/modals/__tests__/FoodDayReviewModal.dom.test.tsx
  - components/modals/__tests__/LogMealModal.dom.test.tsx
  - components/modals/__tests__/EditMealModal.dom.test.tsx
tables: [nutrition_logs, foods, food_aliases]
related: [food-logging, food-diary, meals, ai-providers, sharing-and-transfer, musclog-cloud]
runtime: [web]
---

# Food log from ChatGPT or Claude

## Overview

A hand-off that needs no AI provider inside Musclog. Musclog gives the person instructions to paste into ChatGPT or Claude; the assistant works out what they ate from a description, photo or label and answers with an "Open in Musclog" link and the same data as JSON. Musclog reads it and shows it for review. Nothing is saved until the person confirms.

## Availability

- Platforms: Android, iOS and web. No camera and no in-app AI provider are needed.
- The row "Track with ChatGPT or Claude" appears on the add-food sheet whenever the sheet is given its handler (Home and the Food diary, through `useAddFoodSheet`).
- Foundation foods are offered to the assistant only while the "send foundation foods to the AI" setting is on.

## Sub-features

- `one-meal`: the file holds one meal. The review is the same `LogMealModal` as an in-app AI estimate: summary card, foods, serving size, meal type, date, time and **Log meal** (**Log food** for one food). Two or more foods log as one grouped meal named after the file's `mealName`, else the names of the foods as they stand in the review (a removed or changed food changes the name); one food is never grouped.
- `whole-day`: the file holds two or more meals (up to 10). `FoodDayReviewModal` ("Review your day") shows one date, one row of day totals (energy, protein, carbs, fat; hidden in intuitive eating mode) and a row per meal: meal type and time, name, food count, energy, and "Already in your diary" when that meal type has food on that date (no number in intuitive eating mode).
- `draft-meal`: tapping a row, or its menu then Edit, opens `EditMealModal`: the same review without a date, with a **Done** button. Nothing is logged or remembered there.
- `remove-meal`: the row menu removes a meal, with an Undo snackbar. The option is missing for the last meal.
- `nutrients`: the instructions ask for saturated fat, sugar, sodium and 12 vitamins and minerals per food, as optional totals for the amount eaten (`sodiumMg`, `ironMg`, `vitaminB12Mcg`, …). They are saved per 100 g on the food and the diary entry. A matched foundation food keeps its own values.
- `old-files`: a file in the first format (one flat list of foods) still opens as one meal.

## User navigation

- Food diary or Home → add food → "Track with ChatGPT or Claude" → copy the instructions → paste them into the AI app.
- Back in Musclog, "Paste JSON" reads the clipboard and, when it holds a food log or its link, opens the review at once. Otherwise it opens a three-line field: filled with the clipboard text and the reason it was refused, or empty when the clipboard is empty or cannot be read. Musclog's own copied instructions fill the field without being read. "Paste from clipboard" reads it again; "Import" reads the field. The `musclog-food-log.json` file can be imported too. An `https://musclog.app/open#food=…` link also opens the review directly.
- Leaving: back from the review returns to the paste step with nothing saved. A day list asks before it discards.

## User journeys

1. One meal. Paste a file with one meal. Expected: the meal review opens; "Log meal" (or "Log food") saves it on the chosen date, time and meal type.
2. A whole day. Paste a file with several meals. Expected: "Review your day" lists them in the file's order. "Log N meals" saves each under its own meal type and time.
3. Edit a meal. Open a row, change a food and the time, tap "Done". Expected: the row and the totals change; reopening shows the change; the diary is untouched.
4. Remove and undo. Menu → Remove meal, then Undo. Expected: the meal returns to its place.
5. Change the date. Expected: the "Already in your diary" notes follow the new date.
6. Cancel. Close the list. Expected: a discard question; discarding saves nothing.
7. Errors. A file that cannot be read shows why on the paste step. Foods that cannot be used are listed above the review. A failed save keeps the screen open and saves no part of the day.

## Programmatic interaction

- No route of its own: modals over `/app/nutrition/food`. A day list fixture is on `/app/test/modals`.
- No testIDs on these screens: use visible text such as "Track with ChatGPT or Claude", "Review your day", "Done" and "Log 4 meals".
- A file is `{"schema":"musclog-food-log","version":2,"meals":[{"mealType":"breakfast","time":"08:00","foods":[{"name":"Oats","grams":60,"calories":227,"protein":8,"carbs":36,"fat":4}]}]}`. `carbs` is net of fiber.

## Verification

- After logging a day, `nutrition_logs` holds one row per food, each with its meal type and time; a meal of two or more foods shares a `group_id`, and meals never share one.
- The review totals equal the diary totals. `externalFoodLog.integration.test.ts` pins this and that a failed day writes nothing.
- A meal with no stated time takes the typical hour for its type (`mealTypeInference.typicalHours` in `data/rules/nutrition.json`), never later than now when the day is today.
- A food swapped during review is remembered in `food_aliases` only after the meal or day is logged.

## Implementation references

- Screens: `components/modals/ExternalFoodLogModal.tsx`, `components/modals/FoodDayReviewModal.tsx`, `components/modals/LogMealModal.tsx` (one meal), `components/modals/EditMealModal.tsx` (a meal of the day), `components/modals/MealReviewBody.tsx` (the review both draw), `components/aiOnboarding/PasteJsonSheet.tsx`.
- Contract, parser and prompt: `utils/aiFoodLog/`.
- Day times: `utils/foodDayReview.ts`. Meal names: `utils/mealNameFromFoods.ts`.
- Reading and writing: `services/externalFoodLog.ts`, `services/trackedMealLogging.ts`, `services/reviewPicks.ts`, `database/services/NutritionService.ts` (`logTrackedGroups`, `logTrackedEntries`).

## Gotchas

- Intended: the reply is never saved on paste; the review is the only write path.
- Intended: the file never carries a date; the person picks it.
- Intended: the file's carbs are net of fiber and the diary stores the total, which the review shows.
- Intended: a food whose foundation id does not resolve and that brought no numbers is never logged at 0 kcal; it is reported instead.
- Intended: one link covers one day.
- Intended: a link that would be too long leaves the nutrients out; pasting only the code block, or a whole message holding both, brings them in. Tapping the shortened link logs without them.
- Intended: imported foods are never sent to the person's AI provider for nutrients, unlike foods the app's own AI estimated; the file brings its own.
- Vitamins and minerals all given as 0 are treated as unknown. Saturated fat, sugar and sodium are still kept.

## Verification status

- Source: read the two screens, the draft mode of the meal review, the contract, the service and the save path.
- Tests: contract, service, database write and both screens are unit or integration tested; no test drives the sheet from the diary.
- Runtime: exercised 2026-12-25 on web (app-only dev server, demo data, Chrome). Pasted a four-meal file, edited one meal's time and meal type, removed a meal and undid it, got the discard question, changed the date, logged, and checked the diary grouped by meal type and by time. A one-meal file in the first format opened the single review. Looked at the list in Russian at 360×640. Not exercised: Android, iOS, the `open#food=` link and a real ChatGPT or Claude chat.
