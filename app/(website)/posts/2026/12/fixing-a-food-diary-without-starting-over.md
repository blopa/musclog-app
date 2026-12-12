---
title: 'I ate more, less, or something different: fixing a food diary without starting over'
date: '2026-12-12'
category: 'product-updates'
description: 'A meal rarely goes exactly to plan. See how to add or edit a portion, split food between meals or days, and copy, move or combine diary entries in Musclog.'
tags: ['Musclog', 'Food Tracking', 'Calorie Counting', 'Nutrition', 'Open Source']
---

_Tracking food with Musclog · Part 2 of 5_

You weigh 40 g of cereal, log it, and start eating. Then you pour in another 17 g. Or you log lunch before realizing you ate less than you thought. A diary entry is a useful record, but meals keep changing after the first tap.

After three years of tracking everything I eat, I want a correction to fit the size of the change. Sometimes I want to add one ingredient. Sometimes I need to move half a meal to tomorrow. I built a few paths for those different fixes.

This is Part 2 of my series about tracking food with Musclog. [Part 1 covers finding and logging food](/en/blog/2026/12/the-many-ways-i-log-food-in-musclog). This post focuses on edits after something is already in the diary.

## Add a second helping to the same entry

For the cereal, the old approach would be to edit 40 g to 57 g and calculate the difference yourself. With **Increase portion**, open the food's ⋮ menu, choose the action, enter 17 g, then check what that amount adds before saving. The sheet shows both the added nutrition and the new total.

![The options menu of a logged food in Musclog, with Increase portion right under Edit](/images/blog/2026/12/increase-portion-menu.webp 'Choose Increase portion from a logged food’s menu.')

![The Increase portion sheet with 17 g typed. The card at the top reads Adding 17 g with +61 kcal, and the table below shows Now 40 g at 144 kcal and New total 57 g at 205 kcal](/images/blog/2026/12/increase-portion-typed.webp 'The sheet shows what 17 g adds and the resulting amount.')

Save, and the diary updates the existing entry. It keeps its meal and time, while the day's totals update too. The [full Increase portion guide](/en/blog/2026/12/add-more-to-a-food-you-already-logged-without-doing-the-math) covers units, portion chips and the numbers in the sheet.

If the cereal is part of a grouped meal, open the meal details and tap **+** beside the cereal. That adds to just that ingredient. The meal details stay open with the new totals, so you can adjust another ingredient from the same place.

![The details of a logged meal, Chicken rice bowl, with a + button on each ingredient row next to the pencil](/images/blog/2026/12/increase-portion-meal.webp 'Each ingredient in a logged meal has its own Increase portion action.')

If you ate less, open **Edit** and change the amount. Increase portion is for adding more. To change the size of an entire grouped meal, use **Adjust meal serving size**. Enter the new total and Musclog scales each ingredient proportionally.

## Split a portion between meals or days

Suppose you logged a full meal at lunch, then decide to save part for dinner tomorrow. Choose **Split meal**, set the percentage to move, and select the destination day and meal. The diary keeps the remainder where it was and sends the selected share to the destination. For a single food, choose **Split** from that food's menu. In either case, the chosen percentage becomes a new entry at the destination, and the original entry is reduced to the remainder.

For moving or copying a whole entry or meal, the same destination sheet gives you a date and meal to choose. **Move to another day** relocates the entry. **Copy to another day** adds a copy to the chosen day, alongside any entries already there. These actions help when the meal was right but its timing was different from what you first recorded.

## Make a bigger correction together

Long-press a diary entry to select it, then tap other entries to add them to the selection. A grouped meal selects as one unit. From **Actions**, you can change the selected portion, copy or move the selection, combine selected foods into a meal, or delete them.

Combining is handy when several separate ingredients should be one grouped meal in the diary. Choose **Combine into meal**, give it a name and confirm. To go back to individual diary entries later, open the group options and choose **Unpack meal**. The foods remain in the diary as separate entries.

If the same food appears more than once in a meal, open the meal section menu and choose **Merge duplicate foods**. Musclog combines matching entries into one entry with their total amount, after you confirm. This action applies to duplicate foods within that meal.

## Copy a previous day

If breakfast and lunch repeat, open the day menu and choose **Copy a previous day**. Pick a recent day, select the entries you want, and confirm. The copied foods are added alongside the entries already on the day you are viewing, so check the destination date before confirming.

The diary is easier to keep useful when a correction takes a few taps and keeps the parts of the record that were already right. Next, I’ll look at recipes and what happens when you make more than you can eat at once in [Part 3, about meals and leftovers](/en/blog/2026/12/cook-once-eat-twice-recipes-portions-and-leftovers).
