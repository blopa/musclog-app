---
title: 'You can skip setup now, and Musclog will not make up your numbers'
date: '2026-12-16'
category: 'product-updates'
description: 'Skip setup and open Musclog with no profile. What works without your details, what stays blank until you add them, and a much shorter quick setup.'
tags: ['Musclog', 'UX', 'Design', 'Onboarding', 'Open Source']
---

On a new install, Musclog wanted your weight and height before it would let you look around. Some people want to look first and decide about that later.

So the first screen now has a **Skip setup for now** button above the three choices. Tap it and you are in the app, with no profile.

![The Musclog welcome screen, with a Skip setup for now button above the question What would you like to track](/images/blog/2026/12/set-up-later-landing.webp 'Skip setup for now, on the first screen.')

It is an outlined button on purpose, quieter than the three cards under it. Setup is still the better start, because most of what Musclog calculates depends on it. The button is for the person who would otherwise close the app. Android's [onboarding guidance](https://developer.android.com/design/ui/mobile/guides/patterns/onboarding) names that risk when all of setup comes first: people can leave before they have tried the app.

Skipping also skips the question about what you want to track, so you start with both workouts and nutrition. You can change that in Settings like anyone else.

## The button was the easy part

Skipping creates no profile at all. No weight or height is saved as a stand-in for yours. One rule covers nearly everything that follows:

> Musclog does not invent your weight or height to fill a screen. Without them it leaves a figure out or says what is missing.

Following that rule was most of the work, because in several places the app was already filling gaps with numbers nobody had given it. Here is each place, before and after:

- **Food diary with no calorie goal.** It measured you against 2,500 kcal, 150 g protein, 250 g carbs and 80 g fat. Now it shows only what you ate.
- **A new goal without your weight and height.** It opened with 2,000 kcal and macros already filled in. Now it starts at zero, and you cannot save it until you enter a target.
- **Calories burned today.** It showed 2,850 kcal when there was too little history. Now it estimates from your weight and height, or says what is missing.
- **Auto-adjusting targets and Progress insights.** A missing weight or height became 70 kg or 170 cm. Now they are left out until both are known.
- **The evening water question.** It worked from 2,000 kcal. Now it stays away.
- **The carb tip during a workout.** It assumed you weigh 70 kg. Now it stays hidden until you have logged a weight.

Two of these were already happening to people who had finished setup. If you set Musclog up for workouts only and then logged a meal, the diary measured you against 2,500 kcal you never chose. And the Calories burned card showed 2,850 kcal to anyone without enough food logs and weigh-ins yet, whatever their size.

## What you see with no profile

![Home with no profile: the day summary says Add your details to get daily targets, above a Finish setup button](/images/blog/2026/12/set-up-later-home.webp 'Home offers setup instead of a target.')
![The profile screen with no profile: a generated username, a card saying Your profile is empty with a Finish setup button, and only App preferences under Management](/images/blog/2026/12/set-up-later-profile.webp 'A generated username, and nothing else filled in.')
![The Progress screen, where the Calories burned today card says Musclog needs your weight and height](/images/blog/2026/12/set-up-later-progress.webp 'No estimate without something to estimate from.')

Logging works as usual, since food and workouts do not need a profile. The food diary shows what you ate, with no targets and no progress bars: a target you never chose is worse than none, because you end up measuring yourself against it. Home leaves out calories burned and the deficit or surplus, and the evening water question does not appear.

Musclog gives you a generated username, such as StrongLifter2664, and Profile keeps only App preferences, because the rest of that list edits details that do not exist yet. You can still set goals by hand. Enter your own calories and macros and the diary shows your progress against them. The guided and automatic options stay hidden until Musclog has your weight and height, because they would have nothing to work from.

## Where Musclog still guesses

![A workout with no profile, where the barbell bench press suggests 28 kg for 10 reps on each set](/images/blog/2026/12/set-up-later-session.webp 'A starting weight, before Musclog knows anything about you.')

Suggested weights are the main exception. If you have no profile and add an exercise, Musclog still fills in a starting weight, because an empty field in the middle of a session is not much help. That number is for an average beginner, not for you. It can be too heavy or too light, so read it before you load the bar and type what you actually lift. Once you add your details, new suggestions use your own weight, experience and age.

The other guesses start if you log a weight and a height yourself, without running setup. That is enough for Musclog to estimate the calories you burn and to suggest calorie targets, so it works from your two numbers and assumes the rest: 30 years old, lightly active, a beginner with a general fitness goal, and a calorie formula halfway between the male and female ones. A workout's calorie estimate needs only your weight, and takes you for 170 cm until you log a height.

A birthday stays optional either way. Without one, the parts that depend on age use a default, and Musclog never presents it as your age.

## Asking again, at a useful moment

