---
title: 'Log a set by saying it: voice commands during your workout'
date: '2026-12-13'
category: 'product-updates'
description: 'Hold the microphone on the workout screen and say your reps, weight and reps in reserve. You can also skip a set, move on, run the rest timer or add a note, and the command is worked out on your phone.'
tags: ['Musclog', 'Voice', 'Workouts', 'On-device AI', 'Privacy', 'Open Source']
---

Between sets, I don't want to fill in a form. I know what I just did, and it fits in one sentence: "12 reps of 86 kilos, 3 in reserve."

The workout screen in Musclog now has its own microphone button that takes exactly that. Hold it, say what happened and let go. In the guided view it sits next to **Complete set**, and in the inline view it sits above the rest timer.

![The Guided workout view for Barbell Bench Press - Medium Grip with the circular microphone button beside Complete set](/images/blog/2026/12/workout-voice-guided.webp 'Guided view: the microphone sits next to Complete set.')
![The Inline workout view for Barbell Bench Press - Medium Grip with the Hold to speak button above the rest timer](/images/blog/2026/12/workout-voice-inline.webp 'Inline view: Hold to speak sits above the rest timer.')

![The Guided workout view for Barbell Bench Press - Medium Grip with the circular microphone button beside Complete set](/images/blog/2026/12/workout-voice-guided.png 'Guided view: the microphone sits next to Complete set.')
![The Inline workout view for Barbell Bench Press - Medium Grip with the Hold to speak button above the rest timer](/images/blog/2026/12/workout-voice-inline.png 'Inline view: Hold to speak sits above the rest timer.')

## Log a set

Say what you did, in the order that comes naturally. Musclog opens a short form for the set you are on, with what it heard already filled in:

- **"12 reps of 86 kg, 3 reps in reserve"** fills in the reps, the weight and the reps in reserve.
- **"86 kilos for 12, RPE 7"** gets you the same three numbers, because RPE 7 means 3 reps left.
- **"8 reps at 100 kilos to failure"** records 0 reps in reserve.
- **"I got 10 reps"** changes the reps and keeps the weight the set already had.

You check it and tap save. From there it works like completing the set by hand, rest timer included.

![Holding the workout microphone button dims the screen, animates a waveform and displays the live transcript: 12 reps of 86 kilos, 3 in reserve](/images/blog/2026/12/workout-voice-listening.webp 'Hold the microphone and say what you did; words appear live as you speak.')
![The Log set confirmation sheet for Barbell Bench Press - Medium Grip, Set 1, prefilled with 86 kg, 12 reps and 3 RIR and a Save set button](/images/blog/2026/12/workout-voice-log-set.webp 'The Log set sheet opens with weight, reps and RIR filled in, ready to check and save.')

![Holding the workout microphone button dims the screen, animates a waveform and displays the live transcript: 12 reps of 86 kilos, 3 in reserve](/images/blog/2026/12/workout-voice-listening.png 'Hold the microphone and say what you did; words appear live as you speak.')
![The Log set confirmation sheet for Barbell Bench Press - Medium Grip, Set 1, prefilled with 86 kg, 12 reps and 3 RIR and a Save set button](/images/blog/2026/12/workout-voice-log-set.png 'The Log set sheet opens with weight, reps and RIR filled in, ready to check and save.')

If you say "kilos" or "pounds", that unit is used. If you don't, Musclog uses the unit you already have for that exercise.

## Skip, move on, rest and take notes

A set is only one of the things that happen in a workout:

- **"Skip this set"** asks you to confirm, then skips it.
- **"Next exercise"** moves on. If the current exercise still has sets left, it asks first.
- **"Start a 90 second rest"**, **"add 30 seconds"** and **"skip the rest"** control the timer straight away.
- **"Note: left shoulder felt tight on the last set"** opens the notes for the current exercise with those words added, ready for you to save.

