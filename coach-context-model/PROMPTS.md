# Prompts for the coach context training sentences

One prompt per label of the coach context router (see `coach-context-model/README.md`). Each prompt is self-contained: paste it into a strong chat model, replace `[[LANGUAGE]]` and `[[BATCH]]`, and save the answer.

## How to use

- **Train set**: run every prompt once per language (ten languages) and per batch (1 to 4). Batch 1 to 4 use four different angles (A to D) written into each prompt so the four runs do not repeat each other. Save the JSON Lines answer of a language and batch as `coach-context-model/data/<code>/batch-<N>.jsonl` (append the label prompts of one language and batch into the same file). Language codes: `en`, `es`, `nl`, `pt`, `ru`, `de`, `fr`, `it`, `pl`, `tr`. Each file ends up with about 40 sentences per label per run; the shipped set used 10 per label per batch, so `COUNT` can be lowered to 10 for a smaller batch.
- **Held-out test set**: the "Test set" variant of each prompt writes the sentences that `coach-context-model/eval/<code>.json` holds (one JSON array per language: concatenate the arrays of the label prompts of that language). Write it in a different session, and preferably with a different model, than the training set of that language, and never paste training sentences into it. The trainer drops exact duplicates between the two, but near-copies make the scores meaningless.
- **Check the result**: `npx jest --selectProjects node --runTestsByPath utils/coachContext/__tests__/trainingData.test.ts` fails on a bad label, a repeated sentence, a label with too few sentences or a cycle mention outside `none`. Read a sample in each language yourself before training: a model can write stiff, translated-sounding sentences.
- **Then train**: `coach-context-model/training/train.sh --smoke`, then `train.sh` (details in the README).
- `none` and the follow-up fragments are not tools but the head needs them: `none` is the confident "no data" answer (and keeps cycle questions away from the data labels), and the empty-label follow-ups teach it to stay unsure when a message depends on the previous one.

## 1. `today_food`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
today_food: Today's food: what the person has eaten or drunk TODAY so far, the calories and macros of it, and what is left of today's targets.
A message belongs here when it is:
  - asking how many calories/protein/carbs/fat they have had so far today
  - asking what they have logged today, or what is left to eat today
  - asking whether they can still fit a snack, a drink or dessert today
  - asking if they are on track for today's protein or calories
  - asking about today's meals one by one (breakfast, lunch, dinner)
