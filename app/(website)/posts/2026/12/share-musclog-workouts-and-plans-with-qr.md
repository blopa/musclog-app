---
title: 'Share a workout in Musclog by pointing one phone at another'
date: '2026-12-20'
category: 'product-updates'
description: 'Send a saved workout or an entire workout plan from one Musclog device to another with QR codes. The sets, schedule, and custom exercises come with it, even offline.'
tags: ['Musclog', 'Workout Tracking', 'QR Sharing', 'Open Source']
---

Say a friend asks for your three-day routine. You could send a screenshot of each day, then a second message explaining which exercises are supersets and what you mean by that one exercise name. Your friend still has to build the whole thing in their app.

I wanted that exchange to end with the routine already in their workout library. So Musclog can now send a saved workout or a whole plan from one device to another using a stream of QR codes. One screen shows the codes; the other camera reads them. Neither device needs an internet connection or a Musclog account.

![Musclog Share menu for the Strength and Conditioning demo plan, with Share via QR at the top](/images/blog/2026/12/workout-plan-share-menu.webp 'Open a plan’s Share menu and choose Share via QR. Captured in the web app with a demo plan.')

## What comes with the plan

The plan keeps its workout order and schedule. The workouts keep their exercises, sets, reps, target weights, rest times, supersets, and progression rules. The share carries the exercise definitions too, so it can include a lift you made up a name for and the other phone has never seen. It does not send your completed sessions or replace the receiver's library.

If both phones have the same built-in exercise, Musclog uses the one that's already there, even if it has a different display name. If that exercise is missing, Musclog adds a copy and remembers where it came from. A second plan that uses the same lift can reuse that copy instead of adding it again. You can include exercise photos if you like, but the routine doesn't depend on them.

## Try it with two phones

1. On the sending phone, open **Workouts**. Choose **Share** from a workout's menu, or **Share plan** from a plan's menu. Tap **Share via QR**, then **Start streaming**.
2. On the receiving phone, point Musclog's regular barcode camera at the moving codes. Tap **Open optical reader** when it appears. You can also go straight to **Settings → Backups and data → Optical Transfer → Receive from another phone**.
3. Check the preview and tap **Save workout** or **Save workout plan**. Nothing is added until you choose to save it.

![Musclog displaying one frame of the animated workout QR code, with instructions for the other phone](/images/blog/2026/12/workout-plan-qr-stream.webp 'The sending screen streams QR frames. The receiving phone shows its own progress as it reads them.')

If you're sending a routine to someone who isn't standing next to you, the message and JSON options are still in the share menu. QR is for when both screens are right there, even if the gym Wi-Fi isn't.

## Build it on a bigger screen

You can also start in the [Musclog Workout Builder](/tools/workout-builder). Build one workout, or set up a weekly or rotating plan in the browser. The draft stays there until you choose to send it. On a computer, tap **Send to phone** and scan the animated code in Musclog. If you’re building on the same phone, download the workout file and import it from **Workouts → Create workout → Build with ChatGPT or Claude → Import a plan file**. You don’t need an AI account to import it.