![The Skip this set confirmation dialog asking whether to skip Set 1 of Barbell Bench Press - Medium Grip](/images/blog/2026/12/workout-voice-skip-set.webp '"Skip this set" asks before skipping.')
![The Move to next exercise confirmation dialog noting Barbell Bench Press - Medium Grip still has 1 set left before moving to Overhead Press](/images/blog/2026/12/workout-voice-next-exercise.webp '"Next exercise" asks first when sets are still left.')
![The workout screen with the rest timer counting down from 1:30 and a confirmation bar reading Rest timer set to 1:30.](/images/blog/2026/12/workout-voice-rest-timer.webp '"Start a 90 second rest" starts the timer straight away.')
![The Notes sheet for Barbell Bench Press - Medium Grip with left shoulder felt tight on the last set prefilled under This workout](/images/blog/2026/12/workout-voice-note.webp '"Note: ..." opens the exercise notes with your words filled in.')

![The Skip this set confirmation dialog asking whether to skip Set 1 of Barbell Bench Press - Medium Grip](/images/blog/2026/12/workout-voice-skip-set.png '"Skip this set" asks before skipping.')
![The Move to next exercise confirmation dialog noting Barbell Bench Press - Medium Grip still has 1 set left before moving to Overhead Press](/images/blog/2026/12/workout-voice-next-exercise.png '"Next exercise" asks first when sets are still left.')
![The workout screen with the rest timer counting down from 1:30 and a confirmation bar reading Rest timer set to 1:30.](/images/blog/2026/12/workout-voice-rest-timer.png '"Start a 90 second rest" starts the timer straight away.')
![The Notes sheet for Barbell Bench Press - Medium Grip with left shoulder felt tight on the last set prefilled under This workout](/images/blog/2026/12/workout-voice-note.png '"Note: ..." opens the exercise notes with your words filled in.')

And you can still ask for other things from the same button. If a sentence is not one of the workout commands, such as "how much protein do I need?" or "I weigh 82 kilos", it goes to the [voice commands you know from the rest of the app](/blog/2026/11/talk-to-musclog-to-get-things-done), as long as you have AI set up. Without AI, Musclog shows you the words it heard.

## A second small model, for the gym

Musclog already uses a small classifier to decide what a voice command wants. It has to choose between many things: meals, weigh-ins, food searches, screens and more. In the middle of a workout, most of those are unlikely, and "next one" or "ten reps" should not have to compete with them.

So the workout screen has a second classifier with a short list: log a set, skip it, next exercise, rest timer, note, or none of these. It reads your sentence with the same [voice model](/blog/2026/11/how-i-built-musclogs-voice-router) as the first one, so there is nothing new to download if you already have it.

The classifier only picks the command. The numbers are read by plain code, with no language model guessing at your reps. The workout commands therefore need no AI provider, no API key and no subscription.

## What you need

Turn on **Smart routing** in **Settings → AI providers**. It is a one-time download of about 53 MB, and the microphone appears on the workout screen once it is installed. This is for phones only: the web version has no Smart routing, so it has no button there.

![Settings, AI providers showing the Smart routing card for Multilingual E5 small, a 53 MB download, marked as ready](/images/blog/2026/12/coach-context-smart-routing.webp 'Smart routing in Settings → AI providers.')

On your phone, speech is turned into text on the device. Musclog does not store or send the audio, and working out a workout command happens on the device too. A sentence that goes on to the general voice commands is handled by the AI you chose.

## Where it can get things wrong

I tested the classifier on 600 written sentences across the app's ten languages. It chose correctly for about 91 of every 100. English did best, with 59 out of 60, and Russian did worst, with 49 out of 60. Most mistakes were cautious ones, where a command was not recognized as a workout command. Out of 100 sentences that were not commands at all, 11 were taken for one.

These were typed sentences, not recordings made next to a squat rack with music playing, and they say nothing about how well your phone hears you. That is why a logged set waits for your tap. The rest timer, and moving on from an exercise with no sets left, happen straight away, since neither changes your training log.

Some ways of speaking are not understood yet. "One thirty five for 12" is one of them. Musclog tells you it could not read it and leaves your workout as it was. "One hundred and thirty five for 12" works.

If something you say at the gym comes out wrong, I'd like to know the exact sentence. It is the most useful thing you can send me, and you can [open an issue on GitHub](https://github.com/blopa/musclog-app/issues).
