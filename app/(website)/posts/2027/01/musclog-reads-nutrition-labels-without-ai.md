---
title: 'Point your camera at a nutrition label: Musclog reads it without AI'
date: '2027-01-01'
category: 'product-updates'
description: 'Musclog now reads the nutrition table on a package live, on your phone, with no AI and no account. When the numbers add up it fills in the food for you, and when it only catches some of them you finish the rest.'
tags: ['Musclog', 'Camera', 'Food Tracking', 'Nutrition Labels', 'OCR', 'Privacy', 'Open Source']
---

A barcode is great until the product is not in any database. Then you are left with the table on the back of the pack and a form full of empty boxes.

Until now, [Musclog](https://github.com/blopa/musclog-app) could read that table for you only if you had set up an AI. That is no longer true. The camera has a new mode called **Label scan**, and it works on a fresh install: no AI, no account, no API key. Your phone does the reading.

![The Camera mode menu with Auto selected, then Barcode, and Label scan, described as reading the numbers off a nutrition table](/images/blog/2027/01/label-scan-camera-mode.webp 'Without AI the camera offers Auto, Barcode and Label scan.')

With the all-in-one camera on, you do not even have to pick it. Auto notices a nutrition table and starts reading.

## Just point

There is no shutter to press. Hold the camera over the table and four tiles fill in: calories, protein, carbs and fat.

![The camera reading a nutrition label, with calories, carbs and fat filled in, protein still empty, and a check mark where the shutter was](/images/blog/2027/01/label-scan-live-read.webp 'Three of the four so far. The shutter has turned into a check. The product is made up.')

Once all four have been read and the macros add up to the calories printed on the pack, the phone buzzes and the new food form opens with everything filled in. You type a name, save it, and log it like any other food.

![The Create custom food form with the label photo pinned on top and a note saying the values add up with the printed energy](/images/blog/2027/01/label-scan-form.webp 'The photo stays on top so you can compare. Tap it to see all of it.')
![The same form scrolled down to 365 calories, 12 g protein, 61 g net carbs, 6.4 g fat and 6.7 g fiber](/images/blog/2027/01/label-scan-form-values.webp 'The same numbers as on the pack. Nothing is saved until you press Save food.')

## When it only gets part of it

Glare, a crease or tiny print can hide one line. That should not cost you the other three. As soon as one of protein, carbs or fat has been read, the shutter becomes a check button. Press it and the same form opens with what was read, you fill in the rest, and a note tells you the numbers were not checked.

## If you use AI

There is no second label mode to choose from. It is still called **AI label**, and it now does both: it reads the live picture first, for free and on your phone, and the AI is there when that is not enough. Before anything has been read, the shutter takes a photo for the AI, as before. After a reading, the form has a **Fill it in with AI** button.

## What leaves your phone

Reading a label this way sends nothing anywhere. The snapshots it looks at are deleted, and the photo pinned on the form is not saved with the food. A photo only goes to an AI if you set one up and ask it to.

There is one catch: your phone needs a text reader first. On Android, Google Play services downloads it the first time, and the camera says so while it waits. On iPhone you download it once, about 16 MB, when you set up the app or later in Settings.

## All ten languages

The reader knows the words for all ten languages Musclog speaks, whatever language your app is in. A Dutch label reads fine with the app in English.

Russian is the weakest. The Android text reader cannot read Cyrillic, so it writes Russian words with Latin letters that look similar, and Musclog works backwards from those.

## Where it falls short

I ran it over 497 label photos from Open Food Facts, the way people uploaded them: not cropped, and not checked for being readable. From that single photo:

- 30% came back complete and matching the database.
- 8% came back complete but different from it.
- 1% came back as values per serving, and said so.
- For the rest it did not vouch for anything.

A live camera gets many tries and you can tilt the pack, but I have not measured how much that helps.

Some labels give values per serving and no serving weight the phone can read. Musclog does not guess that a serving is 100 g: it fills the food in per serving and tells you. Either way, compare with the pinned photo before you save.

Live reading is on phones only, not in the web app. I have built it for iPhone too but have not tried it on one yet.

If you want the details of how it works, I wrote them up in [Reading a nutrition label on a phone without AI](/en/blog/2027/01/reading-a-nutrition-label-on-a-phone-without-ai).
