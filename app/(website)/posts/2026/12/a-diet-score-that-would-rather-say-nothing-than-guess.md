---
title: 'A weekly diet score that would rather say nothing than guess'
date: '2026-12-27'
category: 'nutrition'
description: 'How Musclog 2.23.11 works out Diet balance: the six parts, a worked example, where each line comes from, what the research does and does not show, and the trade-offs I made.'
tags: ['Musclog', 'Nutrition', 'Food Tracking', 'Research', 'Privacy', 'Open Source']
---

Musclog has always been good at telling me how much I ate. Calories, protein, carbs, fat. It said very little about what that food was made of. I could hit every macro target for a week on food with hardly any fiber in it, and the app would have looked perfectly happy.

So there is a new card on the Progress screen, called Diet balance. It arrives in Musclog 2.23.11.

![The Diet balance card on the Progress screen, showing a score of 81 out of 100, a bar for each of its six parts and a suggestion to eat more fiber](/images/blog/2026/12/diet-balance-card.webp 'A score, six bars and one suggestion. These screenshots use demo data.')

This post is the long version. It covers how the number is worked out, where each threshold comes from, what the research behind diet scores does and does not show, and the trade-offs I made to get something I could ship. I tried to mark which lines come from a reference and which ones are my own call, because a score that hides that is not worth much.

## What gets scored

It looks at your last seven full days. Today is left out, because a day that is half logged would drag everything down. A day only counts if it has at least 1,000 kcal in it, and you need four of those before there is any score at all.

The hundred points are split like this:

| Part                  | Points | Full points when                     | No points at                    |
| --------------------- | ------ | ------------------------------------ | ------------------------------- |
| Fiber                 | 25     | 14 g or more per 1,000 kcal          | 0 g                             |
| Vitamins and minerals | 20     | each one reaches its daily reference | 0% of the references            |
| Sodium                | 20     | 1,100 mg or less per 1,000 kcal      | 2,000 mg or more per 1,000 kcal |
| Saturated fat         | 15     | 8% of your energy or less            | 16% of your energy or more      |
| Total sugar           | 10     | 10% of your energy or less           | 25% of your energy or more      |
| Protein               | 10     | 1.6 g or more per kilogram of you    | 0 g, with 5 points at 0.8 g/kg  |

Each part loses points gradually as you move away from its line, so being a little over on sodium costs a little. For protein, the kilograms are your goal weight if you set one, and otherwise your current weight, capped by your height. If you have never logged a weight, protein is judged as a share of your energy instead, from 0% to 15%.

The vitamins and minerals part covers twelve of them: potassium, calcium, iron, magnesium, zinc, vitamins A, C, D, E and K, vitamin B12 and folate. Each one stops counting at 100%, so a mountain of vitamin C cannot cover for very little vitamin D. You need at least six of the twelve to be known before the part is scored at all.

Tapping "See breakdown" shows the numbers behind each bar, the individual vitamins and minerals, and anything that averaged under half of its reference that week.

![The Diet balance breakdown, listing fiber, vitamins and minerals, saturated fat, sodium and total sugar with the measured value and target under each](/images/blog/2026/12/diet-balance-breakdown.webp 'Every bar says what was measured and what it was compared to')
![The list of twelve vitamins and minerals, where vitamin D sits at 26% of its reference and is called out above the rest](/images/blog/2026/12/diet-balance-micronutrients.webp 'Vitamin D was the weak spot in this week')

## How a week becomes a number

An example makes this easier than a formula. Say you ate about 2,200 kcal a day for seven days and weigh 75 kg. Per day, on average: 24 g of fiber, 3,300 mg of sodium, 24 g of saturated fat, 70 g of sugar and 120 g of protein. Your foods mostly came without vitamin data.

| Part          | Worked out                                   | Points     |
| ------------- | -------------------------------------------- | ---------- |
| Fiber         | 24 g ÷ 2,200 kcal × 1,000 = 10.9 g per 1,000 | 19.5 of 25 |
| Sodium        | 3,300 mg ÷ 2,200 kcal × 1,000 = 1,500 mg     | 11.1 of 20 |
| Saturated fat | 24 g × 9 kcal = 216 kcal, 9.8% of energy     | 11.6 of 15 |
| Total sugar   | 70 g × 4 kcal = 280 kcal, 12.7% of energy    | 8.2 of 10  |
| Protein       | 120 g ÷ 75 kg = 1.6 g/kg                     | 10 of 10   |
| Vitamins      | not enough foods state them                  | not judged |

Those add up to 60.4 points out of the 80 that could be judged. The score is 60.4 ÷ 80 × 100, which is 75. That lands in "Solid balance", and the card says "Partial coverage (80/100 pts tracked)" because a fifth of the score could not be judged. The part that cost the most was sodium, about 9 points, so that is the line the card shows under the bars. I ran this exact week through the app's own scoring code to make sure the arithmetic above is what it does.

