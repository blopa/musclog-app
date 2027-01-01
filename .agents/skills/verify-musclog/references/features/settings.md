---
id: settings
title: Settings
summary: "The Settings tab: one list that opens units, appearance, notifications, privacy, workouts, food, health, AI, voice, data and help."
area: system
platforms: [android, ios, web]
status: shipped
keywords: [settings, preferences, options, configuration, units, language, theme]
routes:
  - /app/settings
sources:
  - components/modals/ManageSupplementsModal.tsx
  - components/modals/ThirdPartyNoticesModal.tsx
  - app/app/(tabs)/settings.tsx
  - constants/settingsMenu.ts
  - components/settings/ChoiceSetting.tsx
  - components/cards/HelpAndFeedbackCard.tsx
  - components/cards/WhatsNewCard.tsx
  - components/cards/LegalLinksCard.tsx
  - components/modals/BasicSettingsModal.tsx
  - components/modals/VisualSettingsModal.tsx
  - components/modals/NotificationsSettingsModal.tsx
  - components/modals/PrivacySettingsModal.tsx
  - components/modals/NutritionSettingsModal.tsx
  - components/modals/HealthSettingsModal.tsx
  - components/modals/VoiceSettingsModal.tsx
  - components/settings/FoodDiarySettingsSection.tsx
  - components/settings/FoodSearchSourcesSection.tsx
  - components/settings/HomeSettingsSection.tsx
  - components/settings/ProgressSettingsSection.tsx
  - components/modals/DataSettingsModal.tsx
  - components/modals/WorkoutSettingsModal.tsx
  - components/modals/TextReaderSettingsModal.tsx
  - constants/settingDefinitions.ts
  - utils/settingsMirror.ts
  - hooks/useDebouncedSettings.ts
tests:
  - constants/__tests__/settingDefinitions.test.ts
  - utils/__tests__/settingsMirror.test.ts
  - hooks/__tests__/useDebouncedSettings.test.ts
  - database/services/__tests__/SettingsService.test.ts
  - components/modals/__tests__/NutritionSettingsModal.dom.test.tsx
  - components/modals/__tests__/HealthSettingsModal.dom.test.tsx
  - components/modals/__tests__/PrivacySettingsModal.dom.test.tsx
  - components/modals/__tests__/VoiceSettingsModal.dom.test.tsx
  - utils/__tests__/crashReportSettingsPath.test.ts
  - components/__tests__/settingsPlacement.test.ts
testIds: [visual-settings-tracking-focus]
settings: [tracking_focus, unit_system, energy_unit, language, include_fiber_in_carbs, disable_minimum_calories, show_food_weight_units, show_diet_balance, show_training_balance, theme, app_lock_mode, show_loggy, animated_loggy, anonymous_bug_report, progression_mode, all_in_one_camera]
tables: [settings]
related: [tracking-focus, appearance, app-lock, navigation, notifications, data-management, ai-providers, voice-commands, health-integrations, food-diary, devices-bluetooth, cycle-tracking, whats-new, onboarding, smart-camera, label-scan, musclog-cloud, website]
runtime: []
---

# Settings

## Overview

Settings is the Settings tab: a single scrolling list of groups, each row opening a bottom modal or a route. A person comes here to change how Musclog behaves (units, language, theme, app lock, food tracking rules, health sync, AI providers, voice, notification timing, backups) and to read help. Most rows own a feature page; this page only maps the list and the settings system underneath it.

## Availability

- Platforms: Android, iOS and web. The tab exists on every platform (`app/app/(tabs)/settings.tsx`).
- The privacy row is "Privacy and app lock" where `isAppLockSupported` is true (native). On web it is "Privacy", with the subtitle "Crash reports", and its modal has no app lock. The same check hides the app-lock toggle in Cycle settings (`components/modals/CycleSettingsModal.tsx`).
- The Devices row is shown only when `areSensorsSupportedHere()` is true, so it is absent on web and on phones without Bluetooth LE.
- The Health Connect (Android) or Apple Health (iOS) row is not listed on web.
- The "Label reader" row is inside Food and nutrition on Android and iPhone (`isTextReaderDownloadable`), not on web.
- The AI rows are always listed. AI features behave differently without a provider; see [ai-providers](ai-providers.md).
- No permission or subscription is needed to open the list.

## Sub-features

