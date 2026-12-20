# Meal Prep and external meal plans

Meal Prep sits alongside saved recipes in Food. A saved recipe is reusable, a cook plan is something you intend to make, a batch is food you have actually cooked, and a scheduled meal is something you intend to eat. Only **Log portion** (or the ordinary diary actions) adds to intake.

## Track food you cooked

1. Open **My meals** and choose **Track a batch** for a saved recipe.
2. Enter the amount of the recipe you cooked and the number of portions it made. Those are independent: doubling ingredients doubles the nutrients, but changing the number of portions does not. You can also enter the measured weight of the whole cooked batch.
3. In **Meal Prep**, open the batch and log the amount eaten, in servings or, when the cooked weight is known, grams. Choose the date, time and meal slot. For example, 300 g of a 1,600 g batch that makes four servings is 0.75 servings.
4. Use **Discard** to account for a portion you didn't eat. The batch amount changes but your diary doesn't. Previous recipe edits and changes to daily targets don't change a cooked batch.

To correct a linked entry in the Food diary, open the meal details and choose **Adjust logged portion**. Use **Unlink from Meal Prep** only if you want to edit the foods independently: the diary meal stays and its portion returns to the batch. Moving an entire linked group preserves the link; copying it makes an ordinary diary item and doesn't subtract more stock.

## Plan a cook or reserve a meal

- **Plan to cook** scales a saved recipe and creates a shopping checklist when combined with other cook plans. A planned cook isn't part of the batch inventory. Use **Mark as cooked** to confirm the quantity and measured yield.
- **Plan a meal** adds a saved recipe or reserves a serving from a batch for a date and meal slot. Reserving, moving or skipping does not log the food. Ordinary food logging remains available if you eat something else.
- **Meal budgets** are optional shares of the daily target. Keep the unassigned share flexible. Daily targets and already logged or cooked amounts are unchanged.

Manual planning, batch tracking, and logging run locally. A shopping checklist does not determine whether food is still safe to eat; follow appropriate storage guidance.

## Bring a meal plan from ChatGPT or Claude

Open the external meal-plan option, choose a provider or copy the instructions, then answer the questions in that service. The prompt asks about your goals, foods you like, foods to avoid, time, and meal preferences, and asks for a Musclog-compatible plan. The provider needs no connection to your Musclog account. You decide what to tell it.

Bring the result back using its Musclog link, a JSON file, or by pasting the JSON. Review dates, quantities and nutrition before saving. An Open Food Facts or USDA ingredient is looked up by its exact provider ID if that provider is available. If lookup fails or cannot be used, the review shows the supplied values as a fallback. An AI estimate is also labeled and should be checked. Values are per 100 g and scaled by the ingredient amount. Don't treat the draft as a medical or allergy-safe plan. Save creates recipes and scheduled meals, not diary entries or prepared stock.

- [Meal plan JSON Schema](../public/schemas/meal-plan/v1.json)
- [Meal plan JSON example](../public/schemas/meal-plan/v1.example.json)

## Release smoke test

1. In a fresh profile, create a four-serving recipe with three ingredients. Track the batch offline; enter 1,600 g as the cooked yield. Log 300 g and confirm 3.25 servings remain. Undo, then log again. Split or edit an individual ingredient only after unlinking.
2. Copy the linked meal to another day. Check that the copy is an ordinary diary group and stock does not change. Move the original whole group and check stock is unchanged. Delete the original and restore it from Undo; stock should change exactly once each way. If the returned portion has already been used, undo must not overdraw the batch.
3. Plan two cooks using the same ingredient in compatible units. Check that it is combined once, with incompatible units separate. Mark only one cook as cooked; the other remains planned.
4. Reserve a portion, move it, skip it or log a smaller portion. Refresh after each action and compare physical stock, reservations and diary totals.
5. Import the example with networking disabled. Verify the review distinguishes unverified values and nothing is saved before confirmation. Save and reopen the planner: the schedule and recipes should be present and calorie intake unchanged. Repeat with valid and unavailable provider IDs and verify their labels.
6. Restore a backup into a separate test profile and verify batches, planned meals and linked diary entries together. Check a narrow screen, large type, and the calorie-hidden mode before a release.