Two details that matter:

- **Rescaling.** The score is points earned divided by points judged, not by 100. Otherwise a part with no data would act like a zero.
- **Bands.** 80 and up reads "Strong balance", 60 to 79 "Solid balance", 40 to 59 "Moderate balance" and under 40 "Room to diversify". I picked those cut-offs. There is no "bad" band and nothing turns red.

A change of less than 5 points from the week before is shown as "similar to last week". Five is my own number for what counts as noise.

## Where each line comes from

This is the part I would want to read if it were someone else's score.

**Fiber, 14 g per 1,000 kcal.** The US Dietary Guidelines give 14 grams of fiber per 1,000 calories, which they took from the Institute of Medicine's adequate intake. It is a density, so it scales with how much you eat and a cut or a bulk does not move the target in an odd way. One correction to my own notes: I first wrote this down as an HEI figure. The Healthy Eating Index has no fiber component, so I fixed that in the documentation.

**Sodium, 1,100 to 2,000 mg per 1,000 kcal.** These are the marks the Healthy Eating Index uses for its sodium component: full score at 1.1 g per 1,000 kcal and zero at 2.0 g. For comparison, the WHO suggests under 2,000 mg of sodium a day, about 5 g of salt. At 2,000 kcal my zero mark is 4,000 mg, double that. It is forgiving at the bottom on purpose, so that a typical diet lands somewhere in the middle of the bar instead of at nothing.

**Saturated fat, 8% to 16% of energy.** Again the Healthy Eating Index marks. WHO says to keep it under 10%. So my full-points line is stricter than WHO and my zero line is looser. I used the HEI curve because it is a published, consistent shape.

**Total sugar, 10% to 25% of energy.** This is the weakest line, and I say so on purpose. The guidance is about free or added sugars, and WHO's recommendation is to keep them under 10% of energy, with under 5% as a further target. Food data almost never separates added sugar from the sugar in fruit and milk. So I score total sugar, I only gave it 10 points, and I set the zero mark at 25% so that a diet with a lot of fruit is not punished much. When added sugar becomes available in the data, it will replace this part.

**Protein, 0.8 to 1.6 g per kg.** 0.8 g/kg is the RDA, the amount that meets the needs of nearly all adults. It is a floor to avoid a shortfall, not a target for someone who lifts. For the top mark I used a 2018 meta-analysis by Morton and colleagues of 49 trials. It found that the benefit of extra protein on muscle gained during resistance training levelled off at around 1.6 g per kg per day. The confidence interval on that figure is wide, roughly 1.0 to 2.2, so 1.6 is a rounded middle and not a cliff. The studies were about people doing resistance training, and I apply the same line to everyone. I did it because Musclog is a lifting app, but it is a choice.

**Vitamins and minerals, NIH references by age and sex.** The targets come from the Dietary Reference Intakes that the US National Academies publish and the NIH Office of Dietary Supplements summarises. They differ by age and sex where it matters. Iron is the clearest case: 8 mg a day for men, 18 mg for women aged 19 to 50, then 8 mg again. Potassium is 3,400 mg for men and 2,600 mg for women, as adequate intakes. Musclog uses five age bands (16 to 18, 19 to 30, 31 to 50, 51 to 70, and 71 and over). If you set "other" as your sex it uses the middle of the two tables. If you never gave a birthday it uses the 19 to 30 table, and it does not show you that age anywhere.

I did not use the single "Daily Value" numbers from US food labels. They are one-size-fits-all, and they would give a different answer for the same person. Vitamin D is 15 µg for ages 16 to 70 in the NIH tables (20 µg from 71), against 20 µg on the label. Zinc is 11 mg for men and 8 mg for women, against one 11 mg label figure. Magnesium runs from 310 to 420 mg by age and sex, against one 420 mg label figure.

## What the science says, and what it does not

The idea of scoring a whole diet is well established. The Healthy Eating Index, built by the US Department of Agriculture and the National Cancer Institute, scores adherence to the Dietary Guidelines out of 100 across 13 components. Reviews of cohort studies find that people who score in the top group on indexes like it die from any cause less often than people in the bottom group. The figure I took from my notes is in the region of 20%. Those are observational studies, so they show an association and not a cause.

Three things to take from that without overreading it.

**Those indexes mostly score food groups, and Musclog does not know about food groups.** The Healthy Eating Index counts vegetables, whole fruit, whole grains, beans, seafood and so on. Musclog stores nutrients per food and no food group for each one. Giving every saved food a group would need a database change and a way to tag foods in ten languages, and I did not want to do that by guessing. So Diet balance is a nutrient score. Fiber is standing in for "plants" and sodium for "processed". That is a rough stand-in, and it can be fooled: a fiber supplement and a bowl of lentils both read as fiber.

