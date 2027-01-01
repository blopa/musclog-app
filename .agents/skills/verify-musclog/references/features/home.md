---
id: home
title: Home
summary: "The first screen after onboarding: today's summary card, quick actions, recent activity, heatmaps and reminders that can appear at the top."
area: shell
platforms: [android, ios, web]
status: shipped
keywords: [dashboard, today, summary, quick actions, heatmap, streak]
routes:
  - /app
sources:
  - components/settings/HomeSettingsSection.tsx
  - app/app/(tabs)/index.tsx
  - components/home/
  - components/modals/CircadianScienceModal.tsx
  - services/appUpdate.ts
  - components/home/useHomeShell.tsx
  - components/home/HomeBody.tsx
  - hooks/useRestartSlot.ts
  - components/home/HomeHeader.tsx
  - components/home/HomeModals.tsx
  - components/home/homeSections.ts
  - components/cards/MoodSelectorCard.tsx
  - hooks/useReconciledHomeActions.ts
  - components/cards/WeeklyStreakCard.tsx
  - components/cards/DetailedItemCard.tsx
  - constants/homeActions.ts
  - utils/macroStreak.ts
  - hooks/useSetupNudge.ts
  - components/charts/ActivityHeatmapStrip.tsx
  - components/WorkoutFoodEmptyState.tsx
  - components/cards/HomeSupplementPrompt.tsx
  - hooks/usePendingSupplements.ts
  - hooks/useWeeklyWorkoutProgress.ts
  - utils/balanceScores.ts
  - components/cards/HomeWaterPrompt.tsx
tests:
  - services/__tests__/appUpdate.test.ts
  - components/home/__tests__/homeActions.test.ts
  - components/home/__tests__/dailyHomeStats.test.ts
  - components/home/__tests__/homeHeatmaps.test.ts
  - components/home/__tests__/HomePlatedActivity.dom.test.tsx
  - components/skin/__tests__/flexRules.dom.test.tsx
  - components/home/__tests__/PlatedWorkoutCards.dom.test.tsx
  - components/home/__tests__/homeNutritionOwnership.test.ts
  - components/home/__tests__/HomeBody.dom.test.tsx
  - components/home/__tests__/homeSections.test.ts
  - components/home/__tests__/DailyHomeSummary.setupNudge.dom.test.tsx
  - components/home/__tests__/HomeLockGating.dom.test.tsx
  - hooks/__tests__/useAddFoodSheet.test.ts
  - hooks/__tests__/useWeeklyWorkoutProgress.test.ts
  - components/__tests__/addFoodSheetWiring.test.ts
  - components/home/__tests__/HomeBalanceScores.dom.test.tsx
  - constants/__tests__/homeBalanceScoresSettings.test.ts
  - utils/__tests__/balanceScores.test.ts
  - constants/__tests__/homeActions.test.ts
testIds: [home-training-balance-score, home-diet-balance-score, home-account-menu, year-in-review-card, app-update-banner, home-locked-workout, home-locked-nutrition]
settings: [tracking_focus, home_summary_card, show_home_steps, home_heatmaps, home_heatmap_layout, home_balance_scores, home_actions, show_daily_mood_prompt, show_daily_water_prompt, show_daily_supplement_prompt, nutrition_display, last_home_water_prompt_answered_day]
tables: [nutrition_logs, workout_logs, supplements]
gates: [isAiConfigured]
related: [tracking-focus, navigation, onboarding, food-diary, workout-library, weekly-review, comeback-mode, fresh-start, year-in-review, widgets, whats-new]
runtime: [web]
---

# Home

## Overview

Home adapts to `tracking_focus` (`both`, `workout`, `nutrition`; see [tracking-focus](tracking-focus.md)) by showing the sections `homeSections` names for the focus in one body, `HomeBody`, fed by `useHomeShell` (`app/app/(tabs)/index.tsx` only composes `HomeHeader`, `HomeBody` and `HomeModals`). It shows today's summary card, steps and energy balance, quick actions, recent activity, activity heatmaps, and due reminders such as Weekly Review, a comeback offer, or the year in review.

