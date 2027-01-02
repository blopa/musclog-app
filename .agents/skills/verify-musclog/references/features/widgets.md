---
id: widgets
title: Home screen widgets
summary: Seven home screen widgets for nutrition in two widths, camera and food log shortcuts, an activity heatmap, the cycle day and the balance scores.
area: integrations
platforms: [android, ios]
status: shipped
keywords: [widget, home screen, launcher, nutrition widget, log food widget, cycle widget, heatmap, balance score widget, shortcut]
gates: [cycle lock, app lock]
sources:
  - widgets/
  - plugins/withWidgetDeepLinks.js
  - plugins/withWidgetUpdatePeriod.js
  - constants/widgetDeepLinks.js
  - constants/widgetDeepLinks.d.ts
  - app/+native-intent.tsx
tests:
  - widgets/__tests__/
  - plugins/__tests__/withWidgetDeepLinks.test.ts
  - plugins/__tests__/withWidgetUpdatePeriod.test.ts
testIds: []
settings: [theme_plated, show_training_balance, show_diet_balance, training_balance_excluded_groups, tracking_focus, intuitive_eating_mode, app_lock_mode]
tables: [nutrition_logs, workout_logs, menstrual_cycles, cycle_periods, workout_log_sets, weekly_reviews, nutrition_goals, users, foods, food_portions, user_metrics, settings]
related: [cycle-tracking, home, food-diary, smart-camera, app-lock, health-integrations, progress-analytics]
runtime: [android]
---

# Home screen widgets

## Overview

A widget puts a piece of Musclog on the home screen so a person can see or open it without launching the app first. Seven are built: Nutrition Progress (today's calories and macros), Nutrition Compact (the same figures in half the width), Smart Camera (a one-tap shortcut to the camera), Log Food (a one-tap shortcut to the food diary's add-food sheet), Activity Heatmap (the last 30 days of workouts and food logging), Cycle (the current cycle day, private by default) and Balance Scores (the training and diet balance scores). They are read-only: none of them writes to the database, and none offers a logging button.

## Availability

- Platforms: Android and iOS only. The widget modules are native (`expo-widgets`); `widgets/WidgetSync.web.tsx` and `widgets/resetWidgets.web.ts` are empty stubs, so there is no web equivalent.
- The iOS widget extension needs a Mac build to regenerate; the Android half is committed. Adding a widget or changing one needs `npm run prebuild`.
- Android keeps the widget provider enabled (`enableAndroid: true` in the `app.json` plugin entry). Placements added before a migration must be re-added.
- App lock: the Cycle widget hides its day while a cycle or whole-app lock is on, and shows a "Musclog / Tap to open" shortcut instead. The two Nutrition widgets and the Activity widget ignore app locks (they show totals and day shading, not encrypted records).
- App lock and Balance Scores: a whole-app or progress lock hides both scores, a workout lock hides training and a nutrition lock hides diet. A locked score is never computed. With nothing to show the widget reads "Musclog / Tap to open".
- No subscription, permission or flag is needed.
- After local midnight no widget shows the previous day as today, with the app closed. iOS uses a timeline entry. Android redraws with an inexact, non-waking alarm: within about ten minutes of midnight, or when a sleeping phone next wakes, with a six-hourly redraw as a fallback.
- One look: every widget except Smart Camera and Log Food draws the same card. With a plated theme the Android widget is see-through and draws the app's outlined card with its offset plate, and the figure (score, calories, cycle day) is a tilted sticker; flat themes fill the slot. iOS keeps WidgetKit's own shape.

## Sub-features

