---
title: 'When food data looks wrong, and what I do with the numbers afterward'
date: '2026-12-12'
category: 'product-updates'
description: 'A product says 190 kcal and its macros say 420. See how Musclog flags numbers that do not add up, and how the diary, targets, charts and Weekly Review use your food log afterward.'
tags: ['Musclog', 'Food Tracking', 'Calorie Counting', 'Nutrition', 'Open Source']
---

_Tracking food with Musclog · Part 5 of 5_

You scan a packet, the app shows the calories, and something feels off. The number is tiny for a food that is mostly oats, nuts and sugar. If you log it anyway, the mistake goes into your day, your weekly average and every chart built on top of it.

Food databases are filled in by people and imports, so I don't expect every entry to be right. After three years of tracking everything I eat, I want the app to tell me when the numbers disagree with each other, and then let me decide.

## Calories that don't match the macros

Protein, carbs, fat and fiber each carry a known amount of energy, so the macros give a second opinion on the calories. When an online product you haven't saved yet states calories more than 30% above or below what its macros suggest, Musclog shows a warning on the food details.

In this example the product claims 190 kcal per 100 g. Its macros work out to 420 kcal.

![Food details for a sample granola with a warning that the calories do not match the macros and a link to update to 420 kcal per 100 g](/images/blog/2026/12/nutrition-mismatch-warning.webp 'The stated calories stay as they are until you choose to change them.')
![The same sample granola after accepting the inferred value, now showing 189 kcal for the serving](/images/blog/2026/12/nutrition-mismatch-fixed.webp 'After tapping Update, the 45 g serving shows 189 kcal instead of 86.')

Tap **Update to 420 kcal** and the screen uses that figure. If you have the package and it agrees with the stated number, leave it alone. A warning means the figures disagree. It does not say which one is wrong.

A few related cases:

- **No calories, but macros are there:** Musclog works the calories out from the macros.
- **Every macro is zero:** you can ask it to **Try another source**.
- **No nutrition data at all** on an Open Food Facts product: the screen says so and lets you type it in.

Fields from online sources are locked by default. If you often correct them against the package, turn on **Always allow food editing** in **Settings → Food and nutrition**.

## Fiber, extra nutrients and badges

Carbohydrate labels are not consistent. US labels include fiber in total carbs, while EU labels list it separately. Musclog converts each source to one convention when it saves a food, and compares your carb target against carbs without fiber. When you type a food yourself, the **Carbs include fiber** setting tells it which kind of label you are reading. I wrote more about [net and total carbs on US and EU labels](/en/blog/2026/11/net-carbs-vs-total-carbs-us-and-eu-labels).

The details screen also lists extra nutrients such as fiber and sugars when the food has them, and shows Nutri-Score, NOVA or Eco-Score badges when the source provides them. A missing badge only means the data isn't there.

AI meal estimates get their own check. The app compares each new ingredient's calories with its macros and weight, and asks the model once more about the ones that don't fit. It does not catch everything, so the [review step from Part 4](/en/blog/2026/12/from-a-meal-photo-or-nutrition-label-to-a-food-log-i-can-check) still matters.

## Reading the day

Once the entries are in, the diary can group them by meal or by the time you ate them. Choose under **Settings → Food and nutrition → Food diary**. The same place has **Compact view**, which hides empty meals and shows denser entries.

![The food diary grouped by time, with entries under 8 AM and 1 PM and totals for each](/images/blog/2026/12/nutrition-diary-by-time.webp 'Grouping by time changes the layout, not the day’s total.')

The arrows at the top move between days, and the date picker marks which days have something on them.

An empty day is ambiguous: you might have forgotten to log, or you might have eaten nothing on purpose. Turn on **Fasting days** in Food and nutrition and an empty day can be marked as a fast. It then counts as a real 0 kcal day in averages and streaks, while unmarked empty days are left out. For today, the option appears from 8 PM.

## Targets, with a few warnings

A calorie and macro goal can work in three ways:

- **Manual:** you set the numbers and they stay until you edit them.
- **Daily:** Musclog recalculates them each day from your stats and goal date.
- **Weekly:** you review and approve new targets each week.

Musclog can calculate a starting point from your profile. It warns you about a target below its minimum, a cut while your weight is in the underweight range, or a target weight that would put you there. These are warnings, and Musclog is not a medical device. A doctor or dietitian is the person to ask about any of them.

Goals also come with check-ins, listed in Goals management, so you can look back at how a goal is going. If you would rather track without watching numbers, **Intuitive tracking mode** hides the tracked amounts on the daily summary card.

## What happens at the end of the week

**Progress** shows average daily intake, the weight trend, calorie and macro charts, and views that put them next to each other, over ranges from seven days to everything. The trend line is the one I would look at instead of a single weigh-in.

![The weight trend card showing a trend line through individual scale weights and the seven day change](/images/blog/2026/12/nutrition-weight-trend.webp 'The dots are weigh-ins and the line is the trend.')

**Weekly Review** compares what you ate and how your weight moved with your current targets. You can apply its recommendation, edit it or keep what you have, and nothing changes until you choose. It needs food logged on at least five of the seven days and at least three weigh-ins. In the demo week below, food is logged every day but there are only two weigh-ins, so the figures are labelled **Estimate**.

![The nutrition half of the Weekly Review with seven of seven food days, two of seven weigh-ins and a table of current and estimated targets](/images/blog/2026/12/nutrition-weekly-review.webp 'With too few weigh-ins, the review says what is missing.')

If you edit a recommendation and the macros add up to a different number from the calorie target, the editor tells you and offers to use the macro total.

## Keeping the habit manageable

The rest is smaller, and each piece is there so that tracking asks less of me:

- **Reminders:** a nightly nutrition overview and a note when the Weekly Review is ready, both under **Settings → Notifications** on a phone.
- **Home prompts:** an evening water reminder and a daily supplement check, set up in **Appearance and home**.
- **Widgets:** today's calories and macros, or 30 days of logging and workouts, on your Android or iOS home screen.
- **Health Connect and Apple Health:** open **Health Connect** or **Apple Health** in Settings and turn on **Connect health data** to read weight and activity and write your food entries. Your log in Musclog stays the one that counts.
- **App lock:** ask for your fingerprint, face or PIN before the nutrition screens open. The nutrition widget still shows its totals with the lock on, so leave it off your home screen if that matters to you.

## The end of the series

That is how I track food: get it in however I can, fix it when the meal changes, keep what I cook again, check what a camera or an AI suggests, and question numbers that don't add up.

If you arrived here first, the series starts with [the many ways I log food](/en/blog/2026/12/the-many-ways-i-log-food-in-musclog), followed by [fixing a diary without starting over](/en/blog/2026/12/fixing-a-food-diary-without-starting-over), [recipes, portions and leftovers](/en/blog/2026/12/cook-once-eat-twice-recipes-portions-and-leftovers) and [meal photos and nutrition labels](/en/blog/2026/12/from-a-meal-photo-or-nutrition-label-to-a-food-log-i-can-check).

_The screenshots use demo data. The sample granola is a made-up product with deliberately wrong calories, served to the app in place of a real database entry._