- Group "General": Units and language (`BasicSettingsModal`), Appearance and home (`VisualSettingsModal`), Notifications (`NotificationsSettingsModal`), Privacy and app lock (`PrivacySettingsModal`).
- Group "Training": Workout settings (`WorkoutSettingsModal`), Devices, the comeback plan (route) and the year review row (route).
- Group "Food and health": Food and nutrition (`NutritionSettingsModal`), Health Connect or Apple Health (`HealthSettingsModal`), Cycle settings (`CycleSettingsModal`).
- Group "AI and voice": AI providers, AI behavior, Voice (`VoiceSettingsModal`).
- Group "Data": Musclog Cloud (only in a build that has it, see [musclog-cloud](musclog-cloud.md)) and Backups and data (`DataSettingsModal`).
- Group "About": Help & feedback (with a "Sources" row for the research behind the estimates, see [nutrition-goals](nutrition-goals.md)), What's new, and the legal links card.

### Where a setting lives

| Screen | What it holds |
| --- | --- |
| Units and language | Units, energy unit, language, "Translate foods", "Translate exercises". |
| Appearance and home | In order: "What you track", the theme, "Navigation bar" (center button and slots), "Home", "Progress and charts", "Loggy", "Haptics". |
| Appearance and home → Home | Home actions, summary card (only with focus `both`), heatmaps and their layout, balance scores, home steps, the daily mood, water and supplement prompts, "Manage supplements" (`ManageSupplementsModal`). |
| Appearance and home → Progress and charts | "Show diet balance", "Show training balance", "Show weight prediction", "Tooltip on left". |
| Privacy and app lock | App lock switches (native), "Crash reports" with "Anonymous bug report". |
| Workout settings | Automatic starting targets and "Prioritize weight progression", rest timer, gyms, exercise restrictions. |
| Food and nutrition | In order: "Food diary" (grouping, visible macros, compact, "Intuitive tracking mode", Food shortcuts), "Logging food" ("Show grams and ounces", "Carbs include fiber", "Always allow food editing", "Fasting days"), "Food search sources", "Camera and labels" ("All-in-one camera", the AI meal camera flow, "Label reader"), "Calorie and macro targets" ("Use body fat for calculations", "Disable minimum calorie floor"). |
| Health Connect / Apple Health | The connect, read and write switches, the per-category switches and the sync panel. |
| AI behavior | Daily insights, thinking level, memory and history, OCR and photo quality, foundation foods, coach persona, prompt language, custom prompts. |
| Voice | Recognizer status, "Voice commands" ("Voice tools", "Send after a pause"), and on phones the recognizer choice, phone language (Android) and offline models. |

The Guided or Inline workout view is switched at the top of the workout screen, not in Settings.

## User navigation

- Bottom bar or account menu → Settings. Route `/app/settings`.
- Row titles as shown (`lang/locales/en-us/`): "Units and language", "Appearance and home", "Notifications", "Privacy and app lock" ("Privacy" on web), "Workout settings", "Devices", "Start a comeback plan", "Your year in Musclog", "Food and nutrition", "Health Connect" or "Apple Health", "Cycle settings", "AI providers", "AI behavior", "Voice", "Musclog Cloud", "Backups and data", "Help & feedback". Group headers: "General", "Training", "Food and health", "AI and voice", "Data", "About".
- `/app/settings` accepts an `openAi` parameter that opens AI providers straight away (used by links into AI setup).
- Each modal closes back to the list with its own close control; the list has no search.
- The licence list (`ThirdPartyNoticesModal`) opens from the legal links.

## User journeys

1. Change units. Settings → "Units and language" → "Units" → pick Imperial or Metric. Weights and heights in the app switch at once; stored values stay metric.
2. Change language. "Units and language" → "Language" → pick from the list of ten. Labels change; food and exercise names are not rewritten (see the next step).
3. Translate built-in foods. "Units and language" → "Localization" → "Translate foods" → confirm. The confirmation message says names you changed are kept; a snackbar reports how many foods changed, or that they are already in this language.
4. Tune food tracking. "Food and nutrition" holds switches such as "Carbs include fiber" (the `include_fiber_in_carbs` setting) and "Disable minimum calorie floor" (the latter asks for confirmation first).
5. Open an AI row. "AI providers", "AI behavior" or "Voice" opens its own modal; leaving it returns to the list.
6. Turn on app lock. "Privacy and app lock" → turn on an area. See [app-lock](app-lock.md).
7. Turn crash reports off. "Privacy and app lock" → "Anonymous bug report" (`anonymous_bug_report`, on by default; crash logs are sent only while it is on).
8. Hide a Progress card. "Appearance and home" → "Progress and charts" → "Show diet balance" or "Show training balance" off. The card is hidden and its reads stop.
9. Unavailable rows: on web there is no "Devices" row, no health row and no app lock.

