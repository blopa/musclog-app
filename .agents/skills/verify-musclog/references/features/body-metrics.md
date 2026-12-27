---
id: body-metrics
title: Body metrics
summary: Logging and reviewing weight, body fat, height, circumferences and other body measurements, plus the daily mood entry.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [weight, body fat, measurements, weigh-in, history, mood]
gates: [show_daily_mood_prompt]
sources:
  - components/modals/AddUserMetricEntryModal.tsx
  - components/modals/BodyMetricsHistoryModal.tsx
  - components/modals/BodyMetricsHistoryFilterMenu.tsx
  - components/theme/SegmentedControl.tsx
  - utils/historyPeriod.ts
  - utils/calendarDate.ts
  - components/modals/DataLogModal.tsx
  - components/modals/dataLogModals.tsx
  - components/modals/DataLogItemCard.tsx
  - components/cards/HistoryBodyMetricCard.tsx
  - components/cards/HomeMoodPrompt.tsx
  - database/models/UserMetric.ts
  - database/services/UserMetricService.ts
  - hooks/useUserMetrics.ts
  - hooks/useUserMetricDataLogs.ts
  - hooks/useDailySteps.ts
  - utils/userMetricEntry.ts
  - utils/bodyLimits.ts
  - utils/unitConversion.ts
tests:
  - database/services/__tests__/UserMetricService.integration.test.ts
  - database/services/__tests__/UserMetricServiceScale.integration.test.ts
  - components/modals/__tests__/AddUserMetricEntryModal.dom.test.tsx
  - components/modals/__tests__/BodyMetricsHistoryModal.skin.dom.test.tsx
  - utils/__tests__/historyPeriod.test.ts
  - hooks/__tests__/useUserMetricDataLogs.test.ts
  - utils/__tests__/userMetricEntry.test.ts
  - hooks/__tests__/useDailySteps.test.ts
tables: [user_metrics, user_metrics_notes]
settings: [show_daily_mood_prompt, show_home_steps]
related: [profile, progress-analytics, devices-bluetooth, health-integrations, home, goals]
runtime: []
---

# Body metrics

## Overview

Where a person records how their body changes: weigh-ins, body fat, height, tape measurements and a few derived or device-fed figures, each with a calendar day (entries from a health sync or a scale also carry a time). The history screen shows the entries as a list with trend notes and charts; the Profile screen shows the latest weight, height and body fat. Weight and body fat are encrypted at rest; the metric type, date and timezone are plaintext so history can be queried.

## Availability

- Platforms: the entry and history screens run on Android, iOS and web (`UserMetricService` is shared; no `.web.tsx` sibling is involved).
- Health sync is native only: `UserMetricService` calls `mirrorToHealthPlatform` and `hooks/useDailySteps.ts` reads a value written by the Health Connect / HealthKit sync. Web has no health platform.
- No permission is needed to log a value by hand.
- The mood prompt on Home is hidden when `show_daily_mood_prompt` is off (`SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE`).
- The daily steps row on Home is hidden when `show_home_steps` is off (`SHOW_HOME_STEPS_SETTING_TYPE`).
- Units: values are stored in metric; display follows the account's units through `utils/unitConversion.ts`.

## Sub-features

- Metrics row menu: the three-dot shortcut still opens the row’s options; with Plated style on it uses the shared neutral overflow key.
- `log-weight`, `log-body-fat`, `log-height`: the add-entry sheet has three metric choices (Weight, Body fat, Height). A weight outside 30–300 kg, a body fat outside 5–60 %, or a height outside 100–250 cm (`utils/bodyLimits.ts`) is not saved: the sheet jumps to it and shows the range. In imperial units, height uses `BodyMeasureInput` (feet and inches).
- `history`: list of every entry, newest first by default, with a trend note per entry (baseline, no change, increased, decreased).
- `history-filters`: sort order (newest or oldest first) and trend filter (all, increased, decreased, no change).
- `charts`: the Body metrics charts with 7D, 30D, 90D, 6M, 1Y and All periods (`utils/historyPeriod.ts`), for the metric chosen from its selector (Weight, Body fat, BMI, FFMI). The period selector stays visible when the chosen period holds no entries. Both 30D and the 30-day data filter include today and the previous 29 calendar dates. The list groups measurements by the day in the recorded time zone.
- `data-log`: `DataLogModal` lists entries for any metric type through `UserMetricDataModal`, with query-backed date-range filters (`DataLogFilterSheet`: all time, 7/30/90 days) and `metricType` filtering alongside client-side search over translated metric names.
- `mood`: the Home mood prompt saves a `mood` metric row.
- `daily-steps`: a `daily_steps` row per day, written by the platform sync; tapping the steps stat on Home opens the history filtered to that type.

## User navigation

- Profile tab → "Current stats" → "History" button → Body metrics history sheet (`bodyMetrics.header.title`, "Body metrics").
- Profile tab → Weight card (the "+", labelled "Log weight") → the add-entry sheet directly.
- In that sheet the header button "New metric" opens the add-entry sheet.
- Home → mood prompt ("How do you feel today?") when enabled.
- Home → steps stat (`home.dailyStats.*`) → metric history for `daily_steps`.
- Route: none of its own; the screens are modals over the current route.
- Leave: close the sheet with its back control; a saved entry closes the add sheet.

## User journeys

