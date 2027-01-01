---
title: 'The many ways I log food in Musclog — even when I cannot do it right now'
date: '2026-12-01'
category: 'product-updates'
description: 'Photograph a barcode for later, search your usual foods, make a custom entry, or leave yourself a note. Here is how Musclog makes room for food tracking when you cannot log everything at the table.'
tags: ['Musclog', 'Food Tracking', 'Calorie Counting', 'Nutrition', 'Open Source']
---

_Tracking food with Musclog · Part 1 of 5_

I have tracked every single thing I eat for the past three years. That means I have had plenty of time to discover how often real life refuses to fit neatly into a food diary.

You are unpacking groceries with both hands full. You eat something at a friend's house and the wrapper is gone before you get home. You have a plate of several things in front of you, but no time to enter each ingredient right now. Or you know exactly what you ate and the search results keep showing something else.

None of these is a dramatic problem. But when you log food every day, the little interruptions add up. I built Musclog to give me more than one way through them.

This is the first of five posts about food tracking in Musclog. I will start with getting food into the diary; the others will cover changing what you logged, recipes and leftovers, photos and AI, and making sense of the numbers.

## Photograph a barcode now, track it later

Imagine you are eating a packaged snack on the train. You have a moment to photograph the barcode, but not enough time to search for the product, weigh the rest, and fill in the diary. Take a clear photo with your phone's camera and keep it. When you have time:

1. Open **Food** and tap the add-food action for the meal you want.
2. Choose **Scan barcode**.
3. Tap **Choose from gallery** and select the photo you saved.
4. Crop it around the barcode. Musclog reads the code and looks up the product.
5. Check the product and amount, choose the meal and date, and tap the add button.

![Musclog's barcode camera with the gallery button at the bottom left](/images/blog/2026/12/food-logging-barcode-camera.webp 'The gallery button is at the bottom left. The package in this camera preview is an illustrative test image.')

The photo is a reminder you can use later; taking it does not add anything to the diary. You still decide what to log after the lookup. If the code cannot be read, try a clearer photo or type its digits using **Search barcode**. A readable barcode can also belong to a product the available databases do not know about; in that case, search by name or create a custom food instead.

And when the package is in your hand and you have time, simply point the barcode camera at it. The live scanner detects the code without a shutter button. Check the product and the amount before adding it, just as you would with a saved image.

![A product's food details in Musclog, showing calories, macros and a serving size](/images/blog/2026/12/food-logging-food-details.webp 'A product details screen: check the information and serving before tracking.')

## Search once, then find your usual foods again

Not everything has a barcode. A banana, a portion of rice, or chicken cooked at home needs a name rather than a package scan.

From the same add-food sheet, tap **Search for food**, type what you ate, and choose a result. The details screen lets you set the amount and check the meal and date before you add it. Results show the source and nutrition information, so you can compare them with what you know about the food instead of assuming the first result is right.

![Food search showing recent history and common breakfast foods](/images/blog/2026/12/food-logging-recent-common.webp 'Recent history and common foods appear before you type a search.')

When the search box is empty, Musclog also offers **Common foods** and **Recent history**. Common foods are based on what you log for the meal you are adding to, so a breakfast you eat often can be close at hand when you open breakfast. Recent history helps when you want something you have logged before but do not remember exactly how it was named.

A small convenience like that matters when the same breakfast turns up five mornings a week. You should not have to search the entire world for it every time.

### Where the results come from

You can choose food search sources in **Settings → Food and nutrition → Food search sources**. Musclog can use:

- **Your local foods**, including foods you create and the built-in foundation foods. These stay available when online sources are off.
- **Open Food Facts** for food search and product information.
- **USDA**, when a USDA API key is available in the app build.
- **Canadian Nutrient File**, which you can download and then search offline. It has household serving information, but it is a name-search source, not a barcode lookup.
- **Musclog's food database** for barcode lookups.

Online sources need a connection. With all of them switched off, you can still search the foods already available locally. Having a source available does not mean every food is in it or that every result is complete: the label or the food in front of you is still worth checking.

## Make the food you cannot find

Sometimes the results are close but none is the food you actually have. You might have a product with a different label, or something from a local shop whose package is not in the database.

Choose **Create custom food** from the add-food sheet, or search for the name and use the option to create it. Give it a name and enter the nutrition information you have. You can also add a barcode and portion sizes. Save it, and that food becomes searchable for later use.

![The Create custom food form with fields for a name and barcode](/images/blog/2026/12/food-logging-custom-food.webp 'Create a food once and find it again in search.')

A custom food is a reusable food record. Saving it is not the same thing as saying you ate it: you still select it, enter the amount and add it to the diary. That distinction is useful when you are setting up something you expect to eat another day.

## A plate can have several ingredients

If you have chicken, rice and vegetables on a plate, you do not need to turn the combination into a saved recipe just to log lunch once. **Quick track meal** lets you add ingredients, choose their amounts and track them together in the selected meal. You can also choose to save the combination to **My Meals** if you expect to make it again.

The ingredients appear as individual entries in the diary, so you can still see what went into the meal. I will go into saved meals and what happens when you do not finish a portion in the third post.

## Write it down when you cannot log it yet

A barcode is not always available, and you might not know the weights until later. A quick note can preserve the useful details: “sandwich, cheese, tomato, about half the dressing,” for example. Save it in **Notes** and come back when you have a moment.

If you have an AI provider configured, the note's menu has **Track this**. It opens the coach with the note in the message box and the meal-tracking action selected. Review the text and send it, then check the estimate before choosing to log anything. Saving the note alone does not add food to the diary.

A note will not magically recover an exact weight you never recorded. It can still keep the details you do remember together until you are ready to make an entry.

## Or say what you need

If your hands are busy, Musclog's voice action can open the next step for you. Hold the centre button and say what you want to do: search for a food, log a meal, copy a meal or day, or open the camera. The app opens the relevant search, form or review; it does not silently add the food.

Voice commands need speech recognition and an AI provider to choose the action. You can set the centre button to voice under Appearance and home in Settings, or hold the camera button to reach the voice option. If recognition or the action is wrong, you can cancel or correct the result before saving.

![Food search opened with chicken filled in after a voice command](/images/blog/2026/12/food-logging-voice-search.webp 'A voice command can open food search with the search term already filled in.')

## Different ways in, one diary

Whether you scan a package, choose a photo you took earlier, search for your breakfast or write a note for later, the goal is the same: get back to a useful record without having to stop whatever you are doing at exactly the right moment.

Part 2 covers [fixing an entry after you’ve started eating](/en/blog/2026/12/fixing-a-food-diary-without-starting-over), from adding a second helping to splitting, moving or copying food. Part 3 covers [recipes, portions and leftovers](/en/blog/2026/12/cook-once-eat-twice-recipes-portions-and-leftovers). Part 4 covers [reviewing a food log made from photos or a nutrition label](/en/blog/2026/12/from-a-meal-photo-or-nutrition-label-to-a-food-log-i-can-check). Part 5 is about [food data that looks wrong, and what to do with the numbers](/en/blog/2026/12/when-food-data-looks-wrong-and-what-i-do-with-the-numbers).