## Availability

- Platforms: Android, iOS and web from the same screen (`app/app/(tabs)/index.tsx`).
- Hidden on Home by device: the scan barcode action is offered only off the web and with a camera (`components/home/homeActions.ts`); the AI photo action needs an AI provider. With All-in-one camera on, the centre button's camera and any camera opened without a named mode open Auto (see [smart-camera](smart-camera.md)); "Scan barcode" and "AI photo" keep their modes.
- Steps and energy balance need the platform health sync and permission; the strip also needs a calorie goal for the energy cells.
- The daily summary card is replaced by the weekly streak card when `home_summary_card` is `weekly_streak` (on `both` focus).
- Under `workout` focus, `WeeklyHomeSummary` runs with `includeFoodStreak={false}`, `DailyHomeFooter` receives `consumedKcal={null}` (steps only), and water prompt + Recent foods are omitted. Under `nutrition` focus, `WorkoutTodayCard` runs `activeOnly` and Recent workouts are omitted.
- `useHomeShell` (no JSX) owns the shared subscriptions: `useDailyNutritionSummary`, `useNutritionLogs('recent-logs')` (`visible: tracksNutrition(focus)`), and `useWorkoutHistory` (`visible: tracksWorkouts(focus)`).
- The update banner ("a new version is on GitHub") exists only in the sideload APK: `isApkUpdateCheckEnabled` needs Android, `EXPO_PUBLIC_APK_UPDATE_CHECK=1` (set only by the `production-apk` EAS profile) and a non-development build. Store builds, iOS, web and dev never ask GitHub.
- The Home first-run tour and the update banner are separate prompts (see [whats-new](whats-new.md)).
- Per-area app locks (`workout`, `nutrition`) replace locked summaries and recent sections on Home with an inline lock card (`home-locked-workout`, `home-locked-nutrition`), omit locked heatmap rows and the comeback card, and ask to unlock before opening locked actions or sheets (see [app-lock](app-lock.md)).

## Sub-features

