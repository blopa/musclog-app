---
title: 'A training score you can finish'
date: '2026-12-29'
category: 'training'
description: 'How Musclog works out Training balance: the four parts, a worked example, where each line comes from, and what I did so the number does not nag you.'
tags: ['Musclog', 'Workout Tracking', 'Strength training', 'Research', 'Privacy', 'Open Source']
---

Most training numbers reward doing more. More workouts, more sets, longer streaks. The first formula I had on the table for a Musclog training score did the same. It gave a week of only chest and arms 58 points, and a beginner's two-day week 53. Logging a 20 minute walk took another week from 83 down to 73. A week off took it to zero.

That formula went in the bin. What replaced it is a card on the Progress screen called Training balance, which arrives in Musclog 2.24.2. It asks of your training roughly what [Diet balance](/blog/2026/12/a-diet-score-that-would-rather-say-nothing-than-guess) asks of your food: are you covering your muscles, giving each of them enough work, and holding on to your lifts?

![The Training balance card on the Progress screen, showing 90 out of 100, a bar for muscle spread, enough sets, lifts holding up and runs and walks, and a suggestion about hamstrings](/images/blog/2026/12/training-balance-card.webp 'A score, its parts and one thing to try. These screenshots use demo data.')

## What gets scored

It does not look at the last seven days. It looks at your last four weeks **with lifting in them**. Weeks without any are skipped, so if you train every week that is simply the last 28 days. Lifting older than 16 weeks stops counting.

| Part             | Points    | Full points when                                                      |
| ---------------- | --------- | --------------------------------------------------------------------- |
| Muscle spread    | 50        | Every muscle group gets at least half of your own average per group   |
| Enough sets      | 25        | Every group gets about 4, 6 or 8 sets a week, depending on experience |
| Lifts holding up | 25        | The exercises you repeat are within 5% of where they were             |
| Runs and walks   | up to +10 | 150 active minutes a week over the last 28 days, running counts twice |

There are ten muscle groups: chest, upper back, shoulders, quads, hamstrings, glutes, biceps, triceps, calves and core. A finished set counts 1 for the main muscle of the exercise and half for each muscle that helps, with at most 10 per muscle in one session. Warm-ups do not count.

**Muscle spread** compares you with yourself and not with a number I picked. If one group falls under half of your own average, you lose points in proportion. Piling even more work onto your chest can cost you points, because the other groups have to keep up with a higher average.

That has a blind spot. Somebody who does very little of everything has a perfect spread. **Enough sets** is there for that. How many sets are enough depends on the lifting experience in your profile: about 4 a week for a beginner, 6 for intermediate and 8 for advanced, averaged over the weeks you train that group. If you never filled that in, you get the beginner line. This is the only part that looks at your experience. Someone in their first month who skips hamstrings is better off hearing about it, so the spread works the same for everybody.

**Lifts holding up** takes each exercise you also did in the four trained weeks before, and compares your best estimated one-rep max, from sets of up to 15 reps. For bodyweight work with nothing added it compares your best reps. Within 5% of the earlier number is full marks, 20% down is none, with a straight line between. It takes at least two exercises to compare. With fewer, the part is left out and the other two are scaled up to 100, so a new user is not marked down for having no history.

If your nutrition goal was to cut in any of the four weeks being scored, there is more room: within 10% is full marks and 25% down is none. Without a nutrition goal, it goes by whether your profile says you want to lose weight. The dates come from the goal itself, so ending a cut does not take points off you the same day.

**Runs and walks** sit on top. They add up to 10 points, the total stops at 100, and they never subtract.

"See breakdown" shows what was measured behind each bar, and the sets every muscle got in an average week.

![The Training balance breakdown, with points and a short explanation under muscle spread, enough sets, lifts holding up and runs and walks](/images/blog/2026/12/training-balance-breakdown.webp 'Every part says what it measured')
![A list of the ten muscle groups with the number of sets a week each one got, from 2 sets for hamstrings and glutes to 3.7 for chest](/images/blog/2026/12/training-balance-sets.webp 'Sets a week, muscle by muscle')

