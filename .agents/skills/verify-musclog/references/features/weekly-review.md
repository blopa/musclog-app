---
id: weekly-review
title: Weekly Review
summary: Once a week, a look back at training and nutrition with a decision for next week's workouts and an apply or keep choice for nutrition targets.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [weekly review, check-in, recap, training week, next week, targets, lighter week, repeat week]
gates: [enough food days and weigh-ins in the reviewed week]
routes:
  - /app/weekly-review
  - /app/nutrition/checkin-list
sources:
  - app/app/(tabs)/weekly-review.tsx
  - components/weeklyReview/
  - components/weeklyReview/AdaptiveComebackReview.tsx
  - components/weeklyReview/comebackCheckinParts.tsx
  - components/WeeklyReviewCard.tsx
  - components/coach/PeriodReviewButton.tsx
  - components/nutrition/foodReviewCardSlot.ts
  - constants/weeklyReviewRoute.ts
  - database/services/WeeklyReviewService.ts
  - database/weeklyReviewSchema.ts
  - database/repositories/TrainingWeekRepository.ts
  - hooks/useWeeklyReviewOverview.ts
  - hooks/useWeeklyReviewStatus.ts
  - utils/weeklyTrainingRecommendation.ts
  - utils/trainingWeekDecision.ts
  - utils/trainingWeekOverride.ts
  - utils/weeklyReviewEmptyState.ts
  - utils/weeklyReviewPeriod.ts
  - utils/weeklyRecords.ts
  - services/NutritionNotificationService.ts
tests:
  - database/services/__tests__/weeklyReview.integration.test.ts
  - database/services/__tests__/weeklyReviewDecision.integration.test.ts
  - database/services/__tests__/weeklyProgressionSession.integration.test.ts
  - utils/__tests__/weeklyTrainingRecommendation.test.ts
  - utils/__tests__/weeklyReviewEmptyState.test.ts
  - utils/__tests__/weeklyReviewPeriod.test.ts
  - utils/__tests__/weeklyReviewNotifications.test.ts
  - utils/__tests__/weeklyRecords.test.ts
  - components/__tests__/WeeklyReviewCard.dom.test.tsx
  - components/nutrition/__tests__/foodReviewCardSlot.test.ts
  - hooks/__tests__/useWeeklyReviewOverview.test.ts
testIds: [weekly-review, review-training, review-training-decision, adaptive-comeback-review, review-nutrition, review-large-change, review-below-floor, weekly-review-welcome, weekly-review-entry]
settings: [tracking_focus, notifications_weekly_review, weekly_review_welcome_seen, review_weekday]
tables: [weekly_reviews]
related: [tracking-focus, progress-analytics, comeback-mode, nutrition-goals, workout-session, workout-library, food-diary, home, notifications]
runtime: []
---

# Weekly Review

## Overview

The Weekly Review is a short recap of the last seven days, shown once a week. The training half lists what was done, the records set, and asks how next week's workouts should start: keep progressing, repeat last session, or take a lighter week. The nutrition half compares intake and the weight trend with the current targets and offers a recommendation the person can apply, keep or edit. Nothing changes until the person taps a decision.

## Availability

- Platforms: Android, iOS and web. The screen and its services have no platform siblings.
- The training half needs no nutrition goal and works with intuitive eating on. The screen says so in the copy "Training is available without a nutrition goal."
- Nutrition recommendations need enough evidence: food logged on at least `minFoodDays` (5) of the seven days and at least `minWeightEntries` (3) weigh-ins, from `data/rules/progression.json` (`weeklyReview`). Below that the targets are shown as "Estimate" and cannot be applied.
- A training decision is not asked of a person who has never finished a workout; that half counts as done.
- Tracking focus: `weeklyReviewHalves(focus, status)` in `utils/weeklyReviewEmptyState.ts` decides which halves count across `loadStatus`, `overview().ready`, and the reminder. The screen (`app/app/(tabs)/weekly-review.tsx`) hides the half outside the user's `tracking_focus` (`tracksWorkouts` / `tracksNutrition`). The weekly "had activity" check (`hasWeeklyActivity(activity, focus)`) follows the same focus: workouts count only when the focus tracks workouts, food only when it tracks nutrition, and weigh-ins always; the welcome uses that check too.
- The comeback check-in (`AdaptiveComebackReview`, testID `adaptive-comeback-review`) is shown for the latest closed comeback week on the current review period only, whatever the tracking focus.
- The screen sits behind the app lock for the `workout` and `nutrition` scopes (`WEEKLY_REVIEW_LOCK_AREAS` in the screen).
- Reminder: optional, off by default (`notifications_weekly_review`); the switch also gates the nutrition check-in reminders. The welcome sheet appears once, controlled by `weekly_review_welcome_seen`. The sheet lists only the halves the user tracks: with a workouts-only tracking focus the nutrition line is hidden, and with a nutrition-only focus the training line is hidden (`WeeklyReviewWelcome` props `showTraining` / `showNutrition`).

