---
title: 'I checked every "add" button in Musclog and fixed what got in the way'
date: '2026-12-11'
category: 'product-updates'
description: 'I am a web developer figuring out app design as I go, so I researched how adding and logging things should work on a phone. Then I fixed food landing in the wrong meal, a button that did nothing, a weight you could not type, dead ends in workouts and food search, create buttons hidden in menus, forms that threw away what you typed, and a handful of smaller detours.'
tags: ['Musclog', 'UX', 'Design', 'Food Tracking', 'Open Source']
---

As I have mentioned many times, I am originally a web developer. Sure, I have been using smartphone apps since I got my Nokia E51 in 2008, but using apps for years is not the same as designing one, and Musclog is the first actual app I have created. So I am figuring out the UI and UX as I go.

## The research first

This time, instead of fixing whatever annoyed me that day, I did some research first. I read what Apple and Google say about where "add" actions belong and how number controls should work, a few usability articles from [Nielsen Norman Group](https://www.nngroup.com/), and looked at how apps like Hevy handle the same jobs. Then I made a list of every place in Musclog where you create, add or log something, and rated each one.

The good news is that most of it was reasonable. I also decided against a floating "+" button: the bottom bar already has a big centre button, and a second circle hovering above it would only compete with it.

The bad news is that some flows were broken, misleading or longer than they needed to be. Here is what I changed.

## 1. Food could land in the wrong meal

Searching for food from the diary at 3 in the afternoon opened a screen titled "Add food to Breakfast". The app was remembering the meal you picked last time, and searching from Home always assumed Snacks. To make it worse, the meal picker sat further down the screen, under the big "Track food" button, so you could save your lunch as breakfast without ever seeing it happen.

Now the meal is the one you started from: tapping "Add food to Dinner" means dinner. If you did not start from a meal, the clock decides, and your last choice is no longer carried over. The meal choices also sit right above the button, and the button says where the food is going: **Add to Dinner · Today**. If the guess is wrong you see it before you save, and one tap changes it.

![The Musclog food search screen titled Add food to Dinner, opened late in the afternoon](/images/blog/2026/12/ux-fixes-meal-search.webp 'The title now follows the clock.')
![The food details screen with Breakfast, Lunch, Dinner and Snacks choices above a button that reads Add to Dinner, Today](/images/blog/2026/12/ux-fixes-meal-footer.webp 'The meal and the day are on the button itself.')

## 2. "Quick track meal" did nothing

The Add food sheet offers **Quick track meal**, for putting a few ingredients together and logging them without having to save a recipe. From Home, tapping it closed the sheet and that was it. I had wired it up on the food screen and not on Home.

It now works from Home too, and the sheet only shows the option where there is something behind it.

The reason it broke is that I had wired that sheet up by hand on every screen that opens it, so each one ended up with a different set of rows. Home had one extra row and the diary had four. Now Home and the diary build the sheet from the same piece of code, so Home also offers **Track with ChatGPT or Claude** and **Track from saved for later** (once you have something saved), exactly like the diary does.

![The Add food sheet in Musclog with the Quick track meal option under search, barcode and AI camera](/images/blog/2026/12/ux-fixes-quick-sheet.webp 'The option that used to lead nowhere.')
![The Quick track meal screen with two ingredients, 276 kcal and a Track meal button](/images/blog/2026/12/ux-fixes-quick-track.webp 'Add the ingredients, then Track meal.')
![The Add food sheet opened from Home, with the same rows as the one in the food diary](/images/blog/2026/12/ux-fixes-add-food-sheet.webp 'The same rows on Home and in the diary.')

## 3. A food search with no results left you stuck

If the food was not there, you got "No results" and nothing to do about it. There was a small "Create food" link in the corner, but it opened an empty form, so you had to type the name again.

Now the search offers to create what you typed, right under the message, and the form opens with the name already filled in. The link in the corner does the same. The round "+" next to each result is also easier to hit now, because mine was smaller than it should have been.

![A food search for Zorblax bar with no results and a button that reads Create Zorblax bar](/images/blog/2026/12/ux-fixes-food-missing.webp 'The search is the starting point.')
![The Create custom food form with Zorblax bar already filled in as the food name](/images/blog/2026/12/ux-fixes-food-form.webp 'No typing it twice.')

## 4. I could not type my own weight

If you use pounds, there was no way to log 173.1. The weigh-in form started at 154 lb (which is just 70 kg, a placeholder), the plus and minus buttons moved a whole pound, and there was nothing to type into.

Apple's guidance on steppers says to ["consider pairing a stepper with a text field when large value changes are likely"](https://developer.apple.com/design/human-interface-guidelines/steppers), and Nielsen Norman Group says that [steppers are not suitable for large adjustments](https://www.nngroup.com/articles/input-steppers/). Getting from a made-up 154 to your real weight is exactly that.

Now the form starts at your last weigh-in, you can tap the number and type it, and the buttons step by 0.1. Body fat and height also start from your last reading and can be typed. **Save entry** stays off until you change or confirm the number, so opening the form by mistake does not log your old weight a second time.

The form also had a **Time** field that was never saved. You could set it to anything, the app kept midnight, and your history said 12:00 AM. A control that does nothing is worse than no control, so it is gone, and an entry with no time now shows just the day. Entries that come with a real time, for example from your health app, still show it.

Getting to that form was a detour too: Profile, then **History**, then **New metric**. The Weight card on Profile now says **Log weight** and opens it directly. And if you weigh in twice on the same day, the history lists the later one first, where before it could show the earlier one as your current weight.

![The Profile screen in Musclog with a Log weight button on the Weight card](/images/blog/2026/12/ux-fixes-weight-card.webp 'The card that shows your weight also logs it.')
![The weigh-in form showing 172.6 lbs, with minus and plus buttons around the number and the Save entry button enabled](/images/blog/2026/12/ux-fixes-weigh-typed.webp 'Typed, to the decimal.')

## 5. A workout had no way to add a set

In a live workout you could add exercises and warm-up sets, but not one more working set. If you felt good and did an extra set of curls, there was nowhere to put it. The only way was to finish the workout and then edit it.

There is now an **Add set** button under each exercise, in both the Inline and Guided views. It copies the weight and reps of your last set, so usually you just do it and tick it. If you change your mind, open the set's details and tap **Remove set**. And a set you added but never did does not count towards your volume and does not change what the app suggests next time.

While I was on that screen I also removed the **More** button on each exercise. It looked like it had options for that exercise, but it opened the menu for the whole workout, which is already behind the three dots at the top.

![A live workout with two sets of a dumbbell curl and an Add set button under them](/images/blog/2026/12/ux-fixes-set-added.webp 'The second set was added with one tap.')
![The details of set 2 with fields for effort and partial reps and a Remove set button](/images/blog/2026/12/ux-fixes-set-remove.webp 'An added set can be taken away again.')

## 6. Creating an exercise was hidden in Settings

The exercise library is big, but every gym has something it does not cover. The only place to create your own exercise was buried in Settings, under the exercise data. The exercise picker, which is where you find out that something is missing, just said "No exercises found" and left you there.

Now the picker offers to create it, right under that message. The form opens with the name already filled in, and when you save, you are back in the picker with the new exercise selected. This works when you add an exercise, when you swap one and when you set an exercise goal.

![The exercise picker searching for Zercher Carry, with no results and a button that reads Create Zercher Carry](/images/blog/2026/12/ux-fixes-exercise-missing.webp 'The search is the starting point.')
![The Create exercise form with Zercher Carry already filled in as the name and Legs as the muscle group](/images/blog/2026/12/ux-fixes-exercise-form.webp 'The name comes with you.')
![The Add exercise screen with the new Zercher Carry selected and 3 sets](/images/blog/2026/12/ux-fixes-exercise-picked.webp 'Back in the picker, ready to add.')

While fixing this one I found a bug I did not know about. Some of those pickers left core, abs and full-body exercises out of the **All** tab and out of search results. The exercises were in the app, you just could not find them there. That is fixed too.

## 7. Starting and editing a workout took the long way round

If you just wanted to start lifting without a plan, you had to open a menu, choose **Create workout template** and then **Start free training**. Starting something was filed under creating something. The **Start free training** option is now on the Today card of the Workouts tab, and it is still in the menu.

The workout editor had a similar problem. The exercises, which are the whole point of a workout, came after the type, the icon, the insights setting and the schedule, about two screens down. They now sit right under the name and description.

I also noticed that the selected type and icon in that editor were white on light green, which is hard to read. They use dark text now.

Editing a workout you had already finished had its own habit: **Save** was a small piece of text in the top corner, while most other forms save from a big button at the bottom. It is now a **Save changes** button at the bottom too.

That screen had another problem, and I only noticed it because I was looking at it for the button. If you use pounds, the weight of each set was shown with every decimal of the conversion from kilograms, something like 176.3698097, cut off at the edge of the field, and the field only took whole numbers, so you could not type the real weight either. The weight is now the same kind of field as the weigh-in: tap the number to type it, or step it up and down. It shows one decimal in pounds and two in kilograms, and if you do not touch a weight, it is saved exactly as it was.

![The Today card in Musclog with a Preview and start button and a Start free training button under it](/images/blog/2026/12/ux-fixes-today-card.webp 'Start now, plan later.')
![The workout editor with the list of exercises directly below the title and description](/images/blog/2026/12/ux-fixes-editor.webp 'Exercises first.')
![The Edit sets screen for a finished workout with the weight as a field you can type into, and a Save changes button at the bottom](/images/blog/2026/12/ux-fixes-past-editor.webp 'A weight you can read, and type.')

## 8. "Create" was hiding behind three dots

On Notes and Supplements, the only thing inside the three dots menu was "create". On My Meals that menu was the only way to create from that screen, and when it was empty it told you to create your first meal without giving you a button to do it. [Nielsen Norman Group's advice on contextual menus](https://www.nngroup.com/articles/contextual-menus-guidelines/) is to keep things people do often out of them, because hidden actions get found and used less.

All three now have a visible button with a "+" and a word that says what you are creating, and the empty My Meals screen has one too. On Notes and Supplements the button at the top appears once you have something in the list. Before that, the one in the middle of the screen does the job.

![The My meals screen with a New meal button at the top](/images/blog/2026/12/ux-fixes-new-meal.webp 'One tap to the ways of creating a meal.')
![The Notes screen with a New note button at the top and three notes below it](/images/blog/2026/12/ux-fixes-new-note.webp 'No menu to open first.')

The **Add note** button you can put on Home had the opposite problem: it said "add" and then showed you the list. It now opens a new note straight away.

![The Musclog Home screen with Start workout, Track food and Add note buttons](/images/blog/2026/12/ux-fixes-home-add-note.webp 'One tap on Home...')
![The New note form with fields for a title and a note and a Save note button](/images/blog/2026/12/ux-fixes-note-editor.webp '...and you are already writing.')

In the same spirit, the "+" in front of **Start workout** under your recent workouts is gone. It only took you to the Workouts tab, and a plus should mean that something gets created.

I wrote these rules down in the design document, so that the next screen I build does not invent its own.

## 9. Forms threw away what you typed

Closing a form just closed it. If you had spent a minute writing a note, picking the exercises of a workout, or entering the nutrition of a custom food from its label, one swipe back or a stray tap on the X and all of it was gone, without a word. Only the meal photo sheet asked first.

Now every form where you type something asks first: creating or editing a workout, editing the sets of a finished one, an exercise, a custom food, a meal (including Quick track meal), a note, and the record editors in Settings. If you changed something and try to leave, you get **Discard your changes?** with **Keep editing** and **Discard**. If you did not change anything, the form just closes, and saving never asks.

The part I had to be careful about is what counts as a change. When you tap **Create "Zercher Carry"** in a search, the form opens with that name already in it, and closing it right away should not warn you about something you never typed. So each form remembers what it started with and compares against that. The one place that cannot do this is a meal's list of ingredients, because it loads after the form opens. There, any edit counts, even adding a food and removing it again.

I put the check in one hook and one dialog instead of writing it five times, and added a test that lists the forms that must use it, so the next form I build does not forget.

![The Create workout screen with a Discard your changes? question over it and the buttons Keep editing and Discard](/images/blog/2026/12/ux-fixes-discard.webp 'Asked before it is gone.')

## 10. Buttons a screen reader could not name

Musclog draws its three-dot menus, and a few other small icon buttons, with one shared piece of code. 27 of the 31 places using it gave the button no name, so a screen reader had nothing useful to read out. They all have one now, and the code no longer builds if a new one is added without it.

## What is still on the list

The research turned up more than this, and these are not done yet:

- The Add food sheet has too many choices. Home and the diary offer the same ones now, but there are still five meal tiles above up to six ways to add, and I want to turn the tiles into one row of meal chips.
- Forms still do not all save with the same words and icons.
- Choosing an exercise is done by four different screens that should be one.

To be clear about what this research was: guidelines, articles, my own code and my own taps. There was no user testing and no analytics behind it, so the order is my own judgment. If something in Musclog takes you three taps and should take one, or if a button does not do what it says, please [tell me on GitHub](https://github.com/blopa/musclog-app/issues). I would like to know.
