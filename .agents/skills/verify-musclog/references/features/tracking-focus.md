---
id: tracking-focus
title: Tracking focus
summary: Pick whether to focus on Workouts, Nutrition, or both so Home, bottom-bar shortcuts, onboarding, and reminders adapt without deleting any history.
area: shell
platforms: [android, ios, web]
status: shipped
keywords: [tracking focus, workouts only, nutrition only, soft hide, presets]
routes:
  - /app/onboarding/landing
  - /app/settings
sources:
  - constants/trackingFocus.ts
  - utils/trackingFocusPreset.ts
  - services/trackingFocus.ts
  - database/services/SettingsService.ts
  - components/weeklyReview/ComebackCheckinPrompt.tsx
tests:
  - utils/__tests__/trackingFocusPreset.test.ts
  - services/__tests__/trackingFocus.test.ts
  - database/services/__tests__/trackingFocus.integration.test.ts
  - components/home/__tests__/HomeBody.dom.test.tsx
  - components/home/__tests__/homeSections.test.ts
  - components/onboarding/__tests__/setupMethod.dom.test.tsx
  - components/weeklyReview/__tests__/comebackCheckinStandalone.test.ts
testIds:
  - onboarding-focus-workout
  - onboarding-focus-nutrition
  - onboarding-focus-both
  - visual-settings-tracking-focus
settings: [tracking_focus]
tables: [settings]
related: [home, onboarding, navigation, notifications, weekly-review, comeback-mode, settings, whats-new]
runtime: []
---

# Tracking focus

## Overview

Tracking focus lets a person choose whether they want to track Workouts, Nutrition, or both (`Workouts & Nutrition`). Home, onboarding step counts, bottom-bar defaults, center-button resolution, Weekly Review, comeback lapse detection, and scheduled reminders adapt to that focus. Nothing is deleted or locked away: the other area stays reachable from the account menu, all existing logs remain intact, and switching focus later restores untouched defaults without overwriting customizations.

## Availability

- Platforms: Android, iOS, and web from the same shared constants, preset patcher, and writer (`constants/trackingFocus.ts`, `utils/trackingFocusPreset.ts`, `services/trackingFocus.ts`).
- Setting: `tracking_focus` (`both` | `workout` | `nutrition`, default `both`), mirrored in `utils/settingsMirror.ts` (`trackingFocus`, optional on pre-upgrade mirrors and defaulting to `both`).
- No subscription, AI provider, or permission is required.

## Sub-features

- `both`: "Workouts & Nutrition" — nav slots `workouts`, `food`, `coach`; Home actions `start_workout`, `track_food`; `home_heatmaps: none`.
- `workout`: "Workouts" — nav slots `workouts`, `progress`, `coach`; Home actions `start_workout`, `log_cardio`; `home_heatmaps: workouts`.
- `nutrition`: "Nutrition" — nav slots `food`, `progress`, `coach`; Home actions `track_food`, `scan_barcode`; `home_heatmaps: nutrition`.
- `custom-preserving-patch`: `focusSwitchPatch` updates only the nav slots, Home actions, and `home_heatmaps` that still equal the previous focus's preset; customized fields stay untouched. A slot's preset is skipped when the new value already sits in another slot of the result, so a bar the person arranged themselves never shows a tab twice.
- `activity-counts`: "had a week" for Weekly Review (`hasWeeklyActivity(activity, focus)` in `utils/weeklyReviewEmptyState.ts`) counts workouts only when the focus tracks workouts, food only when it tracks nutrition, and weigh-ins always. The one-time welcome uses the same check.
- `soft-hide`: Food and Workouts stay reachable from the account menu (`UserMenuModal`), history is never touched, and switching back restores untouched defaults.

## User navigation

- Onboarding landing (`app/app/onboarding/landing.tsx`): asks "What would you like to track?" with "Workouts", "Nutrition", "Workouts & Nutrition".
- Settings → Appearance and home (`components/modals/VisualSettingsModal.tsx`): "What you track" picker at the top of the modal.
- What's new (`data/whatsNew/2.20.16.json`): `2.20.16` tour introduces Tracking focus with a `choice` block writing the same setting.

## User journeys

