# Prompts for the coach context training sentences

The prompts are not written out here any more. `scripts/coach-sentences.js` assembles each one from
`sentenceSpec.json`, the single source of the shared rules, each label's meaning and examples, the five
angles (`a` to `e`) of every group and the four writing styles (`1` to `4`). Edit that file to change a prompt.

## The plan

A run is one angle in one style, named like `c3`, and its answer is saved as `data/<lang>/<group>-<run>.jsonl`.

| Set                | Runs per group                       | Sentences per run  | Per group                       |
| ------------------ | ------------------------------------ | ------------------ | ------------------------------- |
| English training   | every angle × every style (20)       | 100                | about 2,000                     |
| English follow-ups | every angle × styles 1, 2 and 4 (15) | 70                 | about 1,000                     |
| Other languages    | `a1`, `c2`, `e4` (3)                 | 40                 | about 120 on top of the batches |
| Test set, English  | one run mixing every angle and style | 60 (follow-ups 40) | `eval/en/<group>.jsonl`         |
| Test set, other    | one run                              | 20                 | `eval/<lang>/<group>.jsonl`     |

Counts and runs live in `sentenceSpec.json` → `plan`. English carries the volume because the encoder is
multilingual: what the head learns from English carries over, and the smaller sets teach each language's own
phrasing. `training/results/REPORT.md` shows per language whether that holds.

## Workflow

1. See what is missing: `npm run coach:sentences -- plan en`.
2. Write every missing prompt to `coach-context-model/.prompts/en/` (git-ignored):
   `npm run coach:sentences -- prompts en`. One prompt at a time: `npm run coach:sentences -- prompt lift_history en c3`.
3. Paste each prompt into a strong chat model and save its answer, unedited, to the file the prompt names.
4. Clean up: `npm run coach:sentences -- check en --fix` removes code fences, blank lines, repeated sentences and
   training sentences that are also test sentences. Two copies of one sentence with different labels are an
   error it never fixes: pick the right labels by hand.
5. Read a sample of every new file. A model can drift from the label, repeat one sentence shape or write
   stiff, translated-sounding text; delete those lines rather than fixing them.
6. `npx jest --selectProjects node --runTestsByPath utils/coachContext/__tests__/trainingData.test.ts`, then
   train (`coach-context-model/README.md`).

## Test sentences

Write them with `--test` (`prompts en --test`, or `prompt <group> en --test`) in a session that has not seen
any training sentences, preferably with a different model than the one that wrote the training set. Never
paste training sentences into that session, and never copy a test sentence into training: exact copies are
dropped, but a reworded copy makes the scores meaningless.

## Groups

The eleven labels, plus `follow_up` (fragments that only make sense after the previous message; empty label
list) and `multi` (two or three labels at once). `none` is the confident "no app data" answer and also keeps
pain, injury and menstrual cycle messages away from the data labels.