It does NOT belong here when it is:
  - any other day or a period (yesterday, last week, averages): that is food_history
  - their targets in general without today's numbers: that is goals
  - how to log food in the app: that is app_help
  - general nutrition knowledge (is rice fattening): that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - how many calories have i eaten so far today
  - did i get enough protein today
  - can i still have dessert tonight or am i over
  - what did i log for lunch
  - how much fat do i have left for today

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: calories and macros so far; B: what is left / can I still eat X; C: meal by meal (breakfast, lunch, dinner, snacks, drinks); D: dictation-style, short, informal, with typos.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["today_food"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
today_food: Today's food: what the person has eaten or drunk TODAY so far, the calories and macros of it, and what is left of today's targets.
A message belongs here when it is:
  - asking how many calories/protein/carbs/fat they have had so far today
  - asking what they have logged today, or what is left to eat today
  - asking whether they can still fit a snack, a drink or dessert today
  - asking if they are on track for today's protein or calories
  - asking about today's meals one by one (breakfast, lunch, dinner)
It does NOT belong here when it is:
  - any other day or a period (yesterday, last week, averages): that is food_history
  - their targets in general without today's numbers: that is goals
  - how to log food in the app: that is app_help
  - general nutrition knowledge (is rice fattening): that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - how many calories have i eaten so far today
  - did i get enough protein today
  - can i still have dessert tonight or am i over
  - what did i log for lunch
  - how much fat do i have left for today

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: calories and macros so far; B: what is left / can I still eat X; C: meal by meal (breakfast, lunch, dinner, snacks, drinks); D: dictation-style, short, informal, with typos.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["today_food"]}, ...]
```

## 2. `food_history`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
food_history: Food history: food on ANOTHER day (yesterday, last monday, 3 days ago) or over a period (this week, last week, the last 30 days), including averages and how often they hit targets.
A message belongs here when it is:
  - what they ate or how much on a named past day
  - averages of calories/protein over a week or month
  - did they hit their protein most days, how many days did they skip logging
  - comparing this week's eating with last week's
  - what they usually eat for breakfast lately
It does NOT belong here when it is:
  - today only: that is today_food
  - what their target is: that is goals
  - a body weight trend: that is body
  - how to export or edit food logs: that is app_help
English illustrations of the meaning (never translate them; invent new sentences):
  - what did i eat yesterday
  - how much protein did i average last week
  - did i go over my calories on saturday
  - how many days this month did i log food
  - what was my dinner three days ago

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: a named past day (yesterday, last monday, on tuesday, 3 days ago); B: a period and averages (this week, last week, this month, lately); C: questions with no date word at all that clearly mean 'in general lately' (do i usually hit my protein); D: dictation-style, short, informal, with typos.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["food_history"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
food_history: Food history: food on ANOTHER day (yesterday, last monday, 3 days ago) or over a period (this week, last week, the last 30 days), including averages and how often they hit targets.
A message belongs here when it is:
  - what they ate or how much on a named past day
  - averages of calories/protein over a week or month
  - did they hit their protein most days, how many days did they skip logging
  - comparing this week's eating with last week's
  - what they usually eat for breakfast lately
It does NOT belong here when it is:
  - today only: that is today_food
  - what their target is: that is goals
  - a body weight trend: that is body
  - how to export or edit food logs: that is app_help
English illustrations of the meaning (never translate them; invent new sentences):
  - what did i eat yesterday
  - how much protein did i average last week
  - did i go over my calories on saturday
  - how many days this month did i log food
  - what was my dinner three days ago

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: a named past day (yesterday, last monday, on tuesday, 3 days ago); B: a period and averages (this week, last week, this month, lately); C: questions with no date word at all that clearly mean 'in general lately' (do i usually hit my protein); D: dictation-style, short, informal, with typos.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["food_history"]}, ...]
```

## 3. `lift_history`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
lift_history: Lift history: the past performance of ONE named exercise: weights and reps used, progress, personal records, how that lift has been going. The exercise is named in the sentence, sometimes only by a nickname.
A message belongs here when it is:
  - what weight/reps they did last time on a named exercise
  - how a named lift is progressing or whether they are getting stronger on it
  - their best/PR on a named exercise
  - how many sessions of an exercise they have logged
  - comparing recent sessions of one exercise
