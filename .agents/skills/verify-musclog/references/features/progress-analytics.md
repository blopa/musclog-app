---
id: progress-analytics
title: Progress and analytics
summary: One Progress screen of charts and cards for weight, nutrition, workouts, training balance, muscle load and strength over a chosen range.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [progress, charts, trends, analytics, weight trend, muscle load, strength levels, training balance, training score]
gates: [progress app lock scope]
routes:
  - /app/progress
sources:
  - components/settings/ProgressSettingsSection.tsx
  - components/modals/CircadianScienceModal.tsx
  - components/cards/CaloriesBurnedCard.tsx
  - app/app/(tabs)/progress.tsx
  - components/progress/
  - hooks/useWeightOutlook.ts
  - services/weightOutlook.ts
  - utils/weightOutlook.ts
  - components/strength/StrengthLevelSummary.tsx
  - components/charts/LineChart.tsx
  - components/charts/LineChart.web.tsx
  - components/charts/StackedBarLineChart.tsx
  - components/charts/StackedBarLineChart.web.tsx
  - hooks/useProgressData.ts
  - hooks/useMuscleLoad.ts
  - hooks/useDietQuality.ts
  - hooks/useTrainingBalance.ts
  - database/services/TrainingBalanceService.ts
  - utils/trainingBalance/
  - database/services/ProgressService.ts
  - database/services/WorkoutAnalytics.ts
  - database/repositories/MuscleLoadRepository.ts
  - database/services/DietQualityService.ts
  - database/services/dietQualityCache.ts
  - utils/balanceScores.ts
  - utils/dietQuality/
  - utils/muscleLoad.ts
  - utils/progressEmptyPeriod.ts
  - utils/strengthLevel.ts
  - utils/periodReviewRange.ts
tests:
  - utils/__tests__/progress.test.ts
  - utils/__tests__/progressWeightHistory.test.ts
  - utils/__tests__/muscleLoad.test.ts
  - utils/__tests__/strengthLevel.test.ts
  - utils/dietQuality/__tests__/scoreDietQuality.test.ts
  - utils/dietQuality/__tests__/referenceMenus.test.ts
  - components/progress/__tests__/DietBalanceCard.dom.test.tsx
  - components/progress/__tests__/TrainingBalanceCard.dom.test.tsx
  - utils/trainingBalance/__tests__/scoreTrainingBalance.test.ts
  - utils/trainingBalance/__tests__/comebackWindow.test.ts
  - utils/trainingBalance/__tests__/cutWindows.test.ts
  - database/services/__tests__/TrainingBalanceService.integration.test.ts
  - components/progress/__tests__/muscleLoadCopy.test.ts
  - components/progress/__tests__/weightTrendChartModel.test.ts
  - components/progress/__tests__/ProgressEmptyPeriodNotice.dom.test.tsx
  - components/progress/__tests__/progressChartsBugs.dom.test.tsx
  - components/cards/__tests__/CaloriesBurnedCard.needsData.dom.test.tsx
  - utils/__tests__/progressEmptyPeriod.test.ts
  - database/services/__tests__/DietQualityService.integration.test.ts
  - database/services/__tests__/dietQualityCache.integration.test.ts
  - database/repositories/__tests__/MuscleLoadRepository.integration.test.ts
  - database/services/__tests__/ProgressService.bugs.test.ts
  - database/services/__tests__/WorkoutAnalytics.test.ts
  - components/__tests__/progressAndProfileScreens.dom.test.tsx
testIds: [diet-balance-details-button, training-balance-details-button]
settings: [chart_tooltip_position, show_weight_prediction, show_diet_balance, show_training_balance, training_balance_excluded_groups]
tables: [user_metrics, nutrition_logs, workout_logs, foods, nutrition_goals]
related: [weekly-review, comeback-mode, body-metrics, nutrition-goals, cycle-tracking, app-lock, year-in-review, home]
runtime: []
---

# Progress and analytics

## Overview

