# Prompts for the coach context training sentences

The prompts are not written out here. `scripts/coach-sentences.js` builds one prompt per label and language
from `sentenceSpec.json`, the single source of the shared rules, each label's meaning and examples, its five
angles and the four writing styles. Edit that file to change a prompt.

## Workflow (the same as the voice router's)

1. Write the prompts: `npm run coach:sentences -- prompts en` puts one file per label in
   `coach-context-model/.prompts/en/` (git-ignored). One at a time: `npm run coach:sentences -- prompt lift_history en`.
2. Paste a prompt into ChatGPT. It writes 200 sentences; reply `more` until it has written about 2,000.
   Save every line of that conversation to `data/en/<label>/gpt.jsonl`. Do the same in Gemini and save
   `data/en/<label>/gemini.jsonl`. Any file name works; the folder says which label it is.
3. Clean up: `npm run coach:sentences -- check en --fix` drops code fences, blank lines, list numbers, trailing
   commas, repeated sentences and training sentences that are also test sentences. Two copies of one sentence
   with different labels stay an error: pick the right labels by hand.
4. See where each label stands: `npm run coach:sentences -- plan en`.
5. Read a sample of every file. Long conversations drift: late replies repeat shapes or wander off the label.
   Delete those lines rather than fixing them.
6. `npx jest --selectProjects node --runTestsByPath utils/coachContext/__tests__/trainingData.test.ts`, then
   train (`coach-context-model/README.md`).

## Targets

| Language        | Per label                        | Follow-ups |
| --------------- | -------------------------------- | ---------- |
| English         | about 4,000 (two models × 2,000) | 2,000      |
| Other languages | about 300                        | 300        |

More is fine: after `check --fix` there are no repeats left. Keep the labels about the same size: the
trainer does not weigh them, so a label with far more sentences than the others is chosen more often. The numbers live in `sentenceSpec.json` → `plan`. English carries the volume
because the encoder is multilingual; `training/results/REPORT.md` shows per language whether that holds.

## Test sentences

`prompts en --test` (or `prompt <label> en --test`) writes the held-out set, saved to `eval/en/<label>.jsonl`.
Write it in a session that has not seen any training sentences, preferably with a third model. Never copy a
test sentence into training: exact copies are dropped, but a reworded copy makes the scores meaningless.

## Labels

The eleven labels, plus `follow_up` (fragments that only make sense after the previous message; empty label
list) and `multi` (two or three labels at once). `none` is the confident "no app data" answer and also keeps
pain, injury and menstrual cycle messages away from the data labels.
