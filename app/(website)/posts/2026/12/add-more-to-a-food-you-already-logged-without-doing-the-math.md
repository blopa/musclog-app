---
title: 'Add more to a food you already logged, without doing the math'
date: '2026-12-11'
category: 'product-updates'
description: "Poured 17 g more cereal into a bowl you already logged? Musclog's new Increase portion adds it to the entry you have, shows what the extra brings before you save, and keeps the entry's time and meal. Here is how it works and what it does not do."
tags: ['Musclog', 'Food Tracking', 'Calorie Counting', 'UX', 'Open Source']
---

You pour a bowl of cereal and milk, log both, and start eating. The cereal runs out before the milk does, so you pour in a bit more. 17 g, say.

Until now, logging that meant opening the entry, remembering it said 40 g, adding 17 in your head and typing 57. It is not hard, but it is exactly the kind of small chore that makes people stop logging the second helping. So there is a new option for it: **Increase portion**.

## How it works

1. In the food diary, tap **⋮** on the food.
2. Tap **Increase portion**. It sits right under Edit.
3. Type how much you added, or tap one of the chips.
4. Tap **Add 17 g**.

![The options menu of a logged food in Musclog, with Increase portion right under Edit](/images/blog/2026/12/increase-portion-menu.webp 'Increase portion is the second option in the menu.')

The sheet is built around the number you type:

- **At the top, what you are adding.** The card reads "Adding 17 g" and shows what those 17 g bring: +61 kcal, +1.8 g protein, +13 g carbs, +0.2 g fat. It changes as you type.
- **In the middle, the amount.** The field is ready to type in as soon as the sheet opens. The **−** and **+** buttons step by 5 g.
- **Chips for the usual cases.** _Half again_ and _Same again_ add half or all of what you logged. If the food has its own portions (a slice, a cup, a scoop), up to three of them are there too.
- **At the bottom, before and after.** A small table shows the entry now and the new total, side by side.

![The Increase portion sheet with 17 g typed. The card at the top reads Adding 17 g with +61 kcal, and the table below shows Now 40 g at 144 kcal and New total 57 g at 205 kcal](/images/blog/2026/12/increase-portion-typed.webp 'Typing 17: the card shows what the 17 g add, the table shows where the entry ends up.')
![The same sheet after tapping Half again, which selects the chip and fills in 20 g](/images/blog/2026/12/increase-portion-half-again.webp 'Half again on a 40 g entry adds 20 g.')

The figures add up on screen. The numbers in the card are worked out from the rounded figures in the table, so Now plus what you are adding always equals New total, even after rounding.

When you save, **the same entry is updated**. No second line appears in the diary, and the entry keeps the time you logged it and its meal. The cereal line simply says 60 g now, and the day's totals move with it.

![The food diary before: Cereal, wheat flakes at 40 g and 144 kcal](/images/blog/2026/12/increase-portion-diary-before.webp 'Before: 40 g.')
![The food diary after: the same cereal entry at 60 g and 215 kcal, and the day total up from 1582 to 1653 kcal](/images/blog/2026/12/increase-portion-diary-after.webp 'After Half again: 60 g, same entry, same meal.')

## Why the big card shows the addition

My first version had it the other way round. The big card showed the new total, and what you were adding was a line of small text above it. When I looked at the screenshots, the number in the field (17) and the big number on screen (the 57 g total) were not the same thing, and it took a second to see which one the field controlled. Now the big card follows the field, and the total sits in the table under it with the old amount right beside it.

## It adds in the unit you logged

The amount is added in the entry's own unit, so you never have to convert anything:

- **Grams**, or **ounces** if you use imperial units. With ounces the buttons step by half an ounce.
- **Servings**, for a food whose nutrition is per serving. The buttons step by half a serving.
- **The volume you typed.** If you logged 250 ml of milk and add 100 ml, the entry becomes 350 ml. Musclog scales the grams by the same ratio, so it does not need to know how dense milk is.

A food you logged as a number of its portions ("2 slices") is stored in grams once you add to it, the same way the Edit screen does it.

## Inside a logged meal

When a meal is logged as one item, each food in it gets its own **+** in the meal's details. The details stay open after you add, with the totals updated, so you can top up the cereal and then the milk without going back to the diary.

![The details of a logged meal, Chicken rice bowl, with a + button on each ingredient row next to the pencil](/images/blog/2026/12/increase-portion-meal.webp 'Each food in a logged meal has its own +.')

## What it does not do

- **It only adds.** If you ate less than you logged, use Edit.
- **It is in the ⋮ menu and inside meals**, not on a single food's details screen.

If you sync nutrition to Health Connect or Apple Health, the new amount goes there like any other edit. In intuitive eating mode the calorie and macro figures stay hidden: the card is blurred and the table shows only the amounts.

Musclog is open source, and Increase portion works on Android, iOS and the web version of the app.
