---
title: 'The screens looked great, so I missed that my app had two of everything'
date: '2026-12-23'
category: 'engineering'
description: 'I lean heavily on LLMs to write Musclog. They are very good at making a screen that looks right, and much less likely to reuse the one that already does the job. Here is what had drifted apart, with before and after screenshots, and the rules I added so it happens less.'
tags: ['Musclog', 'UX', 'AI', 'LLM', 'Design', 'React Native', 'Open Source']
---

I write a lot of Musclog with LLMs. I am one person, the app does workouts, food, body metrics, cycle tracking and a few other things, and without coding agents it would be a much smaller app.

Musclog is still a "small" app. No team, no design department, one codebase. I assumed that was small enough for things to stay consistent. It was not.

## Every screen looked fine

LLMs are really good at making nice screens. You ask for a way to build a meal, and you get one with a title, a list, an empty state and two buttons at the bottom, all using the colors and components of the app. You open it, you tap around, it works. It looks like it belongs.

What you do not see on that screen is the other screen, somewhere else in the app, that already did the same job, and did it better.

An agent works from the task in front of it and the files it happens to read. If the existing flow is in a file it never opened, or if making it fit needs a new prop and some refactoring, writing a fresh one is the shortest path to "done". The result compiles, the tests pass, and the screenshot looks good. Nothing in that loop asks "does the app already know how to do this?".

And I was mostly reviewing what I could see. A screen that looks good is very easy to approve.

So I went through the app goal by goal instead of screen by screen: build a meal, edit a food, choose an amount, accept a workout plan. This is some of what I found:

- two meal creators
- three reviews for AI-estimated food, one of them with no portion selector
- a different food editor depending on where you opened it
- four ways to accept a workout plan
- three sets of date range presets
- three different ranges for body fat

The copies had drifted. A feature or a check existed on one path only, and some fields were collected and never saved.

This is not the first round of this. A couple of weeks ago I [went through every "add" button](/en/blog/2026/12/i-checked-every-add-button-in-musclog), and one of the bugs there had the same cause.

## Two meal creators

Musclog had a "Dynamic meal creator" and a "Create meal" screen. The second one had editable amounts, cups and millilitres, draft autosave and support for intuitive eating. The first one had none of that, and both were in the same menu.

There is only one now. The other one is deleted.

![The old Dynamic meal creator screen, with an empty list and two buttons](/images/blog/2026/12/llm-ux-meal-creator-before.webp 'Before: clean, and missing half of the features.')
![The Create new meal screen with fields for name, photo and description](/images/blog/2026/12/llm-ux-meal-creator-after.webp 'After: the one meal creator.')

## One food editor

Editing a food from its details screen opened a small popup with its own form code. It had no brand, no photo and no favorite. The real food editor had all of those.

The popup also said "Correct name, barcode or macros if the AI got them wrong", on a banana that no AI had ever touched.

![A popup titled Edit food info with name, barcode, description and macros only](/images/blog/2026/12/llm-ux-food-editor-before.webp 'Before: a second, smaller food editor.')
![The full food editor with name, barcode, brand, description and photo](/images/blog/2026/12/llm-ux-food-editor-after.webp 'After: the same editor everywhere.')

## One way to choose an amount

There were two components for "how much did you eat". Cups, spoons and millilitres were available in one place and not in the others.

![The ingredient details screen with a serving size in grams and no other units](/images/blog/2026/12/llm-ux-amount-before.webp 'Before: grams only.')
![The same screen with chips for grams, millilitres, litres, teaspoons, tablespoons and cups](/images/blog/2026/12/llm-ux-amount-after.webp 'After: the same units wherever you log food.')

The fields around the amount had the same problem. Meal type, date and time appeared in a different order depending on the screen, and the meal type was a tall stack of cards in one place and a row of chips in another. Now it is one block, always in the order amount, meal type, date, time.

