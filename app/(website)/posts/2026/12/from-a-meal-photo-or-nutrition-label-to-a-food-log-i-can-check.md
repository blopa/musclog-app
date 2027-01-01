---
title: 'From a meal photo or nutrition label to a food log I can check'
date: '2026-12-07'
category: 'product-updates'
description: 'Use a meal photo, a nutrition label, or your own AI app to start a food log, then review the ingredients and numbers before saving anything.'
tags: ['Musclog', 'Food Tracking', 'Calorie Counting', 'Nutrition', 'AI', 'Open Source']
---

_Tracking food with Musclog · Part 4 of 5_

Say you have a plate of chicken and rice from a takeaway and want to log it before you eat. You can see what’s on the plate, but you’d have to guess how much rice was served and how much oil went into the pan. A packaged food poses a different problem. The numbers are right there, and you still have to copy them off the label.

After three years of tracking everything I eat, I want the app to do the typing and give me a chance to check the food and portion. I built the photo and label flows in Musclog around that review step.

## Start with a meal photo

Open **Add food**, tap **AI camera**, then select **AI meal**. Take a photo or pick one from your gallery and crop it if prompted. In the default **Detailed** flow, **Your meal** opens before the app asks for an estimate.

You can add up to five photos of the same meal, such as a view from the side that shows the rice underneath. Add a name or note, choose where the meal came from, or tell Musclog about oil, butter or sauce. If I know there’s about a tablespoon of oil in a homemade dish, I put that in the note. For a takeaway I might know only that there’s sauce on the side. Tap **Estimate** when the draft is ready.

![The Your meal sheet with three photos of one meal in a sideways strip](/images/blog/2026/11/meal-photos-sheet.webp 'Several views can give context for the same meal.')
![The meal photo details sheet scrolled to origin, added fat and tag choices](/images/blog/2026/11/meal-photos-sheet-fields.webp 'The meal details and added fat are optional context.')

The review shows estimated ingredients, amounts and nutrition. I check for missing ingredients and look at which foods Musclog matched. If it picked the wrong kind of rice, tap **Change** next to it and choose a different food. Adjust the whole portion if you ate only part of the plate. If you spot a missing ingredient, you can go back and rerun the estimate with a note about it.

![Log meal review for a 475 kcal chicken and rice meal, with Change buttons beside chicken breast, cooked rice and olive oil](/images/blog/2026/12/meal-photo-review.webp 'In this demo estimate, you can check each ingredient and replace it before logging.')

Choose the date, time and meal, then tap **Log meal** when you’re happy with the entry. Musclog keeps the first photo with the logged meal and uses the rest for the estimate. [Walkthrough of adding up to five photos to one meal](/en/blog/2026/11/add-up-to-five-photos-and-a-note-to-one-meal-in-musclog)

For a single photo, **Settings → Food and nutrition → AI meal camera → Quick** goes straight from the photo to the estimate. You can add context from the camera before taking the shot. Both flows end at the same review.

## Read a nutrition label

For a packaged food, open the camera and switch to **AI label**. If the panel has two columns, open **About this label**, add a note such as “read the per-serving column,” and tap **Apply context**. Photograph the nutrition panel. When the product review opens, check the serving size, energy, macros and fibre against the package. Then set the amount you ate before adding it to the diary.

![AI label camera framing a sample rolled oats panel with 628 kJ and 150 kcal per 40 g serving](/images/blog/2026/12/ai-label-camera.webp 'Frame the nutrition panel so the numbers and serving size are visible.')
![Food details review for the sample rolled oats with 150 kcal, 5 g protein, 27 g carbs, 3 g fat and 4 g fiber](/images/blog/2026/12/ai-label-review.webp 'The sample 40 g serving appears as 1.4 oz with ounces selected for food weight.')

The button beside the context control lets you choose **Auto**, **kcal** or **kJ**. On a label that lists 628 kJ and 150 kcal per serving, **Auto** reads the 150 kcal figure. On a label that lists only kilojoules, Musclog can convert that value. Your **Energy unit** setting still controls how the app displays energy.

In **AI behavior**, **Use OCR before sending to AI** has Musclog extract text locally first. The configured AI then works from that text. With image reading enabled, the provider can work from the label photo directly. I check the serving basis either way. Mixing up “per 100 g” and “per serving” can throw the whole entry off.

## Use an AI app you already have

**Add food → Track with ChatGPT or Claude** works without an in-app AI provider. Copy the instructions, paste them into the chatbot, and describe your meal or attach a photo there. Bring the reply back by pasting the food data, importing the response file or opening its Musclog link.

![The external AI hand-off instructions for taking meal details to ChatGPT or Claude and bringing the response back](/images/blog/2026/11/external-food-instructions.webp 'The hand-off begins with instructions you can copy into your AI app.')

Musclog previews the foods and totals it can read from the reply. Remove anything that doesn’t belong, set the meal, date and time, and tap **Log food** when the entry looks right. [Walkthrough of logging food with ChatGPT or Claude](/en/blog/2026/11/bring-your-own-ai-log-food-and-build-workouts)

![The external food review showing the meal total and a remove button beside each food](/images/blog/2026/11/external-food-review.webp 'Check the returned foods and total before logging.')

## The coach can estimate a meal too

In the coach, choose **Track meal** and send a description or, with a compatible provider, a photo. When the coach suggests a meal, open it and review the estimate before logging. For food you’ve already logged, **Get meal insights** in a diary meal’s menu asks the coach about that meal. The coach’s **Nutrition check** looks at the last seven days.

Meal photo estimates require a provider with image support. With Apple Intelligence, you can describe a meal in words, and the label reader can work from text extracted by OCR. The camera shortcuts you see depend on your device and AI setup.

I treat a photo estimate as a rough entry, especially for food with hidden ingredients. For a label, I can check the numbers directly against the package. Either way, the diary entry starts when I confirm the review.

## More in the series

Part 1 covers [the different ways to find and log food](/en/blog/2026/12/the-many-ways-i-log-food-in-musclog). Part 2 is about [correcting a diary after you start eating](/en/blog/2026/12/fixing-a-food-diary-without-starting-over), and Part 3 covers [recipes, portions and leftovers](/en/blog/2026/12/cook-once-eat-twice-recipes-portions-and-leftovers). Part 5 looks at [nutrition numbers that do not add up and what I do with them afterward](/en/blog/2026/12/when-food-data-looks-wrong-and-what-i-do-with-the-numbers).

_The label and meal review screenshots use demo inputs. The meal photos are from Google Research’s Nutrition5k dataset and were cropped and rotated._ [Nutrition5k](https://github.com/google-research-datasets/Nutrition5k) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