The Progress screen answers "how am I trending?" in one scrolling page. It shows the weight trend, body fat and lean-mass figures, calories and macros against intake, workout volume, the sets each muscle group got, recent training load, and strength levels for the main lifts. A person picks a date range at the top and the charts redraw for it. Everything is read from the person's own records; the screen draws no comparisons with other people.

## Availability

- Platforms: Android, iOS and web. The screen has no platform sibling; the chart components have `.web.tsx` counterparts where they use Victory (for example `components/charts/LineChart.web.tsx`).
- No subscription or permission is needed. The Quick actions menu always holds a health sync item; its label is "Apple Health" on iOS and "Health Connect" elsewhere, and I found no platform gate on the item itself.
- The whole screen sits behind the app lock's `progress` scope: `AreaLockGate area="progress"` in `app/app/(tabs)/progress.tsx`. With that lock on, the cards are replaced by the lock cover. When `progress` itself is unlocked, locking `nutrition` hides the nutrition and nutrition-correlation charts, and locking `workout` hides the workout, muscle-load and workout-correlation charts.
- Mood charts and the cycle chart render only when their data exists; the cycle chart returns nothing while the cycle lock is on (see [cycle-tracking](cycle-tracking.md)).

## Sub-features

- `date-range`: presets 7D, 30D, 90D, 6M, 1Y and All (`utils/historyPeriod.ts`), plus "Custom" with start and end date. "Weekly averages" averages each week before drawing (`ProgressDateFilter`). When a range other than All holds no weigh-ins or body fat, no food, or no workouts, a notice at the top of the scroll names each missing kind (`progress.emptyPeriod.*`) with a "Show all time" button (`ProgressEmptyPeriodNotice`).
- `weight-trend`: "Weight trend" card with the trend line, "Scale weight", and a seven-day change. Body fat ("Body fat") and FFMI ("FFMI") sit beside it, with "See sources" under them (see [nutrition-goals](nutrition-goals.md)).
- `weight-sudden-change`: an info button in the header of the "Weight trend" card (`WeightOutlookInfo`) is there only when there is something to say, and opens a sheet with the notes. It holds one note when today's weigh-in moved away from the goal by at least 0.5 kg and at most 3% of body weight since the previous weigh-in, which is at most 7 days earlier, and every day between them has food logged (a flagged fasting day counts as 0). It reads "Up {change} since {date}. What you logged doesn't account for that, so it's probably water." (or "Down"). The food must explain no more than half of the change after a 200 kcal/day margin. Numbers are in `data/rules/nutrition.json` (`weightNote`).
- `weight-forecast`: in the same sheet, on Progress only, when the nutrition goal has a target weight and Settings "Show weight prediction" is on, a line says "At your recent pace, you'd reach {weight} around {date}", or that the weight isn't moving toward it, or that you are at your goal weight. It is fitted over the last 28 days and needs at least 4 weigh-ins spanning 14 days with the newest no older than 10 days. A target under the underweight BMI or more than two years away shows nothing. Numbers are in `data/rules/nutrition.json` (`weightForecast`). It is separate from Profile's "Predicted weight" card.
- `calories-burned`: "Calories burned today" card (`CaloriesBurnedCard`) with the energy the body spent so far today. With no weight or height and not enough history there is no figure: the card says what is missing (weight and height) and offers "Finish setup" (`burned-finish-setup`) when there is no profile. Weight and height logged by hand are enough, with or without a profile: the formula figure uses the assumed gender, age, activity and experience. With a profile that lacks a weight or height (a restored or imported one) it offers "Open profile" (`burned-open-profile`) instead, which opens Profile and never restarts setup. The expenditure figures in the metabolic summary are left out the same way when unknown.
- `nutrition-charts`: calories and macros over time, and the combined "Weight/calories" and "Macros/weight" views.
- `diet-balance`: "Diet Balance" card (`DietBalanceCard`) summarizing the fixed last 7 completed local days excluding today (independent of the Progress date range filter) across 6 components (Fiber, Vitamins & minerals, Saturated fat, Sodium, Total sugar, Protein) with unknown-vs-zero coverage gates (at least 4 eligible days of 1,000+ kcal, 70%+ energy coverage per component, 70/100+ judged points). Shows "Not enough logged days yet" or "Not enough nutrient data" (with missing components and top missing foods) when short. "See breakdown" (`diet-balance-details-button`) opens `DietBalanceDetailModal` with component targets, 12 micronutrients against NIH ODS sex/age ranges, "Lower this week" callouts (<50% adequacy), and `<HealthDisclaimer />`. When AI-estimated foods supply a noticeable share of the energy the card says "Includes AI estimates", the breakdown says how much, and above half the badge reads "Mostly AI estimates" instead of "High coverage". Hidden when `show_diet_balance` is off, in intuitive eating mode, under the `nutrition` app lock, or when `tracking_focus` excludes nutrition. On a plated theme the card and breakdown are ruled band cards (`DietBalancePlated.tsx`): the card groups components with no data into one set of "Not tracked" tags instead of one empty bar each, neither view prints the "Missing details" list, and a scored week's breakdown opens on the score with no title band.
- `workout-charts`: "Workout volume" per session and "Sets per muscle group" for the period, grouped as chest, back, shoulders, arms, core, legs, glutes, full body, cardio and other. The monthly view of the cycle performance chart shows every month the period touches.
- `training-balance`: "Training balance" card (`TrainingBalanceCard`), above "Recent training load" and independent of the date range filter. A score out of 100 over the last 4 weeks the person lifted in (empty weeks are skipped, nothing older than 16 weeks): muscle spread (50), enough sets a week per muscle group (25; about 4 for a beginner, 6 for intermediate and 8 for advanced, from the lifting experience in the profile, 4 when never set) and repeated lifts holding up (25, "Not known yet" with fewer than 2 comparable lifts, and the other two are scaled; a lift may dip 10% instead of 5% when a scored week falls in a weight loss goal, and the breakdown then says so), plus up to 10 for runs and walks. It names what is well covered and at most one thing to try. "See breakdown" (`training-balance-details-button`) opens `TrainingBalanceDetailModal` with the parts, sets a week per muscle, runs and walks, "Muscles to count" chips (at least 3 stay on), how it is worked out and `<HealthDisclaimer />`. Other states: "Your score is taking shape" (under 3 sessions or 2 trained weeks), a runs-and-walks summary with no score (not enough lifting and more runs and walks than lifting sessions), "You're easing back in" during a comeback, and no card after 28 days with nothing logged. Weekly Review lighter weeks and comeback weeks are left out. Hidden when `show_training_balance` is off, when `tracking_focus` excludes workouts, or under the `workout` app lock. Numbers are in `data/rules/training.json` (`trainingBalance`); see `docs/RESEARCH.md`.
- `muscle-load`: "Recent training load" card (`MuscleLoadCard`) and "Weekly sets per muscle" (`WeeklyMuscleSetsCard`). These count training, they do not say whether a muscle is recovered. A custom exercise's main muscle comes from its muscle group (a broad group such as legs counts half a set for each region).
- `strength-levels`: "Strength levels" card (`StrengthLevelsCard`) for the main lifts, using bodyweight and sex-adjusted tiers.
- `correlations`: "Correlations & insights" section with "Volume/calories", "Protein/BodyComp", "Macros/muscle", "Recovery/load" and, when the person tracks them, the mood charts ("Mood over time", "Mood/calories", "Mood/workout volume", "Mood/macros").
- `ai-feedback`: "Get AI feedback" under the insights covers the selected date range, capped at the last 90 days and 30 most recent workouts (7 days and 4 workouts on on-device AI). When workouts in the range are left out by that cap, the coach is told so, so it does not read them as missed. "What the coach saw" lists only the days the coach was given, so with capped workouts they start at the oldest one listed. If the workouts, food log or body metrics cannot be read, the review fails with an error instead of reviewing an empty period. Locked app-lock areas (workouts, food) are left out. The reply is written into the AI coach chat.
- `habit-adherence`: "Water reminder" and "Supplement intake" yes/no history, shown only when the person logs those.
- `chart-summaries`: every chart gives screen readers one summary of its lowest, highest and latest values (`components/charts/ChartFigure.tsx`, text from `common.a11y.chartSummary`).