- `focus-layouts`: one `HomeBody` whose sections come from `homeSections(focus, card, showHomeSteps)`. `both` shows `WorkoutTodayCard activeOnly`, the summary card chosen by `home_summary_card` and both Recent lists; `workout` shows the full `WorkoutTodayCard` (via `useWorkoutTodayActions` + `WorkoutTodayModals`), `WeeklyHomeSummary` with `includeFoodStreak={false}`, `DailyHomeFooter` with `consumedKcal={null}`, mood + supplement prompts without water, and Recent workouts; `nutrition` shows `WorkoutTodayCard activeOnly`, always `DailyHomeSummary` + `DailyHomeFooter`, mood/water/supplement prompts and Recent foods with no Recent workouts. `HomeActionsRow`, `WeeklyReviewCard`, `HomeBalanceScores` and `HomeHeatmaps` are shown in every focus (each decides what it has to show).
- `summary-card`: `daily_summary` (calories and macros for the day) or `weekly_streak` (workouts this week and logging streak, on `both` focus). With Plated style enabled, the weekly card uses square goal markers and an inset panel for the streak, when shown.
- `daily-stat-strip`: steps, burned so far, eaten, and the deficit/surplus balance (`show_home_steps`). Tapping "Burned" (its info icon) opens the calorie burn science sheet, which says "Your daily burn already includes your usual training, so logging a workout doesn't add to it." With Plated style enabled, the energy figures and weekly-average macros use low-profile inset readouts; the raised steps tile is the only one that opens history. The four weekly macro tiles keep visible top accent lines in both light and dark themes without changing their inset surfaces. The stat row keeps its intrinsic height while values fit the available width; it does not let Android shrink them to fit a transient height. The compact mood prompt uses raised keys for the choices and plain text for the current mood.
- `home-actions`: a grid of 2 to 4 quick actions, chosen in Settings → Appearance and home → Home actions; `reconcileHomeActions` tops up according to focus (e.g. `nutrition` with no camera gets `my_meals`, never `start_workout`). Labels: "Start workout", "Track food", "Scan barcode", "AI photo", "My meals", "Add note", "Log walk/run".
- `heatmaps`: `home_heatmaps` (off, workouts, nutrition, both) in layouts `full`, `side_by_side` or `compact`. The `side_by_side` grids read top-to-bottom within each column, oldest first. With Plated style enabled, the compact chart uses inset lanes, plain row icons and a text header, while the tappable day cells retain a raised edge. Tapping still shows the date and count.
- `balance-scores`: `home_balance_scores` (off by default, training, diet or both; Settings → Appearance and home → "Home balance scores") adds one slim card above the heatmaps with the scores side by side. Each half shows the score's short name ("Training", "Diet") beside its number out of 100 on a tilted sticker, and tapping it opens the Progress detail view, which also holds the one thing to try (see [progress-analytics](progress-analytics.md)). A score follows its Progress card switch (`show_training_balance`, `show_diet_balance`), excluded muscle groups and, for diet, intuitive eating. The side the tracking focus leaves out (diet in `workout`, training in `nutrition`) appears only while it has data: food logged on one of the last 7 completed days, or a lift or run in the last 28 days; the Progress cards stay hidden by focus alone. A score is also left out, with nothing read, while its area (`workout` or `nutrition`) or `progress` is locked. A score that is not ready says why in a few words on a muted sticker instead of showing a number (training: "Taking shape", "Easing back in", "Runs and walks"; diet: "Log more days", "Missing data"); training with no session in 28 days is left out. Where the sticker does not fit beside the name (narrow screen, long translation) it drops below it, centered. With a single score it takes the whole card, with a larger sticker, more side padding and its band ("Well balanced") under the name; side by side the bands are left out (`components/home/HomeScoreTile.tsx`).
- `recent-sections`: "Recent foods" and "Recent workouts", each with "See all". A recent food row ends in an arrow and opens its food details (a diary row keeps its menu button instead, and a row that opens nothing has neither). With Plated style enabled, the two empty states show an icon sticker and a raised Log or Plan button, and populated workout rows show metric chips and one row-wide action. Under "Recent workouts" a "Start workout" link appears only while the "Start workout" quick action is not on Home, so the two never repeat.
- `prompts`: the Fresh start card (26 December to the first Monday of January; see [fresh-start](fresh-start.md)), comeback offer, Weekly Review due card, year in review, today's workout card and the daily mood prompt (`show_daily_mood_prompt`).
- `supplement-prompt`: for each supplement with a reminder, a card asks "Did you take {{name}} today?" with "Taken" and "Not taken" (`components/cards/HomeSupplementPrompt.tsx`, reading `supplements` through `hooks/usePendingSupplements.ts`). Supplements are added in Manage supplements.

## User navigation

- Home is the first bottom-bar item and the target of back from any tab (see [navigation](navigation.md)).
- Account button (test id `home-account-menu`) opens the user menu with subtle selection feedback on supported devices.
- Tapping a quick action opens its screen: `/app/workout/workouts` for "Start workout", `/app/notes?create=1` for "Add note", which opens the new-note form (see [notes](notes.md)). "Track food" opens the Add food sheet over Home, with the same extra rows as the Food diary: "Quick track meal", "Track with ChatGPT or Claude" and, while saved-for-later items exist, "Track from saved for later" (see [food-logging](food-logging.md)).
- Recent sections: "See all" opens the matching list (Food diary for foods; the workouts area for workouts).
- Heatmaps: the hint "Tap a day for details" (`home.heatmaps.tapHint`) marks days as tappable.

- Settings → Appearance and home → Home holds the Daily water prompt (`show_daily_water_prompt`) and Daily supplement prompt (`show_daily_supplement_prompt`) switches for the two reminder cards on Home. Settings → Food and nutrition → Food diary → "Visible macros" (`nutrition_display`) chooses which macros the summary card shows.

