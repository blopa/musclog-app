---
title: "How I built Musclog's on-device voice router"
date: '2026-11-29'
category: 'machine-learning'
description: 'A small multilingual classifier chooses which action a spoken command needs. Here is how I trained it, trimmed its encoder, tested it, and made it run on a phone.'
tags: ['Musclog', 'On-device AI', 'Machine Learning', 'Voice', 'Open Source']
---

I wanted to say “I had the same breakfast as yesterday” and have Musclog open the right review screen. That sounds like a job for a language model with a list of tools. It is, until the model has ten tools to choose from and starts picking the wrong one.

In the [introduction to voice commands](/blog/2026/11/talk-to-musclog-to-get-things-done), I explain what you can do with them. This post is about the machinery underneath: a classifier I trained for Musclog, the data behind it, and the awkward things that happened when I tried to make a desktop embedding model work on a phone.

The short version is that I did **not** train a language model from scratch. I took [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small), an existing multilingual sentence encoder, and trained a small decision layer on top of it. The result chooses one of ten actions or `none`. A language model still extracts the details when the chosen action needs them.

## Why split the decision in two?

A voice command has at least two questions in it:

1. What does the person want to do?
2. What details does that action need?

“Copy yesterday's breakfast” needs the copy action, the day, and the meal. “I already copied yesterday's breakfast” should do nothing. “How much protein should I eat?” belongs with the coach, even though it mentions food.

The small downloaded language models were not consistently good at choosing among tools. In a desktop comparison using the app's own payloads, the 450M model chose the right action for 63 of 83 sentences when offered three tools. With five tools, the 1.2B model got 124 of 160. Adding more descriptions and asking a small generative model to do both jobs at once was not a reliable way to scale the menu.

Tool choice is a classification problem. I could train a classifier on sentences labelled with the action they ask for, then offer only that tool to the language model for the details. Tools with no details to extract can resolve without that second request. This makes the division of work explicit, and lets the on-device setup offer all ten selected tools when the optional router is installed.

## The model: embeddings and a linear layer

The encoder turns a sentence into 384 numbers. Sentences with related meanings tend to have related representations, including across languages. The part I trained is a linear classifier with 11 rows of 384 weights and 11 biases: one row for each action and one for `none`.

At runtime the calculation is small:

```text
sentence → "query: " + sentence → encoder → 384-number vector
         → normalize → weights × vector + bias → softmax → best label
```

