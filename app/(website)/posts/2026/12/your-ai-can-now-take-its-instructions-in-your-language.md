---
title: 'Your AI can now take its instructions in your language'
date: '2026-12-30'
category: 'product-updates'
description: 'Musclog can now brief its AI in any of its ten languages. What the Prompt language setting changes, why English stays the default, and where your own words are now understood.'
tags: ['Musclog', 'AI', 'Coach', 'Localization', 'Open Source']
---

Musclog speaks ten languages: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish and Turkish. You could set the app to German, ask the coach a question in German and get the answer in German.

Behind that answer, the coach was being briefed in English. So was everything else the AI did: estimating a meal, reading a label, writing a plan.

You can now choose the language of that briefing. The setting is called **Prompt language**.

![The AI behavior screen with a Prompt language row set to English, and a line saying this is separate from the app language](/images/blog/2026/12/prompt-language-setting.webp 'Settings, then AI behavior. English until you say otherwise.')

## What the AI reads before it answers

Your question is only a small part of what reaches the AI. Around it, Musclog writes a briefing: how to talk to you, what to do when you mention pain, how to lay out a meal estimate, what your goal and your muscle groups are called. It comes to roughly ten thousand words per language, and you never see it in the app.

All of it now exists in all ten languages. Pick one and the briefing for the coach, meal and label reading, workout and meal plans and daily insights switches with it. So does the help text the coach looks up when you ask how something in Musclog works.

![The Prompt language menu listing ten languages, with English selected](/images/blog/2026/12/prompt-language-menu.webp 'All ten, each written in its own language.')

This is a second language setting, so here is the difference:

- **App language** is what you read: the screens, and the language the AI is asked to answer in.
- **Prompt language** is what the AI reads before it answers.

They move independently. A Polish app with an English briefing is what you get if you change nothing. What you type yourself, including your custom prompts, stays exactly as you wrote it.

## If you use ChatGPT or Claude instead

You do not need an AI set up inside Musclog to use one. Musclog can copy a set of instructions for you to paste into ChatGPT or Claude, which then helps you build a workout plan or log what you ate, and hands the result back to the app.

Those instructions are the one part of the briefing you actually see. They now follow the prompt language too, so you can read what you are about to paste into another company's product before you paste it. The exercise list and file formats they link to stay in English.

## Why English is still the default

AI models are generally at their best with instructions in English. In another language an answer can be less accurate, or the model can follow the instructions less closely.

I did not want to hide the choice, and I did not want anyone to make it by accident either. So when you pick another language while English is selected, Musclog stops and tells you that first. **Keep English** leaves everything as it was.

If you use the AI that runs on your phone, it asks a second time. Those models are small, and I really do not recommend giving them instructions in another language. You can still do it. It is your phone.

![A dialog titled Change the prompt language, explaining that AI models work best with English instructions, with Keep English and Change language buttons](/images/blog/2026/12/prompt-language-confirm.webp 'The first warning, for everyone.')
![A second dialog titled Not recommended for on-device AI, with Keep English and Change anyway buttons](/images/blog/2026/12/prompt-language-on-device.webp 'The second one, only for AI on the phone.')

My advice is to leave it on English unless you have a reason. Good reasons would be that you want to read the ChatGPT instructions yourself, or that the model you use is strong in your language. If you change it, try the things you use most and switch back if the answers get worse.

## Fewer bits of stray English

Going through every sentence the app sends to an AI also turned up English in places you look at. These now follow your **app** language:

- The title of a memory the coach saves about you.
- The names of meals saved from a meal plan the coach suggests, with their day number.
- Chart labels such as total and average heart rate.
- The note with a target rep range on an exercise.
- Home screen widgets after you reset or restore your data.

## Your own words are understood better

The same problem existed in the other direction. In several places Musclog looked for English words in things _you_ had typed or imported, so it worked less well if you named things in your own language. Those places now know words from all ten:

- **Saved meals** can get a breakfast, lunch or dinner tag from a name like Haferbrei or Café da manhã.
- **Imported workouts** have a better chance of recognising a walk or a run, and of guessing the muscle and equipment for an exercise you made yourself. A farmer's walk still counts as strength work.
- **Workout names** such as Пробежка or Étirements are read as cardio or stretching.
- **Shopping units** like gramos, Stück or puszka are understood.
- **Cycle history files** with column headers in your language are easier to import.
- **Custom coach personas** are checked for text that tries to override the coach's instructions, in your language as well as in English.

One fix applies in English too. A meal with egg and beef could be tagged vegetarian, which it plainly is not. An egg meal that names a meat or fish no longer gets that tag.

All of these work from lists of words, so they will miss some.

## If something reads wrong

This is a lot of text for one person to look after, in languages I cannot all judge. Some of it will sound off to a native speaker, and I would rather hear about it than not.

Musclog is open source, so every briefing is there to read in [the repository](https://github.com/blopa/musclog-app). If a sentence in your language is clumsy or wrong, or the app misreads something you wrote, open an issue or send a fix.
