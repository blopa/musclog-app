---
title: 'Write a note on a single set, right in the middle of your workout'
date: '2026-12-11'
category: 'product-updates'
description: 'Musclog now lets you attach a note to one set: the grip that slipped, the shoulder that pinched, the pause you held on every rep. Here is where to write it, where it shows up afterwards, and what it does not do.'
tags: ['Musclog', 'Workout Tracking', 'Strength Training', 'UX', 'Open Source']
---

A log says you did 62.5 kg for 8 reps. It does not say that your grip slipped on the last one, or that your left shoulder pinched on the way down, or that you paused every rep on the chest because you were working on that.

Effort ratings help a bit. RIR and RPE tell you how hard a set was. They do not tell you why, or what was different about it. Until now the only place to write something down was the exercise's Notes, and that note is about the whole exercise, not about one set.

So now a single set can have its own note.

## How to write one

1. During a workout, tap the **set number** (in the Guided view, tap **Effort and details**).
2. Type in **Note for this set**.
3. Tap **Done**.

![The set details sheet in Musclog with an empty Note for this set field under RIR, RPE and partial reps](/images/blog/2026/12/set-notes-sheet-empty.webp 'The note field sits in the sheet you already use for effort.')
![The same sheet with a note typed: Grip slipped on the last rep, widen the stance next time](/images/blog/2026/12/set-notes-sheet-typed.webp 'Type it, tap Done, carry on with your set.')

That sheet is where RIR, RPE and partial reps already live, so there is no new button on the workout screen. The screen is busy enough as it is. A set with no note looks exactly like it did before, and the note only takes up room once you have written one.

A few things worth knowing:

- **You can add a note to a set you already finished.** Open it the same way and write it afterwards, while you are still in the workout.
- **It saves when you tap Done**, when you skip the set from the same sheet, or when you close the sheet. If saving fails, the sheet stays open and says so instead of throwing your text away.
- **A note can be up to 1,000 characters.** Plain text, as many lines as you like.

## Where it shows up

The note appears right under its set. In the Inline view, tap the note to open the sheet again and change it. In the Guided view it sits under **Effort and details**.

![The Inline workout view with a note under Set 1: Grip slipped on the last rep, widen the stance next time](/images/blog/2026/12/set-notes-inline.webp 'Inline view: the note sits under its set.')
![The Inline workout view with two sets that each have their own note](/images/blog/2026/12/set-notes-inline-two.webp 'Each set keeps its own note.')
![The Guided workout view with the note shown under Effort and details](/images/blog/2026/12/set-notes-guided.webp 'Guided view: the note shows under Effort and details.')

Afterwards, open the finished workout in your history and every note is still there, under the set it belongs to.

## What it is for

Anything a number cannot hold:

- **What went wrong or right.** "Pinch in the left shoulder on the way down." "Felt strong, could have done more."
- **How you did it.** "Paused on the chest." "Slow lowering." "Used the other bench."
- **What you changed.** "Straps on." "Wider grip." "Belt for this one."

If you want to remind yourself of something **next time**, use the exercise's **Notes** instead. That note can be pinned so it shows above the sets in every workout. A set note belongs to that one set in that one workout.

## Coming from Strong or FitNotes

If you import your history from Strong or FitNotes, the comment you wrote on a single set now stays on that set. Before, Musclog folded all of an exercise's set comments into one note for the whole exercise, so you could no longer tell which set a comment was about.

Workouts you already imported keep the notes they have. If you want the comments back on their sets, undo that import from the Import workouts screen and import the file again. Hevy's export only has notes for whole exercises, so nothing changes for Hevy files.

## What it does not do

- **It does not carry over.** The note stays with that set in that workout. Next time, the "Last time" line still shows only the weight and reps.
- **It does not change your targets.** Musclog does not read a note to decide what to suggest next. Your numbers and your effort ratings still do that.
- **You write it during the workout.** For now there is no way to add or edit a set note from the history afterwards.

Like everything else in Musclog, your notes live on your phone. They are part of the backup you export and come back when you restore it.

Musclog is open source, and set notes work on Android, iOS and the web version of the app.
