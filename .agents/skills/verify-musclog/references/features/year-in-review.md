---
id: year-in-review
title: Your year in Musclog
summary: A swipeable yearly story of training, food and weight, with an optional share image, offered in December and January.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [year review, yearly recap, wrapped, year in review, share]
routes:
  - /app/year-in-review
sources:
  - app/app/year-in-review.tsx
  - components/home/YearInReviewCard.tsx
  - components/yearInReview/
  - utils/yearInReview/
  - hooks/useYearInReview.ts
  - hooks/useStoryPager.ts
  - database/repositories/YearInReviewRepository.ts
  - services/YearReviewNotificationService.ts
  - constants/yearInReviewRoute.ts
tests:
  - utils/yearInReview/__tests__/
  - components/yearInReview/__tests__/yearStory.test.ts
  - components/home/__tests__/yearInReviewCard.test.ts
testIds:
  - year-in-review-card
  - year-in-review-open
  - year-share-card
settings: [year_review_dismissed_year]
tables: [workout_logs, nutrition_logs, user_metrics]
related: [home, progress-analytics, weekly-review, app-lock, notifications, whats-new, sharing-and-transfer]
runtime: []
---

# Your year in Musclog

## Overview

A once-a-year recap of what the person logged: workouts, training days, volume, records, food, protein and weight, shown as a short set of full-screen posters with Loggy as the mascot. A person uses it to look back at the year and, optionally, to share one image. It only reads what is already in the local database; it compares nothing with other people.

## Availability

- Platforms: Android, iOS and web. The screen and share sheet have no platform branch. The notification is skipped on web (`Platform.OS === 'web'` in `services/YearReviewNotificationService.ts`).
- Season: the Home offer and the Settings row use `yearReviewSeason`. The season is active in December (the current year) and January (the previous year); any other month offers nothing from Home. The screen itself opens for any `?year=` value from 1970 to 2100.
- Content: the story needs at least one completed workout or logged food or weigh-in in that year. Otherwise the screen shows an empty message.
- Area locks: the screen is wrapped in the `workout` and `nutrition` lock areas. Body weight cards are left out while the `progress` scope is locked.
- Home offer: needs a completed workout in that year and no dismissal for that year (`year_review_dismissed_year`).

## Sub-features

- `story`: swipeable posters, in order: intro, workouts, training days heatmap, longest run, total lifted, most trained, personal records, busiest month, usual training time, food logged, longest logging run, most logged meal, protein added up, where the grams went, body weight, outro. Each card appears only when the year has the data for it.
- `share-image`: the share sheet renders one image of the year. Its two toggles, "Include weight change" and "Include nutrition", are off unless turned on.
- `home-offer`: a card on Home offering the year, with Open and Dismiss.
- `reminder`: one notification on the evening of a day in November or December, planned once a year.

## User navigation

- Home: the "Your {{year}} in Musclog" card appears while the season is active, when the year has a completed workout and it was not dismissed. Its button is "Open your year"; "Dismiss" hides it for that year.
- Settings: the row "Your year in Musclog" (subtitle "A look back at your training and tracking") opens the screen for the current season year.
- The reminder tap opens the route with a `year` query value; the What's new action opens the route without one.
- Route: `/app/year-in-review`, with optional `?year=YYYY`. The header subtitle is the year.
- Leave with the header back, the "Done" button on the last card, or the browser back button on web.

## User journeys

1. Open from Home in December. Home shows the card with the year in its title. Tap "Open your year". The first poster shows the intro text "Here is what your training and tracking looked like." and a progress bar of step marks.
2. Move through the story. Tap the right part of the poster or "Next" to advance; tap the left part or the back chevron to go back. The back chevron is hidden on the first card.
3. Finish. On the last card "Done" leaves the screen and "Share" opens the share sheet.
4. Share. Tap the share icon in the header or "Share image", then turn on any toggles, then "Share image". The image is produced by the share card (`YearShareCard.tsx`); the hand-off to the share sheet was not traced. Weight and food figures appear only if their toggle is on.
5. Empty year. Open a year with no logged activity: the message "Nothing is logged for this year yet..." shows. "See {{year}} so far" is offered when the year is not the current one.
6. Load failure. The message "Your year couldn't be loaded." with "Try again" appears.
7. Dismiss. Tap "Dismiss" on the Home card: it disappears and does not return for that year.

## Programmatic interaction

- Route: `/app/year-in-review` (web: `dist/app/year-in-review.html`). Seed demo data first (see the verification skill's test data notes).
- Home card testIDs: `year-in-review-card` (container) and `year-in-review-open` (button). The share card has `year-share-card`.
- The story screen and share sheet have no other testIDs. Use visible text from `lang/locales/en-us/yearInReview.json`: "Your year in Musclog", "Open your year", "Next", "Done", "Share", "Share image", "Include weight change", "Include nutrition".
- Date dependence: the Home card depends on the device clock (December or January). For a test, set the clock in the browser to a December date before loading.

## Verification

- The story has one progress mark per card; the counter reads "1 of N" as the accessibility label.
- With weight and nutrition toggles off, the share image shows no weight change and no food figures.
- After dismissing the Home card, `settings` key `year_review_dismissed_year` holds the year, and the card stays hidden on reload.
- Opening a year with data from the past does not change any table; the screen only reads `workout_logs`, `nutrition_logs` and `user_metrics`.
- Unit tests cover the season rule, the card list, the notification plan, the share fields and the poster layout.

## Implementation references

- Screen: `app/app/year-in-review.tsx`. Home card: `components/home/YearInReviewCard.tsx`, mounted in `app/app/(tabs)/index.tsx`.
- Engine and cards: `utils/yearInReview/` (`engine.ts`, `storyCards.ts`, `season.ts`, `yearCharts.ts`, `shareFields.ts`, `yearReviewNotification.ts`).
- Posters: `components/yearInReview/` (`YearStoryCardView.tsx`, `trainingPosters.tsx`, `foodPosters.tsx`, `posterKit.tsx`, `YearShareSheet.tsx`, `YearShareCard.tsx`).
- Data: `database/repositories/YearInReviewRepository.ts`, `hooks/useYearInReview.ts`, `hooks/useStoryPager.ts`.
- Notification: `services/YearReviewNotificationService.ts`, route constant `constants/yearInReviewRoute.ts`.

## Gotchas

- Intended: in intuitive eating mode the year has no macro totals, so there are no protein or macro posters and no protein line on the last poster or the share image. Meal and day counts stay.
- Intended: the story never compares the person with other people or an average.
- Intended: food posters show grams, never a calorie total.
- Intended: the weight change needs `progress` unlocked; without it the card is left out.
- Intended: the reminder is planned once per year and only for a year with a completed workout; it is skipped on web.
- Intended: the Home offer derives its season from `useLocalToday`, so it appears or disappears on a local-day rollover while Home remains open.
- Observed: `YearReviewNotificationService` cancels and re-plans the reminder when it is scheduled; when it runs and how the season end is handled was not traced further.

## Verification status

- Source: inspected screen, card engine, posters, share sheet, Home card, repository, notification service.
- Tests: pure engine, card, season, notification and poster tests exist; no automated test drives the screen.
- Runtime: not exercised.