## User journeys

1. Read today. Open Home: the summary card shows calories eaten against the goal and the macros, with the strip below it.
2. Log food from Home. Tap "Track food", pick a method in the sheet (including "Quick track meal", "Track with ChatGPT or Claude" and, when something is saved, "Track from saved for later") and log: the summary and "Recent foods" update.
3. Start a workout. Tap "Start workout": the workouts list opens; pick a workout to begin a session.
4. Change the actions. Settings → Appearance and home → Home actions → "Edit actions": pick 2 to 4 actions. They appear in pick order on Home.
5. Switch the summary card. Settings → Appearance and home → Home summary card → "Weekly streak": the card shows this week's workouts and logging streak.
6. Turn heatmaps on. Settings → Appearance and home → Home heatmaps: pick workouts, nutrition or both; the layout options appear with it. With Plated enabled on a narrow phone, check that the activity lanes and summary stat tiles stay in their rows and that a day tap updates the readout.
7. Empty day. A new install with no entries shows empty recent sections and a summary with zero consumed. After "Skip setup for now" on the landing screen the header greets the username generated when setup was skipped (`guest_username`), the summary card asks to "Finish setup" and the burned and balance figures are left out of the strip. Once something has been tracked, a setup card replaces that summary card (see [onboarding](onboarding.md)).
8. Mood prompt. With `show_daily_mood_prompt` on, Home can show a mood prompt (`HomeMoodPrompt`); the once-per-day rule was not confirmed from source.
9. Due Weekly Review. When a review is ready, a compact Weekly Review card appears; tapping it opens the review.

## Programmatic interaction

- Route: `/app` (web: `dist/app/index.html`). Seed demo data on web with `/app/onboarding/landing?demoModeEnabled=true` (see [onboarding](onboarding.md)).
- Card order in `HomeBody`: top block `AppUpdateBanner`, `ComebackCard` (when `pickRestartSlot` chooses the Comeback slot, read through `useRestartSlot`), `YearInReviewCard`, today's workout; then the summary block (summary card and steps strip); then `FreshStartCard` (when `pickRestartSlot` chooses the Fresh start slot); then `HomePrompts` and the actions row. Fresh start test ids: `fresh-start-card`, `fresh-start-open`, `fresh-start-dismiss`, `fresh-start-card-joined`, `fresh-start-edit`.
- Stable test ids: `home-account-menu` (account button), `year-in-review-card` and `year-in-review-open` (year card), `app-update-banner`, `app-update-view`, `app-update-dismiss`.
- Other controls are found by visible text ("Track food", "Start workout", "See all") or the accessibility labels above.
- Settings that change Home are written through the settings screens; there is no direct toggle route.

- Intended: the day start (`day_start_minutes`, see [food diary](food-diary.md)) moves Home's food figures: today's intake, "Burned" and the water prompt count from it, while the workout, mood and heatmap cards stay on calendar days.

## Verification

- After logging a meal in the diary and returning, the summary's consumed value and "Recent foods" include it.
- After starting and finishing a workout, "Recent workouts" lists it.
- Changing `home_summary_card` replaces the card immediately without a restart.
- Heatmap layouts: `full` scrolls horizontally, `compact` draws one short card.
- Balance scores: the number and band match the Progress card. With the `progress`, `workout` or `nutrition` lock on, the matching score is gone from Home.
- With the step sync off, the strip shows only the energy cells that remain.
- Tests: `homeActions.test.ts` (focus-aware action availability and reconciliation), `dailyHomeStats.test.ts` (strip cells), `homeHeatmaps.test.ts` (self-gating), `homeNutritionOwnership.test.ts` (one nutrition subscription on Home), `homeSections.test.ts` (which sections each focus has) and `HomeBody.dom.test.tsx` (the body for `both`, `workout`, `nutrition`).

## Implementation references