![The Log portion sheet with date and time above the meal type](/images/blog/2026/12/llm-ux-log-order-before.webp 'Before: date, time, then meal type.')
![The same sheet with the meal type above date and time](/images/blog/2026/12/llm-ux-log-order-after.webp 'After: the same order as everywhere else.')

![Quick track meal with the meal type as a tall list of large cards](/images/blog/2026/12/llm-ux-meal-type-before.webp 'Before: a list that takes the whole screen.')
![Quick track meal with the meal type as a row of chips, then date and time](/images/blog/2026/12/llm-ux-meal-type-after.webp 'After: a row of chips.')

## One review for food that comes from somewhere else

Even after fixing the AI meal flow, I found the same problem with food shared from another phone. An ingredient in a recipe received through a link was not the same kind of row as an ingredient suggested by ChatGPT. It was still the same task: check what came in before adding it to my data.

A received meal now opens with its name, nutrition and ingredients. Tap an ingredient and it opens the same detail editor as the AI meal review, with the amount, nutrition, the option to replace it with a food from search, or remove it. The numbers in the review change with the edits. In the example below, taking the chicken from 120 g to 130 g changes the meal from 393 to 410 kcal; the saved meal shows the new amount, not the one that came in. Receiving a whole diary day uses that same editor too, with the entries grouped by meal. You choose whether to add the day or replace what is already logged for that day; reviewing it does not log anything yet.

![The ingredient details screen opened from a received meal, with chicken breast at 120 g](/images/blog/2026/12/llm-ux-received-ingredient-after.webp 'After: edit a shared ingredient using the existing editor.')
![The received chicken and rice meal after increasing chicken breast to 130 g, with 410 kcal](/images/blog/2026/12/llm-ux-received-meal-after.webp 'After: the review reflects the edit before saving.')
![A received diary day with breakfast and lunch grouped beneath the nutrition summary](/images/blog/2026/12/llm-ux-received-day-after.webp 'After: the same review, this time for an entire diary day.')
![The bottom of the received diary day review showing Add to this day and Replace this day’s entries](/images/blog/2026/12/llm-ux-received-day-actions-after.webp 'After: choose what to do with the reviewed entries.')

A shared individual food also gets a proper nutrition review, with its portion sizes and the option to correct it or use a food from your own library. And instead of a generic success message, saving tells you what was saved and where it went. The review and the result are separate states now, not a few more buttons below the old preview.

![A shared food nutrition review for skyr with the option to update the food](/images/blog/2026/12/llm-ux-received-food-after.webp 'After: review a food before adding it to your library.')
![The confirmation screen for a saved meal, with Loggy and its nutrition summary](/images/blog/2026/12/llm-ux-share-saved-after.webp 'After: confirmation with what was saved and where to find it.')

## One nutrition card, even when the numbers change

I also had a separate nutrition card for meals. It did the same job as the one for food, except that it could show fiber and signed numbers for a change in portion. Those are features of a nutrition card, not reasons to build another one. The meal-only card is gone; the food card handles those cases now. Resizing a meal shows the new totals, while increasing a portion can show the additional nutrition with a plus sign.

![Scale meal portion sheet showing the recalculated calories and macros above the amount input](/images/blog/2026/12/llm-ux-scale-meal-after.webp 'After: the same nutrition card for changing a meal portion.')

Another little thing I noticed was that some food lists showed a photo, some showed the same cutlery icon over and over, and some were just blank. When a photo is missing, a food or meal now gets a sticker based on which macro contributes the most energy. There are several designs for each macro, and the same item keeps its design. It does not pretend to be a photo of what you ate. It just gives the rows a bit of character and helps them look different from one another.

![Food list with colorful macro-based stickers in place of missing photos](/images/blog/2026/12/llm-ux-food-stickers-after.webp 'After: one fallback for food and meal images.')

## One review for workout plans

A workout plan can reach you in several ways: a bundled program, the AI coach, a plan you built with ChatGPT or Claude, or one shared from another phone. Each had its own way of saying "do you want this?".

