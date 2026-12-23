---
id: cycle-tracking
title: Cycle tracking
summary: Private, encrypted record of period dates, daily observations and life context, with optional predictions, reminders, a widget and exports.
area: body
platforms: [android, ios, web]
status: shipped
keywords: [period, menstrual, cycle, period tracker, ovulation, fertile window, pill reminder]
routes:
  - /app/cycle
  - /app/onboarding/cycle-setup
sources:
  - components/modals/EditPeriodModal.tsx
  - app/app/(tabs)/cycle.tsx
  - app/app/onboarding/cycle-setup.tsx
  - components/cycle/
  - components/modals/CycleSettingsModal.tsx
  - components/modals/CyclePortabilityModal.tsx
  - components/modals/PeriodLogModal.tsx
  - components/modals/CycleContextModal.tsx
  - components/MenstrualCycleContext.tsx
  - hooks/useMenstrualCycle.ts
  - hooks/useViewerTimeZone.ts
  - hooks/useCycleMoods.ts
  - utils/cycle/
  - database/services/CyclePeriodService.ts
  - database/services/CycleDayLogService.ts
  - database/services/CycleContextService.ts
  - database/services/CycleTrackingService.ts
  - database/services/CycleTransferService.ts
  - database/repositories/CycleRepository.ts
  - database/cyclePayload.ts
  - services/CycleNotificationService.ts
  - services/cycleExport.ts
  - widgets/CycleWidget.tsx
  - widgets/cycleWidgetData.ts
  - widgets/cycleWidgetSnapshot.ts
  - services/cycleHealth.ts
  - services/cycleHealth.ios.ts
  - services/cycleHealth.web.ts
  - database/services/CycleHealthImportService.ts
tests:
  - utils/cycle/__tests__/
  - database/services/__tests__/cycleRecords.integration.test.ts
  - database/services/__tests__/cycleTransfer.integration.test.ts
  - widgets/__tests__/cycleWidgetData.test.ts
  - widgets/__tests__/cycleWidgetSnapshot.test.ts
  - database/repositories/__tests__/CycleRepository.test.ts
  - services/__tests__/cycleExport.test.ts
  - hooks/__tests__/useViewerTimeZone.test.ts
  - hooks/__tests__/cycleProvider.test.ts
  - database/services/__tests__/cycleTimezoneTravel.integration.test.ts
  - services/__tests__/cycleHealth.test.ts
  - services/__tests__/cycleHealthIos.test.ts
settings: [cycle_show_predictions, cycle_show_fertility, cycle_notification_style, cycle_pin_suggested, cycle_quick_log, cycle_variability_hint_dismissed]
tables: [menstrual_cycles, cycle_periods, cycle_day_logs, cycle_contexts, period_logs]
related: [widgets, app-lock, settings, navigation, onboarding, notifications, data-management, body-metrics]
runtime: []
---

# Cycle tracking

## Overview

For people who want to keep period dates and daily notes (bleeding, symptoms, mood, pill, life context) on their phone. Everything personal is stored encrypted. The app gives estimates of the next period from the person's own past cycles, and reminders that can be made discreet. It does not give advice on training or food by cycle phase: no phase-based training recommendations exist anywhere in the feature.

## Availability

- Platforms: Android, iOS and web. The screen has no platform branch. Reminders are skipped on web (`Platform.OS === 'web'` in `services/CycleNotificationService.ts`). The export summary prints through the browser on web (`services/cycleExport.ts`). The home-screen widget is native only.
- The Cycle item in the account menu and bottom bar is offered only while tracking is on (bleeding or symptoms). When tracking is skipped the item is hidden (`isNavItemAvailable` in `hooks/useNavigationItems.ts`).
- The whole screen sits behind the `cycle` app-lock scope when locked.
- No permission is asked at launch. Reminder permission is requested when a reminder is switched on.
- Fertility estimates are opt-in (`cycle_show_fertility`, default off) and always shown with their disclaimer.

## Sub-features

