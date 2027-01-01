---
title: 'Reading a nutrition label on a phone without AI'
date: '2027-01-01'
category: 'engineering'
description: 'How Musclog reads a nutrition table live with no language model: rebuilding rows from text positions, one list of words for ten languages, Cyrillic from look-alike letters, and a sum that has to work before any number is trusted.'
tags: ['Musclog', 'React Native', 'OCR', 'ML Kit', 'Nutrition Labels', 'Testing', 'Open Source']
---

I wanted [Musclog](https://github.com/blopa/musclog-app) to read a nutrition label for people who never set up an AI. A phone can recognize text offline, so the plan sounded easy: read the text, find "protein", take the number next to it.

That plan lasts until the first real photo. This is what ended up being needed.

![The camera reading a nutrition label, with calories, carbs and fat filled in and protein still empty](/images/blog/2027/01/label-scan-live-read.webp 'The end result: values appear while you point. The product is made up.')

## The pipeline

```mermaid
flowchart TD
    A[Snapshot of the camera preview] --> B[Text recognition on the phone]
    B --> C[Put Cyrillic words back]
    C --> D[Rebuild the table rows from line positions]
    D --> E[Find the amounts for each nutrient]
    E --> F{Do the macros add up to the printed energy?}
    F -- no --> A
    F -- "yes, in two reads" --> G[Open the food form]
```

No language model is involved. It is all plain code on top of the text reader, which is the one thing to download: Google Play services fetches it on Android, and on iPhone Musclog asks you to.

## Rows come from positions

Text recognition does not know what a table is. It often returns all the names as one block and all the amounts as another. The only thing that says "12 g" belongs to "Protein" is that they sit at the same height in the photo.

And photos are tilted. So first I estimate the slope of the text, then undo it before grouping lines into rows. Every line that has at least two words gives one estimate: how much higher or lower the last word sits than the first.

I got this wrong twice. A plain median over all lines failed because short lines lie: in "6,4 g" the tail of the g sits lower than the digits, so a perfectly straight label looked slanted. Weighting each estimate by the length of its line fixed that, and then lost results on real labels in my test set, where long footer text curving around the pack outvoted the straight rows of the table.

The square root of the length turned out to be the middle ground:

```ts
const span = last.x + last.width / 2 - first.x - first.width / 2;

return [{ slope: (middleOf(last) - middleOf(first)) / span, weight: Math.sqrt(span) }];
```

A long line still counts for more than a short one, just not so much more that two of them can overrule a whole table. Each of the test sets I compare against did as well or better with it.

## One list of words for ten languages

The reader is never told which language to expect. There is one JSON file with the names of each nutrient in all ten languages Musclog speaks, and every label is matched against all of them. Your app can be in English while you shop in Poland.

The catch is wrapping. A French label prints "Fibres alimentaires" on two lines, and half a name is not a name. The reader knows which word pairs belong together and joins them across a line break.

## Cyrillic without reading Cyrillic

On Android I use ML Kit's Latin recognizer, which cannot read Cyrillic. It does not give up, though. It writes Russian with the Latin letters that look closest, and it does so consistently:

| On the pack      | What comes back |
| ---------------- | --------------- |
| белки (protein)  | 6enku           |
| углеводы (carbs) | yrneBoAbl       |
| ккал             | KKan            |

So the reader puts those words back. To be sure it never "corrects" a French or Turkish label into nonsense, it only does so when two different give-away words are found in the same text. A second, Cyrillic recognizer would have been another download. This one costs nothing, but it is not as good: the recognizer also loses digits and decimal commas in Russian text.

## The sum has to work

This is the part that makes the rest usable. A nutrition label checks itself: 9 kcal per gram of fat, 4 per gram of carbs and protein, about 2 for fiber. The reader tries the numbers it found and only accepts a set that adds up to an energy figure printed on the same label, within 5 kcal or 4.5%.

It also rejects sets that weigh too much. One phone read "5,7g" of protein as 579. The reader knows that a trailing 9 is often a misread "g", so it took that as 57 g. The energy check let it through: European and American labels count fiber differently, so fiber may be added or subtracted. Now fat, protein and carbs cannot weigh more than the 100 g they are supposed to be in.

While testing for this release I found one more: the recognizer put a stray "0" in front of every row of a label, and a column of zeros adds up perfectly to zero calories. A zero energy is now ignored when the label also prints a real one.

## Going live

A still photo gives you one chance. A live preview gives you a new one every half second, so the camera takes silent snapshots, reads each one and pools the results:

- A value shows in its tile as soon as it is seen, faded until everything adds up.
- A reading only counts when the same figures add up in two reads.
- As soon as one macro is read, the shutter turns into a check button, for the labels that never fully add up.

Two things only showed up once it ran. On Android, the first reads can fail with "Waiting for the text optional module to be downloaded", because Google Play services fetches the recognizer on first use, so the camera now says that instead of looking broken. And if you backed out of the form and pointed at another pack, the old numbers stayed for a few seconds next to the new photo. Handing a reading to the form now starts a fresh window.

![The new food form with the label photo pinned on top, above a note saying the values add up with the printed energy](/images/blog/2027/01/label-scan-form.webp 'The photo comes along, because the person checking it is the last test.')

## How well it does

I drew a table and a paragraph in each of the ten languages and ran them through the recognizer of a Pixel 6. All 20 read in full. The reader I started with managed 13.

Drawn labels are polite, so I also ran 497 label photos from Open Food Facts, as people uploaded them, and compared the results with the values in the database:

| Label language | Photos | Complete and matching | Complete and different |
| -------------- | -----: | --------------------: | ---------------------: |
| French         |     73 |                   45% |                    11% |
| Italian        |     60 |                   38% |                     8% |
| Portuguese     |     47 |                   36% |                     2% |
| Dutch          |     27 |                   30% |                    15% |
| German         |     73 |                   27% |                    10% |
| English        |     42 |                   26% |                     7% |
| Polish         |     57 |                   25% |                     9% |
| Russian        |     33 |                   21% |                     0% |
| Turkish        |     35 |                   20% |                     0% |
| Spanish        |     50 |                   18% |                    14% |
| All            |    497 |                   30% |                     8% |

The rest came back without a complete answer. Some of the "different" ones are database entries that do not match the pack, but not all. Putting the Cyrillic words back took Russian from 2 complete and matching photos to 7.

One lesson about testing: do not trust the totals. My first scoring compared readings per portion with database values per 100 g, and the only way I noticed was by reading the failures one by one.

## A serving is not 100 g

The mistake that worried me most was a reading per serving filed as per 100 g. Every number in it is right and the food is still wrong, and the sum cannot help, because each column adds up on its own. It happened in two ways: a label that only talks about servings, with the serving weight misread ("170g" came out as "1709"), and a label with two columns where the 100 g one lost its decimal commas and only the portion one added up.

So the reader no longer assumes. When it cannot tell that a column is 100 g, it keeps the numbers as printed and opens the food per serving, with a note saying so. On the 497 photos this changed 6 readings that had been wrong. 5 now carry exactly one serving's numbers, the sixth has misread digits on top, and none of the matching ones changed.

## What is still wrong

A portion column can still slip through when it is printed first, or when the energy of the 100 g column is not read at all. And some readings that add up simply have a wrong digit in them.

That is why the photo is pinned to the form and why nothing is saved until you press the button. The code is on [GitHub](https://github.com/blopa/musclog-app) if you want to look, and [the product post](/en/blog/2027/01/musclog-reads-nutrition-labels-without-ai) shows what it looks like to use.
