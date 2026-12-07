---
title: 'My app said "saved successfully" after every tap, so I took the snackbars out'
date: '2026-12-07'
category: 'product-updates'
description: 'Musclog used to confirm almost everything with a little message at the bottom of the screen. Now the screen itself is the confirmation, deletes come with Undo instead of "are you sure?", and form errors sit under the field they are about. Here is what changed and why a web developer needed a while to see it.'
tags: ['Musclog', 'UX', 'Design', 'Accessibility', 'React Native', 'Open Source']
---

I'll be honest: I am a web developer, and I am still figuring out the whole app UI and UX thing.

On the web, a little "Saved successfully" message after a form is almost a reflex. You submit, the page might not visibly change, so you tell the person it worked. I brought that reflex into Musclog without thinking about it. Track a food and a message popped up saying the food was added, right on top of the diary that was already showing the food. Scale a meal: message. Save a note: message. Create an exercise: message. Somewhere along the way the app had a few dozen of them.

Phone apps mostly don't do this, and once I noticed it I could not stop noticing it. When you add something to a list in a well-made app, the list changes, maybe the phone gives a tiny buzz, and that's it. The change **is** the confirmation. A message that repeats what you can already see is just something you have to wait for, or swipe away, before you can tap the button it is covering.

So this update is mostly about removing things.

## The rule now

A message at the bottom of the screen (a snackbar, in app terms) only shows up for one of three reasons:

- **To offer Undo.** You deleted something, and you can take it back.
- **To tell you something failed.** Something went wrong and the screen cannot show it.
- **To tell you about a result you cannot see.** For example, when the meal camera logs a meal and closes, you might land on a screen that doesn't show your diary.

Everything else confirms itself.

## Logging food is quiet now

When you track a food, the food shows up in your diary and the totals at the top go up. On a phone, you also get a short vibration. There is no message.

![The food diary after tracking eggs for breakfast: the eggs are at the top of the Breakfast section, the day total reads 1455 of 2500 kcal, and there is no message at the bottom](/images/blog/2026/12/snackbars-food-tracked-quietly.webp 'Eggs tracked. The diary is the confirmation.')

The same goes for scaling a meal, combining foods into a meal, merging duplicates, saving a meal, logging your mood or a supplement from Home, and creating, editing or duplicating a note or a workout. If the change is on screen, the app doesn't narrate it.

## Delete first, then Undo

This is the change I like most. Deleting a food from the diary used to open a dialog asking whether you were sure. Every time. Now the food is removed right away, and a message offers **Undo**.

![The diary right after removing Greek yogurt: a dark message bar above the navigation reads "Greek Yogurt removed" with an Undo button, and the day total has already dropped](/images/blog/2026/12/snackbars-delete-with-undo.webp 'The total drops immediately. Undo is there for at least 8 seconds.')
![The same diary after tapping Undo: Greek yogurt is back at the top of Breakfast and the total is 1300 kcal again](/images/blog/2026/12/snackbars-after-undo.webp 'After Undo, everything is back where it was.')

A confirmation dialog asks you to think every time, to protect you from the rare mistake. Undo lets you act fast and only asks for your attention when you actually made the mistake. For something as frequent and as easy to put back as a food entry, Undo is the better deal.

It works for a whole meal section and for a selection too. Long-press a card, tap a few more, delete them, and one Undo brings them all back:

![The diary after deleting two selected foods at once: the message reads "2 items deleted" with Undo](/images/blog/2026/12/snackbars-bulk-delete-undo.webp 'Two foods deleted from a selection, one Undo.')

If you sync with Health Connect or Apple Health, the entries are removed there as well, and Undo writes them back. That one took more care than it sounds: the write that Undo triggers waits for the removal to finish, so a quick Undo can't end up with the removal arriving last and deleting your restored entry.

Notes and archiving a workout work the same way now. Deleting a whole workout or a workout plan still asks first, because those take your history with them and can't be put back with one tap. And once you have said yes, the app doesn't add a "Deleted successfully" on top.

![The Notes screen right after deleting the only note: the empty state with Loggy, and a message reading "Note deleted" with Undo](/images/blog/2026/12/snackbars-note-delete-undo.webp 'Notes, same idea.')