It does NOT belong here when it is:
  - workouts in general without one named exercise: that is recent_training
  - which muscles were trained: that is muscle_load
  - what exercises are planned today: that is plan
  - a 1RM goal or target: that is goals
  - technique or programming advice about an exercise: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - how is my bench going
  - what did i squat last time
  - am i getting stronger on deadlifts
  - what's my pr on overhead press
  - how many sets of rows did i do last session

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: big barbell lifts (bench, squat, deadlift, overhead press, rows); B: machines, cables, dumbbells, bodyweight (lat pulldown, leg press, curls, pull-ups, lunges, hip thrust); C: nicknames and shorthand for exercises, and phrasings without the word 'exercise'; D: dictation-style, short, informal, with typos; include lb and kg.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["lift_history"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
lift_history: Lift history: the past performance of ONE named exercise: weights and reps used, progress, personal records, how that lift has been going. The exercise is named in the sentence, sometimes only by a nickname.
A message belongs here when it is:
  - what weight/reps they did last time on a named exercise
  - how a named lift is progressing or whether they are getting stronger on it
  - their best/PR on a named exercise
  - how many sessions of an exercise they have logged
  - comparing recent sessions of one exercise
It does NOT belong here when it is:
  - workouts in general without one named exercise: that is recent_training
  - which muscles were trained: that is muscle_load
  - what exercises are planned today: that is plan
  - a 1RM goal or target: that is goals
  - technique or programming advice about an exercise: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - how is my bench going
  - what did i squat last time
  - am i getting stronger on deadlifts
  - what's my pr on overhead press
  - how many sets of rows did i do last session

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: big barbell lifts (bench, squat, deadlift, overhead press, rows); B: machines, cables, dumbbells, bodyweight (lat pulldown, leg press, curls, pull-ups, lunges, hip thrust); C: nicknames and shorthand for exercises, and phrasings without the word 'exercise'; D: dictation-style, short, informal, with typos; include lb and kg.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["lift_history"]}, ...]
```

## 4. `recent_training`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
recent_training: Recent training: how their recent workouts in general went, what they did lately, how often they trained, how long and how much volume, without naming one exercise or one muscle.
A message belongs here when it is:
  - how their last workout went or what they did in it
  - how many times they trained this week/month
  - how long their workouts have been lately
  - whether they trained enough recently
  - a summary of the last few sessions
It does NOT belong here when it is:
  - one named exercise's progress: that is lift_history
  - which muscles got worked: that is muscle_load
  - what is scheduled next: that is plan
  - their weekly frequency goal: that is goals
  - motivation or advice: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - how was my last workout
  - how many times did i train this week
  - did i train enough lately
  - what did i do on monday's session
  - how long are my workouts these days

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: the last workout (what, how long, how it went); B: counts and consistency (how often, how many sessions, did I miss any); C: volume and effort lately (how hard, how much total weight, how much time); D: dictation-style, short, informal, with typos.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["recent_training"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
recent_training: Recent training: how their recent workouts in general went, what they did lately, how often they trained, how long and how much volume, without naming one exercise or one muscle.
A message belongs here when it is:
  - how their last workout went or what they did in it
  - how many times they trained this week/month
  - how long their workouts have been lately
  - whether they trained enough recently
  - a summary of the last few sessions
It does NOT belong here when it is:
  - one named exercise's progress: that is lift_history
  - which muscles got worked: that is muscle_load
  - what is scheduled next: that is plan
  - their weekly frequency goal: that is goals
  - motivation or advice: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - how was my last workout
  - how many times did i train this week
  - did i train enough lately
  - what did i do on monday's session
  - how long are my workouts these days

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: the last workout (what, how long, how it went); B: counts and consistency (how often, how many sessions, did I miss any); C: volume and effort lately (how hard, how much total weight, how much time); D: dictation-style, short, informal, with typos.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["recent_training"]}, ...]
```

## 5. `muscle_load`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
muscle_load: Muscle load: which muscles they trained lately, how balanced it is, how many sets per muscle group, whether a muscle was neglected. It is counted sets, never 'recovery' or 'readiness'.
A message belongs here when it is:
  - have they trained a muscle group (legs, back, chest, shoulders, arms, core) this week
  - which muscles got the most or least work lately
  - how many sets they did for a muscle
  - whether push and pull or quads and hamstrings are balanced
  - whether they are neglecting something
