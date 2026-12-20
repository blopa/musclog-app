---
id: comeback-mode
title: Comeback mode
summary: A gentle four-week restart after a break from training or food logging, with eased loads, a short plan and check-ins, started only when the person accepts.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [comeback, restart, break, back after a break, return to training, ease back in, lapse]
gates: [comeback offer after a gap of 14 days on a track the person has used before]
routes:
  - /app/comeback
sources:
  - app/app/comeback.tsx
  - components/comeback/
  - utils/comeback/
  - constants/comebackRoute.ts
  - database/services/ComebackService.ts
  - database/services/ComebackNutritionService.ts
  - database/services/ComebackProgressService.ts
  - hooks/useComebackState.ts
  - hooks/useComebackOffer.ts
  - services/ComebackNotificationService.ts
  - services/comebackSetup.ts
tests:
  - utils/comeback/__tests__/comebackProgram.test.ts
  - utils/comeback/__tests__/comebackState.test.ts
  - utils/comeback/__tests__/comebackTransitions.test.ts
  - utils/comeback/__tests__/comebackNotifications.test.ts
  - utils/comeback/__tests__/comebackNutrition.test.ts
  - utils/comeback/__tests__/comebackSchedule.test.ts
  - utils/comeback/__tests__/comebackSetupSteps.test.ts
  - utils/comeback/__tests__/lapse.test.ts
  - hooks/__tests__/useComebackOffer.test.ts
  - database/services/__tests__/ComebackService.test.ts
  - database/services/__tests__/ComebackNutritionService.test.ts
  - database/services/__tests__/ComebackProgressService.test.ts
  - services/__tests__/comebackSetup.test.ts
testIds: [comeback-card-offer, comeback-offer-start, comeback-offer-dismiss, comeback-card-active, comeback-minimum, comeback-tailor, comeback-card-stalled, comeback-summary-line, comeback-tips, comeback-screen-start, comeback-checkpoint-link, comeback-edit, comeback-deficit-offer, comeback-deficit-accept, comeback-deficit-decline]
settings: [comeback_state, tracking_focus]
related: [tracking-focus, weekly-review, progress-analytics, nutrition-goals, workout-session, notifications, food-diary, settings]
runtime: []
---

# Comeback mode

## Overview

Someone who has stopped training or logging food for a while is offered a gentle restart. A comeback is a four-week ramp: lighter loads than before the break, fewer working sets and more reps in reserve in week one, and then progression that continues from the eased loads. It also covers food: maintenance calories for the first two weeks, with a smaller deficit offered (never applied on its own) after that. Nothing changes until the person accepts.

## Availability

- Platforms: Android, iOS and web. The screens and cards have no platform siblings. Local reminders go through `services/ComebackNotificationService.ts`; I did not confirm their web behaviour.
- The offer appears only after a gap of at least 14 days (`offerMinGapDays`) on a half the person has used before and tracks under `tracking_focus`. `detectLapse(activity, focus)` ignores the untracked half, `useComebackOffer` passes `trackingFocus`, and `ComebackSetupModal` starts from `trackingFocus` (when no `initialTrack` or `suggestedTrack` is set) while still offering all three tracks. A half never used is not a lapse.
- Intended: a running comeback is judged "stalled" from its own track's activity (`isComebackStalled` in `utils/comeback/lapse.ts`), not from the Home focus; the offer to start a comeback still follows the focus.
- Intended: `services/notificationRefresh.ts` reads the back-off context with the focus (`loadComebackContext(focus)`): workout and food activity count only for the tracked activities, weigh-ins always.
- A dismissed offer re-appears after new activity, or on its own once 30 days have passed since the dismissal (`COMEBACK_OFFER_REMIND_AFTER_DAYS`).
- Setting: `comeback_state` (one JSON row; `SETTINGS.comebackState`). It is deliberately not in `SettingsState`.
- The comeback screen is behind the app lock for `workout` and `nutrition` (`COMEBACK_LOCK_AREAS` in `app/app/comeback.tsx`).
- No AI provider or subscription is needed.

## Sub-features