## User navigation

- Account menu (the user menu sheet from the navigation bar) → "Progress". The same destination can be pinned to the bottom bar in Settings → Appearance and home → Navigation bar.
- Route: `/app/progress`. No deep link beyond the route.
- Header menu button, accessibility label "Quick actions", opens a menu with "Manage metrics", "Manage nutrition", "List measurements" and the health sync row ("Sync Health Connect" or "Sync Apple Health", shown as "Syncing..." while it runs).
- Date range row above the content: the preset chips and "Custom", "Start date", "End date", "Apply".
- Back leaves to Home (tab back behavior).

- The calories-burned card on Progress opens `CircadianScienceModal`, which explains the circadian burn model, shows a live counter and links its sources. Settings → Appearance and home → Progress and charts → Tooltip on left (`chart_tooltip_position`) moves chart tooltips to the top-left. "Show diet balance", "Show training balance" and "Show weight prediction" are in the same section.

## User journeys

1. Open Progress from the account menu. A spinner shows while data loads. Then the summary insights appear, then the charts, in three steps: the body metrics first, then nutrition, workout and muscle load, then the correlation charts.
2. Change the range. Tap "90d" (or another preset). The spinner returns briefly and every card redraws for that range.
3. Custom range. Choose "Custom", set "Start date" and "End date", tap "Apply". Cards show that range. A range with no data shows "No data available" in the chart, and a notice above the cards says which kinds of entry are missing and offers "Show all time" (it picks ALL).
4. Weekly averages. Turn on "Weekly averages" in the range row. Points become weekly means.
5. Empty person. With no weigh-ins, the weight card says "Add another weigh-in to start your trend" and the other cards show their empty copy.
6. Quick action. Header menu → "Manage metrics" opens the body metrics editor; "Manage nutrition" opens the food log.
7. Sync. Header menu → "Sync Health Connect" (or Apple Health) imports data; the row shows "Syncing..." until it finishes, then the cards refresh.
8. Lock. With the progress scope locked, the screen shows the lock cover until the person unlocks.