- `nutrition-widget`: "Nutrition Progress". Android 4×1; iOS small and medium. Shows the calorie total as a sticker over the goal, and macro bars. States: `ready` or `stale` (stale shows the data's date and "Open Musclog to refresh"; a `ready` snapshot reads as stale from the next local midnight).
- `nutrition-compact-widget`: "Nutrition Compact". Android 2×1; iOS small. The same day's figures as Nutrition Progress in half the width. Android puts the date over a smaller calorie sticker beside three macro bars, each marked in the macro's colour with the short name the Home summary card uses (P, C, F in English; Б, У, Ж in Russian; P, KH, F in German); iOS puts the three macros in a row under the sticker. Same `ready` and `stale` states, same tap target, same intuitive eating dashes. Needs `npm run prebuild`.
- `smart-camera-widget`: "Smart Camera". Android 1×1; iOS small. An app-icon tile (barcode viewfinder over "Musclog") in the theme's colours, with cut corners, an outline, an offset plate and white shadowed lettering on a plated skin (Android; iOS keeps WidgetKit's rounded shape), that opens the camera (accessibility label "Smart camera"). It opens Auto when All-in-one camera is on, otherwise barcode scan.
- `log-food-widget`: "Log Food". Android 1×1; iOS small. The same tile as Smart Camera: on Android an apple with a plus over "Musclog" (flat and plated), on iOS a fork and knife over "Musclog"; its accessibility label is "Log food". A shortcut that opens the food diary on today with the "What did you eat?" sheet already open. It shows no data and logs nothing itself. The diary stays behind its own lock. Not yet verified on a device. Needs `npm run prebuild`.
- `activity-heatmap-widget`: "Activity Heatmap". Android 2×1; iOS small and medium. Shows workouts and nutrition for the last 30 days, shaded by level. Wrapped grids read top-to-bottom within each column, oldest first; the number of grid rows varies by platform. On a later day the squares move along and the new days are empty.
- `cycle-widget`: "Cycle". Android 2×1; iOS small. Shows the cycle day as a sticker beside "Musclog" and "Day", or the private shortcut while locked. From the next local midnight a day count gives way to "Open Musclog to refresh". Always opens the cycle screen.
- `balance-scores-widget`: "Balance Scores". Android 2×1; iOS small and medium. The Home balance card on the home screen. On Android two scores are stacked rows, each a tilted sticker beside its name and band, and a lone score is one large sticker with its name and band beside it (a long name moves above it). On iOS they sit side by side, name over sticker over band. Text shrinks to fit and a band that cannot fit is left out, never cut. A score that is not ready shows "–" with a short note as its band on Android, and the note on the sticker on iOS ("Taking shape", "Log more days", …), never 0. A score follows the two "show" settings and, for diet, intuitive eating; the side the tracking focus leaves out is shown only while it has data (same rule as the Home card, so it can differ from Progress, which hides it by focus). Old values expire to "Open Musclog to refresh": diet at local midnight four days after it was computed, training 28 days after the last session (during a comeback, 28 days after it was computed). Opens Progress. The Android layout was seen on an Android 16 emulator (Pixel launcher); iOS is not yet verified. Needs `npm run prebuild`.

## User navigation

- Add a widget on Android: long press an empty part of the home screen, open the widgets picker, find "Musclog" and drag the widget onto the screen. The displayed names are the `displayName` values in `app.json`: "Nutrition Progress", "Nutrition Compact", "Smart Camera", "Log Food", "Activity Heatmap", "Cycle", "Balance Scores".
- Add a widget on iOS: long press the home screen, tap the add control, search "Musclog", pick a widget and a size, then tap Add Widget. Sizes are those listed in Availability.
- Tap a widget: each one is a link. Both Nutrition widgets open `com.werules.logger://?action=open-nutrition`; Smart Camera opens `open-camera`; Activity Heatmap opens `open-home`; Cycle opens `open-cycle`; Balance Scores opens `open-progress` (`/app/progress`). Log Food opens `open-add-food` (`/app/nutrition/food?open=addFood&openKey=…`). `app/+native-intent.tsx` validates the action and routes it. Smart Camera lands on `/app/camera`, which opens the camera and returns to Home when it closes.
- Remove a widget: long press it and remove it in the launcher's own menu. Musclog has no in-app widget list.

## User journeys