**Nobody has shown that this particular score predicts anything.** The studies above are about other indexes. I borrowed their marks where they exist. I have not tested Diet balance against health outcomes, and I cannot, because the app has no server and I never see anyone's diary.

**One day tells you little.** Research on dietary assessment keeps finding that a single day is a poor picture of how someone usually eats, and that vitamins and minerals vary more from day to day than calories or macros do. The National Cancer Institute built statistical methods for estimating usual intake for that reason. I cannot run those on a phone, so I went with a week, and with a minimum of four logged days. A week is a compromise. For some vitamins even a week is thin.

None of this is medical advice. The card says that it "summarizes how your logged nutrients compare to public dietary reference ranges". It does not diagnose anything, and a low number does not mean a deficiency. A deficiency is found with a blood test.

## Missing is not zero

This is the part I care about most. Food data is full of holes. A label gives calories and macros and says nothing about potassium. Somebody added a product to a public database and stopped after the protein.

If I counted every hole as zero, the score would mostly measure how thorough other people are with their data entry. So each part is judged only when foods making up at least 70% of your calories actually state it. Otherwise it shows as "Not tracked" and is left out. If the parts that can be judged add up to fewer than 70 of the 100 points, there is no score.

![The Diet balance card saying there is not enough nutrient data, with vitamins, saturated fat, sodium and sugar marked as not tracked and a list of the foods that are missing them](/images/blog/2026/12/diet-balance-missing-data.webp 'No score, but it shows what it knows and which foods have the gaps')

The card names the foods with the most calories that are missing details, so you know which ones are worth fixing. You can edit a food and copy the values from its label, or pick an entry from USDA or the Canadian Nutrient File, which tend to fill in much more.

Getting "unknown" right took more rules than I expected:

- **A real zero is kept.** A food that states 0 g of sodium counts as 0 g of sodium. Only a missing value is unknown.
- **Some zeros are not real.** Some databases write 0 when nobody filled the field in. Open Food Facts and the Musclog barcode database do this with fiber, so a food with carbs and "0 g fiber" from those sources counts as unknown.
- **Some zeros can be proved.** Musclog stores carbs including the fiber in them. A food with 0 g of carbs therefore has 0 g of fiber and 0 g of sugar. A food with 0 g of fat has 0 g of saturated fat. Without this, a plain chicken breast or a spoon of olive oil would make days look incomplete for no reason.
- **Old entries.** Before this release, some foods were saved with 0 for sugar, sodium or saturated fat when the real answer was "not stated". That happened with AI meals and with some barcode and database foods. I cleaned those foods once when the app starts, but each diary entry keeps its own encrypted copy of the values, and that copy still has the old zero. So for those sources, a zero in an old entry only counts if the food as it is now also says zero. Otherwise it is unknown.

## The trade-offs

Every item here was a choice between two imperfect options.

**I scored the pooled week, not an average of daily scores.** Averaging seven daily scores treats a day of 1,100 kcal and a day of 3,000 kcal alike. Pooling the week weighs each meal by its calories, so one salty takeaway counts as much as its share of the week and no more. The cost is that the score is harder to explain than "the average of your days".

**I dropped two parts from my first design.** My first draft had eight parts, including a potassium to sodium ratio (5 points) and trans fat (5 points). I took out the ratio because it counted sodium twice: sodium already has 20 points and potassium is already one of the twelve vitamins and minerals. I took out trans fat because very few foods state it. Barcode foods, AI estimates and the built-in foods mostly do not, so it would have been "unknown" for most people. The 10 points went to fiber and sodium, which every source can fill in.

**Vitamins and minerals are daily amounts, not per calorie.** The other parts are densities. For vitamins I used the daily reference, because your need for iron does not shrink when you eat less. The consequence is real: on a cut, with fewer calories, it is harder to reach 100% of everything. A cutting week will tend to lose some points here. I think that is true to the nutrition, and some people will find it unfair.

**Foods that state a vitamin for part of the day are scaled up.** If foods making up 75% of your calories state vitamin C, I take that amount and scale it by the missing 25%. That assumes the unstated food looks like the stated food. It can be wrong in both directions, which is why the 70% gate exists: the less I scale, the less it matters.

**A 1,000 kcal day counts as a complete day.** I wanted a floor that stops a single logged breakfast from being scored against a whole day's vitamin needs. But 1,000 kcal is a crude test of "you logged everything". A day where you logged 1,200 of 3,000 kcal still counts. I thought about a "day complete" button. It needs a new value stored per day, a database migration and backup support, so I left it for later. The flip side is that someone on a very low calorie plan, or someone fasting, will see days left out.