## Sub-features

- `training-decision`: "Keep progressing", "Repeat last session" or "Lighter week" for the next training week. The lighter option's copy is "About 10% lighter loads and a third fewer sets, to recover." Each choice applies to workouts started until the date shown ("Applies to workouts started until {{date}}.").
- `training-recap`: "Workouts", "Working sets", "Estimated volume", and "Personal records" ("Heaviest weight", "Most reps", "Most volume").
- `comeback-checkin`: the latest closed adaptive comeback week appears on the current review (including when a reminder opens it by day), not on saved or earlier reviews. It shows the attendance window and target, optional barrier and recovery actions, and a feeling rating or acknowledgement; acknowledging a week with nothing logged records no feeling. Late ratings do not undo a week earned through attendance (see [comeback-mode](comeback-mode.md)).
- `nutrition-recommendation`: "Recommended" targets for calories, protein, net carbs, fat and fiber, with "Apply targets starting tomorrow", "Keep current targets" and "Edit recommendation".
- `targets-editor`: "Edit recommendation" sheet, with a warning when a change is large or below the calorie floor.
- `weigh-in-and-food-gaps`: "Log food for {{date}}" and "Log weight for {{date}}" buttons when the reviewed week is missing data.
- `welcome`: "Welcome to your Weekly Review", dismissed with "Got it".
- `ai-feedback`: "Get AI feedback" above the settings box, shown when the reviewed week has activity. It sends that week's training and food (only the halves the tracking focus shows) to the coach and writes the reply into the AI coach chat.
- `history`: "Review history" lists earlier reviews; the screen has "Back to latest review" when viewing one.

## User navigation