The `query: ` prefix matters: the E5 encoder expects it, so training and the app both use it. The model uses mean-pooled embeddings, normalized to length one. The app computes a score for each label, applies softmax and takes the highest. Its implementation is in [`utils/voiceCommand/router.ts`](https://github.com/blopa/musclog-app/blob/main/utils/voiceCommand/router.ts).

The router does not know that “yesterday” should become a particular date or that “82.4” is a weight. Its output is an action, not an executable instruction with trusted arguments. The rest of the voice pipeline checks the model's answer and opens the relevant screen or review. A wrong route can still be annoying, and navigation can happen directly; entries are not saved without a tap.

## Making a training set

The [training data](https://github.com/blopa/musclog-app/tree/main/tiny-decision-model) is made of labelled JSONL sentences written with GPT and Gemini. It includes requests for each tool and sentences that should not trigger an action, mapped to `none`. The latest training report used **59,367 sentences** after filtering: 44,140 English and the rest in German, Spanish, French, Dutch, Polish, Portuguese, Russian and Turkish. Italian has a separate evaluation set but no training rows in that report.

The loader normalizes text for comparison, removes repeated rows, excludes test sentences from training, and drops sentences assigned to conflicting tools. In that run, it removed 899 repeats, 42 test rows and one conflicting sentence. Those checks prevent obvious leakage and contradictory labels; they cannot make synthetic sentences representative of everything a person might actually say.

There is a real boundary problem in the labels. A sentence about a bowl of food might mean “find this food” or “log this meal”. Even a perfectly fitted classifier cannot infer a distinction that the examples themselves express inconsistently. Negations, past actions and questions also matter: “don't repeat yesterday's breakfast” contains almost every word in a copy command, but asks for the opposite.

## Training and exporting the head

The reproducible pipeline lives in [`training/train.sh`](https://github.com/blopa/musclog-app/blob/main/tiny-decision-model/training/train.sh) and [`training/router.py`](https://github.com/blopa/musclog-app/blob/main/tiny-decision-model/training/router.py). On Linux, it pins the encoder revision and llama.cpp build b10256, verifies downloaded files by checksum, converts the encoder to GGUF, and computes sentence embeddings with llama.cpp. It fits scikit-learn logistic regression on those embeddings; the encoder itself is not fine-tuned.

The exported head contains the labels, weights, biases, encoder details and a reference embedding. It is committed as [`data/voiceRouterHead.json`](https://github.com/blopa/musclog-app/blob/main/data/voiceRouterHead.json). Downloads and cached embeddings stay outside the repository, so another run can reuse completed work. The pipeline has a smoke mode for checking the setup and a benchmark mode for comparing the full and trimmed encoders.

## Cutting the download from 132 MB to 53 MB

The original quantized encoder file was 132 MB. Most of that was not the transformer: about 102 MB was a table of 250,037 word pieces for roughly 100 languages. Musclog has ten app languages, so I kept the pieces needed by its own text and common words in those languages, together with numbers, punctuation and Latin and Cyrillic letter pieces. That left 67,342 pieces and a roughly 53 MB file.

The important constraint is that I did not rebuild the transformer or change the retained rows. If a sentence tokenizes into only retained pieces, it has the same embedding with the full and trimmed files. The committed vocabulary is reused between training runs; otherwise an unrelated copy edit could change the encoder file and make everyone download it again.

Trimming is not free. In the latest report, 4,669 of 4,749 checked sentences tokenized exactly like the original; 80 used a removed piece. Across the checked sentences, the mean cosine similarity to the original embeddings was 0.9999 and the lowest was 0.9998. That is encouraging for this sample, not proof that every unusual name, misspelling or future phrase will behave identically. The vocabulary is selected independently of the held-out evaluation sentences so that comparison has meaning.

## A tokenizer bug and a runtime guard

Getting the right file was not enough. The stock GGUF conversion path treated the encoder's SentencePiece tokenizer as WordPiece. A sentence could therefore produce different tokens and a different embedding from the one the trained weights expected. The project has a [converter fix and checks against the original tokenizer](https://github.com/blopa/musclog-app/blob/main/docs/FIXES.md).

There was a second mismatch: on a device, the reference sentence could lose its opening tokens when it was the second text processed by a context. A classifier cannot compensate for an embedding that comes from a different input. The fix gives each text its own context. The app also tests a known reference sentence against the saved training embedding once per run; if the cosine similarity is below 0.99, the router is not trusted. See [`services/voiceRouter.ts`](https://github.com/blopa/musclog-app/blob/main/services/voiceRouter.ts).

The router is an optional download. If it is missing, fails to run, or fails that reference check, Musclog falls back to its previous language-model routing with its smaller tool limit. If the router returns `none`, or chooses a tool that is unavailable, the app can ask what the person meant. The spoken sentence itself is not logged by the router.

## What the tests actually show

The [November 29 report](https://github.com/blopa/musclog-app/blob/main/tiny-decision-model/training/results/REPORT.md) compares tool choice on a desktop CPU using llama.cpp b10256. The language-model replies were saved from runs using the same offered tools. These numbers measure **which tool** was chosen, not whether the day, food or other arguments were correct:

| Test                      | Language model, correct tool | Router, correct tool | Wrong actions: model → router |
| ------------------------- | ---------------------------: | -------------------: | ----------------------------: |
| 83 sentences, three tools |                           63 |                   77 |                        16 → 4 |
| 160 sentences, five tools |                          124 |                  153 |                        21 → 6 |

With all ten tools, the router chose correctly on 232 of 249 test sentences. Its separate nine-language set got 551 of 603 right. Another test held out the last batch for each tool and language: 88.2% of 9,321 sentences were classified correctly. These are useful checks on different slices of the data, not independent estimates of real-world accuracy; training examples can resemble one another and the test sentences are written rather than recordings.

The mistakes are as useful as the headline. The router sometimes treated a statement about an already logged run as a new action, confused searching food with logging a meal, or missed a negation. I also tested confidence thresholds: at 0.8, wrong actions on the 249-sentence set fell from 15 to 6, but missed commands rose from 2 to 22. The app currently uses no confidence cutoff. A probability is not a guarantee, and the trade-off should be revisited with real usage evidence.

These measurements are **not phone speed or memory benchmarks**, and they do not test speech-recognition errors or end-to-end argument accuracy. The reference check protects against one class of mismatch; it does not replace testing on real devices and actual speech.

## Publishing the encoder, and where Terraform fits

The encoder is distributed as a versioned [Hugging Face artifact](https://huggingface.co/Jubinganga/musclog-voice-router). The app's [`voiceRouterModel.json`](https://github.com/blopa/musclog-app/blob/main/data/voiceRouterModel.json) pins the repository revision, filename, size and SHA-256. The head is trained for that encoder; changing the encoder means retraining and publishing a matching file. This makes the download inspectable and ties its identity to the weights instead of relying on a mutable “latest”.

Musclog also has infrastructure as code, but it is for the **hosted AI service**, not this classifier. The [premium infrastructure configuration](https://github.com/blopa/musclog-app/blob/995e2a35b33564b965d613b65b5b4ece6b01e8ee/infra/premium/main.tf) describes Cloudflare resources around the Worker, including its D1 database, domain and scheduled triggers. Wrangler deploys the Worker code and keeps its secrets; Terraform does not put those secrets into its state. The separate [infrastructure runbook](https://github.com/blopa/musclog-app/blob/995e2a35b33564b965d613b65b5b4ece6b01e8ee/docs/INFRASTRUCTURE.md) describes OpenTofu for OpenRouter configuration and which settings still live elsewhere.

That distinction matters: there is no Terraform-provisioned inference endpoint for the voice router. Training runs locally, the encoder is downloaded as an artifact, and the classification runs on the phone. Someone using a cloud AI provider for the subsequent command details may still send the transcript to that provider; using the downloaded on-device models keeps that step local too.

The model, training scripts and evaluation cases are [in the repository](https://github.com/blopa/musclog-app/tree/main/tiny-decision-model). I can improve the training set, measure actual recognized speech and test on phones, but the useful change was already architectural: teach a small model to make the small decision, and let the rest of the app handle what comes after it.
