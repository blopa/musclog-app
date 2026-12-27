---
id: notifications
title: Notifications
summary: Local reminders for workouts, rest alerts, nutrition, weekly review, cycle and comeback, with quiet hours and a pause.
area: system
platforms: [android, ios]
status: shipped
keywords: [reminder, alert, rest timer, quiet hours, pause, weekly review reminder]
gates: [notifications permission]
routes:
  - /app/settings
  - /app/workout/workout-session
  - /app/nutrition/food
sources:
  - components/modals/NotificationsModal.tsx
  - components/modals/NotificationsSettingsModal.tsx
  - components/workout/RestAlertsPrompt.tsx
  - components/workout/WorkoutReminderExplainerSheet.tsx
  - utils/workoutReminderExplainer.ts
  - hooks/useNotificationDelivery.ts
  - services/NotificationService.ts
  - services/NutritionNotificationService.ts
  - services/CycleNotificationService.ts
  - services/ComebackNotificationService.ts
  - services/YearReviewNotificationService.ts
  - services/FreshStartNotificationService.ts
  - services/notificationScheduling.ts
  - services/notificationRefresh.ts
  - services/nutritionOverviewBody.ts
  - utils/nutritionOverview.ts
  - components/NutritionReminderSync.tsx
  - utils/notificationPolicy.ts
  - utils/notifications.ts
  - utils/notifications.web.ts
  - constants/notificationActions.ts
tests:
  - services/__tests__/NotificationService.test.ts
  - services/__tests__/NutritionNotificationService.test.ts
  - services/__tests__/notificationRefresh.test.ts
  - utils/__tests__/notificationPolicy.test.ts
  - utils/__tests__/notificationResponse.test.ts
  - utils/comeback/__tests__/comebackNotifications.test.ts
  - utils/cycle/__tests__/cycleReminders.test.ts
  - utils/__tests__/weeklyReviewNotifications.test.ts
settings:
  - tracking_focus
  - notifications
  - notifications_workout_reminders
  - notifications_active_workout
  - notifications_nutrition_overview
  - notifications_menstrual_cycle
  - notifications_rest_timer
  - notifications_workout_duration
  - notifications_weekly_review
  - notification_preferences
  - rest_alert_sound
  - rest_haptic_strength
  - rest_heads_up_seconds
  - cycle_notification_style
  - auto_start_rest_timer
related: [tracking-focus, settings, workout-session, weekly-review, cycle-tracking, comeback-mode, year-in-review, food-diary, home]
runtime: []
---

# Notifications

## Overview

Musclog schedules its own reminders on the phone: a workout due on a planned day, the end of a rest between sets, a nightly nutrition overview, check-ins, the Weekly Review being ready, a weekly goal slipping, cycle reminders and a welcome-back nudge after a break. Everything is local. No server sends them, and nothing is sent until the person turns the matching switch on. Quiet hours and a pause silence the planned reminders; rest alerts and an active workout are never silenced.

## Availability

- Platforms: Android and iOS. The web build does nothing: `utils/notifications.web.ts` is a no-op stub and `refreshAllNotifications()` returns at once when `Platform.OS === 'web'` (`services/notificationRefresh.ts`). `RestAlertsPrompt` also returns early on web.
- Permission: the system notification permission is asked in context, never at launch. The rest-alert prompt asks once, after the first completed set (`components/workout/RestAlertsPrompt.tsx`, flag `rest_alerts_prompted`). Cycle reminders ask when the person turns a reminder on (`CycleNotificationService.enableCycleReminders`).
- The settings screen shows the permission state as "allowed", "blocked", "not asked yet" or "not supported" (`settings.notificationsSettings.permission.*`).
- Notification delivery itself is not verifiable on the web build or in Jest; see Verification.
- No subscription or AI provider is needed.
- Focus gating: `refreshAllNotifications()` reads `tracking_focus` once and backs off the other domain (`nutrition` skips workout reminders and goal-at-risk; `workout` skips nightly overview and nutrition check-ins). Live-session alerts stay active regardless of focus. `NotificationsSettingsModal` hides the other activity's toggles and shows an explanatory note (`settings.notificationsSettings.hiddenByFocus.*`).

## Sub-features