## An example

Say your profile says beginner and you lift twice a week. In an average week that is 10 sets for chest, 8 for upper back, 6 each for shoulders, quads and triceps, 4 for biceps, 3 for glutes, 2 for hamstrings, 2 for core and none for calves. Four of your exercises can be compared with the month before: three are where they were and one is 10% down. You also go for two 30 minute walks a week.

| Part             | Worked out                                                                                                          | Points     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- | ---------- |
| Muscle spread    | Over four weeks the average group got 18.8 sets, so full credit starts at 9.4. Hamstrings and core have 8, calves 0 | 43.5 of 50 |
| Enough sets      | Hamstrings and core are at half of 4 sets a week, glutes at three quarters, calves at nothing                       | 19.4 of 25 |
| Lifts holding up | Three count in full, the one that is 10% down counts two thirds                                                     | 22.9 of 25 |
| Runs and walks   | 60 of 150 minutes                                                                                                   | 4 on top   |

That is 43.5 + 19.4 + 22.9 = 85.8, plus 4, which rounds to **90**. The app's own scoring code gives the same answer. The card rounds each part, and its one suggestion is about calves.

The same weeks from somebody whose profile says intermediate score 88, because the line is now 6: biceps fall short of it too, and the groups that were already short are further away. Advanced gets 84. And if the beginner had been cutting, the lift that is 10% down would count in full, for 92.

80 and up reads "Well balanced", 60 to 79 "Mostly balanced", 40 to 59 "Partly balanced" and under 40 "Focused on a few muscles". There is no bad band, and nothing turns red.

## A score you can finish

Near 100 is meant to be within reach, because every part has a ceiling. Once a group has the sets for your level and at least half of your average, more sets for it earn nothing. How often you train earns nothing either.

I ran every program that ships with Musclog through it, each at the level it is written for. That was four weeks of each, which is too short to compare lifts, so that part is left out. The complete ones land between 91 and 100, half of them on 100. Brolic Workout, which is a chest day and a shoulder day, gets 35. Taking only the chest day and the arm day out of the five-day split gets 37, or 53 if every lift is holding.

So 100 does not mean you are training as well as you could. If you want to grow, more sets keep helping, with smaller returns each time. The score stops counting. You do not have to stop lifting.

## What it will not do to you

I wanted a number that describes and does not scold. These are the rules it follows.

- **Time off does not touch the lifting part.** It moves when you log lifting, not because days went by, apart from that 16 week limit. The one other thing that fades with time is the walking bonus, as old walks leave the 28 days.
- **Easy weeks are left out.** Weeks you made lighter in the Weekly Review and weeks of a comeback do not count. While you are still building back up, there is no score at all, only "You're easing back in".
- **One suggestion at most.** When some muscle groups are already well covered, the card says that first.
- **No streak, notification, trend line or Home card.**
- **You choose what counts.** If you leave a muscle out on purpose, turn it off and it stops counting against you. At least three stay on.

![The runs and walks section showing 48 active minutes a week over 4 days and 9.5 miles, above the ten muscle groups you can turn on or off](/images/blog/2026/12/training-balance-walks.webp 'Runs and walks, and the muscles you want counted')

If you only run or walk, you get a summary of your minutes, days and distance, and no score. A muscle score would only be a low number for not doing something you may never have planned to do.

If you have just started lifting, the card says your score is taking shape until you have three sessions across two weeks. And after 28 days with nothing logged, it goes away instead of showing an old number.

## Where the numbers come from

**Half a set for a helper muscle.** A 2026 review by Pelland and colleagues pooled 67 studies with 2,058 people and compared counting those sets as a whole set, as half, or not at all. Half fit the results best. Most of the people studied were young men (79% male, average age 25), so keep that in mind.

**Four, six and eight sets a week.** These lines are my pick, though I am not alone on the lowest one: a 2021 review on time-efficient training by Iversen and colleagues recommends at least 4 weekly sets per muscle group, with loads you can lift about 6 to 15 times, or lighter ones taken to failure. It is a narrative review and not a law, and Musclog counts any finished working set without asking how hard it was. Raising the line with experience is my own idea, because 4 sets is easy to reach for somebody who has lifted for years.

