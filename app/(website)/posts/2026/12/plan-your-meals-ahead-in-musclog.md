---
title: 'Plan your meals ahead in Musclog without logging food you have not eaten yet'
date: '2026-12-21'
category: 'product-updates'
description: 'Musclog now has meal planning in Food: track a cooked batch, plan which meals use it, build a shopping list from your cooks, and let a planned meal stay a plan until you log it.'
tags: ['Musclog', 'Meal Planning', 'Meal Prep', 'Food Tracking', 'Open Source']
---

On Sunday I cook a big pot of chicken and rice. By Wednesday I can no longer say how many portions are left, which of them I meant for lunch, or whether I already counted one in the diary. I used to keep that in a note on my phone, and the note was always a little wrong.

So Food now has **Meal planning**. It keeps four things apart that a diary tends to blur together: a recipe, a cook you intend to do, a batch you actually made, and a meal you plan to eat. None of them is in your diary until you log a portion, so planning a week never adds a calorie you have not eaten.

![The More options sheet on Food with a Meal planning option in the list of tracking methods](/images/blog/2026/12/meal-planning-more-options.webp 'Meal planning is in the More options sheet on Food. Captured in the web app with demo recipes.')

## Where it lives

Open **Food**, tap **More options** under the quick actions and choose **Meal planning**. It is also in **Food → My meals**. The planner opens as one full-screen sheet with four tabs: **Plan**, **Batches**, **Cooks** and **Shopping**.

Everything below works without an account and without a connection. You do not need an AI provider for batches, plans, shopping lists or budgets. The two places where an AI can help are marked as optional further down.

If you open Food on a day with something planned, a **Planned today** card appears under your daily summary and says how many meals you have not logged yet. Tap it to see them, each with a **Log portion** button and a **See plan** button that opens the planner.

![The Food screen with a Planned today card under the daily summary, reading 2 meals not logged yet](/images/blog/2026/12/meal-planning-planned-card.webp 'The Planned today card sits under the daily summary and only appears when something is planned.')
![The Planned meals sheet listing Salmon Salad for dinner and Chicken & Rice Bowl for lunch, each with a Log portion button](/images/blog/2026/12/meal-planning-planned-sheet.webp 'Planned meals wait in this sheet until you log them.')

## Track a batch

A batch is food you really cooked. On **Batches**, tap **Track a batch**, pick a saved recipe, set the recipe multiplier and the number of servings, and save. Musclog adds nothing to the diary at that point; it just remembers that you now have four servings of chicken and rice.

You can also enter the cooked weight. The field is prefilled from the ingredient weight times your multiplier, and Musclog saves it only if you change it. With a cooked weight, a portion can be logged by grams: a 1,600 g batch of four servings, minus a 300 g plate, leaves 3.25 servings.

![The Batches tab showing a Chicken & Rice Bowl batch with 3 servings left and a history line for one logged serving](/images/blog/2026/12/meal-planning-batches.webp 'Each batch keeps a count of what is left and a short history.')

When you eat from a batch, tap **Log portion**, pick the portion, the day, the time and the meal, and log it. The undo option stays in the snackbar if you tapped the wrong one. The card menu has **Edit batch**, **Discard portion** for food that went off, and **Close batch** when it is gone.

![The Log portion sheet for the Chicken & Rice Bowl: one serving, the date and time, and the Lunch meal selected](/images/blog/2026/12/meal-planning-log-portion.webp 'The sheet says how many servings remain in the batch after this one.')

A copy of a logged batch meal is ordinary food. Copying or moving it in the diary does not take another serving out of the batch.

## Plan the days ahead

On **Plan**, tap **Add to plan**, then **Plan a meal**. Choose a prepared batch or a saved recipe, the date or dates, the meal and the number of servings. A planned serving from a batch is reserved, so the batch shows fewer servings available for new plans, but the food is still physically in the fridge.

![The Plan tab for the week of Dec 21 to Dec 27, with Salmon Salad planned for dinner and Chicken & Rice Bowl planned for lunch](/images/blog/2026/12/meal-planning-plan-tab.webp 'The plan is a week at a time, with the days listed under it.')

![The Add to plan sheet with Plan a meal, Suggest a meal and Build with ChatGPT or Claude](/images/blog/2026/12/meal-planning-add-menu.webp 'Add to plan has three ways in.')

Plans change. A planned meal’s menu has **Move or replace meal** and **Skip meal**. Skipping releases the reserved serving and leaves your diary alone. **Log portion** works for today and for past days, not for tomorrow, because you cannot have eaten it yet.

## Cook plans and the shopping list

For a cook that has not happened yet, use **Cooks → Plan to cook**. Pick a saved recipe and a date; the ingredient preview updates as you change the multiplier. A cook plan says so on the card: this is a plan, not a cooked batch, and nothing is added to your diary. Tap **Mark as cooked** after you cook, and the plan turns into a batch.

![The Cooks tab with two cook plans, Salmon Salad on Saturday and Chicken & Rice Bowl on Sunday, each with a Mark as cooked button](/images/blog/2026/12/meal-planning-cooks.webp 'A cook plan stays a plan until you tap Mark as cooked.')