It does NOT belong here when it is:
  - one named exercise: that is lift_history
  - workouts in general: that is recent_training
  - what to train tomorrow: that is plan
  - whether they are recovered or ready to train: this is not answerable from app data, label it none
  - soreness or pain: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - have i hit legs this week
  - am i neglecting my back
  - which muscles did i train the most lately
  - how many sets did i do for chest
  - is my push pull balance ok

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: has a muscle group been trained (legs, chest, back, shoulders, arms, core, glutes); B: balance and neglect (push/pull, upper/lower, left behind muscles); C: set counts and volume per muscle; D: dictation-style, short, informal, with typos; use everyday muscle names (quads, delts, lats, abs, traps).

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["muscle_load"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
muscle_load: Muscle load: which muscles they trained lately, how balanced it is, how many sets per muscle group, whether a muscle was neglected. It is counted sets, never 'recovery' or 'readiness'.
A message belongs here when it is:
  - have they trained a muscle group (legs, back, chest, shoulders, arms, core) this week
  - which muscles got the most or least work lately
  - how many sets they did for a muscle
  - whether push and pull or quads and hamstrings are balanced
  - whether they are neglecting something
It does NOT belong here when it is:
  - one named exercise: that is lift_history
  - workouts in general: that is recent_training
  - what to train tomorrow: that is plan
  - whether they are recovered or ready to train: this is not answerable from app data, label it none
  - soreness or pain: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - have i hit legs this week
  - am i neglecting my back
  - which muscles did i train the most lately
  - how many sets did i do for chest
  - is my push pull balance ok

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: has a muscle group been trained (legs, chest, back, shoulders, arms, core, glutes); B: balance and neglect (push/pull, upper/lower, left behind muscles); C: set counts and volume per muscle; D: dictation-style, short, informal, with typos; use everyday muscle names (quads, delts, lats, abs, traps).

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["muscle_load"]}, ...]
```

## 6. `plan`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
plan: Plan: what workout is scheduled today, tomorrow or next, and what is in it (exercises, sets, reps, planned loads).
A message belongs here when it is:
  - what they train today or tomorrow
  - what exercises are in the next/planned workout
  - what workout is next in their plan or rotation
  - whether a workout is planned for a day
  - what the planned sets and reps are
It does NOT belong here when it is:
  - how past workouts went: that is recent_training
  - a named exercise's past numbers: that is lift_history
  - how to create or edit a plan in the app: that is app_help
  - advice on what they SHOULD train: that is none
  - their decision for the week (lighter week): that is review_state
English illustrations of the meaning (never translate them; invent new sentences):
  - what's on today
  - what do i train tomorrow
  - what exercises are in my next workout
  - do i have a workout planned for friday
  - how many sets is the planned squat

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: today and tomorrow; B: the contents of the planned workout (exercises, sets, reps, weights); C: the next workout in the plan or rotation, and a named weekday; D: dictation-style, short, informal, with typos.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["plan"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
plan: Plan: what workout is scheduled today, tomorrow or next, and what is in it (exercises, sets, reps, planned loads).
A message belongs here when it is:
  - what they train today or tomorrow
  - what exercises are in the next/planned workout
  - what workout is next in their plan or rotation
  - whether a workout is planned for a day
  - what the planned sets and reps are
It does NOT belong here when it is:
  - how past workouts went: that is recent_training
  - a named exercise's past numbers: that is lift_history
  - how to create or edit a plan in the app: that is app_help
  - advice on what they SHOULD train: that is none
  - their decision for the week (lighter week): that is review_state
English illustrations of the meaning (never translate them; invent new sentences):
  - what's on today
  - what do i train tomorrow
  - what exercises are in my next workout
  - do i have a workout planned for friday
  - how many sets is the planned squat

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: today and tomorrow; B: the contents of the planned workout (exercises, sets, reps, weights); C: the next workout in the plan or rotation, and a named weekday; D: dictation-style, short, informal, with typos.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["plan"]}, ...]
```

## 7. `body`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
body: Body: their body weight and its trend over time, body measurements (waist, chest, hips, arms, thighs, neck), and body fat percentage.
A message belongs here when it is:
  - their current or last weight
  - whether they have lost or gained weight lately
  - how their waist/chest/arms changed
  - their body fat
  - when they last weighed in