**It scores nutrients, not foods, and it never labels a food.** There are no grades on single foods, no red, no streak and no goal around the number. I do not want a number to make anyone anxious about a single meal, so it is weekly, it is easy to switch off, and it is hidden in intuitive eating mode.

**The weights are mine.** Fiber at 25 and sodium at 20 are judgment calls. To check that they do not decide everything, I wrote six made-up menus: Mediterranean, DASH-style, vegan, a high-protein cut, a bulk and a fast-food day. Each one is three meals, written by me and not by a dietitian. The three whole-food days score 80 or more, the cut and the bulk land between 65 and 85, and the fast-food day is under 50. I then moved 5 points between each part and the next one, in both directions, and checked that the order of the menus never flipped. It did not. That is a sanity check on the shape of the score. It is not proof that the weights are right.

## What I could not check

- **Real diaries.** Musclog has no server, so I have no data on how often a real week reaches a score. From reading what each source saves, a day built from cloud AI meals, Open Food Facts or the Musclog barcode database can reach 80 of the 100 points, which is enough but shows "Partial coverage". Canadian Nutrient File foods carry every field the score uses, and USDA entries can too, though I have not checked every kind of USDA record. Food from on-device AI or a local AI server only fills fiber and protein, so it will not be scored. I expect a lot of people to see the "not enough nutrient data" card at first. I designed that card as a normal state and not as an error.
- **The built-in foods.** They state fiber, sodium and protein, and sugar for some, but not saturated fat or most vitamins. A week of only built-in foods cannot reach the 70 points. Filling those in properly from USDA is a job for another release.
- **AI estimates.** When you log a meal with a cloud AI, it estimates saturated fat, sugar, sodium and potassium. I have not measured how close those estimates are to the truth on real meals. They feed the score, so a bad estimate moves it.
- **Things it does not look at.** Added sugar, omega-3, food groups and supplements you did not log. Alcohol is not scored either: its calories count in the day's total like any other, and nothing else is done with them.

## Where it stands

It is all worked out on your phone, from what you already logged. There is no AI in it and nothing is sent anywhere.

It is still a rough tool. It knows nothing about supplements you did not log, about how much of a mineral your body actually absorbs, or about the week you spent ill. I read it as a nudge: the card names the one part costing the most points, and that is usually enough to change what goes in the shopping basket.

If you would rather not have a number about your food at all, turn off "Show diet balance" in Settings, under Tracking preferences. It also stays hidden in intuitive eating mode, behind the nutrition lock and if you only track workouts.

The code is on [GitHub](https://github.com/blopa/musclog-app), including every threshold above. The numbers live in `data/rules/nutrition.json` under `dietQuality`, and the scoring is in `utils/dietQuality/`. If you think one of them is wrong, you can tell me exactly which.

## Sources

- U.S. Department of Agriculture, Food and Nutrition Service. Healthy Eating Index (HEI). https://www.fns.usda.gov/cnpp/healthy-eating-index-hei
- Krebs-Smith, S. M., et al. (2018). Update of the Healthy Eating Index: HEI-2015. Journal of the Academy of Nutrition and Dietetics, 118(9), 1591-1602. https://doi.org/10.1016/j.jand.2018.05.021
- Schwingshackl, L., Bogensberger, B., & Hoffmann, G. (2018). Diet quality as assessed by the Healthy Eating Index, Alternate Healthy Eating Index, Dietary Approaches to Stop Hypertension score, and health outcomes: an updated systematic review and meta-analysis of cohort studies. Journal of the Academy of Nutrition and Dietetics, 118(1), 74-100. https://doi.org/10.1016/j.jand.2017.08.024
- Morton, R. W., et al. (2018). A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. British Journal of Sports Medicine, 52(6), 376-384. https://doi.org/10.1136/bjsports-2017-097608
- National Institutes of Health, Office of Dietary Supplements. Nutrient Recommendations and Databases (Dietary Reference Intakes). https://ods.od.nih.gov/HealthInformation/nutrientrecommendations.aspx
- National Academies of Sciences, Engineering, and Medicine (2019). Dietary Reference Intakes for Sodium and Potassium. https://doi.org/10.17226/25353
- World Health Organization (2015). Guideline: Sugars intake for adults and children. https://www.who.int/publications/i/item/9789241549028
- World Health Organization. Healthy diet (fact sheet). https://www.who.int/news-room/fact-sheets/detail/healthy-diet
- National Cancer Institute, Epidemiology and Genomics Research Program. Usual Dietary Intakes. https://epi.grants.cancer.gov/diet/usualintakes/

This is general information, not medical advice. If you have a medical condition or are following a prescribed diet, check with a doctor or a registered dietitian before changing what you eat.