- Home: `WeeklyReviewCard` in compact form while a review is due, otherwise a one-line entry.
- Workouts: a compact `WeeklyReviewCard`.
- Food: once the day has loaded, shown while a review is due, when there is no nutrition goal, on a fasted day, or before any food has ever been logged; otherwise reach it from the daily summary card menu item "Weekly Review" (test id `weekly-review-entry`).
- Account menu → "Weekly Review" (the destination's label is `userMenu.checkin`). Route constant: `WEEKLY_REVIEW_ROUTE` = `/app/weekly-review`.
- Notification: when the reminder is on, a tap opens the review.
- Back leaves to Home (tab back behavior); on web use the browser back button.
- `/app/nutrition/checkin-list` is deprecated: it is a `<Redirect>` to the Weekly Review, kept so saved and shared links still open the review (`app/app/nutrition/checkin-list.tsx`).

- The review day is changed on the Weekly Review screen and stored as `review_weekday`. `NutritionNotificationService` reads it to schedule the weekly review reminder.

## User journeys

1. Decide training. Open the review → "Training" section → read the recap → choose one of "Keep progressing", "Repeat last session" or "Lighter week" → tap its confirm button ("Keep progressing", "Repeat next week" or "Start a lighter week"). The choice then reads "Next week: …". The next workout you start follows it.
2. Only the latest review can take a training decision. Earlier reviews show "This review has ended" and cannot change.
3. Apply nutrition. "Nutrition" section → read the recommendation → "Apply targets starting tomorrow". The saved goal changes from tomorrow; the screen shows "Targets approved".
4. Keep nutrition. "Keep current targets" → "Current targets kept". Nothing else changes.
5. Edit before applying. "Edit recommendation" → change values in the sheet → Apply. If the macros do not add up to the calories, the sheet offers a "Use {{kcal}}" button (the macro total, shown with the energy unit).
6. Not enough data. The nutrition column says "Keep targets while collecting data" and lists the missing days; "Log food for {{date}}" opens the food diary on that day, "Log weight for {{date}}" opens the weigh-in form on that day.
7. Large change. A recommendation that moves calories by 15% or more shows "review-large-change" with a warning; it stays visible but is labelled not recommended.
8. Below floor. A recommendation under the minimum calories shows "review-below-floor" and cannot be applied as is.
9. Error. If a save fails the screen shows "Unable to save or load the review. Your decision has not been completed. Try again."
10. Welcome. The first time a review has data, a sheet explains training and nutrition; "Got it" dismisses it for good.
11. Reminder. Turn on the weekly review reminder in the notification settings (setting `notifications_weekly_review`, default off; the settings label is "Weekly Review"). A reminder arrives on the review day; tapping it opens the review.

## Programmatic interaction

- Route: `/app/weekly-review`. On web the exported page is `dist/app/weekly-review.html`. Seed demo data first; the review needs finished workouts and food logs to show anything.
- Stable test ids (literal in source): `weekly-review` (screen root), `review-training`, `review-training-goals`, `review-training-decided`, `adaptive-comeback-review`, `review-training-decision`, `review-nutrition`, `review-below-floor`, `review-large-change`, `review-first-date`, `weekly-review-welcome`, and `weekly-review-entry` on the Home, Workouts and Food entry points.
- Visible names for buttons: "Keep progressing", "Repeat next week", "Start a lighter week", "Apply targets starting tomorrow", "Keep current targets", "Edit recommendation", "Got it".
- Required state: a week with finished workouts or food logs. The review status depends on activity in the reviewed week, not on account age.
- Existing automation: `tests/layoutAudit/routes.ts` lists the route; `playwright.progression.config.ts` drives the development progression fixture, not this screen as a user path.

## Verification

- After a training decision, the screen shows "Next week: …" and the `weekly_reviews` row has `training_decision` set and `training_json` filled. The next started workout shows the chosen targets (repeat: last session's loads; lighter: about 10% lower loads and fewer working sets).
- After "Apply targets starting tomorrow", the nutrition goal changes from tomorrow and the row records the accepted targets. "Keep current targets" changes no goal.
- A decision on an earlier review is refused: the screen shows "This review has ended".
- After reload the decision and the "Reviewed" status remain.
- The Home card shows "Ready to review" while the review is due and "Reviewed" after the training half is done.
- Covered by tests: decision and period rules (`weeklyReviewDecision.integration.test.ts`, `weeklyReviewPeriod.test.ts`), recommendation thresholds (`weeklyTrainingRecommendation.test.ts`), the progression session effects (`weeklyProgressionSession.integration.test.ts`), empty states (`weeklyReviewEmptyState.test.ts`), reminders (`weeklyReviewNotifications.test.ts`), overview hook (`useWeeklyReviewOverview.test.ts`). Not covered: the screen's rendered copy and sheet interactions.

## Implementation references

- Screen: `app/app/(tabs)/weekly-review.tsx` (all writes go through one `run()` that sets busy, shows errors and reloads).
- Components: `components/weeklyReview/` (`TrainingReviewSection.tsx`, `NutritionReviewSection.tsx`, `TargetsEditorSheet.tsx`, `WeeklyReviewWelcome.tsx`, `trainingDecisionCopy.ts`); entry card `components/WeeklyReviewCard.tsx`.
- Service: `database/services/WeeklyReviewService.ts` (`overview()`, `decide()`); schema `database/weeklyReviewSchema.ts` (`weekly_reviews`).
- Rules: `utils/weeklyTrainingRecommendation.ts`, `utils/trainingWeekDecision.ts`, `utils/trainingWeekOverride.ts`, `utils/weeklyReviewEmptyState.ts` (`weeklyReviewHalves`).
- Status and hooks: `hooks/useWeeklyReviewOverview.ts`, `hooks/useWeeklyReviewStatus.ts`, `database/repositories/TrainingWeekRepository.ts`.
- Reminder: `services/NutritionNotificationService.ts` (`scheduleWeeklyReviewNotification`).

## Gotchas

- Intended: the "Food logged" and "Weigh-ins" figures in the Weekly Review's stats show the reviewed week's real counts (for example 1/7) even before a recommendation exists, not 0/7.
- Intended: training decisions and nutrition apply are separate. A decision made in one half never changes the other.
- Intended: a decision is only possible while its window is open; the window runs from the decision to the next review. A late review gets a shorter window and `decide` refuses once it has ended. Keeping targets on an old review stays possible.
- Intended: "Reviewing never delays progression" (copy). The review chooses next week's start; it does not stop the app's own progression rules.
- Observed: the gap buttons open the food diary for a specific past day (`/app/nutrition/food?date=…`) so the review can gain the missing day. Pointing them at today would not unlock a closed week.
- Observed: the nutrition recommendation never falls back to a formula when the reviewed week lacks data; it waits and says so. I read this in the service code path; a runtime check was not run.
- Observed: the comeback check-in answers first clear the training "ready" state, then record the checkpoint. I did not run this ordering.
- Bug: none confirmed.

## Verification status

- Source: read the screen, the service, the recommendation rules, the entry cards and the reminder service.
- Tests: integration and unit tests exist for the decision, period, recommendation, empty state and reminder logic. No test renders the screen.
- Runtime: not exercised.