- `tracking-mode`: bleeding, symptoms without periods, or skip (`CYCLE_TRACKING_CHOICES`). Skipping keeps history; choosing again resumes the same cycle.
- `pause-resume`: "Pause tracking" keeps history and hides predictions; "Resume tracking" reactivates it.
- `period-log`: start, end and past-period entries, with an "ongoing" state and a usual-length estimate for the end.
- `daily-log`: observations per day (bleeding level, spotting, symptoms, mood, pill, notes) and quick-log favorites.
- `life-context`: life stage and contraception recorded with a date (`CycleContextModal`).
- `predictions`: next period window, shown with a confidence label (`cycle_show_predictions`).
- `fertility-estimate`: optional fertile window (`cycle_show_fertility`).
- `reminders`: kinds are period start, period due, period late, fertile window, pill, daily check-in, end check and backup. Privacy style is discreet, subtle or detailed (`cycle_notification_style`).
- `pill-reminder`: notification buttons "Done", "Later", "Skip" (answers are stored as the day's pill observation).
- `cycle-widget`: shows the cycle day only; hidden behind a lock.
- `export-import`: periods and daily log as CSV, context CSV, appointment summary, readable JSON, encrypted backup, and import with preview.
- `apple-health-cycle`: on iOS, Cycle settings (`CycleHealthSettings`) can read and import menstrual flow and symptom observations from Apple Health (`CycleHealthImportService`) and write the last 30, 90 or 365 days of cycle day logs to HealthKit with cycle-start metadata (`services/cycleHealth.ios.ts`).

## User navigation

- Bottom bar or account menu → "Cycle" (`userMenu.cycle`), only while tracking is on. Route: `/app/cycle`.
- Settings → "Cycle settings" (subtitle "Edit your cycle configuration") opens the cycle settings sheet, which holds reminders, usual lengths, what is shown, tracking, privacy, export and manage (pause, delete).
- First run: onboarding step `/app/onboarding/cycle-setup` (heading "Cycle tracking setup"), and a "Start tracking" empty state on the Cycle screen (`cycle.noData.start`).
- A tapped cycle reminder opens `/app/cycle?reminder=<kind>` and shows a "why did I get this?" sheet.
- Leave with the header back button or the bottom bar.

- `EditPeriodModal`, opened from the cycle screen, edits a logged period. Removing one shows a deleted notice with Undo for the rest of the session. The edit form initializes from the stored start and end on the first render (including reopening or switching to a different period), so an immediate Save preserves those dates and the logged/estimated/unknown end choice; initialization never clears a save validation error.

## User journeys

1. Start. Open Cycle with no data → "Start tracking" → choose "Bleeding and symptoms", "Symptoms without periods" or "Skip for now" → the screen shows the empty calendar.
2. Log a period start. "Log period start" (`cycle.periodLog.startTitle`) → choose "Use today" or a past date → save. The calendar marks the period.
3. Log the end. Open the period in History ("Periods" tab) → "Log period end" → save. Without an end the period reads "Ongoing".
4. Daily log. Open the day in the calendar, or use the quick log row → set observations → save. The entry is for that day only.
5. Predictions. With enough history, the prediction card shows the window; with too little data it says so. Turning predictions off in Settings hides them.
6. Pause. Cycle settings → "Pause tracking" → the screen shows "Tracking is paused" with "Resume tracking"; history stays.
7. Reminders. Cycle settings → Reminders → switch a reminder on (permission prompt appears now) → pick the style. A test send is available. The pill reminder offers "Done", "Later" and "Skip" on the notification.
8. Export. Cycle settings → Export → "Export periods (CSV)", "Export daily log (CSV)" or "Appointment summary". For an encrypted file: Cycle backup and import → enter a password twice → "Create encrypted backup", then share the file yourself.
9. Import. Cycle backup and import → "Choose file and preview" → enter its password → preview the counts → "Confirm merge". Overlaps are reported before anything is written.
10. Delete. Cycle settings → Manage → "Delete everything" → authenticate → confirm. Records are destroyed, not soft-deleted.

## Programmatic interaction

- Route: `/app/cycle` (web: `dist/app/cycle.html`). Seed data first; a cold browser profile redirects to onboarding.
- No `testID` attributes exist in the cycle screen or its modals. Use visible copy from `lang/locales/en-us/cycle.json`: "Cycle", "Start tracking", "Tracking is paused", "Resume tracking", "Log period start", "Daily cycle log", "Cycle settings", "Pause tracking", "Export periods (CSV)".
- Records are encrypted in the local database; a test can read only ids and timestamps from `menstrual_cycles`, `cycle_periods`, `cycle_day_logs` and `cycle_contexts`.
- Cycle widget: the snapshot builder is pure (`widgets/cycleWidgetSnapshot.ts`) and is covered by its unit tests.

## Verification

- Timezone: change the device (or browser) timezone while the cycle screen is open, send the app to the background and back (switch tab or window on web), then export the daily log and periods CSVs: the dates match the ones entered (no one-day shift) without reloading.
- "Export daily log (CSV)" includes symptoms and mood through the current local calendar day. Older future-dated entries stay in storage and backups; they appear in this CSV only once their date arrives.
- Workout insights include the full last calendar day, including 23- and 25-hour daylight-saving transition days.

- After logging a start, `cycle_periods` has one live row for that day and the calendar marks it.
- After "Pause tracking", the Cycle item leaves the account menu and the screen shows the paused state; after reload the state is the same.
- After "Delete everything", the four cycle tables hold no rows for the cycle (destroyed, not `deleted_at`).
- Reminder kinds with discreet style use neutral wording (no "period" in the notification text); detailed style names a range and says it is an estimate.
- The cycle lock: with the `cycle` scope locked, the screen shows the lock cover and the widget shows only "Musclog / Tap to open".
- Automated coverage: `utils/cycle/__tests__/` (model, reminders, CSV, backup, transfer), `cycleRecords.integration.test.ts` (real encrypted records), `cycleTransfer.integration.test.ts`, and the two widget tests.

## Implementation references

- Screen and modals: `app/app/(tabs)/cycle.tsx`, `components/modals/CycleSettingsModal.tsx`, `components/modals/CyclePortabilityModal.tsx`, `components/modals/PeriodLogModal.tsx`, `components/modals/CycleContextModal.tsx`, `components/cycle/`.
- State: `components/MenstrualCycleContext.tsx` (one owner of cycle data), `hooks/useMenstrualCycle.ts`.
- Model: `utils/cycle/` (pure: `cycleHistory.ts`, `cycleStats.ts`, `cycleTimeline.ts`, `cycleReminders.ts`, `contraception.ts`).
- Writes: `database/services/CyclePeriodService.ts`, `CycleDayLogService.ts`, `CycleContextService.ts`, `CycleTrackingService.ts`, `CycleTransferService.ts`; encrypted payloads in `database/cyclePayload.ts` and `database/repositories/CycleRepository.ts`.
- Notifications and export: `services/CycleNotificationService.ts`, `services/cycleExport.ts`.
- Widget: `widgets/CycleWidget.tsx`, `widgets/cycleWidgetData.ts`, `widgets/cycleWidgetSnapshot.ts`.

## Gotchas

- Intended: no phase-based advice. Observations come only from the person's own records and never use causal wording.
- Intended: "Delete everything" destroys rows, because soft-deleted ciphertext could still be decrypted.
- Intended: a period end is a fact only when the person gave it; estimated ends never feed the average length.
- Intended: the day counter does not wrap; with no new period logged the prediction becomes "late".
- Intended: a record keeps the calendar day it was entered on when the device timezone changes. Reads re-anchor it (`CycleRepository`), and `MenstrualCycleProvider` re-reads periods, day logs, contexts and moods when `useViewerTimeZone` sees a new zone (checked whenever the app returns to the foreground; there is no timer), so a CSV or the appointment summary made right after the change shows the same dates as after a reload.
- Intended: the cycle widget does not follow the notification style and has no logging buttons.
- Observed: `period_logs` is the retired plaintext period table (legacy, not written by any current screen). Only the `CycleDataEncryptionMigration` boot task reads it, moves its rows into the encrypted cycle tables and then destroys the originals. A person never sees it.

- Observed: `cycle_variability_hint_dismissed` is set when the person dismisses the variability hint on `PredictionCard`. `cycle_pin_suggested` is read by `PinSuggestionCard`. `cycle_quick_log` is the legacy quick-log favourites list, still read for older data.

## Verification status

- Source: inspected screen, modals, services, reminder and widget code, and copy in `lang/locales/en-us/cycle.json`.
- Tests: the listed unit and integration suites exist; no automated test drives the screen.
- Runtime: not exercised.
