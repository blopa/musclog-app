---
title: 'Musclog now asks what you want to track'
date: '2026-12-15'
category: 'product-updates'
description: 'Pick workouts, nutrition or both, and Musclog shapes Home, the bottom bar, setup and reminders around the answer. Nothing is hidden for good, and you can change your mind in Settings.'
tags: ['Musclog', 'UX', 'Design', 'Workouts', 'Food Tracking', 'Open Source']
---

Musclog does two things: it logs your workouts and it logs your food. Tracking both is the best case, but plenty of people only want one. A lifter who never counts calories opened the app and got a calorie ring. Someone who only logs meals got a card asking them to start a workout.

So Musclog now asks one question before anything else: **What would you like to track?**

![The Musclog welcome screen asking What would you like to track, with three choices: Workouts & nutrition, Workouts, and Nutrition](/images/blog/2026/12/tracking-focus-landing.webp 'The first question: both, workouts or nutrition.')

## What the research said

Before building this I read up on it, and what I found made me careful. I did not want three apps in one, so I did not build three separate Home screens that drift apart.

A [randomized trial from 2008](https://search.pedro.org.au/search-results/record-detail/21735) gave 567 people interventions for physical activity and fat intake, either at the same time or one after the other. Its conclusion was that success in changing both behaviors was not associated with how the intervention was delivered. Its numbers are more interesting than that conclusion: 33.5% changed both behaviors, while 30.5% changed only their diet and 15.8% only their activity. That is 46.3% who changed just one. It tested behavior-change programs, not an app's home screen, so I will not pretend it proves anything about layouts. What it does show is that changing one thing and not the other is a perfectly normal result.

The other study I kept in mind is about food logging. A [CHI 2015 paper](https://washington.edu/news/?p=36478) surveyed 141 current and former food loggers and analysed 5,526 posts on the forums of three food-logging apps. Some people said logging meals took too much effort. Its authors argue for a diversity of journal designs that support specific goals, instead of one attempt to capture "everything".

That settled it. Musclog keeps one app, and your answer decides what it puts in front of you.

## One answer, three versions of Home

The choice sets one value, and Home, the bottom bar and the reminders read it. There are three versions:

- **Workouts & nutrition** is Home exactly as it was. If you never touch the question, you get this.
- **Workouts** puts today's workout first, with **Preview and start** and **Start free training**. The week card counts your workouts, the quick actions are **Start workout** and **Log walk/run**, and a heatmap shows your last 18 weeks of training. Recent workouts come last.
- **Nutrition** puts your daily calories and macros first, with **Track food** next to **Scan barcode** (or **My meals** where the camera can't scan barcodes, such as the web version). Recent foods come last, and a workout in progress can still be resumed from the top.

![Home with the Workouts focus: today's workout card, a weekly workout count, the Start workout and Log walk/run buttons and recent workouts](/images/blog/2026/12/tracking-focus-home-workouts.webp "Workouts focus: today's workout first.")
![Home with the Nutrition focus: the daily calorie summary, the Track food and My meals buttons and recent foods](/images/blog/2026/12/tracking-focus-home-nutrition.webp 'Nutrition focus: calories and macros first.')

## A shorter setup

The setup used to ask everyone for everything. Now it skips what you said you don't track:

- **Quick setup** is 5 steps for either single focus instead of 7.
- **Personalized setup** is 9 steps instead of 11.

If you pick **Workouts**, you are not sent through the calorie goal and its results. If you pick **Nutrition**, you are not asked about your training or given a first workout. Your age, weight and body fat stay in both, because they matter to both. Each option on the screen tells you how many steps it takes.

![The How would you like to set up screen with Personalized setup at 9 steps and Quick setup at 5 steps for the Workouts focus](/images/blog/2026/12/tracking-focus-setup-method.webp 'The step counts follow your choice.')

## The center button

The bottom bar has a big button in the middle. It has always been the camera, which is the right tool for logging a meal and the wrong one in the middle of a workout.

With **Workouts** selected, that button becomes the microphone, because you can [log a set by saying it](/blog/2026/12/log-a-set-by-saying-it-voice-commands-during-your-workout). This only happens when voice commands are ready: the speech model is set up and you have AI configured. Until then it stays the camera, because there is nothing else to replace it with yet. If you picked a center button yourself in **Settings**, that choice wins.

The shortcuts next to it follow the same idea. **Workouts** gets Workouts, Progress and Chat. **Nutrition** gets Food, Progress and Chat.

## Reminders stop talking about what you don't track

Workout reminders for someone who only logs food are noise, and so are meal check-ins for someone who only lifts. They now follow your choice:

- With **Nutrition**, workout reminders and the "your weekly goal is at risk" nudge stay quiet.
- With **Workouts**, the nightly overview and the nutrition check-ins stay quiet, and the weekly review reminder only asks about training.
- Alerts for a workout you are in the middle of always come through.

The **Weekly Review** works the same way: it only asks about the part you track. And a comeback plan keeps counting the activity it is about, so a workouts comeback does not read as stalled just because Home is set to nutrition.

## Nothing is hidden for good

This is a nudge, not a lock. **Food** and **Workouts** are always in the account menu, and your history is never touched. I did not want a choice made on day one to feel like a door that closes.

You can change it in **Settings → Appearance and home → What you track**. Switching moves only the things you never customized: if you rearranged your bottom bar, picked your own quick actions or chose a heatmap, those stay as you set them. And no tab ever appears twice in the bar.

![Settings, Appearance and home with the What you track picker at the top](/images/blog/2026/12/tracking-focus-settings.webp 'Settings → Appearance and home → What you track.')

## If you already use Musclog

Nothing changes unless you want it to. Everyone who is already using the app starts on **Workouts & nutrition**. After you update, the What's new screen asks what you want to track, tells you what each choice does and applies it right there, so there is no need to hunt through Settings.

![The What's new page asking What would you like to track, with a short description under each of Workouts & nutrition, Workouts and Nutrition](/images/blog/2026/12/tracking-focus-whats-new.webp "The What's new page: pick a focus and see what changes.")

Musclog is open source, so you can read how this works in [the repository](https://github.com/blopa/musclog-app). If your day is all lifting or all food, tell me whether Home now starts where you do.