1. Log a weigh-in. Profile → History → New metric. Choose "Weight". The field starts at the latest weigh-in (70 kg, 15% or 170 cm with none); tap the number to type it, or step by 0.1 (1 for height). Adjust the date if needed and press "Save entry", which is disabled until a value is changed or typed. The history shows the new entry at the top and the Profile weight stat updates.
2. Log body fat. Same sheet, choose "Body fat" from the selector, enter the percentage, save. The entry appears with the body fat label.
3. Log height. Choose "Height" and save; Profile height updates.
4. Filter history. Open the filter control in history, choose a trend or sort order, press "Apply". Press "Reset" to clear.
5. Empty history. With no entries the history shows "No history data available" (`bodyMetrics.noHistoryDataAvailable`).
6. Failed save. If saving fails the sheet stays open and shows a snackbar error (`bodyMetrics.addEntry.errorSaving`).
7. Mood. In Plated style, only the choices are raised; the current mood is a plain label. On Home answer "How do you feel today?"; the value is saved as a `mood` entry and appears in the mood history.
8. Steps. On Home tap the steps stat; the history opens with only `daily_steps` rows. Steps come from the health sync, not from manual entry.
9. Older entries. The chart opens on 30D. If that period has no entries for the chosen metric, the card says "No entries in this period" (`bodyMetrics.emptyPeriod.title`), names the latest entry ("Last entry: {{value}} on {{date}}") and offers "Show all time"; the 7D/30D/90D/6M/1Y/All selector stays on the card, so a wider period can be picked instead. With All selected and no entries at all, the card reads "No data available".

## Programmatic interaction

- No `testID` or `data-testid` values in the add-entry, history or filter components. Locate controls by visible text from `lang/locales/en-us/bodyMetrics.json`: "New metric", "Save entry", "Weight", "Body fat", "History", "Apply", "Reset".
- Stored values are readable through the `user_metrics` table; weight and body fat are ciphertext in `value`, so read them through the app or the encryption helpers, not raw SQL.
- Existing automation: `components/modals/__tests__/AddUserMetricEntryModal.dom.test.tsx` renders the add sheet in jsdom; no end-to-end flow drives it.

## Verification
- On a short screen, use the down arrow above the fixed buttons in the body measurement entry form to reach the end. Check that the arrow disappears there.

- After saving a weight, the history has one more live row whose `type` is `weight` and whose `deleted_at` is empty; the stored `value` is encrypted (not the typed number).
- Deleting an entry sets `deleted_at` on its row (soft delete); the entry leaves the list.
- Profile weight and height update to the latest entry after a reload.
- Entries survive reload and app restart.
- Imperial mode: entering pounds stores kilograms; the history shows pounds. Check both unit systems when changing display code.
- Tests: `UserMetricService.integration.test.ts` covers create, update and encryption round trips; `UserMetricServiceScale.integration.test.ts` covers scale-fed rows; `userMetricEntry.test.ts` covers entry rules; `useDailySteps.test.ts` covers the steps hook. No test covers the mood prompt or the history filter menu.

## Implementation references

- Entry sheet: `components/modals/AddUserMetricEntryModal.tsx`.
- History: `components/modals/BodyMetricsHistoryModal.tsx`, `components/modals/BodyMetricsHistoryFilterMenu.tsx`, `components/cards/HistoryBodyMetricCard.tsx`.
- Periods: the pill `SegmentedControl` in `components/modals/BodyMetricsHistoryModal.tsx` and `utils/historyPeriod.ts` (`historyPeriodRange`; ALL returns no range, so the service reads without a date filter).
- Data log: `components/modals/dataLogModals.tsx` (`UserMetricDataModal`), `components/modals/DataLogModal.tsx`, `hooks/useUserMetricDataLogs.ts`.
- Data: `database/models/UserMetric.ts`, `database/services/UserMetricService.ts` (`getMetricsHistory`, `createMetric`, `encryptMetrics`), `hooks/useUserMetrics.ts`.
- Encryption: `database/encryptionHelpers.ts` (`encryptUserMetricFields`).
- Mood prompt: `components/cards/HomeMoodPrompt.tsx`.
- Steps: `hooks/useDailySteps.ts`, `services/dailyStepsRefresh.ts`.
- Units: `utils/unitConversion.ts`, `utils/userMetricEntry.ts`.

## Gotchas

- Intended: closing "Add entry" after changing a value, the mood, the note or the date asks "Discard your changes?"; an untouched form closes at once.
- Intended: weight and body fat are encrypted, so a raw-SQL check sees ciphertext. `UserMetricService` decrypts through the model.
- Intended: the add sheet has no time field, because `user_metrics.date` is a calendar day (local midnight). History treats midnight in the recorded timezone as date-only and shows a time for other entries (`hasTimeOfDay`); if the recorded timezone is unavailable, it uses the device timezone. New manual and voice entries store the offset at midnight on the selected day. For compatibility with older entries, a device-midnight entry whose stamp is at most an hour off the device’s offset on that day also counts as date-only.
- Intended: of two entries on one day, the one saved or edited last is listed first (`getMetricsHistory` breaks date ties by `updated_at`).
- Intended: the add sheet offers only Weight, Body fat and Height; circumferences and other types are recorded through the data-log path.
- Observed: the chart metric selector in `BodyMetricsHistoryModal` offers BMI and FFMI, which are derived values with no add path; no manual entry for them was found in the add sheet.
- Observed: steps are read-only in the history; no manual entry path was found in the add sheet.
- Observed: whether the steps stat shows on web when no health sync runs was not confirmed.

## Verification status

- Source: inspected the entry, history, data-log, model, service and Home mood and steps code.
- Tests: service integration tests, one dom test for the add sheet and one for the history period selector and empty state exist; the filter menu, the mood prompt and the steps tap path have no automated test.
- Runtime: not exercised.