1. Nutrition widget, normal. Log a meal in the app, then look at the home screen. The sticker and figures reflect the day's totals after the next refresh. Tap it: the app opens on the nutrition screen.
2. Nutrition widget, stale. Leave the app closed past local midnight: both Nutrition widgets drop the figures and read the old date with "Open Musclog to refresh". Open the app; the widget shows today.
3. Smart Camera. Tap the widget. The app opens straight into the camera, whether it was closed or in the background. Close the camera: Home.
4. Activity Heatmap. Each square is a day. A darker square means more activity. Tap it: the app opens on Home.
5. Cycle, unlocked. With no lock on the cycle, the widget shows the cycle day. It refreshes when cycle periods, cycle contexts or the cycle record change. Tap it: the cycle screen opens.
6. Cycle, locked. Turn on a cycle lock in Settings → Privacy and app lock. The widget switches to "Musclog / Tap to open". The day is never published while locked.
7. Midnight. With the app closed, the Cycle widget drops its day number, the Nutrition widgets drop their figures and the heatmap moves its days along (an empty square for each new day).
8. Removing data. Clearing app data or restoring a backup clears the widget snapshots before the new data loads.
9. Balance Scores. With training and food logged, the widget shows the two scores and their bands. Tap it: Progress opens. Lock progress: the widget reads "Tap to open".
10. Turn on Plated in the app, in Retro or any other palette. After the next refresh, the Android Nutrition, Activity Heatmap, Cycle and Balance Scores widgets are see-through and show the outlined card with its offset plate; the calorie total, the cycle day and the scores are tilted stickers, the macro bars are outlined and the heatmap squares have dark edges. The camera and food log tiles get cut corners, an offset plate and white shadowed lettering. iOS tilts the stickers inside its own widget shape. With Plated off, the widgets have a solid background and level figures.

## Programmatic interaction

- No routes; widgets are launcher surfaces. The app routes are `/app` (Home), `/app/cycle`, `/app/progress` and the nutrition screen reached from `app/+native-intent.tsx`.
- No `testID`s exist for widgets. Strings come from `lang/locales/en-us/widgets.json`: "Open Musclog to refresh", "Smart camera", "Day", "Tap to open".
- Testing a home screen widget requires a real launcher. Android emulators with a launcher and an iOS device or simulator with a widget gallery are the only places the widget renders.
- Snapshots are plain JSON in the widget storage. Layouts branch on a `state` field, never an empty string. A dated snapshot also carries `expiresAt` (epoch ms of the next local midnight; Balance Scores carries one per row), which the Android layouts compare with the clock. Plated snapshots include serializable skin tokens; older snapshots without them stay flat until the next refresh.

- Intended: the Nutrition widgets show the food day, which starts at the person's day start (`day_start_minutes`, see [food diary](food-diary.md)); the Activity Heatmap and Cycle widgets stay on calendar days.

## Verification

- Without a launcher: Jest covers snapshot building, data loaders, refresh queueing, the Android layout size and the Cycle lock rule (see Verification status).
- Ordering: in wrapped layouts, consecutive dates run down each column before moving right; the oldest day is at the top-left.
- Needs hardware: place each widget on Android and iOS at its minimum size. Switch between Retro Dark, Retro Light and Scope with Plated on and off, check that figures and heatmap cells still fit, and tap each widget to confirm it opens the right screen. The launcher can still round or tint the outside of a widget.
- Lock behaviour: with a cycle lock on, the Cycle widget shows no day number; with it off, the day appears within one refresh.
- Balance Scores: compare each number and band with the Progress card. At the smallest size, check long translations (Spanish, Italian, Russian) and large system text for cut or broken words.
- Midnight on Android: place the dated widgets, turn automatic time off, `adb root`, then `adb shell date 123123592026.40` (MMDDhhmmYYYY.ss). Do not open Musclog. `adb shell dumpsys alarm` lists one `WIDGET_MIDNIGHT` alarm per placed dated widget type, delivered within ten minutes of midnight; no widget then shows a figure of the old day. For a cold process use `kill -9` on its pid (`am kill` may leave it; `am force-stop` cancels the alarms). After `adb reboot` the alarms must be listed again without opening the app.
- Database: no widget writes to any table. Changing a nutrition log or a workout updates the widget on the next refresh.
- Platform difference: iOS widgets refresh on a timeline; Android refreshes when the app writes to the watched tables, and redraws the stored snapshot after midnight.