For bundled programs it was a confirm dialog, so you created the workouts blind. A shared workout only told you how many exercises it had.

![A confirm dialog over the program list asking to create workouts from a template](/images/blog/2026/12/llm-ux-bundled-plan-before.webp 'Before: "trust me".')
![A review screen listing every day and exercise with sets, reps and weight](/images/blog/2026/12/llm-ux-bundled-plan-after.webp 'After: every exercise, editable before anything is saved.')

![A shared workout preview that says one workout and three exercises](/images/blog/2026/12/llm-ux-shared-plan-before.webp 'Before: three exercises. Which ones?')
![A shared workout preview listing the three exercises with sets, reps and load](/images/blog/2026/12/llm-ux-shared-plan-after.webp 'After: the same review as the other plans.')

Now there is one review. You can change sets and reps, swap an exercise, remove it, or add another. If an exercise name cannot be matched, you can choose one from the library or create it rather than silently dropping it. Even the empty state tells you what to do next, instead of only saying that everything was removed.

![A plan review with a red line saying every exercise was removed and nothing else to do](/images/blog/2026/12/llm-ux-empty-plan-before.webp 'Before: a dead end.')
![A plan review with an empty state and an Add workout button](/images/blog/2026/12/llm-ux-empty-plan-after.webp 'After: a way to start over.')

![Plan import showing the options to choose or create a missing exercise](/images/blog/2026/12/llm-ux-unmatched-plan-after.webp 'After: a missing exercise is a choice, not a dead end.')

## Editing an exercise in a workout

In the workout editor, tapping an exercise only opened the progression method. You could not change the reps or weight of one set from there, or swap the exercise.

![A bottom sheet with a list of progression methods](/images/blog/2026/12/llm-ux-editor-before.webp 'Before: a tap only offered progression.')
![An Edit exercise screen with reps, weight and rest for a set, plus Add set, Progression and Swap exercise](/images/blog/2026/12/llm-ux-editor-after.webp 'After: the tap opens the exercise.')

The same screen is what the plan review opens, so both get every improvement.

## Small visual details still count

While going through the flows I kept finding smaller inconsistencies. The Plated theme now uses clearer contrast on colored surfaces, including dates on the cycle calendar, and the grid of the spider chart is easier to distinguish. In cycle tracking, the whole day summary is tappable to add or edit details instead of having to find a small text action. Creating a workout now uses the same filter tabs for workout type as the rest of the app, and the progress readouts use the existing Plated styles.

![The cycle calendar with readable day numbers on the colored period dates](/images/blog/2026/12/llm-ux-cycle-calendar-after.webp 'After: contrast matters on small calendar cells too.')
![The muscle balance spider chart with a more visible grid](/images/blog/2026/12/llm-ux-spider-chart-after.webp 'After: a chart grid you can actually read.')
![The workout creation form using a horizontal row of labeled workout type filters](/images/blog/2026/12/llm-ux-workout-type-after.webp 'After: the same selector instead of another custom button group.')

## The ones a screenshot does not show

These are the ones that worry me the most, because the screen looks completely finished.

**Fields that saved nothing.** The Create exercise form let you pick secondary muscles and paste a video URL. Neither was ever saved. The muscles are saved now, and the video field is gone.

![The Create exercise form with secondary muscles selected and a Video URL button](/images/blog/2026/12/llm-ux-exercise-before.webp 'Before: two inputs that went nowhere.')
![The same form with secondary muscles selected and only an Upload image button](/images/blog/2026/12/llm-ux-exercise-after.webp 'After: what you fill in is what is saved.')

**Different limits on different paths.** Logging body fat by voice accepted 80% and let you save it, while the forms had their own, much narrower range. Target weight had a similar problem. Body limits now live in one place.

