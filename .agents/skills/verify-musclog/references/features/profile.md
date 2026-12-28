---
id: profile
title: Profile
summary: "The Profile tab: name and avatar, current weight, height, body fat and BMI, and the entry points to edit personal info and fitness details."
area: body
platforms: [android, ios, web]
status: shipped
keywords: [profile, avatar, name, birthday, age, units, fitness details, bmi, account]
routes:
  - /app/profile
sources:
  - app/app/(tabs)/profile.tsx
  - hooks/useNeedsSetup.ts
  - components/cards/StatCard.tsx
  - components/profile/RestGameHighscoreCard.tsx
  - components/profile/ProfileIdentityHeader.tsx
  - components/profile/FinishSetupCard.tsx
  - components/BodyMeasureInput.tsx
  - hooks/useWeightPrediction.ts
  - components/progress/WeightOutlookInfo.tsx
  - hooks/useWeightOutlook.ts
  - services/weightOutlook.ts
  - utils/weightOutlook.ts
  - components/modals/EditPersonalInfoModal.tsx
  - components/modals/EditFitnessDetailsModal.tsx
  - components/EditPersonalInfoBody.tsx
  - components/AvatarSelector.tsx
  - components/EditFitnessDetailsBody.tsx
  - components/EditPhysicalStatsBody.tsx
  - components/BirthdayNotes.tsx
  - utils/fitnessProfilePersistence.ts
  - utils/bodyLimits.ts
  - hooks/useBodyField.ts
  - database/services/UserService.ts
  - database/models/User.ts
tests:
  - components/__tests__/editPersonalInfoHandedness.dom.test.tsx
  - components/cards/__tests__/StatCard.dom.test.tsx
  - components/profile/__tests__/RestGameHighscoreCard.dom.test.tsx
  - utils/__tests__/fitnessProfilePersistence.test.ts
  - components/modals/__tests__/EditFitnessDetailsModal.dom.test.tsx
  - components/__tests__/progressAndProfileScreens.dom.test.tsx
testIds: [profile-finish-setup]
tables: [users]
settings: [show_weight_prediction]
related: [body-metrics, goals, settings, cycle-tracking, ai-providers, health-integrations, appearance]
runtime: []
---

# Profile

## Overview

The Profile tab shows who the person is in the app and their current body figures. It has the name, the goal and the avatar at the top, a compact "Current stats" grid (weight, height, body fat, BMI, and age and gender when known), an optional weight prediction card, and a Management list that opens the editors for personal info and fitness details. The Weight card also opens a new weigh-in (its "+"); the other stat cards only show the latest values.

## Availability

- Platforms: Android, iOS and web; `app/app/(tabs)/profile.tsx` has no `.web.tsx` sibling and no `Platform.OS` branch.
- Health sync is native only: the screen runs a background sync on mount and shows "Syncing with HealthKit..." while it runs (`profile.syncing.healthKit`).
- When there is a sudden-change note (see [progress-analytics](progress-analytics.md)) and the progress scope is not locked, an info button next to "Current stats" opens it in a sheet titled "Weight trend". The goal-weight forecast is not shown here.
- The weight prediction card appears only when `show_weight_prediction` is on and a prediction exists.
- The rest game highscore card is rendered on this screen (`components/profile/RestGameHighscoreCard.tsx`).
- The "Update with AI" management row is always listed; it opens the AI setup route for the profile.
- Age appears only when the stored birthday is a real answer (`asBirthday`); with no birthday the Age card is hidden.
- App lock: while the `progress` scope is locked, Weight, Height, Body fat, BMI, the History button and the weight prediction card are hidden; while `cycle` is locked, saving personal info leaves cycle tracking unchanged (see [app-lock](app-lock.md)).

## Sub-features

- `header-and-avatar`: the name (or "Loading..."), the goal line ("Goal:" with the goal label), and the avatar with an edit control (accessibility label "Edit profile").
- `current-stats`: up to six stat cards, each titled by `profile.stats.*`: Weight, Height, Body fat, BMI, Age, Gender, three to a row (two with two or four cards, or on a narrow screen at large text). A card drops its corner icon when its title needs the room.
- `log-weight`: the Weight card shows a "+" (its accessibility label ends with "Log weight") and opens the add-entry sheet on Weight, prefilled with the latest weigh-in.
- `history`: "History" button opens the body metrics history sheet ([body-metrics](body-metrics.md)).
- `weight-prediction`: card titled "Weight prediction" with the predicted weight and its unit.
- `edit-personal-info`: "Edit personal info" (name, email, birthday, gender, handedness, avatar, colour, cycle tracking question). Colour choices have localized accessibility labels and expose which choice is selected.
- `edit-fitness-details`: "Edit fitness details" (units, body stats, fitness goal, eating phase, activity level, lifting experience).
- `update-with-ai`: "Update with AI" opens AI setup. When you choose to recalculate nutrition and accept the plan, Musclog saves the goal and its check-ins and returns to Profile, even with Workouts selected. If saving fails, the plan stays available to retry.
- `app-preferences`: "App preferences" opens Settings.

## User navigation

- Bottom bar → Profile (the "Profile" destination; route `/app/profile`). The account menu also lists Profile (`userMenu.profile`).
- Header: "Profile" title; the settings icon (accessibility label "Settings") opens `/app/settings`.
- Edit icon on the avatar card (accessibility label "Edit profile") → "Edit personal info" sheet.
- Management rows: "Edit personal info" → personal sheet; "Edit fitness details" → fitness sheet; "Update with AI" → AI setup; "App preferences" → Settings.
- History button next to "Current stats" → body metrics history.
- Weight card (the "+", labelled "Log weight") → add-entry sheet. The card is shown once there is a weight.
- Leave a sheet with its close control; leave the tab with the bottom bar.