**Shopping** adds up the ingredients of the cooks you select. Choose which cooks you are shopping for, then tick things off as they go into the basket. I like that **Already have** sits under **To get**, so what I ticked in the kitchen does not clutter the list. You can add your own items and edit any amount. Amounts only combine when their units can be added together.

![The Shopping tab with two cooks selected, three items under To get and Brown Rice ticked under Already have](/images/blog/2026/12/meal-planning-shopping-list.webp 'Tick what you already have, and the list is just what is left.')

The menu next to **To get** has **Share shopping list**. It opens the share sheet of your phone with the unchecked items as plain text, one line per item, so you can send it to a partner by message. On the web it needs a browser that supports sharing.

![The Shopping list sheet with a Share shopping list option](/images/blog/2026/12/meal-planning-share-shopping-list.webp 'Only the items you still need are sent.')

## Suggest a meal

If an open slot has you stuck, **Add to plan → Suggest a meal**. Pick the date and meal, and Musclog ranks the portions of your batches and your saved recipes for that slot. This ranking happens on your phone and needs no AI provider. You can **Swap** for another suggestion, **Pin** the one you like, and **Review meal** before anything is saved. Saving adds only that one slot to the plan.

![The Suggest a meal screen with Avocado Toast & Egg offered for breakfast, with Swap, Pin and Review meal buttons and a Draft a new idea card below](/images/blog/2026/12/meal-planning-suggest-meal.webp 'Swap, pin or review. Nothing is planned until you save.')

**Draft a new idea** is the optional part. It needs an AI provider you have already set up, sends that slot and your preferences to it, and gives you a recipe draft to review. Check the ingredients and any estimated amounts before you save it, because an AI can be wrong.

## Meal budgets

The menu in the planner’s header has **Meal budgets**. They are optional shares of your daily nutrition targets for a date, for example 30% at breakfast and 35% at lunch. The summary at the top shows how much is still unallocated, and **Split evenly across main meals** gives you a starting point to adjust with the steppers. Budgets guide what Musclog suggests, but they do not change your goals or your food logs.

![The Meal budgets screen showing a split of the daily targets into 30% for breakfast and 35% for lunch with calories and macros for each](/images/blog/2026/12/meal-planning-budgets.webp 'The budget is for one date and never touches your saved goals.')

## Build a plan with ChatGPT or Claude

I did not want meal planning to depend on a subscription, so there is also a way to build a plan outside Musclog. **Add to plan → Build with ChatGPT or Claude** copies a set of instructions. You paste them into ChatGPT or Claude, answer their questions about your goals, foods and schedule, and ask for the Musclog meal plan. Then you bring the result back as a link, a file or pasted JSON.

Only the instructions are copied. Nothing about you and no API key is included. When the plan comes back, Musclog checks food data where it can, shows you where each ingredient’s numbers came from and asks for a starting date. If an ingredient cannot be looked up, you see the numbers the assistant supplied marked as such, not as verified. Nothing is saved until you confirm, and cancelling leaves your recipes and diary as they were.

![The Build a meal plan with ChatGPT or Claude screen with Open ChatGPT, Open Claude, Copy, Share, Import a meal plan file and Paste JSON](/images/blog/2026/12/meal-planning-chatgpt-claude.webp 'Step one asks the assistant, step two brings the plan back for review.')

## Pausing it, and what it does not do

If you do not want planning on your Food screen, open the planner’s menu and choose **Pause meal planning**. The **Planned today** card and the **Meal planning** option in More options disappear from Food. Nothing is deleted, and your diary entries are untouched. To bring it back, go to **Food → My meals → Meal planning** and choose **Resume meal planning**.

![The Meal planning options sheet with Meal budgets and Pause meal planning](/images/blog/2026/12/meal-planning-options.webp 'Pausing hides the planning surfaces without deleting a plan.')

Some limits you should know about:

- A planned meal is not a logged meal. Your calorie and macro totals count what you log, not what you planned.
- A batch’s nutrition is a snapshot from when you tracked it. If you edit the recipe later, a batch you already cooked does not change.
- Moving or replacing a planned meal does not edit anything you already logged.
- Suggestions and AI drafts are meant to help you decide. They are not advice about what you should eat.

## Try it

1. Open **Food**, tap **More options** and choose **Meal planning**, or find it in **Food → My meals**.
2. On **Batches**, tap **Track a batch** and pick a recipe you cooked this week.
3. On **Plan**, tap **Add to plan → Plan a meal** and reserve a serving for tomorrow’s lunch.
4. When you eat it, tap **Log portion** on the plan card, or open the **Planned today** card on Food and tap it there.
5. Before your next cook, use **Cooks → Plan to cook** and open **Shopping**.

If you are logging food by other means, [the many ways I log food in Musclog](/en/blog/2026/12/the-many-ways-i-log-food-in-musclog) covers the rest. For food you already logged and want to save for another day, see [cook once, eat twice](/en/blog/2026/12/cook-once-eat-twice-recipes-portions-and-leftovers). Saved for later is for food that is already in the diary. Meal planning is for the food you have not eaten yet.
