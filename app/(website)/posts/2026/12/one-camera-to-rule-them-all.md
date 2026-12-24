---
title: 'One camera to rule them all: Musclog works out what you photographed'
date: '2026-12-24'
category: 'product-updates'
description: 'Musclog has an optional all-in-one food camera. Point it at a barcode, a nutrition label or a meal and it works out which one it is, asks when it is not sure, and logs nothing until you confirm.'
tags: ['Musclog', 'Camera', 'Food Tracking', 'Barcode Scanning', 'AI', 'Open Source']
---

The food camera in Musclog had three modes: Barcode, AI label and AI meal. Each one is fine. Choosing between them every time is the part that got old, especially with a packet in one hand, and picking the wrong one meant backing out and starting again.

So there is now an **all-in-one camera**. You open it, you point it at the food, and the app works out what it is looking at.

![The camera titled Scan anything with a salad in the frame and an Auto button above the shutter](/images/blog/2026/12/all-in-one-camera-scan.webp 'One screen, one shutter. The Auto button is there when you want a specific mode.')

## Turning it on

It is off until you turn it on, so nothing changes if you like the three modes. Switch it on from the **What's new** screen after updating, or later in **Settings → Tracking preferences → Nutrition → All-in-one camera**.

![The What's new screen titled One camera to rule them all with a switch to use the all-in-one camera](/images/blog/2026/12/all-in-one-camera-whats-new.webp 'The switch is right there in What is new.')
![The Tracking preferences screen with the All-in-one camera setting switched on](/images/blog/2026/12/all-in-one-camera-setting.webp 'The same switch lives in Settings.')

With it on, the centre camera button, the home screen widget and a voice command that does not name a mode open the all-in-one camera. A button that does name one, such as **Scan barcode** or **AI camera**, still opens that mode.

## A barcode needs no shutter

Hold a product's barcode in view and the product opens by itself, the same as in Barcode mode.

![The food details screen for Oat clusters with almonds with calories, protein, carbs and fat from Open Food Facts](/images/blog/2026/12/all-in-one-camera-barcode-result.webp 'A made-up product, scanned from the live view.')

## Everything else is one shutter

Take a photo, or pick one from your gallery, and crop it. Musclog then goes down a short list, on your phone:

1. If you already have a meal in progress, the photo joins it.
2. A product barcode in the picture opens that product.
3. A Musclog transfer code offers to receive the transfer.
4. Otherwise it reads the text in the picture. A clear nutrition label goes to the label reader, and a picture with hardly any text goes to the meal estimate.

Only after that does anything go to the AI you set up, and only for labels and meals.

![The camera pointed at the nutrition information table on a cereal box](/images/blog/2026/12/all-in-one-camera-label-view.webp 'Point at the table and press the shutter.')
![The review of the label reading with calories, macros and a note that AI read the values](/images/blog/2026/12/all-in-one-camera-label-result.webp 'The values come back for you to check before anything is saved.')

If you compare the two pictures, the box says 56 g of carbs and the review says 63.5 g. That is on purpose: European labels leave fiber out of carbs, and Musclog adds the 7.5 g back so that every food in your diary counts the same way.

A plate of food goes to the meal flow you already use. With the detailed flow you can add more photos, a name and a note before pressing **Estimate**. With the quick flow it estimates straight away.

![The Your meal sheet with a salad photo, a notice reading Read as a meal with a Change link, and an Estimate button](/images/blog/2026/12/all-in-one-camera-meal-sheet.webp 'The notice at the top says how the photo was read.')
![The meal review listing grilled chicken, shredded carrot, spinach and broccoli with grams and calories](/images/blog/2026/12/all-in-one-camera-meal-estimate.webp 'Every ingredient can be changed before you log the meal.')

An estimate from a photo can be far off. Check the foods and the amounts, which is what the review is for.

## When it guesses wrong, or does not know

Guessing is only useful if it is easy to correct. **Change** on the _Read as a meal_ notice reopens the question for the same photo, so you do not have to take it again. The same sheet opens on its own when the app is not sure.

![The sheet titled What's in this photo with choices for nutrition label, meal, typing the barcode, searching, creating a food and trying another photo](/images/blog/2026/12/all-in-one-camera-choice-sheet.webp 'Say what it is, and it carries on with the photo you already took.')
![The Camera mode menu with Auto selected, then Barcode, AI label and AI meal](/images/blog/2026/12/all-in-one-camera-mode-menu.webp 'The Auto button switches to a single mode.')

A barcode that no database knows is never treated as a meal. You get offered to read the label, search by name or create the food, with the barcode already filled in.

## The other cases

**Without AI**, barcodes work as before. A photo without one asks what you want to do: type the barcode, search, or create the food.

**Without camera access**, you can still pick a picture from your gallery.

**Moving data between phones** still works: point the camera at the code on the other screen and Musclog offers to open the reader, even while you are in the middle of a meal.

![The permission screen with Grant permission, Choose from gallery and Close buttons](/images/blog/2026/12/all-in-one-camera-no-permission.webp 'No camera permission, still a way in.')
![The camera looking at a transfer code, with a card offering to open the optical reader](/images/blog/2026/12/all-in-one-camera-transfer-offer.webp 'A transfer code is recognised as one, not as a product.')

## Where it can get it wrong

- A blurry or very unusual label may be read as a meal. **Change** fixes it.
- On Android, the on-device text reader cannot read Cyrillic, so a Russian label may not be recognised as one.
- In the web app, reading text for the first time downloads a language file.

If you want the whole picture of how food gets into the diary, [the many ways I log food in Musclog](/en/blog/2026/12/the-many-ways-i-log-food-in-musclog) covers the rest.

_The screenshots are from the web app, with drawn packaging, a made-up product and stand-in AI answers in place of a real camera and a real model. The salad photo is from Google Research's [Nutrition5k dataset](https://github.com/google-research-datasets/Nutrition5k), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), rotated and framed for the camera._