Skipping only works if coming back is easy. Musclog asks again once there is something in the app that your details would improve: after the first food you log, or the first workout you finish.

![The food diary after logging oats: calories and macros eaten, then a card asking Want daily targets? with Finish setup and Not now](/images/blog/2026/12/set-up-later-food-card.webp 'After the first food.')
![The workout summary with a card asking Want weights that fit you? with Finish setup and Not now](/images/blog/2026/12/set-up-later-workout-card.webp 'After the first workout.')

The rules for that card:

- **It sits in the page and is never a pop-up.** You can scroll past it and carry on. Nielsen Norman Group's advice on [popups](https://www.nngroup.com/articles/popups/) is to keep them for crucial information, and to give people something of value before asking them for anything.
- **It waits until you have logged something.** A question about targets or weights makes more sense once there is a meal or a workout it could apply to.
- **It says what you get**: daily calories and macros, or starting weights that fit you.
- **One screen never asks twice.** Where the card shows, it takes the place of the other Finish setup button.
- **Not now settles it** for everything you have tracked so far. If you have only logged food, you can still get one card about weights after your first workout. That makes two at most.
- **Intuitive eating mode gets no food card**, because that card is an offer of calorie targets.

**Finish setup** opens the same setup everyone else gets, quick, personalized or with AI, instead of a new mini form, so there is only one set of questions to keep right. Whatever you logged stays where it is.

![The How would you like to set up screen with Personalized setup, Quick setup and Set up with AI](/images/blog/2026/12/set-up-later-methods.webp 'The same setup, whenever you are ready.')
![The food diary after setup, where the same oats now count against a 2207 kcal target with protein, carbs, fats and fiber goals](/images/blog/2026/12/set-up-later-targets.webp 'The same oats, now against a target.')

## Quick setup is shorter too

If you do want targets from the start, quick setup now takes four steps for workouts and nutrition, two for workouts only and three for nutrition only. It used to take seven, five and five. Tapping one of the three cards on the first screen starts it right away, and **More setup options** leads to the personalized and AI setups.

Most of that comes from asking less:

- **Health Connect or Apple Health can fill in your weight and height.** The button is on the body screen. If Health has your height and a weight from the last 90 days, Musclog saves both and moves on by itself. If it has only one of the two, that field is filled in and you type the other. On iPhone it can also read your birthday and sex.
- **No units question.** Musclog picks them from your phone's region.
- **No AI question.** You can set AI up later, from the coach or Settings.
- **Gender can be left empty.** The plan then says it was calculated as Other, with a Change button next to it.
- **Where you train and your experience moved to the starter plan screen.** Pick Not now there and no gym or plan is created.

![The body stats step with a Use Health Connect button, the note Found your height. Add your weight, and 178 already in the height field](/images/blog/2026/12/quick-setup-health.webp 'Health had a height, so only the weight is left.')
![The nutrition plan screen saying it is based on 72 kg and 178 cm from Health Connect, with an Edit link above a 2321 kcal target](/images/blog/2026/12/quick-setup-results.webp 'With both in Health, the plan says where its numbers came from.')

The permission screen lists everything Musclog can sync. Allow as much or as little as you like, and setup uses what it gets. Giving access also turns on **Read health data**, so later weigh-ins keep arriving. **Write health data** stays off until you turn it on in Settings.

## Weight and height have to make sense

Working on this turned up an older problem. Setup accepted any weight and height above zero. Swap the two fields, so that 170 lands in weight and 69 in height, and Musclog saved them and worked out a protein target of 23 g a day.

![The body stats step with 170 as weight and 69 as height: the height field is outlined in red with Enter 100 cm to 250 cm under it](/images/blog/2026/12/set-up-later-limits.webp 'Swapped fields are caught before anything is saved.')

Weight now has to be between 30 and 300 kg, and height between 100 and 250 cm, the limits the AI setup already used. The same limits apply wherever you type these numbers: setup, your profile, a new body metrics entry, a weigh-in by voice and the comeback plan, shown in your own units. A value outside the range gets a message under the field. In setup and your profile it waits until you leave the field, so it does not complain while you are halfway through typing 70. None of those screens saves a value outside the range.

The profile editor also had a related bug: type 70,5 with a comma and it saved 70. That is fixed.

## What I left for later

- **Asking for only your weight after a workout.** It is a shorter question than the whole setup, and the likely next step if the card turns out to ask for too much at once.
- **A day total on Home without targets.** The food diary has one; Home still waits for a goal.
- **Limits on a target body weight and in the raw data editor in Settings.** Those can still take odd values.

Musclog is open source, so all of this is in [the repository](https://github.com/blopa/musclog-app). If you skip setup and the card turns up at a bad moment, I want to hear about it.