## Form errors sit under the field

The other web habit I had was showing form errors in a snackbar: you tap Save with an empty name, and a message at the bottom says "Exercise name is required". Then it disappears, and you scroll up looking for the field it was talking about.

Now the field turns red and the message sits right under it. If more than one thing is missing, you see all of them at once, not one per tap. And the error goes away as soon as you start fixing that field.

![The Create exercise form after tapping Create with nothing filled in: the name field has a red outline with "Exercise name is required" under it, and "Please select a primary muscle group" sits under the muscle picker](/images/blog/2026/12/snackbars-exercise-form-errors.webp 'Both missing fields, in one tap.')
![The same form after typing "Cable fly": the name field's error is gone, the muscle group error is still there](/images/blog/2026/12/snackbars-exercise-form-error-cleared.webp 'Typing a name clears only that error.')

The same goes for creating a workout, a meal, a workout plan and the other forms that used to complain from the bottom of the screen:

![The Create new workout form with a red outline on the empty title field and "Please enter a workout title" under it](/images/blog/2026/12/snackbars-workout-title-error.webp 'A workout needs a title.')
![The Create new meal form scrolled to its ingredient list, showing "No ingredients" and "Please add at least one ingredient" under the Add food item button](/images/blog/2026/12/snackbars-meal-ingredients-error.webp 'A meal needs at least one ingredient.')

Errors also reset when you close the form, so opening it again never starts with everything already red.

## The snackbar itself got simpler

For the messages that are left, I changed how they look and behave:

- **One look for all of them.** It used to be green for success and red for errors, with a coloured stripe on the side, which read more like an alert than a quiet note. Now it's one solid bar in the opposite colour of the screen: dark on a light theme, light on a dark one. An error gets a small warning icon, and that's the only difference.
- **No OK button.** A message that goes away on its own doesn't need a button to make it go away. The only button is a real action, like Undo or View.
- **One at a time.** A new message replaces the old one instead of stacking up.
- **Above the navigation bar**, not on top of it, so it never covers the tab you want to tap next.
- **Long enough to read.** Plain messages stay for 4 seconds, errors for 7, and anything with Undo for at least 8. On Android, if you have set a longer time in the accessibility settings ("Time to take action"), Musclog uses that instead. Screen readers announce the message when it appears.

![The diary in the dark theme after removing a banana: the message bar is light, reading "Banana removed" with a green Undo](/images/blog/2026/12/snackbars-delete-undo-dark.webp 'In a dark theme the bar is light.')

The Undo button takes its colour from your theme, and a check runs over every theme to make sure that colour is readable on the bar.

## Two small ones

**Copying text.** Android 13 and newer show their own confirmation whenever an app copies something to the clipboard. Musclog was showing a second one on top of it. Now it only shows its own message on phones where the system doesn't.

**The meal camera keeps its message, with View.** After an AI meal estimate is logged, the camera closes and you might be on Home, not in the diary. That's a result you cannot see, so the message stays, and it has a **View** button that opens the diary on the day the meal was logged to.

## A bug I only found because of the screenshots

To take the screenshots in this post I drove the web version of the app with a script. The first thing it did was fail to tap the Food tab. Something invisible was sitting on top of the whole navigation bar.

It was the snackbar's container. On the web, the messages live in a layer pinned to the bottom of the screen. That layer is supposed to let taps go through to whatever is under it and only catch them on the message itself. React Native calls that `pointerEvents="box-none"`. I had written it as a style, `style={{ pointerEvents: 'box-none' }}`, and on the web that ends up as the CSS `pointer-events: box-none`, which is not a CSS value, so the browser ignores it and the layer catches every tap. Passing it as a prop instead makes React Native Web turn it into real CSS that lets taps through.

The layer had always been there, but it used to be only about 16 pixels tall, below the tab labels, so nobody noticed. Moving the messages above the navigation bar made the layer as tall as the bar, and then it blocked the whole thing. It's fixed now, with a test that checks the layer lets taps through.

## Still learning

None of this is new for people who design apps for a living. For me, it took writing it down to see how much of the app was still built like a website. If something in Musclog still feels like a web page wearing an app costume, please tell me on [GitHub](https://github.com/blopa/musclog-app/issues). I'd like to know.