## Programmatic interaction

- Route: `/app/progress`. On web the exported page is `dist/app/progress.html`; seed demo data first.
- The `testID`s on this screen are `diet-balance-details-button` and `training-balance-details-button`, the "See breakdown" buttons of the two balance cards; locate other controls by visible text: "Quick actions", "Weekly averages", "Custom", "Apply", "Manage metrics", "Strength levels", "Weight trend", "Diet Balance".
- Required state: some weigh-ins, food logs and finished workouts for the charts to show values. An empty database shows the empty copy.
- Existing automation: `tests/layoutAudit/routes.ts` lists the route for the layout audit. No test drives the chart reveal.

## Verification

- Open the screen with demo data: "Weight trend", "Workout volume", "Recent training load" and "Strength levels" appear in that order as the reveal finishes.
- Change a preset: the chart x-axis changes and the summary figures match the chosen range.
- Pick "7d" in a person's database whose last entries are older: the notice appears with one line per empty kind; "Show all time" selects ALL and the notice disappears. ALL reaches back ten years, not unlimited.
- Add a weigh-in on the body metrics editor, return: the weight trend end point moves. No write happens on the progress screen itself.
- Locked scope: enabling the progress lock and reopening the screen hides every card behind the cover.
- Health sync (device only): the menu row changes to "Syncing..." and then the affected cards show new imports.
- Covered by tests: range and weight-history maths (`utils/__tests__/progress.test.ts`, `progressWeightHistory.test.ts`), muscle load (`muscleLoad.test.ts`, `MuscleLoadRepository.integration.test.ts`), strength tiers (`strengthLevel.test.ts`), Diet Balance scoring, reference menus, repository aggregation and card DOM states (`scoreDietQuality.test.ts`, `referenceMenus.test.ts`, `DietQualityService.integration.test.ts`, `DietBalanceCard.dom.test.tsx`), chart copy and weight model (`components/progress/__tests__/`). Not covered: the three-step reveal, the menu, and the lock cover on this screen.