1. Pick focus on first launch. On the onboarding landing screen, tap "Workouts", "Nutrition" or "Workouts & Nutrition". `setTrackingFocus` saves `tracking_focus` and preset defaults, then opens `/app/onboarding/setup-method` with the chosen focus as the route param `focus`. Setup-method uses that param (only an exact `TRACKING_FOCUSES` value) before the stored setting, so the step counts never flash the old focus.
2. Switch focus in Settings. Settings → Appearance and home → "What you track" → choose a focus. `setTrackingFocus` atomically writes `tracking_focus` plus any uncustomized preset fields and refreshes notifications in the background; Home updates immediately.
3. Preserve customizations. Customize a nav slot, Home actions, or `home_heatmaps`, then switch focus. Customized values stay as configured while uncustomized fields move to the new focus's preset.
4. Soft hide recovery. In `workout` or `nutrition` focus, open the account menu from Home to reach Food or Workouts at any time, or switch back to `both` to restore untouched defaults.
5. Upgrade tour choice. Open the `2.20.16` What's new tour and pick a focus on the `trackingFocus` page: `WHATS_NEW_SETTING_IO.trackingFocus` delegates to `setTrackingFocus`. Each option has a description of what changes for that focus; Nutrition uses the `utensils` icon.

## Programmatic interaction

- Entry routes: `/app/onboarding/landing` and `/app/settings` (inside Appearance and home).
- Literal test IDs: `onboarding-focus-workout`, `onboarding-focus-nutrition`, `onboarding-focus-both` on onboarding landing; `visual-settings-tracking-focus` in `VisualSettingsModal`.
- Stored setting key: `tracking_focus` in `settings` (`both` | `workout` | `nutrition`) and `trackingFocus` in `utils/settingsMirror.ts`.

## Verification

- Switching focus writes `tracking_focus` and only uncustomized preset fields in a single `SettingsService.setSettingValues` call (`database.write()`), then schedules `refreshAllNotifications()` in the background.
- Reloading restores `trackingFocus` immediately from `utils/settingsMirror.ts` before WatermelonDB finishes loading (`both` when missing on pre-upgrade mirrors).
- Automated tests: `utils/__tests__/trackingFocusPreset.test.ts` (parsing, `tracksWorkouts`/`tracksNutrition`, `focusSwitchPatch` round-trips and customization preservation, and an exhaustive check over every three-slot bar that no destination lands in two slots), `services/__tests__/trackingFocus.test.ts` (single writer atomic batch and background notification refresh), `components/home/__tests__/homeSections.test.ts` and `HomeBody.dom.test.tsx` (the Home sections of all three focuses).

## Implementation references

- Constants and helpers: `constants/trackingFocus.ts` (`TRACKING_FOCUSES`, `DEFAULT_TRACKING_FOCUS`, `parseTrackingFocus`, `tracksWorkouts`, `tracksNutrition`), `constants/settings.ts` (`TRACKING_FOCUS_SETTING_TYPE`), `constants/settingDefinitions.ts` (`SETTINGS.trackingFocus`).
- Preset patching: `utils/trackingFocusPreset.ts` (`FOCUS_PRESETS`, `focusSwitchPatch`).
- `setTrackingFocus` in `services/trackingFocus.ts` reads the current shortcuts and defaults inside the database writer. `SettingsService.updateSettingValues` saves the patch in one batch. If it fails, retrying starts from the original settings and no notification refresh runs.
- First-frame mirror: `utils/settingsMirror.ts`.
- Entry points: `app/app/onboarding/landing.tsx`, `components/modals/VisualSettingsModal.tsx`, `data/whatsNew/2.20.16.json`, `utils/whatsNew/settingIO.ts`.

## Gotchas

- Intended: `setTrackingFocus` is the single writer across onboarding, Settings, and What's new so preset patching and notification refresh always stay in sync.
- Intended: customizations are detected by comparing against `FOCUS_PRESETS[currentFocus]` at switch time; once customized, a field is left alone on future focus switches until it matches the active preset again.
- Intended: `focusSwitchPatch` never leaves the same destination in two bottom-bar slots; a preset tab already placed elsewhere in the result is skipped.
- Intended: a running comeback is judged stalled from its own track's activity (`isComebackStalled`, `utils/comeback/lapse.ts`), not from the Home focus; the offer to start a comeback still follows the focus (`detectLapse`).
- Intended: a due comeback check-in is shown on Weekly Review even under a Nutrition focus (`ComebackCheckinPrompt`, `components/weeklyReview/ComebackCheckinPrompt.tsx`), while the rest of the training half stays hidden.
- Intended: switching to `workout` or `nutrition` never deletes logs, goals, or templates, and the hidden domain remains accessible via the account menu.
- Bug: none confirmed from source.

## Verification status

- Source: read `constants/trackingFocus.ts`, `utils/trackingFocusPreset.ts`, `services/trackingFocus.ts`, `utils/settingsMirror.ts`, `app/app/onboarding/landing.tsx`, `components/modals/VisualSettingsModal.tsx`, and `data/whatsNew/2.20.16.json`.
- Tests: unit tests cover preset patching and Home sections. Database tests cover a rejected batch, rollback and retry; no end-to-end device test drives focus switching across all screens.
- Runtime: not exercised.