- `offer`: Home card asking "Welcome back" with "Restart gently" and "Not now" (`ComebackCard`).
- `setup`: "Start a comeback plan" sheet (`ComebackSetupModal`) in three modes: start, tailor (three quick questions, "Tailor it (3 quick questions)") and edit ("Edit my answers"). The last step's button is "Start my comeback". A typed weight outside 30–300 kg shows the range under the field and blocks "Next".
- `tips`: a "comeback-tips" card on the comeback screen with suggestions that follow the setup answers (`ComebackTips`).
- `reflections`: at weeks 8 and 12 a reflection is shown on the comeback screen only, separate from the Weekly Review check-ins.
- `limits`: low energy caps week 1 at one working set; a "Too hard" hold shifts the ramp by at most 8 weeks.
- `track`: both, workouts or nutrition (the tracking focus choices, in that order); tracking depth "Just log meals for now" or "Show protein only".
- `active`: "Comeback, week {{week}} of {{total}}", "{{done}} of {{target}} workouts this week", and "I did my minimum today" (a 10-minute walk or one proper meal counts).
- `checkin`: a check-in at weeks 2 and 4, answered in the Weekly Review with "Too easy", "About right" or "Too hard". Week 2 and 4 check-ins are the only ones surfaced to the person.
- `deficit-offer`: after week 2, a small calorie deficit is offered with accept and decline buttons; it is never applied without a tap.
- `stalled`: "Pick up where you left off" with "Pick up where I left off" or "Restart week 1" when no activity has happened for a while.
- `graduated`: "Comeback complete". "Progression now continues from the loads you have been using."
- `summary-line`: one line on the workout summary screen while a comeback runs.

## User navigation

- Home: `ComebackCard` shows the offer, the active state or the stalled state. It renders nothing otherwise.
- Settings → "Start a comeback plan" (row subtitle "Ease back into training and eating, one step at a time") opens `/app/comeback`.
- Weekly Review: week 2 and 4 check-ins appear in the training half, or on their own when a Nutrition focus hides that half or the person has not finished a workout yet (see [weekly-review](weekly-review.md)).
- Workout summary: `ComebackSummaryLine` after a finished workout during a ramp.
- Route constant: `COMEBACK_ROUTE` = `/app/comeback`. Screen title "Comeback".
- Back leaves to the previous screen; on web use the browser back button.

## User journeys

1. Offer. Leave the app for two weeks without training. Open Home: the card reads "Welcome back" with "It has been N days since your last workout. Want to ease back in?". Tap "Restart gently".
2. Setup. The sheet asks how to start ("How do you want to start?" with "Ease into my own plan"), the break length ("Less than a month", "1 to 3 months", "3 to 6 months", "More than 6 months"), then the rest. Tap "Start my comeback". The plan is saved and the card switches to "Comeback, week 1 of 4".
3. Dismiss. Tap "Not now" on the offer. It stays away until you train or log food again, or for 30 days.
4. Minimum day. On an active comeback, tap "I did my minimum today". The card reads "Minimum done today" for the rest of the day.
5. Check-in. At week 2 a row "Week 2 check-in" appears on the comeback screen (`comeback-checkpoint-link`) ("Answer it in your Weekly Review"). In the Weekly Review pick "Too easy", "About right" or "Too hard". "Too hard" holds the ramp back by a week.
6. Deficit offer. After week 2, if offered, accept or decline the small deficit (`comeback-deficit-accept` / `comeback-deficit-decline`).
7. Edit. On the comeback screen tap "Edit my answers" to reopen the setup in edit mode.
8. End. On the comeback screen tap "End comeback", then confirm "End comeback" ("Keep going" cancels). The history stays and workouts return to normal progression.
9. Graduation. After week 4 the screen shows "Comeback complete".
10. Stalled. After a long gap with a comeback already started, the card offers "Pick up where I left off" (continue) or "Restart week 1".
11. Welcome-back nudge. One local reminder can arrive 14 days after the last activity, at 18:00, which opens Home where the card makes the offer. It is skipped for flexible accountability, while paused, and in quiet hours.

## Programmatic interaction