- Screen and shell: `app/app/(tabs)/index.tsx` (composes `HomeHeader`, `HomeBody` and `HomeModals` from `useHomeShell`), `components/home/useHomeShell.tsx`, `components/home/HomeBody.tsx`, `components/home/HomeHeader.tsx`, `components/home/HomeModals.tsx` (`useHomeModals`), `components/home/homeSections.ts`, `hooks/useReconciledHomeActions.ts`.
- Today workout reuse: `components/workout/useWorkoutTodayActions.ts` and `components/workout/WorkoutTodayModals.tsx` (used by the full Today card under `workout` focus).
- Summary and strip: `components/home/DailyHomeSummary.tsx`, `components/home/WeeklyHomeSummary.tsx`, `components/cards/WeeklyStreakCard.tsx`, `components/home/DailyHomeFooter.tsx`, `components/home/dailyHomeStats.ts`.
- Actions: `constants/homeActions.ts` (`HOME_ACTION_KEYS`, reconciliation), `components/home/homeActions.ts` (labels and availability), `components/home/HomeActionsRow.tsx`, `components/home/HomeActionsPicker.tsx`.
- Heatmaps: `components/home/HomeHeatmaps.tsx`.
- Balance scores: `components/home/HomeBalanceScores.tsx`, `components/home/HomeScoreTile.tsx`, `utils/balanceScores.ts` (which scores show and which lock hides each, shared with the Progress cards), and the loaders listed in [progress-analytics](progress-analytics.md).
- `weekly-streak-card` without a weekly goal: the Workouts Home card shows the week's workout count with a "Set goal" text button under it (`weeklyStreakCard.setWeeklyGoal`, `components/cards/WeeklyStreakCard.tsx`) instead of a button alone.
- `recent-workout-cards`: Recent workouts' cards drop their image tile while the layout is cramped (`useIsCramped`, large text or a narrow screen), so a long date word never breaks (`components/cards/DetailedItemCard.tsx`, used by `components/home/HomeRecentWorkouts.tsx`).
- "Track food" shows [favorite meals](food-logging.md) when available. Tap "Add" to log the displayed portion for today or the card to adjust the amount.
- Add food sheet extras: `hooks/useAddFoodSheet.ts` and `components/nutrition/AddFoodSheetModals.tsx`, shared with the Food diary.
- Recent sections: `components/home/HomeRecentFoods.tsx`, `components/home/HomeRecentWorkouts.tsx`.
- Streak: `utils/macroStreak.ts`.

## Gotchas

- Intended: Home and the Food diary build the Add food sheet's extra rows from the same `useAddFoodSheet`; the saved-for-later row is re-read each time the sheet opens and is hidden while nothing is saved.
- Intended: a method opened from the Add food sheet on Home and then closed without finishing brings the sheet back on the same meal chip (Home keeps the chip in its own state; `hooks/useAddFoodSheet.ts` schedules the reopen). The camera rows do not return.
- Intended: "Burned so far" is energy spent up to now, not the whole day's expenditure.
- Intended: date-sensitive Home cards recompute from `useLocalToday`, so a card whose season or elapsed-day count changes at local midnight updates without reopening Home.
- Intended: the scan barcode action is hidden on the web and when no camera is present.
- Intended: `homeActions` stores only a fixed list of 2 to 4 keys; a stored choice that the device cannot offer is dropped at render, not edited in storage.
- Observed: the mood prompt's frequency and the "See all" destination for recent workouts were not confirmed from source.
- Bug: none confirmed from source for this page.

- Observed: `last_home_water_prompt_answered_day` is bookkeeping written by `SettingsService` for the water prompt; no screen shows it.

## Verification status

- Source: read for the screen, the cards and the action table.
- Tests: action, stat, heatmap, ownership, and focus-body dispatch tests exist; no test drives the screen end to end.
- Runtime: exercised 2026-12-14 on web (app-only export with demo data). In Chromium, opened Track food, selected a bookmarked card and verified the editor opened for today without writing to `nutrition_logs`. Not exercised: the `workout` and `nutrition` focus bodies, or switching `tracking_focus`.