![The voice body fat sheet showing 80 percent with an enabled Save button](/images/blog/2026/12/llm-ux-body-fat-before.webp 'Before: 80% was fine by voice.')
![The same sheet with a red outline, the text Enter 5% to 60% and a disabled Save button](/images/blog/2026/12/llm-ux-body-fat-after.webp 'After: one range for every way in.')

**Inputs and presets that changed per screen.** In imperial units, height was feet and inches in some places and a stepper counting inches in others. The workout history filter offered three date ranges while other screens offered more.

![Height entered as 66.9 inches with a plus and minus stepper](/images/blog/2026/12/llm-ux-height-before.webp 'Before: who knows their height as 66.9 inches?')
![Height shown as 5 ft 7 in](/images/blog/2026/12/llm-ux-height-after.webp 'After: feet and inches.')

![A workout filter with three date ranges](/images/blog/2026/12/llm-ux-date-range-before.webp 'Before: this screen had its own list.')
![The same filter with the shared row of date ranges](/images/blog/2026/12/llm-ux-date-range-after.webp 'After: the same presets as Progress and Body metrics.')

**Two copies of a consent.** The free AI option sends data to Google, so turning it on asks first. Onboarding had its own inline version of that notice, separate from the dialog used in settings. It now opens the same dialog.

![The onboarding AI choice with a long data sharing notice below the options](/images/blog/2026/12/llm-ux-consent-before.webp 'Before: a second copy of the consent.')
![A dialog titled Share data with Google with Cancel and Agree and enable buttons](/images/blog/2026/12/llm-ux-consent-after.webp 'After: one dialog.')

There were also fixes with no screenshot here. Pasted workout history now goes through the same review as a file import, with Undo. A plan from the coach is saved only after you have reviewed it. And a few components that nothing used any more are deleted.

## What I changed about how I work

The fix for the screens is nice, but it would all drift again if the only thing that changed was the code.

**A rule in `AGENTS.md`.** This is the file the coding agents read before doing anything. It now says, more or less:

> Before building a screen, form, sheet or picker, find the goal in the design document and use that flow. A new way in (AI, voice, camera, file, link, share, onboarding) adapts its data to it. What is missing is added to the flow, never to a copy.

**A table of goals.** The design document has a list of "if you want to do this, use this file": review AI food, choose an amount, edit a food, review a plan, bound a body value and so on. "Please reuse things" is too vague to follow. A file name is not.

**The same idea for the rest.** A form saves every field it shows. Anything you did not type yourself gets an editable review before it is saved, and a confirm dialog is not a review. When a new flow replaces an old one, the old one is deleted.

**The feature map.** Musclog has one page per feature, saying how a person reaches it, which files implement it and how to check that it works. An agent reads it before changing something, and updates it in the same change. A map alone did not stop this, though: it was already in the repository while some of these copies were. It tells an agent what exists, and the rule tells it to use it.

**Tests for the parts I can test.** An instruction is a request. A test is not. One test lists every file that can create an AI estimate, an import or a plan, together with the review each one opens. A new way in that is not on the list fails the build, so it has to say where the person gets to check the result. Another fails if the logging fields change order. They are not magic: a new save function has to be added to the list, or the test cannot see it.

I also have [Storybook](/en/blog/2026/12/adding-storybook-to-musclog) now, which helps with seeing what already exists. The new review and card screenshots above come from the actual components in Storybook with example data, not a second version of the screens drawn for the post.

## If you build with LLMs too

I am not going to stop using them. But I changed what I check:

- Do not review only the screen you asked for. Open the same goal from every other way in, including the empty and error states.
- Ask what the app already had that does this.
- Check that every field on a form reaches the database.
- Write the "use this one" list down, and turn the important lines into tests.

A good looking screen used to be a sign that someone had spent time on it. That is not true any more, at least not in my app, so I have to look underneath.

Musclog is open source, so if you find a third meal creator hiding somewhere, please [tell me on GitHub](https://github.com/blopa/musclog-app/issues).
