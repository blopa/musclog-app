---
title: 'Put it away without deleting it: archiving meals and workouts in Musclog'
date: '2026-12-14'
category: 'product-updates'
description: 'You can now archive saved meals in Musclog, and bring archived meals and workouts back with one tap. Here is where the buttons are, what archiving hides and what it leaves alone.'
tags: ['Musclog', 'Food Tracking', 'Workout Tracking', 'UX', 'Open Source']
---

Some things you stop using without wanting to get rid of them. The soup you only cook in winter. The breakfast you ate every day during a cut and cannot look at right now. The leg workout from your last program.

Until now, My meals gave you two choices: keep a meal in the list forever, or delete it. Workouts did have an **Archive** button, but it was only half a feature. The **Archived** filter could show you what you had put away, yet the button on those cards still said "Archive". Once the Undo message was gone, the Workouts screen had no way to bring one back.

Both are sorted now. Meals can be archived, and meals and workouts can both be unarchived.

## Archiving a meal

Open **My meals**, tap the three dots on a meal and choose **Archive meal**. It leaves your list right away.

![The Meal options menu in Musclog with Archive meal, described as Hide from your active meals, just above Delete meal](/images/blog/2026/12/archive-meal-menu.webp 'Archive sits just above Delete, so you can pick the gentler one.')

While a meal is archived, it stays out of:

- the My meals list and its search
- the saved meals in food search
- meal suggestions and favorites
- the picker for putting one recipe inside another

It is all in one place when you want it: swipe the filter row in My meals to the end and tap **Archived**.

To bring a meal back, open the same menu from there and tap **Unarchive meal**. And if you only want it once, you don't have to unarchive it at all. **Track** is still in the menu.

![The Archived filter in My meals, showing Salmon Salad and Avocado Toast and Egg with their calories and macros](/images/blog/2026/12/archive-meals-filter.webp 'Everything you put away, with its numbers intact.')
![The menu of an archived meal with an Unarchive meal option, described as Restore to your active meals](/images/blog/2026/12/archive-meal-unarchive.webp 'The same menu brings it back.')

## Archiving a workout

On the Workouts tab, tap **Archive** on a workout's card, or open its three dots menu and choose it from there. If you tapped the wrong one, the message at the bottom has **Undo**.

Archived workouts live under the **Archived** filter, at the end of the filter row. Their button now says **Unarchive**, and the same option is in the menu. You can still start one from there without restoring it.

![The Workouts screen after archiving a workout, with a message reading Workout archived and an Undo button above the navigation bar](/images/blog/2026/12/archive-workout-undo.webp 'Wrong card? Undo.')
![The Archived filter on the Workouts screen, showing Leg Day and Squats with an Unarchive button next to Start](/images/blog/2026/12/archive-workout-unarchive.webp 'Put away, and one tap from coming back.')

An archived workout stops being offered as your workout for the day. It keeps its place in its plans, so unarchiving it puts it back where it was.

## What archiving leaves alone

Archiving is about tidying up your lists. It is not a polite word for deleting.

- **Your food diary does not change.** Meals you logged in the past stay there, with their calories and macros.
- **Your workout history does not change.** Every session you finished is still in it, with its sets and weights.
- **Recipes keep working.** If an archived meal is part of another recipe, that recipe still counts it.

If you really do want something gone, **Delete** is still in both menus.

Musclog is open source. If something you archived shows up where it should not, or something is missing that should not be, please [tell me on GitHub](https://github.com/blopa/musclog-app/issues).
