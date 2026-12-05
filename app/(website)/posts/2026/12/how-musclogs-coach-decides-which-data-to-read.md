---
title: "How Musclog's coach decides which of your data to read"
date: '2026-12-05'
category: 'machine-learning'
description: 'A small classifier on your phone reads each coach message and decides which part of your logs to look up. Code fetches the data, the AI only reads it, and every reply now shows what it was given.'
tags: ['Musclog', 'On-device AI', 'Machine Learning', 'AI coach', 'Privacy', 'Open Source']
---

Ask Musclog's coach “What did I eat on Wednesday?” and the answer depends on one thing before the AI writes a word: whether Wednesday's food is in what the AI was given. Until this week, on the AI that runs on your phone, it usually was not.

The on-device coach got the same context for every message: your last four workouts, today's snapshot, and seven days of food, but only in the Nutrition chat. Ask about Wednesday from the General chat and it had nothing. Ask about your bench press and it got four workouts that may not have had a bench press in them. Ask how to copy a meal and it had nothing about the app to read. The small models have a 4,096-token window, so “send everything” was never an option. The question itself has to decide what is sent.

This post is about how that decision works now: a small classifier that reads your message, a set of lookups that fetch only what it asks for, and a new info icon under every coach reply that tells you what the coach was given.

![The What the coach saw sheet under a reply about yesterday's meals: the profile details, everything eaten on Dec 4 food by food, and the earlier messages, with the note that this stayed on the phone](/images/blog/2026/12/coach-context-meals-sheet.webp "The question was about yesterday, so the coach got yesterday's food, food by food.")
![The sheet under a reply about bench press progress lists the last four Barbell Bench Press - Medium Grip sessions](/images/blog/2026/12/coach-context-lift-sheet.webp "Ask about one lift and the coach gets that lift's sessions, not four random workouts.")

## Why not give the AI tools?

The usual answer to “the AI needs data it doesn't have” is tool calling: describe a few functions such as `get_food(day)`, let the model decide which to call, run it, and send the result back. I tried that road for [voice commands](/blog/2026/11/how-i-built-musclogs-voice-router), and the downloaded models were poor at choosing between tools: the more tools they were offered, the more often they picked the wrong one. On a phone, every tool call is also another full request to a model that takes seconds to answer.

So the coach does not call tools. The model never sees a tool definition. Instead, deciding what a message needs is treated as a classification problem, the app's own code fetches the data, and the model only reads what it is given. The short version I keep in the code: **code fetches, the model reads.**

## Eleven labels, several at once

A message can need more than one kind of data. “Did I hit my protein goal this week?” needs past food and the goals. So the decision is multi-label: each label gets its own yes or no, and a message can get up to three.

| Label             | What a message with it needs                                           |
| ----------------- | ---------------------------------------------------------------------- |
| `today_food`      | What you have eaten today and what is left of today's targets          |
| `food_history`    | Food on another day or over a period: “yesterday”, “this week”         |
| `lift_history`    | One named exercise's past sessions: weights, reps, progress            |
| `recent_training` | How your recent workouts went in general                               |
| `muscle_load`     | Which muscles you trained lately                                       |
| `plan`            | The workout planned for today, tomorrow or next                        |
| `body`            | Body weight and its trend, measurements, body fat                      |
| `goals`           | Calorie and macro targets, weight goal, training goals                 |
| `review_state`    | Where you are in the Weekly Review or a comeback plan                  |
| `app_help`        | How to do something in Musclog                                         |
| `none`            | No data from your logs: greetings, general knowledge, pain, motivation |

`none` never comes with another label. Any message about periods or the menstrual cycle is `none` too: the coach never reads cycle data, and the label set makes sure it is never asked to.

The classifier reuses the encoder I trained the voice router on, [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small), trimmed to a 53 MB file. Your message is embedded once into 384 numbers, and that one vector serves every step below. On top of it sit eleven logistic regressions, one per label, each giving a probability. A label counts from 0.4. If none of the ten data labels reaches 0.4 and `none` doesn't either, the decision is “uncertain”, and the coach gets exactly the context it got before this change. The same happens if the encoder isn't installed or anything fails. Routing can add or replace data, but a bad decision never leaves the coach with less than it had before.

```mermaid
flowchart TD
  A[Your message] --> B[Encoder on your phone: 384 numbers]
  B --> C[Eleven yes or no scores]
  C -->|nothing above 0.4| D[The context the coach always got]
  C -->|one to three labels| E[Lookups for those labels]
  B --> F[Exercise and help article search]
  F --> E
  E --> G[Fit into the budget]
  G --> H[What the AI reads]
  D --> H
  G --> I[What the coach saw]
```

## Training data, and how often it routes right

The head was trained on 19,273 labelled sentences. Most are English, written with language models (ChatGPT and Gemini among them) from prompts that the repository generates out of one [label specification](https://github.com/blopa/musclog-app/blob/main/coach-context-model/sentenceSpec.json), plus about 550 in each of the other nine app languages. Sentences that pair two or three labels, and a set of safety sentences about pain, injury and periods that must stay `none`, were written separately.

The test set is 2,341 sentences that are never trained on. For English, a different model wrote them (Claude Haiku) and I checked them by hand for wrong labels and near-copies of the examples in the prompts. Two numbers per language matter: how often the app's whole decision equals the correct labels, and how often it is uncertain and falls back to the old context.

| Language   | Decision exactly right | Uncertain |
| ---------- | ---------------------- | --------- |
| English    | 76%                    | 11%       |
| Spanish    | 74%                    | 13%       |
| Dutch      | 72%                    | 13%       |
| Portuguese | 72%                    | 16%       |
| German     | 69%                    | 17%       |
| French     | 69%                    | 19%       |
| Polish     | 64%                    | 21%       |
| Turkish    | 62%                    | 17%       |
| Russian    | 61%                    | 20%       |
| Italian    | 60%                    | 20%       |

Over all languages, help questions are the easiest label (precision 0.92, recall 0.94) and questions about one lift the hardest (0.77 and 0.68). When a decision misses a label, it is usually the second label of a combined question.

One setting changed the behaviour more than any other. With class weighting turned on, every label's probability ran high and 28% of test decisions carried a label the message did not need. That crowds a small window with data nobody asked for. Without it, that share drops to 6%, at the cost of more uncertain decisions. I chose fewer wrong labels, because an uncertain decision costs nothing compared to what the coach had before.

These numbers say how often the right data is chosen. They do not say the replies got better. There is a replay harness that builds the prompts for 35 conversations with and without routing, but its replies haven't been scored yet.

## The lookups

Each label has a lookup in [`services/coachContext/`](https://github.com/blopa/musclog-app/tree/main/services/coachContext), and each lookup returns two versions of its text: a long one and a short one. Five sessions of a lift or two, a whole day of food or its totals. A fitting step then puts the blocks into the space the model has, in a fixed priority order (one lift's history first, help articles last). When they don't fit, the lowest-priority blocks shrink to their short form before anything is dropped. The space is what is left of the model's window after the instructions, 30% kept for the conversation and 15% for the reply, and never less than 600 characters. Every one of these numbers lives in [`data/rules/coach.json`](https://github.com/blopa/musclog-app/blob/main/data/rules/coach.json), so they can change without a code change.

A few lookups needed more than a database query.

**Dates are read by code.** “Yesterday”, “last Monday”, “this week” and their equivalents are parsed in all ten app languages, not guessed by the model. A plan question about a range reads from today, and a range that has ended gets no plan.

**Exercise names take three steps.** First, the message's vector is compared with vectors of the 873 exercise names in the catalogue. That works for a specific name, but the catalogue has no plain “Bench Press”: it has a barbell bench press, a dumbbell bench press, a bench press with chains and many more, all within 0.005 of each other. So when the nearest name isn't clearly ahead, the app looks for an exact name in any of the ten languages or an alias you saved. When that fails too, it looks at the exercises **you have logged**: the longest run of your words that one of their names contains wins, and a tie goes to the one you logged most recently. “How is my bench press going?” becomes the bench press you actually do.

That last step had a bug I found while taking the screenshots for this post. “Am I getting stronger on the bench press?” came back as Calf Press On The Leg Press Machine. The words “on the” are a two-word run in that name, just as long as “bench press”, and the calf press had been logged more recently. A run now has to contain a word of at least five letters, and that sentence is a test.

**App help is searched, not remembered.** “How do I copy yesterday's breakfast?” gets the three closest of 203 short help snippets, built from the website's feature pages and the What's new copy, plus some written by hand. It never reads the project's internal documents.

**Short follow-ups keep the previous decision.** “And on Thursday?” has no food in it. When a message of four words or fewer routes to nothing, the coach keeps the previous message's labels and reads the date again.

![Asking what was eaten on Wednesday in the Nutrition chat; the coach lists foods with their calories](/images/blog/2026/12/coach-context-named-day.webp "A named day gets that day's food log.")
![After asking “And on Thursday?”, the What the coach saw sheet lists everything eaten on Dec 3, food by food](/images/blog/2026/12/coach-context-follow-up-sheet.webp 'A four-word follow-up keeps the food label and reads the new day.')

## On your phone, or with a cloud AI

The same routing runs for every AI the coach can use: the AI on your phone, Musclog Iron, the free tier, your own Gemini, OpenAI or Claude key, or a local server. What it does differs.

On your phone, the routed blocks **replace** the old fixed context. Nothing leaves the phone, so the coach may read as far back as it needs.

With an AI that runs elsewhere, the coach keeps the full context it always had and the routed blocks are **added** after it. A cloud model has room for both, and I chose better answers over sending less. The history settings still decide how far back that can reach: “Nutrition history sent to cloud AI” and “Workout history sent to cloud AI” limit how many days of food and lift sessions a lookup may send, and with None it sends neither. With the AI on your phone, these settings don't apply, and their descriptions now say so.

![The sheet under a reply from a local server says the data was sent with the message to the AI that wrote the reply, and lists the profile, today's snapshot, the last four workouts, three bench press sessions, memories and the conversation](/images/blog/2026/12/coach-context-cloud-sheet.webp 'With an AI that runs elsewhere, the sheet lists more, and says it was sent.')
![AI behavior settings: Nutrition history sent to cloud AI and Workout history sent to cloud AI, both set to None](/images/blog/2026/12/coach-context-history-settings.webp 'These settings limit what a lookup may send to a cloud AI.')

## Showing what the coach saw

Routing made one thing harder: you could no longer tell what a reply was based on. Two replies in the same chat might have read completely different data. So every coach reply now has a small info icon, and tapping it opens **What the coach saw**: one line per kind of data, and whether it stayed on your phone or was sent to the AI that wrote the reply.

Each lookup and each part of the prompt reports what it added as a source: a count, a day range or an exercise name, never a figure from your logs. When the fitting step shrinks a block, it keeps the source of the version it kept, so “your last 5 sessions” becomes “your last 2 sessions” when only two made it in. The list is saved with the reply, so you can open it days later and it still describes that reply, not today's settings.

Each source is its own line rather than one composed sentence. Joining a list into a sentence differs per language, and the JavaScript engine on phones doesn't ship the browser's list formatter everywhere. A list is easier to read anyway.

The Analyze progress, Nutrition check, meal critique and workout feedback replies show a fixed list, since they always read the same data. Two gaps are known: those four don't list your memories, and the replies that come from a template (a tracked meal, a generated plan) have no sheet yet.

## What routing doesn't fix

The right data in the prompt is not the same as a right answer, and the small models show it. These screenshots are real replies from LFM2.5-VL 450M, the default on-device model:

- On Wednesday it had all five foods. It copied the calories correctly, called the 189 kcal sweet potato “a handful of broccoli” and left out the yogurt and the salmon.
- On Thursday it named three foods with the right calories and left out the banana and the sweet potato.
- Asked how to copy a meal, it had three help snippets, and still invented a “Nutrition” tab that doesn't exist.

![Asking how to copy yesterday's breakfast in the General chat; the sheet lists the profile, today's food, three help articles and the earlier messages](/images/blog/2026/12/coach-context-app-help-sheet.webp 'Three help articles were in the prompt. The reply still made up a menu.')

Routing fixes “the coach couldn't see it”. It doesn't fix “the coach read it wrong”. That is one more reason for the info icon: when a reply looks off, you can check whether the data was there.

## Trying it

The classifier is the same 53 MB download as voice commands. It's under Settings → AI providers as **Recommended: Smart routing**, and it is offered whichever AI you use. Without it, the coach works exactly as before.

![Settings, AI providers: the Smart routing card, a 53 MB download of multilingual E5 small, marked as ready](/images/blog/2026/12/coach-context-smart-routing.webp 'One download for both voice commands and the coach.')

The screenshots come from the web build in development, where llama.cpp on my laptop serves the same encoder file and model to the app. The public web app has no on-device model, so there the coach keeps its old context.

The training sentences, test sets, training script and per-language report are in [`coach-context-model/`](https://github.com/blopa/musclog-app/tree/main/coach-context-model), and the design notes are in [the research document](https://github.com/blopa/musclog-app/blob/main/docs/RESEARCH.md). Next is scoring the replay, so the next post about this can say whether the answers got better, not only the data.