## Implementation references

- Training balance: `components/progress/TrainingBalance*.tsx` on the pieces shared with Diet Balance in `components/progress/balance/`, `hooks/useTrainingBalance.ts`, `database/services/TrainingBalanceService.ts`, `utils/trainingBalance/`.
- Screen: `app/app/(tabs)/progress.tsx` (orchestrates the phases, the menu and the lock gate).
- Cards and charts: `components/progress/` (`WeightTrendChart`, `NutritionCharts`, `DietBalanceCard`, `DietBalanceDetailModal`, `DietBalancePlated`, `WorkoutCharts`, `MuscleLoadCard`, `WeeklyMuscleSetsCard`, `StrengthLevelsCard`, mood and correlation charts), `components/charts/`.
- Data: `hooks/useProgressData.ts` (range presets, aggregation), `database/services/ProgressService.ts` (insights), `hooks/useMuscleLoad.ts` with `database/repositories/MuscleLoadRepository.ts` and `utils/muscleLoad.ts`, `hooks/useDietQuality.ts` with `database/services/DietQualityService.ts` (`loadComparison` keeps the last result, encrypted and outside backups, until the day or the plaintext columns it was made from change, `database/services/dietQualityCache.ts`) and `utils/dietQuality/` (`scoreDietQuality.ts`, `sanitizeEntry.ts`, `targets.ts`), `utils/strengthLevel.ts`.
- Per-exercise history used by strength levels: `database/workoutSetHistory.ts` (shared, not claimed).

## Gotchas

- Intended: in intuitive eating mode, or with the nutrition lock on, Progress leaves out the average intake card, the Diet Balance card, and every chart that plots food calories or macros (nutrition, volume and calories, body composition and protein, macros and muscle, mood and calories, mood and macros). Diet Balance is also hidden when `show_diet_balance` is off or `tracking_focus` excludes nutrition, which skips its database reads and decrypts. Burned energy, body metrics and target weights stay.
- Intended: Diet Balance always covers the last 7 completed local days (excluding today), regardless of the Progress date range filter or Weekly averages toggle.
- Intended: a day with no value in the cycle performance or weight series is a gap, not zero. The chart keeps the null (`components/progress/MenstrualPerformanceChart.tsx`, `database/services/ProgressService.ts`), and the screen reader summary leaves gaps out of the lowest and highest values.
- Intended: the page reveals in three steps on purpose (`chartPhase` 1, 2, 3, with a short timer between the last two) so the first cards paint quickly.
- Intended: the spider chart (`components/charts/SpiderChart.tsx`) is used on the workout details, not on this screen. The activity heatmap lives on Home ([home](home.md)).
- Intended: muscle load and weekly sets count training; the copy never says a muscle is recovered or ready.
- Intended: the Training balance lifting score changes when someone logs lifting, not because days passed (apart from the 16-week limit), and it has no trend line, streak, notification or red.
- Observed: personal records are not a card on this screen. Records appear in the weekly review ("Personal records", see [weekly-review](weekly-review.md)). I did not confirm a PR list on Progress.
- Observed: the locale keys `progress.getAiInsights` and `progress.getAiInsightsDescription` in `progress.json` are referenced nowhere in `app/`, `components/`, `hooks/`, `utils/` or `services/`, and no menu item renders them (unused copy).

## Verification status

- Source: read the screen, its phase logic, the lock gate, the chart and card components (including `DietBalanceCard` and `DietBalanceDetailModal`), and the data hooks and Diet Balance scoring/repository code.
- Tests: pure maths, repository integration, card DOM and copy tests exist (see Verification). No test drives the screen or the reveal.
- Runtime: not exercised.
