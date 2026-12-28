---
title: "My phone's AI couldn't count vitamins, so I gave it a lookup table"
date: '2026-12-28'
category: 'machine-learning'
description: "Musclog's on-device AI now takes calories, macros, vitamins and minerals from a Canadian food table instead of making them up. Here is where it started, how far it got, what it costs and what is still wrong."
tags: ['Musclog', 'On-device AI', 'Benchmark', 'Nutrition', 'Food Tracking', 'AI', 'Open Source']
---

In November [Musclog's AI started running on your phone](/blog/2026/11/musclogs-ai-now-runs-on-your-phone). It is private, free and offline, and it is very small. I wrote then that its weakest part was the numbers. This post is about what I did with that, and about how much salt you should still take it with. Around fifty grains.

## Where it started

You photograph a plate. The model names each food and guesses how many grams of it there are. If you already had that food saved, you got your own numbers. If you didn't, the model had to recite a nutrition label from memory.

On ten everyday foods it was off by a median of 43% on calories and 35% on protein. That was the best of the ways I found to ask. Vitamins and minerals were simply missing.

## What I tried first, and threw away

The obvious fix for vitamins was to ask the model for them. I did, on 40 everyday foods, and scored it by simulating days of 12 foods: does the day's total land within 30% of the truth?

The small model that ships by default managed it on 0 to 11% of days. Giving every food the median value of all the others did better, at 17 to 20%. Mostly it answered zero, which is worse than saying nothing, because "no iron" and "I don't know" are different things.

The bigger optional model reached 39%, against 23% for that median guess. It also put sodium at a fifth of the real value and vitamin D at 25 to 120 times too much. I built the feature, and removed it the next day.

## Where it got to

A small model is decent at saying "that is rice". It is bad at knowing what is in rice. So now it only does the first part.

The numbers come from a trimmed copy of Health Canada's [Canadian Nutrient File](https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109): 5,894 foods with 21 nutrients, built into the app.

```mermaid
flowchart TD
    A[The model names a food and guesses the grams] --> B{Do you already have this food?}
    B -- yes --> C[Your numbers]
    B -- no --> D{Is there a close name in the table?}
    D -- yes --> E[The table's calories, macros, vitamins and minerals]
    D -- no --> F[The model's own calories and macros, no vitamins]
```

On food names I had not tuned the matching on, this is how often a simulated day's vitamins and minerals landed within 30% of the truth:

| Food names            | With the table | The bigger (1.2B) model guessing | Foods the table answered |
| --------------------- | -------------: | -------------------------------: | -----------------------: |
| UK composition table  |            42% |                              22% |                      59% |
| US survey foods       |            56% |                              36% |                      78% |
| Short US survey names |            57% |                       not tested |                      89% |

That is between one and a half and two times as good, depending on the list. It also means that four to six days in ten are still further off than 30%. For calories, the table lands within 25% for 50 to 60% of the foods it answers.

It also helps with food you already had. After you log a meal, vitamins and minerals missing from a saved food get filled from the closest entry, including foods you typed in yourself. It only fills blanks, never replaces a value you have, and only when the calories agree within 25%.

### Other languages

The table is in English and French. For the other eight languages the app now builds food names from translations of the parts they are made of ("rice", "white", "cooked").

This probably matters less than it sounds. The app also asks the model for an English name, searches with both, and takes the better match, so the new names matter most when there is no English one. I tested that case with 225 food names in the nine other languages. With names in your own language, 27 to 56% of foods get a match and 20 to 44% get one with calories close to right. With English names only, 0 to 7% got a match. The translations are machine made and nobody has proofread them.

### Nutrition labels

The same week, label scans got a much bigger jump. The model no longer gets the last word: code reads the table on the label and accepts an answer only when the fat, carbs and protein add up to the printed energy.

On the label photos I built it with, the small model used to get energy and all three macros right on 1 of 78, and now gets 62. On 73 labels I had kept aside it went from 5 to 55. I only counted labels whose numbers the text recognition could read at all. Check the result anyway: on the kept-aside labels, 7 of the 62 readings the code accepted were wrong. Turkish and Russian labels do worst.

## The trade-offs

**Everyone carries the table.** It adds about 2.4 MB to the installed app and 0.8 MB to the download, even if you never turn on the on-device AI.

**A wrong match looks more convincing than a guess.** The matching compares words. While building it, "oatmeal" found a cookie, "red wine" found vinegar, "bacon" found turkey bacon and "milk" found chocolate milk. I added everyday names to fix the ones I caught. I did not catch them all, and a wrong entry gives you a full, tidy set of wrong numbers. The review does not show which entry was used. You see the AI's name for the food, so a bad match only shows up as strange numbers.

**It is a Canadian table.** Your supermarket's products and your grandmother's stew are not in it. Vitamins D, E and K stay weak.

**The app now writes into your food for you.** Filling gaps happens after you log, with no review screen.

**Cloud models work differently.** They don't use the table. After you log, the app quietly asks the same model a second time for vitamins and minerals. Those are still a model's estimates, however confident they look.

## What is still wrong

The grams. In the [November tests](/blog/2026/11/i-tested-seven-ways-to-run-musclogs-ai-on-your-phone-and-kept-two-models), the model's weight guesses were the biggest source of error: taking the weights from a list of typical portions cut the median calorie error from 86% to 56% (the list came from the same dataset as the test, so read that gently). That is still not in the app. The plate the model guessed at 20 g weighed 125 g, and no table fixes that.

And these tests flatter the whole thing. They feed the matching a correct food name, so the model calling your tomatoes grapes adds its own error on top. All of it ran on my laptop. I have not measured any of it on a phone.

## So, fifty grains

Use it to get a meal into your diary quickly, then look at it before you believe it. Check the food name first, the grams second and the numbers third. A food you pick or save yourself wins next time.

I updated the [Terms](/terms) and the [Privacy Policy](/privacy) to say the same thing in more serious words, and to spell out what the app sends when you use a cloud model.

_Nutrient data: Canadian Nutrient File, Health Canada, 2026. Health Canada has not reviewed or endorsed Musclog._