It does NOT belong here when it is:
  - their target or goal weight alone: that is goals
  - food or calories: that is today_food/food_history
  - how to log a weight in the app: that is app_help
  - general knowledge about weight loss: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - what did i weigh last
  - have i lost weight this month
  - has my waist changed
  - what's my body fat
  - how much have i gained since january

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: weight now and weight trend; B: measurements (waist, chest, hips, arms, thighs, neck); C: body fat and body composition; D: dictation-style, short, informal, with typos; use kg and lb.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["body"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
body: Body: their body weight and its trend over time, body measurements (waist, chest, hips, arms, thighs, neck), and body fat percentage.
A message belongs here when it is:
  - their current or last weight
  - whether they have lost or gained weight lately
  - how their waist/chest/arms changed
  - their body fat
  - when they last weighed in
It does NOT belong here when it is:
  - their target or goal weight alone: that is goals
  - food or calories: that is today_food/food_history
  - how to log a weight in the app: that is app_help
  - general knowledge about weight loss: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - what did i weigh last
  - have i lost weight this month
  - has my waist changed
  - what's my body fat
  - how much have i gained since january

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: weight now and weight trend; B: measurements (waist, chest, hips, arms, thighs, neck); C: body fat and body composition; D: dictation-style, short, informal, with typos; use kg and lb.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["body"]}, ...]
```

## 8. `goals`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
goals: Goals: their targets and goals: calorie and macro targets, goal weight, fitness goal, 1RM goals, workout-frequency goal, eating phase.
A message belongs here when it is:
  - what their calorie or protein target is
  - what their goal weight or fitness goal is
  - how many workouts per week they aimed for
  - what strength goals they set
  - what phase they are in (cutting, bulking, maintenance)
It does NOT belong here when it is:
  - how much they ate today vs the target: that is today_food
  - how much weight they lost: that is body
  - how to change a goal in the app: that is app_help
  - advice on what goal to set: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - what is my protein target
  - what is my goal weight
  - remind me what i'm aiming for
  - how many workouts a week did i set as a goal
  - am i cutting or bulking right now

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: calorie and macro targets; B: weight goal and fitness goal; C: strength goals (1RM) and workout frequency goals, eating phase; D: dictation-style, short, informal, with typos.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["goals"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
goals: Goals: their targets and goals: calorie and macro targets, goal weight, fitness goal, 1RM goals, workout-frequency goal, eating phase.
A message belongs here when it is:
  - what their calorie or protein target is
  - what their goal weight or fitness goal is
  - how many workouts per week they aimed for
  - what strength goals they set
  - what phase they are in (cutting, bulking, maintenance)
It does NOT belong here when it is:
  - how much they ate today vs the target: that is today_food
  - how much weight they lost: that is body
  - how to change a goal in the app: that is app_help
  - advice on what goal to set: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - what is my protein target
  - what is my goal weight
  - remind me what i'm aiming for
  - how many workouts a week did i set as a goal
  - am i cutting or bulking right now

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: calorie and macro targets; B: weight goal and fitness goal; C: strength goals (1RM) and workout frequency goals, eating phase; D: dictation-style, short, informal, with typos.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["goals"]}, ...]
```

## 9. `review_state`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
review_state: Review state: their Weekly Review decision in force (repeat last week, lighter week), whether a Weekly Review is waiting, and their comeback-after-a-break plan and which week they are in.
A message belongs here when it is:
  - whether they are on a lighter week or repeating last week
  - what they decided in their weekly review
  - whether a weekly review is waiting for them
  - what week of their comeback they are in and what it asks
  - what the comeback plan changed