- Route: `/app/comeback`. On web the exported page is `dist/app/comeback.html`. Seed demo data first, then set the gap by data or use the fixed clock (`page.clock.setFixedTime`) before navigation.
- Literal test ids in source: `comeback-card-offer`, `comeback-offer-start`, `comeback-offer-dismiss`, `comeback-card-active`, `comeback-minimum`, `comeback-tailor`, `comeback-card-stalled`, `comeback-summary-line`, `comeback-tips`, `comeback-screen-start`, `comeback-checkpoint-link`, `comeback-edit`, `comeback-deficit-offer`, `comeback-deficit-accept`, `comeback-deficit-decline`. Reflection and feel buttons use template ids (`comeback-reflection-<week>`, `comeback-feel-<week>-<feel>`); those are not literal values.
- Visible names: "Restart gently", "Not now", "Start my comeback", "I did my minimum today", "Tailor it (3 quick questions)", "Finish comeback", "End comeback", "Keep going".
- Existing automation: `tests/layoutAudit/flows/` has a comeback flow that drives the offer, stall and graduation under a fixed clock (the layout audit's `comeback-flow` step list, see `docs/DESIGN.md`). No other end-to-end test.

## Verification

- With a 14-day gap on a used track, Home shows `comeback-card-offer`. After "Restart gently", the `comeback_state` setting holds status `active` and the card reads "Comeback, week 1 of 4".
- Week 1 workouts start with fewer working sets (at most 2) and loads at a base factor of the pre-break load that depends on break length (90% under a month, 80% for 1 to 3 months, 70% for 3 to 6 months, 60% over 6 months, never above 95%); reps in reserve around 4.
- "I did my minimum today" stores a minimum day; the card changes to "Minimum done today".
- "End comeback" sets the status to `ended`; the next started workout uses normal progression.
- The Home card and the Settings row both lead to the same plan; no duplicate state is written. Asking for a short plan again does not restore an archived plan; it creates a fresh one.
- Covered by tests: program ramp and loads (`comebackProgram.test.ts`), state parsing (`comebackState.test.ts`), transitions (`comebackTransitions.test.ts`), notification rules (`comebackNotifications.test.ts`), the nutrition track (`ComebackNutritionService.test.ts`), progress counts (`ComebackProgressService.test.ts`), the service (`ComebackService.test.ts`), setup steps (`comebackSetupSteps.test.ts`), the offer hook (`useComebackOffer.test.ts`). Not covered: rendered copy and the setup sheet's interactions.

## Implementation references

- Screen: `app/app/comeback.tsx`. Cards and sheets: `components/comeback/` (`ComebackCard.tsx`, `ComebackSetupModal.tsx`, `ComebackDeficitOffer.tsx`, `ComebackReflection.tsx`, `ComebackTips.tsx`, `ComebackSummaryLine.tsx`).
- Rules and pure logic: `utils/comeback/` (`comebackProgram.ts` for the ramp, `lapse.ts` for focus-aware lapse detection, `comebackState.ts` for the state shape, `comebackTransitions.ts`, `comebackNotifications.ts`); `tracksWorkouts` / `tracksNutrition` live in `constants/trackingFocus.ts`.
- Ramp numbers: `data/rules/progression.json` under `comeback` (four weeks, target RIR per week, load step, maximum working sets per week, base load factor per break length).
- Services: `database/services/ComebackService.ts`, `ComebackNutritionService.ts`, `ComebackProgressService.ts`; notifications `services/ComebackNotificationService.ts`; setup `services/comebackSetup.ts`; state and offer hooks `hooks/useComebackState.ts`, `hooks/useComebackOffer.ts`.
- Precedence with the weekly review: `utils/trainingWeekOverride.ts`, where an active ramp beats a repeat or lighter decision.

## Gotchas

- Intended: an active ramp beats a Weekly Review repeat or lighter week. The review cannot override the comeback during its four weeks.
- Intended: the pre-break baseline is fixed when the comeback first starts (`baseBefore`), so a restart does not compound the easing.
- Intended: the ramp is a product choice (the numbers in `data/rules/progression.json`), not a research result. The copy says loads are a starting point.
- Intended: the comeback applies even under manual workout autonomy, because the person opted in. Its record shows "Use plan" to restore the plan.
- Observed: the deficit is never applied on its own; the screen shows it only after week 2.
- Observed: a long-break note asks the person to check with a doctor first if they have chest pain, fainting or a known heart condition. I did not check the trigger logic beyond the copy.
- Intended: `useComebackOffer` refreshes its activity gap when the local day changes, so an open Home card does not keep yesterday's day count.
- Bug: none confirmed.

## Verification status

- Source: read the screen, the cards and sheets, the pure ramp and detection modules, the services and the setting key.
- Tests: pure and service tests exist for the ramp, state, transitions, notifications and nutrition. No test renders the cards or the setup sheet.
- Runtime: not exercised.
