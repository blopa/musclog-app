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

[Part 1 covers finding and logging food](/en/blog/2026/12/the-many-ways-i-log-food-in-musclog), including how to get an entry in when you’re short on time.

## Add a second helping to the same entry

Open the cereal’s **⋮** menu and choose **Increase portion**. Type **17 g** and the sheet shows what the extra cereal brings, including 61 kcal, 1.8 g of protein, 13 g of carbs and 0.2 g of fat. The table puts the original 40 g at 144 kcal next to the new 57 g at 205 kcal.

![The options menu of a logged food in Musclog, with Increase portion right under Edit](/images/blog/2026/12/increase-portion-menu.webp 'Choose Increase portion from a logged food’s menu.')
![The Increase portion sheet with 17 g typed, showing 61 kcal added and a new total of 57 g at 205 kcal](/images/blog/2026/12/increase-portion-typed.webp 'The sheet shows what the extra cereal adds and the resulting total.')

Tap **Add 17 g** to update the existing entry. It keeps its meal and time, and the day’s totals update as well. The [full Increase portion guide](/en/blog/2026/12/add-more-to-a-food-you-already-logged-without-doing-the-math) covers the shortcut chips and how additions work in different units.

![Breakfast in the food diary before the addition, with wheat flakes at 40 g and 144 kcal](/images/blog/2026/12/diary-cereal-before.webp 'Before the top-up, breakfast totals 401 kcal.')
![The same wheat-flakes entry after the addition, at 57 g and 205 kcal](/images/blog/2026/12/diary-cereal-after.webp 'The extra 17 g brings breakfast to 462 kcal.')

If the cereal is part of a grouped meal, open the meal details and tap **+** beside the cereal. That adds to just that ingredient. The meal details stay open with the new totals, so you can adjust another ingredient from the same place.

![The details of a logged meal, Chicken rice bowl, with a + button on each ingredient row next to the pencil](/images/blog/2026/12/increase-portion-meal.webp 'Each ingredient in a logged meal has its own Increase portion action.')

If you ate less, open **Edit** and enter the amount you actually ate. To change the size of an entire grouped meal, use **Adjust meal serving size**. Enter the new total and Musclog scales each ingredient proportionally.

## Split a portion between meals or days

Suppose you logged a full meal at lunch and ended up eating half at dinner. Open the group’s **⋮** menu and choose **Split meal**. Set the percentage to move, choose the date and dinner as the target meal, and confirm. The diary keeps half under lunch and adds the other half under dinner. To split a single food, choose **Split** in that food’s menu.

![Split meal sheet with a target date, 50% selected and a choice of meal categories](/images/blog/2026/12/diary-split-meal.webp 'Set the share to move, then choose its day and meal.')

To relocate a whole meal, choose **Move to another day**. To repeat it, choose **Copy to another day** and pick the destination day and meal. For a single food, those options are called **Move** and **Copy**.

## Make a bigger correction together

Long-press a diary entry to select it, then tap other entries to add them to the selection. A grouped meal selects as one unit. From **Actions**, you can change the selected portion, copy or move the selection, combine selected foods into a meal, or delete them.

![Two diary entries selected, with their combined calories and the Actions button in the bottom bar](/images/blog/2026/12/diary-bulk-selection.webp 'Select a whole meal and an individual food to work on them together.')

Combining is handy when several separate ingredients should be one grouped meal in the diary. Choose **Combine into meal**, give it a name and confirm. To go back to individual diary entries later, open the group options and choose **Unpack meal**. The foods remain in the diary as separate entries.

If the same food appears more than once in a meal, open that meal section’s menu and choose **Merge duplicate foods**. Confirm to turn matching entries in the section into one entry with their total amount.

## Copy a previous day

If breakfast and lunch repeat, open the **Day summary** menu and choose **Copy a previous day**. Pick a recent day, select the entries you want, and confirm. The copied foods are added alongside the entries already on the day you’re viewing.

The diary is easier to keep useful when a correction takes a few taps and keeps the parts of the record that were already right. Next, I’ll look at recipes and what happens when you make more than you can eat at once in [Part 3, about meals and leftovers](/en/blog/2026/12/cook-once-eat-twice-recipes-portions-and-leftovers).

If you’re starting with a meal photo or a package, [Part 4 covers checking a photo estimate or scanned label before logging](/en/blog/2026/12/from-a-meal-photo-or-nutrition-label-to-a-food-log-i-can-check). The series ends with [Part 5, on numbers that do not add up and what happens to your log afterward](/en/blog/2026/12/when-food-data-looks-wrong-and-what-i-do-with-the-numbers).
