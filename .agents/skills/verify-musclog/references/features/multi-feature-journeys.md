---
id: multi-feature-journeys
title: Multi-feature journeys
summary: "End-to-end flows that cross feature pages: first run to first workout, meal photo to diary, note to coach, share a workout, backup and restore, and more."
kind: journeys
area: journeys
platforms: [android, ios, web]
status: shipped
keywords: [flow, end to end, cross feature, journey, scenario]
features: [onboarding, nutrition-goals, workout-library, workout-session, health-integrations, smart-camera, ai-providers, food-logging, food-diary, meals, notes, ai-coach, voice-commands, body-metrics, workout-history, progress-analytics, weekly-review, comeback-mode, home, sharing-and-transfer, website, data-management, cycle-tracking, app-lock, widgets, notifications, appearance, settings]
runtime: []
---

# Multi-feature journeys

Flows a person can really complete that cross feature pages. Each step names the page that owns it; read that page for the exact entry point, labels and gotchas instead of repeating them here. Every journey says what proves it on the web build and what needs a device. All of them are **source-read, not run**: no journey has been exercised end to end, so none carries a `runtime` platform.

Test data: the web demo seed ([test-data](../verification/test-data.md)). Procedure: [web](../verification/web.md).

## 1. First run to first workout

1. Open the app fresh and choose a setup on the landing screen ([onboarding](onboarding.md)): quick, personalized, AI-assisted or restore.
2. Quick and personalized setups include a training-setup step that records where and how often the person trains.
3. Accept the nutrition plan on the results screen ([nutrition-goals](nutrition-goals.md)); the training answers are applied only now (first gym created unless one exists, workout autonomy saved).
4. The first-workout screen recommends a starter plan and ends the flow ([workout-library](workout-library.md)).
5. Start it, log sets and finish ([workout-session](workout-session.md)). The summary screen then shows a one-time Health Connect prompt where that applies ([health-integrations](health-integrations.md)).

Proof: the database holds a `workout_logs` row with performed sets, a nutrition goal and a gym. Needs a device: step 5's permission prompt. The web build has no demo seed for this path because the seed skips onboarding; run the onboarding by hand on a clean profile (`reset`, then open `/app`).

## 2. Photograph a meal and keep it

1. Open the camera from the bottom bar's centre button or the food screen ([smart-camera](smart-camera.md)); take up to five photos of one meal.
2. An AI provider must be set up for the estimate ([ai-providers](ai-providers.md)); without one the AI actions are hidden.
3. Review the estimate, change a food if needed, pick date, time and meal type, and log it ([food-logging](food-logging.md)).
4. The entries appear in the diary for that day ([food-diary](food-diary.md)); save the group as a meal to reuse it ([meals](meals.md)).

Proof on the web build: fake camera and fake AI ([test-data](../verification/test-data.md)), then read `nutrition_logs`. Needs a real model to judge the estimate's quality.

## 3. Note to coach to diary

1. Write a note about what you ate ([notes](notes.md)).
2. Choose "Track this" on it (visible only while an AI is configured); the coach opens with "Track meal" armed and the note text in the composer ([ai-coach](ai-coach.md)).
3. Send it; the coach's reply leads to a meal review and then the diary ([food-diary](food-diary.md)).

Proof: fake AI, then `chat_messages` and `nutrition_logs`. The note itself stays unchanged.

## 4. Say a weigh-in

1. With the centre button set to voice, hold it and speak a weight ([voice-commands](voice-commands.md)).
2. The weight is read from the transcript by code, shown for confirmation, and saved only when confirmed ([body-metrics](body-metrics.md)).

Proof on web: fake speech, then `user_metrics`. Needs a device for a real microphone and the on-device recognizer.

## 5. Train, review the week, train again

1. Finish a workout ([workout-session](workout-session.md)); open it later in history ([workout-history](workout-history.md)); see the effect on charts ([progress-analytics](progress-analytics.md)).
2. When the week closes, the weekly review asks for a training decision (progress, repeat or lighter week) and an apply-or-keep choice for nutrition targets ([weekly-review](weekly-review.md), [nutrition-goals](nutrition-goals.md)).
3. The next session's starting targets follow that decision ([workout-session](workout-session.md)).

Proof: `weekly_reviews` row with the decision, then the next log's set targets. Time-dependent: use `page.clock.setFixedTime` or seeded history.

## 6. Coming back after a break

1. After a gap in training or food logging, Home offers a restart ([home](home.md), [comeback-mode](comeback-mode.md)); nothing changes until it is accepted.
2. Accepting starts a ramp of 4 to 10 weeks, by break length, that eases starting loads in workouts ([workout-session](workout-session.md)).
3. Each closed comeback week gets a check-in in the weekly review ([weekly-review](weekly-review.md)).

Proof: the `comeback_state` setting and a session's adjusted sets. Needs a fixed clock to cross the gap.

## 7. Share a workout with another person

1. Share a saved workout ([workout-library](workout-library.md)); the message carries an `https://musclog.app/open#workout=...` link ([sharing-and-transfer](sharing-and-transfer.md)).
2. On the receiving phone the link opens the app and an import review; nothing is saved before confirming. When the OS does not hand the link to the app, the website bridge page takes over ([website](website.md)).

Proof: unit tests on the link parser; the bridge page is checkable on web. The OS hand-off needs two devices.

## 8. Back up, clear and restore

1. Export a backup from Settings → Backups and data ([data-management](data-management.md)).
2. Clear the app data, then restore from the landing screen ([onboarding](onboarding.md)).

Proof: row counts of the main tables before and after. Run it only against the throwaway demo profile, never against a real backup.

## 9. Bring in old training history

1. Import a Strong, Hevy or FitNotes file ([data-management](data-management.md), [workout-history](workout-history.md)); review how exercise names were matched.
2. The sessions appear in history and in progress and strength levels ([progress-analytics](progress-analytics.md)).

Proof: `tests/fixtures/strong-export.csv` on the web build, then `workout_logs` with an import batch.

## 10. Private cycle tracking

1. Choose a tracking mode in cycle setup and log a period ([cycle-tracking](cycle-tracking.md)).
2. Turn on the cycle lock ([app-lock](app-lock.md)); the cycle widget then shows only a "tap to open" shortcut ([widgets](widgets.md)) and reminders use the chosen privacy style ([notifications](notifications.md)).

Proof: the web build covers logging; the lock, widget and reminders need a device with a screen lock.

## 11. Change language, theme and units

1. Change them in Settings ([settings](settings.md), [appearance](appearance.md)).
2. Weights, heights and foods then display in the chosen units ([body-metrics](body-metrics.md)) while the database stays metric.

Proof: read a metric row and the screen text under each unit setting.