## Implementation references

- Widgets: `widgets/NutritionWidget.tsx` and `widgets/NutritionWidget.android.tsx`, `widgets/NutritionCompactWidget.tsx` and `.android.tsx` (both Android ones draw `widgets/AndroidNutritionCard.tsx`), `widgets/SmartCameraWidget.tsx` and `.android.tsx`, `widgets/LogFoodWidget.tsx` and `.android.tsx` (both Android shortcut tiles draw `widgets/AndroidShortcutTile.tsx`), `widgets/ActivityHeatmapWidget.tsx` and `.android.tsx`, `widgets/CycleWidget.tsx` and `.android.tsx`, `widgets/BalanceScoresWidget.tsx` and `.android.tsx`.
- Snapshots (pure): `widgets/widgetSnapshot.ts` (nutrition and camera URLs), `widgets/activityWidgetSnapshot.ts`, `widgets/cycleWidgetSnapshot.ts`, `widgets/balanceWidgetSnapshot.ts` (reading copy shared with the Home card: `components/progress/balance/balanceReadings.ts`).
- Data loaders: `widgets/activityWidgetData.ts`, `widgets/cycleWidgetData.ts`, `widgets/balanceWidgetData.ts`, `widgets/absoluteFileUri.ts`, `widgets/cameraArtwork.ts`, and both shortcut tiles' generated images: `assets/camera-widget-layers/` and `assets/log-food-widget.png` (`scripts/generate-camera-widget-art.js`).
- Stickers: `widgets/scoreStickers.ts` and `widgets/scoreStickerGeometry.ts` (Android pictures of the scores, the calorie total and the cycle day).
- Sync: `widgets/WidgetSync.tsx` (owns readiness, subscriptions, refresh and palette snapshots), `widgets/widgetRefreshQueue.ts`, `widgets/resetWidgets.ts`.
- Config: `app.json` (the `expo-widgets` plugin entry lists every widget and its sizes), `plugins/withWidgetDeepLinks.js` (shortcut taps after process death, and `DatedWidgetProvider`, the Android redraw alarm for midnight and for a later food-day expiry), `plugins/withWidgetUpdatePeriod.js` (the list of dated widgets and their six-hourly fallback redraw).
- Deep links: `app/+native-intent.tsx`.

## Gotchas

- Intended: in intuitive eating mode both Nutrition widgets keep the date and labels and show a dash for calories and each macro, with empty progress.
- Intended: widget snapshots never contain `null`. An iOS App Group `UserDefaults` write with a null value throws and crashes boot (`docs/FIXES.md`); use `''`, `0` or a boolean.
- Intended: the Cycle widget ignores the cycle notification privacy setting (someone who adds the widget asked to see the day) but still hides it behind any lock.
- Intended: the Cycle widget has no logging buttons; a home screen tap must not write encrypted cycle data past a lock.
- Intended: Android needs the widget placed again after a data migration.
- Intended: the midnight alarm is inexact. An exact one needs a permission Android 14 withholds by default.
- Bug: the iOS Activity Heatmap has one midnight entry, so after a second midnight without opening the app its squares stay one day along.

## Verification status

- Source: inspected the widget pairs, the snapshot and data modules, the sync module, `app.json`'s widget configuration and the deep-link handling.
- Tests: `widgets/__tests__/` covers snapshots, data loaders, the refresh queue, configuration and the Android layout size; `npm run check-widget-bundles` checks the flat and Plated layouts in both isolated Expo widget runtimes. `plugins/__tests__/withWidgetUpdatePeriod.test.ts` the redraw period and `withWidgetDeepLinks.test.ts` the generated providers.
- Runtime: Android, 2026-12-30, release build on an API 36 x86_64 emulator (Pixel launcher) over adb. Nutrition Progress, Nutrition Compact, Activity Heatmap and Cycle crossed two midnights with the app not opened (once with its process killed and the screen off), kept their alarms over a reboot and showed current figures on reopening; the Cycle tap opened the cycle screen. Other taps, Smart Camera, Log Food, a midnight for Balance Scores and iOS were not exercised.
