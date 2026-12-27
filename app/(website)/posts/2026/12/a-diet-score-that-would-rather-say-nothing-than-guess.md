---
title: 'A weekly diet score that would rather say nothing than guess'
date: '2026-12-27'
category: 'nutrition'
description: 'Diet balance looks at your last seven days of food and scores fiber, vitamins, minerals, saturated fat, sodium, sugar and protein. When your food data has holes, it says so.'
tags: ['Musclog', 'Nutrition', 'Food Tracking', 'Privacy', 'Open Source']
---

Musclog has always been good at telling me how much I ate. Calories, protein, carbs, fat. It said very little about what that food was made of. I could hit every macro target for a week on food with hardly any fiber in it, and the app would have looked perfectly happy.

So there is a new card on the Progress screen, called Diet balance. It arrives in Musclog 2.23.11.

![The Diet balance card on the Progress screen, showing a score of 81 out of 100, a bar for each of its six parts and a suggestion to eat more fiber](/images/blog/2026/12/diet-balance-card.webp 'A score, six bars and one suggestion. These screenshots use demo data.')

## What gets scored

It looks at your last seven full days. Today is left out, because a day that is half logged would drag everything down. A day only counts if it has at least 1,000 kcal in it, and you need four of those before there is any score at all.

The hundred points are split like this:

| Part                  | Points | Full points when                     |
| --------------------- | ------ | ------------------------------------ |
| Fiber                 | 25     | 14 g or more per 1,000 kcal          |
| Vitamins and minerals | 20     | each one reaches its daily reference |
| Sodium                | 20     | 1,100 mg or less per 1,000 kcal      |
| Saturated fat         | 15     | 8% of your energy or less            |
| Total sugar           | 10     | 10% of your energy or less           |
| Protein               | 10     | 1.6 g or more per kilogram of you    |

Each part loses points gradually as you move away from its line, so being a little over on sodium costs a little. For protein, the kilograms are your goal weight if you set one, and otherwise your current weight, capped by your height.

The vitamins and minerals part covers twelve of them, with daily references by age and sex from the US National Institutes of Health. Each one stops counting at 100%, so a mountain of vitamin C cannot cover for very little vitamin D.

These lines are choices I made for a weekly overview. They are not a medical standard, and a score of 81 is not a diagnosis of anything.

Tapping "See breakdown" shows the numbers behind each bar, the individual vitamins and minerals, and anything that averaged under half of its reference that week.

![The Diet balance breakdown, listing fiber, vitamins and minerals, saturated fat, sodium and total sugar with the measured value and target under each](/images/blog/2026/12/diet-balance-breakdown.webp 'Every bar says what was measured and what it was compared to')
![The list of twelve vitamins and minerals, where vitamin D sits at 26% of its reference and is called out above the rest](/images/blog/2026/12/diet-balance-micronutrients.webp 'Vitamin D was the weak spot in this week')

## Missing is not zero

This is the part I care about most. Food data is full of holes. A label gives calories and macros and says nothing about potassium. Somebody added a product to a public database and stopped after the protein.

If I counted every hole as zero, the score would mostly measure how thorough other people are with their data entry. Some databases even write 0 when nobody filled the field in, so a food with carbs and "0 g fiber" from Open Food Facts counts as unknown too.

So each part is judged only when foods making up at least 70% of your calories actually state it. Otherwise it shows as "Not tracked" and is left out. If the parts that can be judged add up to fewer than 70 of the 100 points, there is no score.

![The Diet balance card saying there is not enough nutrient data, with vitamins, saturated fat, sodium and sugar marked as not tracked and a list of the foods that are missing them](/images/blog/2026/12/diet-balance-missing-data.webp 'No score, but it shows what it knows and which foods have the gaps')

The card names the foods with the most calories that are missing details, so you know which ones are worth fixing. You can edit a food and copy the values from its label, or pick an entry from USDA or the Canadian Nutrient File, which tend to fill in much more.

## Where it stands

It is all worked out on your phone, from what you already logged. There is no AI in it and nothing is sent anywhere.

It is still a rough tool. It knows nothing about supplements you did not log, about how much of a mineral your body actually absorbs, or about the week you spent ill. I read it as a nudge: the card names the one part costing the most points, and that is usually enough to change what goes in the shopping basket.

If you would rather not have a number about your food at all, turn off "Show diet balance" in Settings, under Tracking preferences. It also stays hidden in intuitive eating mode, behind the nutrition lock and if you only track workouts.

The code is on [GitHub](https://github.com/blopa/musclog-app), including every threshold above, so if you think one of them is wrong, you can tell me exactly which.