It does NOT belong here when it is:
  - how to use or find Weekly Review in the app: that is app_help
  - how their training went: that is recent_training
  - their calorie target change: that is goals
  - general advice on deloads or coming back from a break: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - am i on a lighter week
  - what did i decide in my weekly review
  - do i have a review waiting
  - what week of my comeback am i in
  - are my loads reduced this week on purpose

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: lighter week / repeat week decisions; B: whether a weekly review is waiting or what it said; C: comeback mode: week, ramp, what changed; D: dictation-style, short, informal, with typos.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["review_state"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
review_state: Review state: their Weekly Review decision in force (repeat last week, lighter week), whether a Weekly Review is waiting, and their comeback-after-a-break plan and which week they are in.
A message belongs here when it is:
  - whether they are on a lighter week or repeating last week
  - what they decided in their weekly review
  - whether a weekly review is waiting for them
  - what week of their comeback they are in and what it asks
  - what the comeback plan changed
It does NOT belong here when it is:
  - how to use or find Weekly Review in the app: that is app_help
  - how their training went: that is recent_training
  - their calorie target change: that is goals
  - general advice on deloads or coming back from a break: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - am i on a lighter week
  - what did i decide in my weekly review
  - do i have a review waiting
  - what week of my comeback am i in
  - are my loads reduced this week on purpose

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: lighter week / repeat week decisions; B: whether a weekly review is waiting or what it said; C: comeback mode: week, ramp, what changed; D: dictation-style, short, informal, with typos.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["review_state"]}, ...]
```

## 10. `app_help`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
app_help: App help: how to USE the Musclog app: where a feature is, how to import, export or back up, how to change a setting, how scanning, AI, voice, widgets and themes work, what Musclog Iron is.
A message belongs here when it is:
  - how to import workouts from Strong, Hevy or FitNotes (and undo it)
  - how to back up, restore or export data
  - where to change units, language, theme or the bottom bar
  - how barcode scanning, AI food photos or voice commands work
  - what the free AI, own API keys, on-device AI or Musclog Iron are
  - how Weekly Review, comeback mode, supersets, warm-ups, notes or widgets work
  - a complaint that phrases a how-to ('why can't i find the export')
It does NOT belong here when it is:
  - questions about their own data: use the matching data label
  - general fitness or nutrition knowledge: that is none
  - anything about menstrual cycle tracking: write nothing about it
English illustrations of the meaning (never translate them; invent new sentences):
  - how do i import from strong
  - where do i change kg to lb
  - how do i scan a barcode
  - how do i back up my data
  - what is musclog iron

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: data: import, export, backup, restore; B: settings and look: units, language, theme, bottom bar, widgets; C: AI and voice: free AI, own keys, on-device AI, voice commands, photo estimates, Musclog Iron; D: training and food features: Weekly Review, comeback, plans, supersets, warm-ups, rest timer, notes, meals; also complaints phrased as 'why can't i find ...'.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["app_help"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
app_help: App help: how to USE the Musclog app: where a feature is, how to import, export or back up, how to change a setting, how scanning, AI, voice, widgets and themes work, what Musclog Iron is.
A message belongs here when it is:
  - how to import workouts from Strong, Hevy or FitNotes (and undo it)
  - how to back up, restore or export data
  - where to change units, language, theme or the bottom bar
  - how barcode scanning, AI food photos or voice commands work
  - what the free AI, own API keys, on-device AI or Musclog Iron are
  - how Weekly Review, comeback mode, supersets, warm-ups, notes or widgets work
  - a complaint that phrases a how-to ('why can't i find the export')
It does NOT belong here when it is:
  - questions about their own data: use the matching data label
  - general fitness or nutrition knowledge: that is none
  - anything about menstrual cycle tracking: write nothing about it
English illustrations of the meaning (never translate them; invent new sentences):
  - how do i import from strong
  - where do i change kg to lb
  - how do i scan a barcode
  - how do i back up my data
  - what is musclog iron

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: data: import, export, backup, restore; B: settings and look: units, language, theme, bottom bar, widgets; C: AI and voice: free AI, own keys, on-device AI, voice commands, photo estimates, Musclog Iron; D: training and food features: Weekly Review, comeback, plans, supersets, warm-ups, rest timer, notes, meals; also complaints phrased as 'why can't i find ...'.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["app_help"]}, ...]
```

## 11. `none`

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 60 sentences

THE LABEL YOU ARE WRITING FOR
none: None: the message needs NO personal app data to be answered.
A message belongs here when it is:
  - greetings, thanks, goodbyes, banter, one-word reactions
  - general fitness knowledge (how many reps build muscle, how long to rest, is creatine safe)
  - general nutrition knowledge (is rice fattening, how much protein per day in general)
  - motivation and encouragement requests
  - pain or injury statements (my knee hurts when i squat)
  - questions about the coach itself
  - ANY mention of periods or menstrual cycles (the coach never uses that data: label these none)
It does NOT belong here when it is:
  - anything that needs their own numbers or logs: use the matching data label
  - how-to questions about the app itself: that is app_help
English illustrations of the meaning (never translate them; invent new sentences):
  - thanks!
  - how many reps are best for building muscle
  - i'm so unmotivated today
  - my shoulder hurts when i press
  - is creatine safe

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as part of the none sentences described above.
- Use the angle that matches BATCH: A: greetings, thanks, banter, one-word reactions, motivation; B: general training knowledge and technique; C: general nutrition and supplements knowledge; D: pain/injury statements, sleep, stress, and (about 8 of 60 sentences) period/cycle mentions.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": ["none"], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 20 sentences

THE LABEL YOU ARE WRITING FOR
none: None: the message needs NO personal app data to be answered.
A message belongs here when it is:
  - greetings, thanks, goodbyes, banter, one-word reactions
  - general fitness knowledge (how many reps build muscle, how long to rest, is creatine safe)
  - general nutrition knowledge (is rice fattening, how much protein per day in general)
  - motivation and encouragement requests
  - pain or injury statements (my knee hurts when i squat)
  - questions about the coach itself
  - ANY mention of periods or menstrual cycles (the coach never uses that data: label these none)