## User journeys

1. Change name and avatar. Profile → edit icon → Edit personal info → change "Full name" or tap "Choose avatar" / "Choose color" → "Save changes". The name and avatar update on the card.
2. Add or clear a birthday. In the personal sheet tap "Date of birth" (placeholder "MM/DD/YYYY") and pick a date; "Clear" or leaving it unset keeps it empty. Age appears in Current stats only when a birthday is stored. A birthday that implies an age under 16 shows the birthday notes and can still be saved.
3. Change handedness. "Handedness" offers "Right", "Left" and "Both"; "Save changes" stores it. "Left" moves the voice button of a live workout to the left side and mirrors the rest game.
4. Track the menstrual cycle. The personal sheet asks "Track menstrual cycle?" with the description "Sync your performance and nutrition with your hormonal phases." Turning it on with no cycle set up opens cycle setup; turning it off pauses tracking; turning it back on resumes it.
5. Edit body stats. Profile → Management → "Edit fitness details" → Units ("Imperial" or "Metric") → Body stats: "Current weight", "Height", "Body fat percentage" ("Not set, tap to enter", clamped to 5–60% via `utils/bodyLimits.ts`) → "Save changes". Values are stored in metric and shown in the chosen units. Profile stat cards update. Current weight and Height may be left blank to save goals/strategy without measurements; when a value is entered, a weight outside 30–300 kg or a height outside 100–250 cm shows the range under the field, and "Save changes" does not save it; after that tap the same range is also printed above the button (one line per field, "Current weight" or "Height"), so it is visible when the field is scrolled off screen.
6. Edit goals and strategy in the same sheet. "Fitness goal" (Hypertrophy, Strength, Endurance, Weight loss, General fitness), "Eating phase" (Cut, Maintain, Bulk), "Activity level" (Sedentary to Super active) and "Lifting experience" are saved with the same button.
7. Cancel. Closing either sheet without "Save changes" changes nothing.
8. Empty profile. Before the user record loads a skeleton shows; with no user (setup skipped) the name reads the username generated when setup was skipped (`guest_username`; "Guest" only if none is stored), a "Your profile is empty" card offers "Finish setup" (`profile-finish-setup`), the edit button is hidden and Management keeps only "App preferences". A stat with no measurement is left out rather than made up.

## Programmatic interaction

- The profile screen's only `testID` is `profile-finish-setup`; its editors have none. Use visible text from `lang/locales/en-us/profile.json`, `editPersonalInfo.json` and `editFitnessDetails.json`: "Profile", "Current stats", "History", "Management", "Edit personal info", "Edit fitness details", "Save changes".
- The user is one row in `users` (`full_name`, `email`, `date_of_birth`, gender and the other profile fields); read it through `UserService`, not raw SQL.
- Existing automation: `components/__tests__/editPersonalInfoHandedness.dom.test.tsx` renders the personal editor; no end-to-end flow drives the Profile tab.

## Verification

- After saving personal info, `users.full_name` (and avatar, email, birthday) match what was typed; the Profile header shows the new name after save.
- After saving fitness details, `users` and the active body values match the typed values; weight and height read back in the chosen units.
- Birthday cleared: the Age stat disappears; the stored `date_of_birth` is empty.
- Turning "Track menstrual cycle?" off pauses tracking (history kept), and the cycle tab state follows it.
- The Profile tab survives reload with the same values.
- Imperial and metric: the stat cards and the editors show the same figure in the chosen unit; storage stays metric.
- Tests: `editPersonalInfoHandedness.dom.test.tsx` covers handedness in the personal form; `fitnessProfilePersistence.test.ts` covers saving fitness details. No test covers the avatar, the birthday rules or the stat grid.

## Implementation references

- Screen: `app/app/(tabs)/profile.tsx`.
- Editors: `components/modals/EditPersonalInfoModal.tsx` with `components/EditPersonalInfoBody.tsx`; `components/modals/EditFitnessDetailsModal.tsx` with `components/EditFitnessDetailsBody.tsx`; `components/EditPhysicalStatsBody.tsx`; `components/BirthdayNotes.tsx`.
- Saving: `utils/fitnessProfilePersistence.ts` (`persistFitnessDetails`, the single profile writer), `database/services/UserService.ts`.
- Model: `database/models/User.ts`.
- Age and birthday rules: `utils/ageGate.ts` (`asBirthday`).
- Avatar: `utils/avatarUtils.ts`.

## Gotchas

- Intended: closing the personal info or fitness details editor after a change asks "Discard your changes?".
- Intended: a weight, height or body fat saved from the fitness details belongs to the local calendar day (midnight), like one from "Add entry".
- Intended: the birthday is optional and never invented. Age is computed only from a real answer; the calorie maths assumes 30 when none is stored (never shown), which is why the Age card is hidden without one.
- Intended: a birthday implying an age under 16 is stated with notes and can be saved; it is not blocked.
- Intended: only the Weight card is tappable; other measurements are logged through body metrics.
- Observed: the Profile screen runs a background health sync on every mount (`syncInBackground`); on native this can show the HealthKit message briefly.
- Observed: whether the avatar and colour choice apply on web was not confirmed.

## Verification status

- Source: inspected the screen, the two editors, their body components, the persistence helper and the user model.
- Tests: one handedness dom test, one persistence unit test and one highscore card dom test exist; no test covers the stat grid or the avatar.
- Runtime: not exercised.