- `main-toggle`: "Enable notifications" turns all app notifications on or off (`notifications`).
- `during-workouts`: "Active workout" (persistent timer notification, `notifications_active_workout`), "Rest timer alerts" (`notifications_rest_timer`), "Repeat rest alert" (one more reminder a minute later), "Long workout warning" after five hours (`notifications_workout_duration`), and "Unfinished workout reminder" 45 minutes after the last set.
- `rest-alert-settings`: the chime (`rest_alert_sound`), haptic strength (`rest_haptic_strength`) and heads-up seconds before the end of a rest (`rest_heads_up_seconds`). They are three independent settings.
- `your-training-plan`: "Workout reminders" (`notifications_workout_reminders`) on planned days, with an accountability style (Structured, Gentle, Flexible; Structured reminds on planned days, Gentle only when the weekly goal is slipping, Flexible never nudges) and "Remind me before the workout" lead time. "Weekly goal at risk" warns when the weekly workout goal is slipping.
- `reports-and-food`: "Daily nutrition overview" (`notifications_nutrition_overview`) fires at 21:00 (`NUTRITION_OVERVIEW_HOUR`). For today it states the calories and protein left (or over) once something is logged and a goal exists; later days, intuitive eating mode, a nutrition or whole-app lock, and lock-screen detail "Minimal" keep the generic text. It is re-planned a couple of seconds after the diary or goal changes (`refreshNutritionOverview`). Weekly Review ready (`notifications_weekly_review`), and "Menstrual cycle alerts" (`notifications_menstrual_cycle`).
- `fresh-start`: optional reminders from the Fresh start sheet (type `fresh-start`, identifiers `fresh-start-<yyyy-MM-dd>`), up to the next 7 days of one-shot notifications on the chosen weekdays and time; quiet hours and a pause apply, the accountability style and the Comeback back-off do not; a tap opens Home. See [fresh-start](fresh-start.md).
- `lock-screen`: "Full details" or "Minimal" text on the lock screen.
- `quiet-hours`: a daily window (default 22:00 to 07:00) that silences planned reminders.
- `pause`: silence planned reminders for 3 days or 1 week.
- `delivery`: a status line with the permission and the number of scheduled reminders, a "Send a test rest alert" button and "Open system notification settings". It is read again after a permission prompt and on coming back to the app.
- `on-time-rest-alerts` (Android): without the system "Alarms & reminders" access a rest alert can arrive late. Turning on "Rest timer alerts", or accepting the rest-alert prompt, opens that system screen. While rest alerts are on and access is missing, "Delivery" also shows "Allow on-time rest alerts".
- `check-in-reminders`: nutrition check-in reminders are sent only while the Weekly Review reminder (`notifications_weekly_review`) is on.
- `workout-reminder-explainer`: tapping a workout reminder opens a sheet that says why it arrived and offers to change the setting.

## User navigation

- Settings → "Notifications" (in the app group; its subtitle reads "Workout, nutrition, and cycle alerts"). Route: `/app/settings`. The row opens `NotificationsSettingsModal`, a modal. Close it with the close control.
- A tapped notification opens its screen (see Gotchas for the routing table): a workout reminder opens the workout explainer, a rest alert or unfinished workout opens the live session (`/app/workout/workout-session`), the nutrition overview opens the food diary (`/app/nutrition/food`).
- Permission prompts appear in context: the rest-alert prompt after the first completed set, the cycle prompt when a cycle reminder is switched on.

- `NotificationsModal` lists today's notifications, such as AI insights and workout reminders, and is opened from Home (`app/app/(tabs)/index.tsx`).

## User journeys

1. Turn on workout reminders. Settings → Notifications → "Enable notifications" is on → "Workout reminders" on. If the system permission is "not asked yet", the first reminder request shows the system prompt. Result: the delivery line shows "allowed" and a count of scheduled reminders.
2. Set quiet hours. Turn on "Quiet hours", pick From and Until times. Result: planned reminders in that window are not scheduled. Rest alerts still sound.
3. Pause. Choose "Pause reminders" → "3 days" or "1 week". Result: planned reminders stop until the pause ends. "Off" clears it.
4. Rest alert. Finish a set in a live session with "Rest timer alerts" on. Result: when the rest ends a notification arrives (on a device). With "Repeat rest alert" on, a second one arrives a minute later if the next set has not started. The rest alert carries action buttons to add time and to start the next set (copy not checked here).
5. Send a test. In "Delivery" press "Send a test rest alert". Result: a test notification arrives on a device.
6. Blocked permission. If the status reads "blocked", press "Open system notification settings" and allow notifications there, then come back.
7. Workout reminder tap. Tap a workout reminder: the explainer sheet opens with the planned day and time and the settings that produced it.
8. Empty or off state. With the main toggle off, no notification is scheduled and the sections below it have no effect until it is on again.

