---
title: 'Getting back into a routine should not feel like starting over'
date: '2026-12-20'
category: 'product-updates'
description: 'Musclog 2.22.0 gives Comeback Mode a plan that moves with you, shorter workouts for busy days, and a way to pause without losing progress.'
tags: ['Musclog', 'Workout Tracking', 'Food Tracking', 'Comeback Mode', 'Open Source']
---

The first workout back is awkward. The weights in the app are from the last time you were going regularly. You have 20 minutes, not an hour. And if you miss Thursday, it is easy to decide you will start over on Monday. Again.

The old Comeback Mode gave everyone four weeks. The calendar moved on whether you worked out or not. I didn't want Musclog to give you another calendar to fall behind on. In 2.22.0, **Comeback Mode** gives you a smaller next step, and the plan moves forward when you do.

![Musclog Home showing Comeback, week 2 of 6, one of two workouts logged this week, and the I did my minimum today button](/images/blog/2026/12/adaptive-comeback-home.webp 'Week 2 of a six-week comeback. Home shows what counts and gives you one small next step.')

## A plan that moves when you do

Open **Settings → Start a comeback plan**, or tap **Restart gently** if Musclog offers it on Home. Choose workouts, nutrition, or both. The suggested plan is **4, 6, 8, or 10 completed weeks**, depending on how long you've been away. If you're already in a comeback, updating the app keeps the week you've reached.

A completed week means something specific. For workouts, and for plans that track both, you meet your workout attendance goal. For nutrition-only plans, it's the number of different days you logged food. If you miss the goal, you stay at the same stage. You don't lose the weeks you've earned, and you don't need to squeeze two workouts into Sunday to make the app happy.

The early workouts can start lighter, with fewer working sets. As you settle in, Musclog can add reps before adding weight. In **Weekly Review**, you can check what counted, confirm you met your goal while training elsewhere without inventing sets or reps, or say the week felt too hard. That last answer can make upcoming workouts easier; it doesn't send you back a week. If a week fell short, Musclog can ask what got in the way. That question is optional. If you log a workout late or correct a date, Musclog can update the closed week's count while your comeback is active.

![Comeback check-in with two of two workouts logged and options for Too easy, About right and Too hard](/images/blog/2026/12/adaptive-comeback-weekly-review.webp 'The week still counts. Your answer helps shape what comes next.')

## Keep the workout. Make today’s version shorter.

On a busy day, open the saved workout you were going to do anyway. **Start quick comeback** gives you a smaller version during a comeback. You can also pick a **10-, 20-, or 30-minute** option on eligible workout previews. Those are estimates, not timers you have to beat. The short version uses exercises from your saved workout and leaves the saved plan alone. It counts toward attendance without making the next full session inherit its smaller set count.

Some days, even the short version isn't happening. A ten-minute walk or one proper meal can be your **minimum for today**. It's a way to mark that you showed up, not a way to turn a walk into a logged lifting session. If you need a proper break, **Pause comeback** keeps the progress you've earned and doesn't throw away a workout you already did that morning. The app counts milestones along the way rather than demanding a perfect streak. At the end, a graduation summary shows what you did. You can preview it before sharing, and there are four weeks of maintenance support if you want them.

![Saved workout preview offering 10-, 20- and 30-minute options and a quick comeback session](/images/blog/2026/12/adaptive-comeback-quick-workout.webp 'Start a shorter version without changing the saved workout.')

## The research shaped the approach, not the countdown

In a [2024 retraining study by Halonen and colleagues](https://pubmed.ncbi.nlm.nih.gov/39364857/), adults who took a 10-week break from supervised resistance training regained strength and muscle size during retraining and finished with gains similar to the group that trained continuously. That doesn't tell me what any one person should lift on their first day back. It does make me less interested in treating a break like a reset button.

I also leaned on [research on rating effort by how many reps you have left](https://pubmed.ncbi.nlm.nih.gov/26049792/) and [a review of how long health habits take to form](https://pubmed.ncbi.nlm.nih.gov/39685110/). There was a wide range, not one dependable deadline. In [one of the habit studies](https://onlinelibrary.wiley.com/doi/abs/10.1002/ejsp.674), missing one opportunity didn't meaningfully derail the process. That is closer to the kind of app I want to make: one where the next useful action matters more than a perfect streak. And in a [trial comparing one, three and five working sets](https://pubmed.ncbi.nlm.nih.gov/25546444/), even the one-set group improved on several strength measures, although more sets helped some outcomes. Short isn't always better. Sometimes it's just what fits.

The papers informed the design. **The 4/6/8/10-week options and the starting targets are Musclog defaults**, not research-validated recovery timelines, and this isn't an injury rehab plan.

## Three smaller changes in 2.22.0

- **Archive a whole workout plan.** Open its **⋯** menu in Workouts and choose **Archive plan**. The plan stops driving your schedule and reminders, but its workouts and your training history stay. Find it under **Archived** and choose **Restore plan** when you want it back.
- **See all four macro accents in Plated mode.** The thin lines above the weekly-average tiles are easier to distinguish across themes, including the Protein and Fiber lines that nearly disappeared in Scope. The palettes and tile backgrounds stay as they were.
- **Search the Canadian Nutrient File faster offline.** The order of the results stays the same. In a desktop Node benchmark, 160 searches took **0.75 seconds instead of 1.74**. That's a result for the search code, not a claim that the whole app or your phone is 2.3 times faster.

![The Three-day split workout plan’s menu with Archive plan and Delete plan as distinct options](/images/blog/2026/12/archive-a-workout-plan.webp 'Archive plan pauses the plan’s schedule. It is separate from Delete plan.')

Comeback Mode doesn't need an AI account or a subscription. If it's been a while, give it a try in **Settings → Start a comeback plan**. You can start with what actually fits today.