## Programmatic interaction

- Route: `/app/settings`, the same route on web and native.
- The screen has no `testID` values; `VisualSettingsModal` exposes `visual-settings-tracking-focus` for the "What you track" picker. Locate other rows by their visible titles listed above and the modal title as the accessible heading.
- State needed: a seeded database (onboarding complete). See [test data](../verification/test-data.md).
- Existing automation: `tests/layoutAudit/routes.ts` audits the screen. The layout audit's modal flows for Settings are described in `docs/DESIGN.md`.

- Intended: "Day starts at" sits in Food and nutrition → Food diary (`day_start_minutes`); it changes which day food belongs to, not the recorded times (see [food diary](food-diary.md)).

## Verification

- A row opens its modal; closing it returns to the same scroll position.
- A changed setting persists after reload: the `settings` table holds one row per setting `type` with the new `value`.
- The mirrored first-frame values (theme, language, units, app lock scopes, and `trackingFocus`, optional on pre-upgrade mirrors and defaulting to `both`) are read back at launch from AsyncStorage before the database opens (`utils/settingsMirror.ts`). Their table rows stay the authority.
- Platform differences are in Availability; check the privacy, health and Devices rows on each platform.
- Covered by Jest: `constants/__tests__/settingDefinitions.test.ts` (definitions and parsing), `utils/__tests__/settingsMirror.test.ts` (mirror read and write), the DOM tests of the Food and nutrition, health, privacy and Voice modals, and `utils/__tests__/crashReportSettingsPath.test.ts` (where the crash report switch lives). `components/__tests__/settingsPlacement.test.ts` reads the source to pin which screen holds each setting; no test drives the list.

## Implementation references

- Screen list: `constants/settingsMenu.ts` (groups, order, titles, subtitles, icons).
- Hub: `app/app/(tabs)/settings.tsx` (draws the list, one open sheet at a time, `openAi` parameter).
- Row component: `SettingsCard` in the `platework` package; its flat drawing is `platework/src/flat/FlatSettingsCard.tsx`.
- Stored settings: `constants/settingDefinitions.ts` (`SETTINGS` definitions with key, default, parse and serialize), read and written through `SettingsService`.
- First-frame values: `utils/settingsMirror.ts`.
- Modals: `components/modals/BasicSettingsModal.tsx`, `VisualSettingsModal.tsx`, `NotificationsSettingsModal.tsx`, `PrivacySettingsModal.tsx`, `WorkoutSettingsModal.tsx`, `NutritionSettingsModal.tsx`, `HealthSettingsModal.tsx`, `VoiceSettingsModal.tsx`, `DataSettingsModal.tsx`.
- Sections: `components/settings/FoodDiarySettingsSection.tsx`, `FoodSearchSourcesSection.tsx`, `HomeSettingsSection.tsx`, `ProgressSettingsSection.tsx`.

## Gotchas

- Intended: a setting is one `SETTINGS` definition, not a getter and setter pair (AGENTS.md, Component Design).
- Intended: energy and macros are stored in kilocalories and grams; the unit settings change only how values are shown and typed.
- Intended: "Translate foods" and "Translate exercises" are never automatic. They run only on the person's confirmation, from the two rows in "Units and language" → "Localization".
- Observed: the Musclog Iron (paid plan) row is not in `settings.tsx`; AGENTS.md says it sits inside AI providers. Confirm in [premium](premium.md) before relying on that.
- Intended: the Anonymous bug report switch is saved at once, not after the usual 500 ms debounce, and on web the browser database is flushed right after (`flushWebDatabase`), so turning it off and reloading straight away keeps it off (`hooks/useDebouncedSettings.ts`, `SettingsService.setAnonymousBugReport`).
- Intended: the website guide (`/guide`, see [website](website.md)) explains every setting and row here, so a change to one changes the guide too (`docs/DESIGN.md`, Where a setting goes); `components/website/guide/__tests__/settingsGuide.test.ts` fails when one is missing.
- Observed: the Devices row, the health row and the app lock depend on platform checks, not on a setting, so a person cannot turn them on in the app.

## Verification status

- Source: read for the hub screen, the row list, the settings definitions and the modals and sections named above.
- Tests: the settings definition and mirror tests and the modal DOM tests exist; no test drives the list.
- Runtime: not exercised.