## Programmatic interaction

- Route: `/app/settings` (Settings tab), then the "Notifications" row. The modal has no test ids in source; locate controls by visible text from `lang/locales/en-us/settings.json` under `notificationsSettings` (for example "Enable notifications", "Quiet hours", "Pause reminders", "Send a test rest alert").
- Automated driving of notifications is not possible on web: the web stub never schedules anything.
- Settings values can be read from the `settings` table (keys listed under Frontmatter `settings`), with the notification preferences as one JSON value under `notification_preferences`.

## Verification

- Visible: after turning an item on, the delivery line shows a higher count of scheduled reminders (needs a device, since scheduling runs only on Android and iOS).
- Persistence: the switches keep their state after a restart; the stored JSON lives in the `settings` table row for `notification_preferences`.
- Delivered notifications, the lock-screen text, the chime and haptics, the rest alert while the app is in the background, and the action buttons all need a device. Web and Jest cannot show them.
- Quiet hours and pause are decided by `utils/notificationPolicy.ts`; Jest covers the planning, not the OS.
- Web: nothing is scheduled; the settings screen still renders the controls.
- Error handling: a refused permission leaves the switches on but nothing is delivered; the status line says "blocked".

## Implementation references

- Settings UI: `components/modals/NotificationsSettingsModal.tsx`, opened from `app/app/(tabs)/settings.tsx`.
- Rules: `utils/notificationPolicy.ts` (quiet hours, pause, lead time, accountability, the 14-day workout window), `utils/weeklyReviewEmptyState.ts` (`weeklyReviewHalves` shared by the weekly review reminder so never-trained users' reminders still advance).
- Planners: `services/NotificationService.ts` (workout, goal at risk, live session), `services/NutritionNotificationService.ts` (overview, check-ins, weekly review reminder via `weeklyReviewHalves`), `services/CycleNotificationService.ts`, `services/ComebackNotificationService.ts`, `services/YearReviewNotificationService.ts`; shared helpers in `services/notificationScheduling.ts`.
- Re-plan on boot, foreground, after a workout, and after focus switches: `services/notificationRefresh.ts` (`refreshAllNotifications`).
- The comeback back-off context is read with the tracking focus by `loadComebackContext(focus)` in `services/notificationRefresh.ts`: workout and food activity count only for the tracked activities, weigh-ins always. An explicitly paused comeback also backs off planned nudges that respect this context, and the weekly review reminder is not scheduled; pausing or resuming refreshes the reminder schedule.
- Tap routing and action buttons: `utils/notifications.ts`, channels and categories in `constants/notificationActions.ts`.
- Explainer: `components/workout/WorkoutReminderExplainerSheet.tsx`, `utils/workoutReminderExplainer.ts`.

## Gotchas

- Intended: reminders are one-off scheduled notifications, never repeating triggers, so they can skip a day already trained and honour a pause.
- Intended: rest alerts and the active-workout notification ignore quiet hours and the pause.
- Intended: stopping or changing a rest or work timer invalidates earlier notification scheduling still waiting on preferences, so stale requests cannot recreate its alert.
- Intended: stopping or changing a rest or work timer invalidates any earlier notification scheduling still waiting on preferences, so stale requests cannot recreate its alert.
- Intended: the cycle pill reminder's buttons are neutral ("Done", "Later", "Skip") so a discreet reminder does not reveal its purpose.
- Intended: `refreshAllNotifications()` runs on boot, every foreground and after a workout; it is the one place plans are rebuilt.
- The routing table in `utils/notifications.ts` sends: `weekly-review` to the Weekly Review (with `reviewId` when present), `goal-at-risk` to `/app/workout/workouts`, `nutrition-checkin` to a check-in route, `cycle` types to `/app/cycle`, `comeback-welcome` and `fresh-start` to `/app`.
- Observed: the Settings row is shown in the app group; whether it is hidden on web was not confirmed from source.
- Only the rest alert is `timeSensitive`; Android uses a separate `rest-timer` channel and `rest-timer-quiet` for the silent option.

## Verification status

- Source: inspected the settings modal, the planners, the policy, the refresh flow, the web stub and the tap routing.
- Tests: planning and policy unit tests exist (see Frontmatter `tests`); no test drives the OS delivery, the permission prompt or the lock screen.
- Runtime: not exercised.