It does NOT belong here when it is:
  - anything that needs their own numbers or logs: use the matching data label
  - how-to questions about the app itself: that is app_help
English illustrations of the meaning (never translate them; invent new sentences):
  - thanks!
  - how many reps are best for building muscle
  - i'm so unmotivated today
  - my shoulder hurts when i press
  - is creatine safe

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as part of the none sentences described above.
- Use the angle that matches BATCH: A: greetings, thanks, banter, one-word reactions, motivation; B: general training knowledge and technique; C: general nutrition and supplements knowledge; D: pain/injury statements, sleep, stress, and (about 8 of 60 sentences) period/cycle mentions.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": ["none"]}, ...]
```

## 12. follow-up fragments

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 40 sentences

THE LABEL YOU ARE WRITING FOR
follow-up fragments: Follow-up fragments: very short messages that can only be understood together with the previous message, so the classifier must NOT confidently pick any label. Their label list is EMPTY: [].
A message belongs here when it is:
  - and last week?
  - what about yesterday
  - and the squat?
  - ok and protein?
  - and for friday?
  - how about the one before
  - and in pounds?
  - same for chest
  - what about the week before
It does NOT belong here when it is:
  - any message that is understandable alone: use a real label
  - thanks, hi or other chit-chat: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - and last week?
  - what about yesterday?
  - and the squat?
  - ok and protein?
  - same for chest?

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: time follow-ups (and last week, what about yesterday, the week before); B: exercise/muscle follow-ups (and the squat, same for back, and pull-ups); C: food/body follow-ups (and protein, what about fat, and my weight); D: 2 to 5 words, dictation-style, with typos and no punctuation.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": [], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 10 sentences

THE LABEL YOU ARE WRITING FOR
follow-up fragments: Follow-up fragments: very short messages that can only be understood together with the previous message, so the classifier must NOT confidently pick any label. Their label list is EMPTY: [].
A message belongs here when it is:
  - and last week?
  - what about yesterday
  - and the squat?
  - ok and protein?
  - and for friday?
  - how about the one before
  - and in pounds?
  - same for chest
  - what about the week before
It does NOT belong here when it is:
  - any message that is understandable alone: use a real label
  - thanks, hi or other chit-chat: that is none
English illustrations of the meaning (never translate them; invent new sentences):
  - and last week?
  - what about yesterday?
  - and the squat?
  - ok and protein?
  - same for chest?

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: time follow-ups (and last week, what about yesterday, the week before); B: exercise/muscle follow-ups (and the squat, same for back, and pull-ups); C: food/body follow-ups (and protein, what about fat, and my weight); D: 2 to 5 words, dictation-style, with typos and no punctuation.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": []}, ...]
```

## 13. multi-label combinations

### Train set prompt

```text
You are writing training sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 60 sentences

THE LABEL YOU ARE WRITING FOR
multi-label combinations: Multi-label: one message that truly needs data from TWO or THREE places. Choose combinations from the labels listed above; spread them widely (do not only repeat the examples). Only label what a good answer truly needs.
A message belongs here when it is:
  - did i eat enough protein after yesterday's leg workout -> food_history + recent_training
  - what's my plan tomorrow and how is my bench going -> plan + lift_history
  - am i on track with my weight goal -> body + goals
  - how many calories left today and what is my target -> today_food + goals
  - did my lighter week change my squat -> review_state + lift_history
  - how do i import from strong and will it show in my recent workouts -> app_help + recent_training
  - what's my weight trend and what did i eat this week -> body + food_history
It does NOT belong here when it is:
  - single-label messages: they belong to the single-label prompts
  - messages that include cycle/period topics

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: food + training combinations (today_food/food_history with recent_training/lift_history/muscle_load/plan); B: body + goals + food combinations; C: plan + lift_history + muscle_load + review_state combinations; D: app_help combined with one data label; and 3-label messages.

OUTPUT FORMAT
Output ONLY JSON Lines, UTF-8, one object per line, no code fence, no commentary:
{"text": "<the sentence>", "labels": [<the two or three label names, from the list above, that the message needs>], "batch": [[BATCH]]}
Replace [[BATCH]] with the batch number given above (a bare number).
```

