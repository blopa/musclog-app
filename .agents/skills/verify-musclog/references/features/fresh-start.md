---
id: fresh-start
title: Fresh start (New Year)
summary: A seasonal Home card, from 26 December to the first Monday of January, for picking a weekly workout and food-logging rhythm you can keep.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [new year, fresh start, resolution, weekly plan, habit, workouts per week, food days, reminder]
gates: [26 December to the first Monday of January (3rd or later), joined people 14 more days, tracking focus, workout and nutrition locks]
routes:
  - /app
sources:
  - utils/freshStart/**
  - components/freshStart/**
  - hooks/useFreshStart.ts
  - hooks/useRestartSlot.ts
  - hooks/useObservedSetting.ts
  - utils/restartOffer.ts
  - utils/dayCounts.ts
  - services/freshStart.ts
  - services/freshStartData.ts
  - services/FreshStartNotificationService.ts
  - components/home/HomeBody.tsx
  - data/rules/progression.json
tests:
  - utils/freshStart/__tests__/season.test.ts
  - utils/freshStart/__tests__/habits.test.ts
  - utils/freshStart/__tests__/progress.test.ts
  - utils/freshStart/__tests__/view.test.ts
  - utils/freshStart/__tests__/reminders.test.ts
  - utils/freshStart/__tests__/state.test.ts
  - hooks/__tests__/useFreshStart.test.ts
  - services/__tests__/freshStart.test.ts
  - services/__tests__/freshStartData.test.ts
  - services/__tests__/FreshStartNotificationService.test.ts
  - components/freshStart/__tests__/StruckText.dom.test.tsx
  - components/freshStart/__tests__/FreshStartCard.dom.test.tsx
  - components/freshStart/__tests__/FreshStartSheet.dom.test.tsx
  - components/freshStart/__tests__/freshStartCopy.test.ts
  - components/charts/__tests__/ActivityHeatmapStrip.dom.test.tsx
testIds:
  [
    fresh-start-card,
    fresh-start-open,
    fresh-start-dismiss,
    fresh-start-card-joined,
    fresh-start-edit,
  ]
settings: [fresh_start_state, tracking_focus]
related: [home, comeback-mode, goals, notifications, tracking-focus, year-in-review]
runtime: []
---

# Fresh start (New Year)

## Overview

Around the new year Home offers a card, "New year, ~~new~~ better me" (the struck parts are drawn struck through). It asks for two numbers only: workouts per week and days per week with food logged, never weight or calories. A person who joins sees this week's lines, an activity strip since joining and gentle lines about rest days and a missed day. The aim is a rhythm that survives, not a big plan.

## Availability

- Platforms: Android, iOS and web for the card and sheet. Reminders are native only and the switch is hidden on web.
- Window (`utils/freshStart/season.ts`, numbers in `data/rules/progression.json` → `freshStart`): from 26 December until the first Monday of January that falls on the 3rd or later (if the first Monday is the 1st or 2nd, the following Monday; 2027: 4 January, 2029: 8 January, 2034: 9 January). After that Monday only people who joined keep the card, for 14 more days (`joinedLastDay`). Everyone else stops seeing it.
- Tracks follow the tracking focus (workouts, food, both); food is not offered under intuitive eating; a locked area (workout or nutrition lock) hides its track; the whole card waits while lock settings are pending.
- A track the person already does is never offered (see Gotchas).
- Comeback: Home shows one restart card, chosen by `pickRestartSlot` (`utils/restartOffer.ts`, read through `useRestartSlot`). An active, progressing Comeback plan (`isComebackRunning`) keeps the Comeback card and hides Fresh start; otherwise a visible Fresh start card replaces the Comeback card, and a stalled plan (`isComebackStalled`) counts as not running. `freshStartView` knows nothing about Comeback.
- No AI provider or subscription is needed.

## Sub-features

- `offer`: the card "New year, ~~new~~ better me" with "Plan my weeks" and "Hide this for the season".
- `sheet`: "Go ~~big or go home~~ with what you can do". A stepper for workouts per week (1 to 7), optional usual weekdays, a reminder time and "Remind me", and a stepper for food days per week (1 to 7). With two tracks each can be switched off but one is required. Closing with typed changes asks first. Loggy appears once in the feature, the `writing` pose in this sheet's header.
- `joined`: one compact card (`fresh-start-card-joined`) in the style of the Home activity heatmap's compact form. Its heading is the single contextual message, one at a time, in this priority: last day ("~~All or nothing~~ Something, every week", `fresh-start-last-day`), else "~~Never miss a day~~ Missed one? The week isn't over" when a track is behind (`fresh-start-behind`, only while the week is still reachable and the person is under the pace), else "~~No days off~~ Rest days are part of it" (`fresh-start-rest`). Below the heading there is one lane per committed track: an icon, a day strip since joining, and a count such as `1/3` at the lane end (accessibility label: the full sentence, for example "Workouts 1 of 3 this week"). An icon-only pencil button (`fresh-start-edit`, label "Edit plan") sits beside the lanes. On the last day a totals line (`fresh-start-totals`) appears under the lanes with factual totals. "Edit plan" reopens the sheet and keeps the original join date.
- `reminders`: optional "Remind me" notifications on chosen weekdays (see [notifications](notifications.md)).

## User navigation

- Home only: `FreshStartCard` sits in `HomeBody` below the summary block (the summary card and the steps strip) and above `HomePrompts` and the actions row. `ComebackCard`, `YearInReviewCard` and today's workout stay in the top block.
- "Plan my weeks" opens the sheet; "Hide this for the season" dismisses the card for that season; the pencil "Edit plan" button (`fresh-start-edit`) reopens the sheet.
- A Fresh start reminder opens Home (`/app`).

## User journeys

1. Offer. Inside the window with a track not yet established, Home shows `fresh-start-card`. Tap "Plan my weeks" (`fresh-start-open`).
2. Plan. Set workouts per week (the suggested number is prefilled), optionally the usual weekdays, and food days per week. Tap "Start". The card becomes `fresh-start-card-joined`.
3. Goal. With a training track the sheet says it replaces the current goal of N workouts a week; saving writes the weekly consistency goal.
4. Reminder. Turn on "Remind me", pick weekdays and a time. The first switch-on asks for notification permission; if it is refused the sheet says so and no reminder is made.
5. Edit. Tap the pencil "Edit plan" button (`fresh-start-edit`), change numbers, tap "Save plan". The join date is kept.
6. Dismiss. Tap "Hide this for the season" (`fresh-start-dismiss`); the card stays hidden until next season.
7. Outside the window. Nothing shows.

## Programmatic interaction

- Route: `/app`. Seed demo data with `/app/onboarding/landing?demoModeEnabled=true`. Fix the date with `page.clock.setFixedTime` before `goto`: inside the window use 2026-12-27; outside use 2026-12-20 or 2027-01-19 (after the joined days).
- The demo data trains regularly, so expect only the food track to be offered, or nothing when food is established too.
- Test ids: `fresh-start-card`, `fresh-start-open`, `fresh-start-dismiss`, `fresh-start-card-joined`, `fresh-start-edit`.
- Visible names come from `lang/locales/en-us/freshStart.json`: "Plan my weeks", "Hide this for the season", "Start", "Save plan", "Remind me". The joined card's edit control is icon-only; find it by test id `fresh-start-edit` or its accessibility label "Edit plan".
- No end-to-end test exists.

## Verification

- After joining, the setting `fresh_start_state` holds the season year, the committed tracks, the join date and the reminder choice; another year's state reads as empty and malformed input resets the whole state.
- A training join writes an `exercise_goals` row with `goal_type` `consistency` and the chosen `target_sessions_per_week`, and sets `effective_until` on the earlier active one. The food target exists only in `fresh_start_state`.
- Reminders: up to the next 7 days of `fresh-start-<yyyy-MM-dd>` notifications at the chosen time on the chosen weekdays, inside the join day to `joinedLastDay`.
- Covered by tests: the window (`season.test.ts`), the guardrail and suggestion (`habits.test.ts`), progress (`progress.test.ts`), the view (`view.test.ts`), the Home slot (`restartOffer.test.ts`, `useRestartSlot.test.ts`), reminder planning (`reminders.test.ts`), state parsing (`state.test.ts`), the hook, the service and the notification service, the card and sheet in jsdom (`components/freshStart/__tests__/`, with the theme controls mocked) and the copy tables (`freshStartCopy.test.ts`: every struck line parses and every locale has the keys). Not covered: the real rendered layout, and a device notification.

## Implementation references

- Pure logic: `utils/freshStart/` (`season.ts`, `habits.ts`, `progress.ts`, `view.ts`, `reminders.ts`, `state.ts`, `struckText.ts`, `types.ts`).
- UI: `components/freshStart/` (`FreshStartCard.tsx`, `FreshStartSheet.tsx`, `StruckText.tsx`), wired in `components/home/HomeBody.tsx`.
- Hooks and services: `hooks/useFreshStart.ts`, `hooks/useRestartSlot.ts`, `services/freshStart.ts`, `services/freshStartData.ts`, `services/FreshStartNotificationService.ts`, `SettingsService.update(SETTINGS.freshStartState, …)`.
- Rules: `data/rules/progression.json` → `freshStart`, schema in `utils/rules/progression.ts`. Copy: `lang/locales/*/freshStart.json`.

## Gotchas

- Intended: the joined card shows exactly one message line at a time, in the order last day, then behind, then rest.
- Intended: the lookback is fixed, the 56 days ending 23 December of the season year (8 seven-day blocks), so holidays never count and the verdict is the same whenever it is evaluated; nothing is stored. Training is established at 6 of 8 weeks with a workout; food at 6 of 8 weeks with food logged (or a fast flagged) on at least 5 days. The suggestion is the highest weekly count reached in at least 2 of the 8 weeks, clamped to training 2 to 5 and food 3 to 7.
- Intended: joining a training track supersedes the current weekly consistency goal and the old one is not restored afterwards; the sheet says so.
- Intended: the food target is not a goal row; it lives only in `fresh_start_state`.
- Intended: Fresh start never writes `comeback_state`; which restart card Home shows is decided in `pickRestartSlot` only.
- Intended: reminders ignore the accountability style and the Comeback back-off, because the person asked for them; quiet hours and a pause still apply, and today is skipped once the person has trained.
- Intended: `fresh_start_state` is deliberately not in `SettingsState`.

## Verification status

- Source: read `utils/freshStart/`, the hooks, services, `lang/locales/en-us/freshStart.json` and the `freshStart` rules block.
- Tests: the unit, service and jsdom component tests listed above; no browser or end-to-end test.
- Runtime: not exercised
