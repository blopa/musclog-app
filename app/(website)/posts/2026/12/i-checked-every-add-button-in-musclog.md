---
title: 'I checked every "add" button in Musclog and fixed five things that got in the way'
date: '2026-12-11'
category: 'product-updates'
description: 'I am a web developer figuring out app design as I go, so I researched how adding and logging things should work on a phone. Then I fixed food landing in the wrong meal, a button that did nothing, a weight you could not type and two dead ends in workouts.'
tags: ['Musclog', 'UX', 'Design', 'Food Tracking', 'Open Source']
---

As I have mentioned many times, I am originally a web developer. Sure, I have been using smartphone apps since I got my Nokia E51 in 2008, but using apps for years is not the same as designing one, and Musclog is the first actual app I have created. So I am figuring out the UI and UX as I go.

## The research first

This time, instead of fixing whatever annoyed me that day, I did some research first. I read what Apple and Google say about where "add" actions belong and how number controls should work, a few usability articles from [Nielsen Norman Group](https://www.nngroup.com/), and looked at how apps like Hevy handle the same jobs. Then I made a list of every place in Musclog where you create, add or log something, and rated each one.

The good news is that most of it was reasonable. I also decided against a floating "+" button: the bottom bar already has a big centre button, and a second circle hovering above it would only compete with it.

The bad news is that a handful of flows were broken or misleading. These five came first.

## 1. Food could land in the wrong meal

Searching for food from the diary at 3 in the afternoon opened a screen titled "Add food to Breakfast". The app was remembering the meal you picked last time, and searching from Home always assumed Snacks. To make it worse, the meal picker sat further down the screen, under the big "Track food" button, so you could save your lunch as breakfast without ever seeing it happen.

Now the meal is the one you started from: tapping "Add food to Dinner" means dinner. If you did not start from a meal, the clock decides, and your last choice is no longer carried over. The meal choices also sit right above the button, and the button says where the food is going: **Add to Dinner · Today**. If the guess is wrong you see it before you save, and one tap changes it.

![The Musclog food search screen titled Add food to Dinner, opened late in the afternoon](/images/blog/2026/12/ux-fixes-meal-search.webp 'The title now follows the clock.')
![The food details screen with Breakfast, Lunch, Dinner and Snacks choices above a button that reads Add to Dinner, Today](/images/blog/2026/12/ux-fixes-meal-footer.webp 'The meal and the day are on the button itself.')

## 2. "Quick track meal" did nothing

The Add food sheet offers **Quick track meal**, for putting a few ingredients together and logging them without having to save a recipe. From Home, tapping it closed the sheet and that was it. I had wired it up on the food screen and not on Home.

It now works from Home too, and the sheet only shows the option where there is something behind it.

![The Add food sheet in Musclog with the Quick track meal option under search, barcode and AI camera](/images/blog/2026/12/ux-fixes-quick-sheet.webp 'The option that used to lead nowhere.')
![The Quick track meal screen with two ingredients, 276 kcal and a Track meal button](/images/blog/2026/12/ux-fixes-quick-track.webp 'Add the ingredients, then Track meal.')

## 3. I could not type my own weight

If you use pounds, there was no way to log 173.1. The weigh-in form started at 154 lb (which is just 70 kg, a placeholder), the plus and minus buttons moved a whole pound, and there was nothing to type into.

Apple's guidance on steppers says to ["consider pairing a stepper with a text field when large value changes are likely"](https://developer.apple.com/design/human-interface-guidelines/steppers), and Nielsen Norman Group says that [steppers are not suitable for large adjustments](https://www.nngroup.com/articles/input-steppers/). Getting from a made-up 154 to your real weight is exactly that.

Now the form starts at your last weigh-in, you can tap the number and type it, and the buttons step by 0.1. Body fat and height also start from your last reading and can be typed. **Save entry** stays off until you change or confirm the number, so opening the form by mistake does not log your old weight a second time.

![The weigh-in form showing 172.6 lbs, with minus and plus buttons around the number and the Save entry button enabled](/images/blog/2026/12/ux-fixes-weigh-typed.webp 'Typed, to the decimal.')

## 4. A workout had no way to add a set

In a live workout you could add exercises and warm-up sets, but not one more working set. If you felt good and did an extra set of curls, there was nowhere to put it. The only way was to finish the workout and then edit it.

There is now an **Add set** button under each exercise, in both the Inline and Guided views. It copies the weight and reps of your last set, so usually you just do it and tick it. If you change your mind, open the set's details and tap **Remove set**. And a set you added but never did does not count towards your volume and does not change what the app suggests next time.

![A live workout with two sets of a dumbbell curl and an Add set button under them](/images/blog/2026/12/ux-fixes-set-added.webp 'The second set was added with one tap.')
![The details of set 2 with fields for effort and partial reps and a Remove set button](/images/blog/2026/12/ux-fixes-set-remove.webp 'An added set can be taken away again.')

## 5. Creating an exercise was hidden in Settings

The exercise library is big, but every gym has something it does not cover. The only place to create your own exercise was buried in Settings, under the exercise data. The exercise picker, which is where you find out that something is missing, just said "No exercises found" and left you there.

Now the picker offers to create it, right under that message. The form opens with the name already filled in, and when you save, you are back in the picker with the new exercise selected. This works when you add an exercise, when you swap one and when you set an exercise goal.

![The exercise picker searching for Zercher Carry, with no results and a button that reads Create Zercher Carry](/images/blog/2026/12/ux-fixes-exercise-missing.webp 'The search is the starting point.')
![The Create exercise form with Zercher Carry already filled in as the name and Legs as the muscle group](/images/blog/2026/12/ux-fixes-exercise-form.webp 'The name comes with you.')
![The Add exercise screen with the new Zercher Carry selected and 3 sets](/images/blog/2026/12/ux-fixes-exercise-picked.webp 'Back in the picker, ready to add.')

While fixing this one I found a bug I did not know about. Some of those pickers left core, abs and full-body exercises out of the **All** tab and out of search results. The exercises were in the app, you just could not find them there. That is fixed too.

## What is still on the list

The research turned up more than five things, and these are not done yet:

- The weigh-in form has a **Time** field that the app does not actually save.
- A food search with no results should offer to create the food you typed.
- My Meals, Notes and Supplements make you hunt for the "create" action.
- The **More** button on an exercise card opens the menu for the whole workout.
- Several forms close without asking, even if you have already typed something.

To be clear about what this research was: guidelines, articles, my own code and my own taps. There was no user testing and no analytics behind it, so the order is my own judgment. If something in Musclog takes you three taps and should take one, or if a button does not do what it says, please [tell me on GitHub](https://github.com/blopa/musclog-app/issues). I would like to know.