### Test set prompt

```text
You are writing test sentences for a small text classifier inside Musclog, a fitness and nutrition tracking app that has a built-in AI coach chat. The classifier reads one chat message from the person and decides which of THEIR OWN APP DATA the coach must look at to answer it. You write the messages it learns from. Realism matters more than count: these are things real people type or dictate to a coach inside the app.

The labels (a message can have zero, one or several):
today_food (what they ate today, calories/macros eaten, what is left of today's targets), food_history (food on another day or period, averages), lift_history (past performance on ONE named exercise), recent_training (how recent workouts went in general, how often they trained), muscle_load (which muscles were trained lately, balance, sets per muscle), plan (what workout is scheduled today/tomorrow/next and what is in it), body (body weight and its trend, measurements, body fat), goals (their calorie/macro targets, weight goal, fitness goal, 1RM goals, workout-frequency goal), review_state (their Weekly Review decision such as repeat week or lighter week, a waiting review, their comeback-after-a-break plan and week), app_help (how to use the Musclog app itself), none (no personal app data is needed). A follow-up fragment that cannot be understood without the previous message has an EMPTY label list.

LANGUAGE: [[LANGUAGE]]   (one of: English, Spanish, Dutch, Brazilian Portuguese, Russian, German, French, Italian, Polish, Turkish)
BATCH: [[BATCH]]   (a number from 1 to 4; use the angle with the same letter below: 1=A, 2=B, 3=C, 4=D)
COUNT: 30 sentences

THE LABEL YOU ARE WRITING FOR
multi-label combinations: Multi-label: one message that truly needs data from TWO or THREE places. Choose combinations from the labels listed above; spread them widely (do not only repeat the examples). Only label what a good answer truly needs.
A message belongs here when it is:
  - did i eat enough protein after yesterday's leg workout -> food_history + recent_training
  - what's my plan tomorrow and how is my bench going -> plan + lift_history
  - am i on track with my weight goal -> body + goals
  - how many calories left today and what is my target -> today_food + goals
  - did my lighter week change my squat -> review_state + lift_history
  - how do i import from strong and will it show in my recent workouts -> app_help + recent_training
  - what's my weight trend and what did i eat this week -> body + food_history
It does NOT belong here when it is:
  - single-label messages: they belong to the single-label prompts
  - messages that include cycle/period topics

HOW TO WRITE THEM
- Write in [[LANGUAGE]] the way a native speaker types or dictates to a coach: lowercase, missing punctuation, typos, slang and run-on speech are good; mix casual and polite; first person; 3 to 25 words. Do NOT translate the English illustration sentences: they only show the meaning. Invent new sentences.
- Vary the verbs, sentence shapes and openings. No more than 15% of the sentences may start with the same word. No near-duplicates that differ by one word.
- Use local food names, local exercise names and nicknames, kg and lb/pounds mixed, dates in words ("yesterday", "last monday", "3 days ago", "on tuesday") where the label fits.
- Never mention a person's name, phone number or address. Never write anything about periods or menstrual cycles, except as a `none` sentence.
- Use the angle that matches BATCH: A: food + training combinations (today_food/food_history with recent_training/lift_history/muscle_load/plan); B: body + goals + food combinations; C: plan + lift_history + muscle_load + review_state combinations; D: app_help combined with one data label; and 3-label messages.

THIS IS THE HELD-OUT TEST SET: write it in a session that has NOT seen any training sentences (never paste training sentences into this conversation, and prefer a different model than the one that wrote the training set). Be harder than usual: include sentences that name the thing indirectly, phrase it as a complaint, or leave out the obvious keyword.
OUTPUT FORMAT
Output ONLY one JSON array, UTF-8, no code fence, no commentary: [{"text": "<the sentence>", "labels": [<the two or three label names, from the list above, that the message needs>]}, ...]
```