**Extra room on a cut.** This one is more kindness than science. A 2022 meta-analysis by Murphy and Koehler found that people who lifted in a calorie deficit gained less muscle, while their strength gains were about the same as without one. So the extra room is small. Tired weeks happen on a cut, and I did not want the card to pile on.

**150 minutes, running counted twice.** The CDC asks adults for 150 minutes of moderate activity a week, or 75 of vigorous activity, and counts one vigorous minute as about two moderate ones. Brisk walking is its example of moderate and running of vigorous. Musclog cannot tell a brisk walk from a stroll, so every walking minute counts. The same guideline asks for muscle strengthening of all major muscle groups on at least two days a week. The score looks at the muscle groups and ignores the days.

**Everything else is mine.** The split of 50, 25, 25 and 10, the half of your own average, the 95% and 80% lines for lifts, the 5 points of extra room on a cut and the four bands are choices I made, not findings. The breakdown screen says so too.

## Trade-offs and gaps

- Lifts are compared using sets of up to 15 reps, while the strength levels elsewhere in the app stop at 10. Many of the bundled programs use 12 to 15, and those lifts would otherwise never be compared.
- Weighted bodyweight lifts, such as pull-ups with a belt, are not compared yet.
- Your experience is whatever you said it was. If it has been two years since you picked beginner, change it in your profile, and expect the score to drop a little.
- It does not use your weight, age or sex. Your lifts are compared with your own earlier ones, so those mostly cancel out.
- There is no push to pull ratio. I know of no good evidence for one right number.
- It does not look at movement patterns, at effort, or at how you spread sets through the week.
- Watch workouts, and cardio machines logged inside a normal workout, do not count towards runs and walks.
- It is only as good as the list of muscles behind each exercise.
- I have not tested it against results. Musclog has no server, so I never see anyone's training.

While building this I found that exercises you create yourself never counted their main muscle. That is fixed, which also corrects "Recent training load" and "Weekly sets per muscle" on the same screen.

## Where it stands

It is all worked out on your phone from what you already logged. There is no AI in it and nothing is sent anywhere. It shows up if you track workouts, stays behind the workout lock if you use one, and you can turn it off in Settings, under Tracking preferences.

The code is on [GitHub](https://github.com/blopa/musclog-app). The numbers above live in `data/rules/training.json` under `trainingBalance`, and the scoring is in `utils/trainingBalance/`. If you think one of them is wrong, you can tell me exactly which.

## Sources

What I took from the three papers comes from their abstracts.

- Pelland, J. C., Remmert, J. F., Robinson, Z. P., Hinson, S. R., & Zourdos, M. C. (2026). The resistance training dose response: meta-regressions exploring the effects of weekly volume and frequency on muscle hypertrophy and strength gains. Sports Medicine, 56(2), 481-505. https://doi.org/10.1007/s40279-025-02344-w
- Iversen, V. M., Norum, M., Schoenfeld, B. J., & Fimland, M. S. (2021). No time to lift? Designing time-efficient training programs for strength and hypertrophy: a narrative review. Sports Medicine, 51(10), 2079-2095. https://doi.org/10.1007/s40279-021-01490-1
- Murphy, C., & Koehler, K. (2022). Energy deficiency impairs resistance training gains in lean mass but not strength: a meta-analysis and meta-regression. Scandinavian Journal of Medicine & Science in Sports, 32(1), 125-137. https://doi.org/10.1111/sms.14075
- Centers for Disease Control and Prevention. Adult activity: an overview. https://www.cdc.gov/physical-activity-basics/guidelines/adults.html
- Centers for Disease Control and Prevention. What counts as physical activity for adults. https://www.cdc.gov/physical-activity-basics/adding-adults/what-counts.html

This is general information, not medical advice. If you have an injury or a medical condition, talk to a doctor or a physiotherapist before changing how you train.
