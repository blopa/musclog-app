# Musclog — Fixes and Regression Notes

This file records non-obvious production fixes, their root causes, and the conditions under which a
workaround can be removed. Keep the short guardrails in `AGENTS.md`; keep the incident history here.

## A camera that was about to recover showed "Camera unavailable" (2026-12-31)

**Symptom:** the camera area switched to the unavailable screen with Try again (Sentry WORKOUT-NT, `session/recoverable-error`, Pixel 10 Pro, once).

**Cause:** the code is CameraX's `ERROR_OTHER_RECOVERABLE_ERROR`: CameraX is already reopening the camera. `CameraView` and `OpticalScannerCamera` rethrew every vision-camera error into `CameraErrorBoundary`, which unmounts the camera. Found from the report; the error was not reproduced on a device.

**Fix:** both ignore it (`isCameraRecovering`, `utils/cameraAvailability.ts`) and report nothing. Pinned by `components/__tests__/cameraRecoverableError.dom.test.tsx`.

## Saving anything failed: "Native crypto module could not be used" (2026-12-31)

**Symptom:** on Android, adding food failed, and every other encrypted write in that app session would too (Sentry WORKOUT-NS, first seen on 2.24.4). Restarting could make it go away until the next time.

**Cause:** `crypto-js` looks for a random source once, when it is first evaluated, and keeps the answer for the whole session. Phones have none until `react-native-get-random-values` installs it. `database/services/dietQualityCache.ts` (Home's balance scores, since 2.24.3) imported `crypto-js` without it, and native Metro's `inlineRequires` evaluates a module at first use, so whenever the scores hashed their fingerprint before anything had loaded `utils/encryption`, encryption was broken until the app was closed. Reading still worked, because decrypting needs no random numbers.

**Fix:** that file imports the polyfill itself. **Rule:** every file that imports `crypto-js` has `import 'react-native-get-random-values';` above it. Pinned by `utils/__tests__/cryptoRandomSource.test.ts`.

## Android widgets showed yesterday's figures until the app was opened (2026-12-30)

**Symptom:** after midnight the Nutrition, Nutrition Compact, Activity Heatmap and Cycle widgets still drew the previous day. The Cycle widget's bare day number read as today's. Found by reading the code.

**Cause:** only iOS got a timeline entry for midnight. Android stores one snapshot, `expo-widgets` writes `updatePeriodMillis="0"`, and nothing else redrew the widget.

**Fix:** a dated snapshot carries `expiresAt` and each Android layout checks it (the heatmap moves its days along instead). `DatedWidgetProvider`, written by `plugins/withWidgetDeepLinks.js`, sets an alarm for the next local midnight, or for a stored `expiresAt` that comes sooner (a food day that starts after midnight), and redraws; the six-hour update period stays as a fallback for a lost alarm.

**Why this alarm:** an exact one needs a permission Android 14 withholds by default. A six-hour or hourly update period leaves old figures on screen for that long and wakes the phone all day. `setWindow` with the non-waking `RTC` type needs no permission, costs one alarm a day and is delivered within ten minutes of midnight, or when a sleeping phone next wakes.

**Watch out:** call `glanceAppWidget.refresh`, not `onUpdate` or `update`: the Glance fork re-runs the layout of a live session only when `refresh` bumps its revision. A clock or time zone change is picked up by the next six-hourly redraw.

## The height wheel ignored scrolling on the web (2026-12-29)

**Symptom:** on the web, scrolling the feet or inches wheel moved the numbers but kept the old height; only tapping a number changed it. Found by reading the code, not reported by anyone.

**Cause:** the wheel chose its value in `onMomentumScrollEnd` and `onScrollEndDrag`. react-native-web 0.21 calls neither: its `ScrollView` only calls `onScroll`. The web time picker had worked around this in a copy of its own.

**Fix:** both pickers use `WheelPicker` from `platework`, whose web file selects while it scrolls. `WheelPicker.web.tsx` can go when react-native-web calls the two end events.

## Built-in foods carried another product's name and numbers (2026-12-28)

**Symptom:** an AI meal's "prune juice" was logged as clam juice, blackberries at 0 kcal, walnuts as pine nuts. In `data/usda_foundation_foods.json` the description named one food while the name and macros belonged to another.

**Cause:** every row was a USDA Branded product (id, barcode, name, label macros) with a USDA Foundation description attached to it. The script that paired them is not in the repo; the rows suggest it matched on loose words and nearest nutrients, reading a missing value as zero. Matching scores the description too, so the wrong product was picked up by the right words. 82 of 225 rows were wrong, and two more (watermelon, rutabaga) named the right food but held zero or broken label numbers.

**Fix:** those 84 rows are now the food their description names, with USDA Foundation values and SR Legacy where Foundation has none. The boot migration `FoundationFoodReplacement` rewrites a seeded food that was never used or edited; any other loses its `external_id` and keeps its content, and the generic food is added beside it unless that `external_id` already has one. It recognises an old row by its barcode, so it also fixes one restored from an older backup. The old rows are in `data/replacedFoundationFoods.json`.

**Watch out:** `external_id` still names the branded product because the Game Boy's frozen food list is keyed by it, so a lookup by external id must skip a generic food (`hasCatalogueOnlyExternalId`). A barcode-less foundation row is such a food. Nine rows that had no usable numbers stay off the cartridge: adding one would shift every common food's index. A new row needs a name, description and numbers that describe one food.

## The camera widget opened the camera, closed it and opened it again (2026-12-26)

**Symptom:** tapping the Smart Camera widget with the app in the background sometimes showed the camera, closed it, and sometimes showed it again.

**Cause (from reading the code, not reproduced):** on a warm start `app/+native-intent.tsx` returned the raw `?action=open-camera` link, which resolves to `/`. The root layout is a `<Slot />`, so that unmounted all of `app/app`, the camera included, before `app/index.tsx` sent the app back to `/app`. Home's `Linking` listener, its `AppState` listener and the remounted Home each tried to open the camera, and which one won decided what the person saw.

**Fix:** the link is rewritten to `/app/camera`, cold or warm, and that screen is the only opener. Every `?action=` link must be rewritten to a real route.

## An animated Loggy kept the phone busy all the time (2026-12-25)

**Symptom:** on a Pixel 6 showing the empty Workouts screen, the JavaScript thread stayed about 55%
busy and the UI thread about 91% busy for as long as the screen was open. After leaving it, the UI
thread stayed about 60% busy behind Home and Food.

**Cause:** two things. `react-native-svg` 15.16.0 sends a `topSvgLayout` event each time a shape's
bounds change, on the New Architecture whether or not anything listens, so an animated Loggy sent
about 7,000 to 10,000 events a second. And a kept-alive tab stays mounted, so his clock ran on while
another tab was showing.

**Change:** `patches/react-native-svg+15.16.0.patch` stops the event on Android and on iOS with the
New Architecture, and `useLoggyClock` stops on a tab that is not showing (`ScreenFocusContext`). The
patch means `onLayout` on a shape (`Path`, `G`, …) never fires; the root `Svg` still has it.
`utils/__tests__/reactNativeSvgLayoutEventPatch.test.ts` pins both. Drop the patch when the library
sends the event only to a listener. The iOS half has not been built or run.

**Measured** (release builds, empty data, two alternating runs): Workouts JavaScript 55% to 0% busy
and UI thread 91% to 65%; Home and Food UI thread 60% to 13%. Tap latency did not improve. The Food
tap went from about 75 to 100 ms, with the same processor cycles spent at a lower clock speed: the
phone no longer stays fast because it is never idle.

## Switching tabs was slow to show anything (2026-12-25)

**Symptom:** on a Pixel 6, Workouts took about 170 ms and Home about 190 ms from finger up to the new
screen, and a held bottom bar button showed nothing for about 310 ms.

**Cause:** `useHomeShell` called `useRootNavigationState`, which re-renders its caller on every
navigation change. A tab screen stays mounted, so all of Home re-rendered inside the commit that swapped
screens (1,890 components on web, 510 without it). The bottom bar buttons had no pressed state.

**Change:** Home no longer reads the navigation state: it is a screen inside the navigator, so the
navigator it waited for is always there. An ESLint ban keeps the hook to the two entry redirects. The
bar's buttons fade on touch, and in flat themes Android draws an undelayed ripple.

**Measured** (release builds, empty data, flat look, median of 7 taps, two alternating runs of each):
Food about 97 to 63 ms, Workouts 170 to 115 ms, Home 187 to 154 ms, feedback on a held button 310 to
25 ms. What remains is the screens re-rendering on focus and blur, and each screen drawing its own bar.

**Then the Food and Home re-renders.** Every one left was state set to an equal value or a reload of
nothing: `useWeeklyReviewStatus` and `useComebackOffer` stored an equal new object on focus,
`useFoodDiarySelection` cleared an empty selection on blur, and `useFreshStart` reloaded on focus,
which re-renders even with no season to load. The first two keep the previous object (`keepIfEqual`),
the third returns the state unchanged, and the fourth reads through `useTableQuery`, so it reloads
when a table it counts is written. On web a switch went from 2,676 (Food) and 5,166 (Home) component
renders to about 590, with neither screen re-rendering.

Anything a mounted tab does on focus or blur is paid by every switch: store a value only when it
changed.

**Then one shared bar.** Each of the seven tabs with a bar drew its own, and every mounted copy
re-rendered on a switch because it reads the path. The tab navigator now draws one (`tabBar`), a tab
screen uses `ScreenLayout`, and `TAB_ROUTES` says which tabs have the bar; Progress and Settings still
have none. Pushed screens keep their own. A trap: the tab area grows while the bar is away, so a hidden
tab's list scrolled to the bottom clamped and came back higher up (seen on the phone). A hidden tab
with a bar now pads itself by the bar's last height while a tab without one is showing
(`renderTabsLayout`, `TabKeepAlive`). Measured the same way but in the Retro look, so not comparable
with the figures above: medians of six runs before and six after, over three builds of the shared
bar, were Food 124 to 93 ms, Workouts 166 to 141 ms and Home 155 to 131 ms. Single runs vary with the
processor's clock speed, and one of the last pair showed no gain on Food.

## Android closed at launch: "Tried to access a non-existent registry" (2026-12-23)

**Symptom:** 2.22.12 crashed on every Android launch (Sentry WORKOUT-NQ, fatal, thrown from
`RNGestureHandlerRootHelper` when the root view attached).

**Cause:** `react-native-gesture-handler` 3.3.0 passes `globalThis._RNGH_MODULE_ID` to its Android
`GestureHandlerRootView`. That global is installed when the library's TurboModule is created, and the
root view's file never loads it: it relied on something else having done so. Native Metro uses
`inlineRequires` (b075ae55e), which turns the library's imports of the module into requires on first
use, so at the first render nothing had loaded it, the view got no module id and looked up registry
`-1`. It was reproduced with a release APK on an emulator.

**Change:** `patches/react-native-gesture-handler+3.3.0.patch` adds a side-effect import of
`NativeRNGestureHandlerModule` to `GestureHandlerRootView.android.tsx`, which `inlineRequires` leaves
in place. `utils/__tests__/gestureHandlerRootViewPatch.test.ts` pins it.

**Remove when:** the app is on `react-native-gesture-handler` 3.4.0 or later, whose root view asks
the module for its id (`getModuleId()`). Expo SDK 58 pins `~3.3.0`, and the upgrade needs a release
build checked on a device.

## Cycle dates shifted a day after the device timezone changed while the app was open (2026-12-22)

**Symptom:** QA entered a period, a note and a mood on 29 March in Europe/Amsterdam, switched the
browser to Pacific/Honolulu without reloading and exported the cycle CSVs: every date was one day
earlier (28 March, period start 5 January instead of 6 January). After a reload the same export
showed the entered dates again. The appointment summary read the same state.

**Cause:** `CycleRepository` already re-anchors each period, day log and context to the calendar day
it was entered on and keys its DTO cache by the viewer's zone (2026-12-21), but that happens only
when a record is read. `MenstrualCycleProvider` and `useCycleMoods` read on a WatermelonDB emission,
so the records already in React state kept the midnights of the old zone, and the exports and the
calendar formatted them in the new one.

**Change:** `useViewerTimeZone` (`hooks/useViewerTimeZone.ts`, a `useSyncExternalStore` over
`viewerTimeZoneKey()` in `utils/timezone.ts`, re-checked only when the app returns to the
foreground, never on a timer) gives the provider a zone key that is part of the dependencies of the
periods, contexts, day-log and mood reads, so a new zone re-reads and re-anchors all of them. It
runs only while a cycle is tracked. A zone changes while the phone is away from the app (travel,
settings), so the foreground check covers it; an interval would only spend battery.

**Checked and fine:** the food diary and body metrics already keep each record on the day it was
entered: every `nutrition_logs` and `user_metrics` row carries its own `timezone`, day grouping and
range filters apply it per row (`utcNormalizedDayKey`, `dayKeyRange.filterRecords`), and the range
bounds are the viewer's calendar days on purpose. `userMetricTimezoneTravel.integration.test.ts`
pins it for weigh-ins recorded west and east of the viewer.

## The scroll cue drew over the footer button again, fade included (2026-12-21)

**Symptom:** on Android, in Retro with the plated skin, food search → pick a result opened Food details
with the "more below" chevron and its fade drawn over the top of "Add to Lunch · Today". The
screenshot showed the footer itself laid out correctly (its plated top rule, then the button one
padding below), while the cue sat about 40dp lower than layout puts it. The same flow on the web
build put the cue exactly above the rule.

**Cause (not established):** the first suspect was the Reanimated `entering`/`exiting` layout
animations the cue and the footer fill had used since `f00fb73a1` (2026-12-13): a layout animation
places the native view itself, and the same animation had already caused the blank screen on close
(2026-12-14 below). A device test did not confirm it. On a Pixel 6 (Android 17, debug build of
`9a9f792d1` with a `.qa` app id, plated skin), food search → pick → scroll part way, to the end and
back put the cue above the footer rule with the old animated code too, and the installed 2.21.6
release (flat skin) also placed it correctly. The second suspect is a stale `footerHeight`: the
screenshot shows the date field through the footer below its rule, where the fill sized from
`footerHeight` should hide it, and before 2.20.21 the cue itself was positioned from that height. The
version that took the screenshot is not known.

**Change (defensive):** no layout animation on the cue path. `ScrollCueFadeIn` (now in
`platework/src/hooks/useScrollFade`) fades opacity only, through a shared value and
`useAnimatedStyle`, and is used by the cue and by `FullScreenModal`'s footer fill; nothing animates position. The cue still fades in; it now disappears
at once when the end is reached. `components/__tests__/scrollCue.test.ts` fails when
`useScrollFade.tsx`, `PinnedFooter.tsx` or any file rendering `{FadeIndicator}` or a
`topAccessory` uses `entering`, `exiting` or `layout` again. Checked on the web build: the cue sits
above the button in the same flow and fades from 0 to 1 over about 200 ms.

**Not proven:** the overlap was not reproduced on a device with either version, so this change is
not shown to fix it. Reproducing needs the app version and phone that took the screenshot.

## The scroll cue overlapped the food update button (2026-12-19)

**Symptom:** after opening a logged food and tapping Edit, the scroll-down cue appeared over
“Update food” on Android. A previous fix moved the cue into the footer, but positioned it outside
the footer's bounds; Android can fail to deliver touches to children outside their parent.

**Fix:** `PinnedFooter` (then `BottomButtonWrapper`) reserves space inside its bounds for the cue while measuring only
the footer body in `onLayout` so scroll-view `paddingBottom` is not inflated by the cue spacer,
and `useScrollFade` keeps its positioning container stationary while the cue fades. `FullScreenModal`
reserves no cue space when the cue is disabled. `components/__tests__/scrollCue.test.ts` guards the
footer bounds and height measurement; the food edit flow was also checked in a fresh web export,
where the cue sat above the button and the update completed.

**Not proven:** the precise cause of the reported Android overlap, or whether the change fixes it
on the affected device. No Android device was available for that verification.

## Steps were added up from raw health records (2026-12-19)

**Symptom**: Sentry `Failed to read Steps from Health Connect (ARGUMENT_VALIDATION_ERROR)`, build
2.21.6+414, one Samsung phone. The same code also added every raw step record together, so a phone
and a watch that counted the same walk were both counted.

**Fix**: the day totals come from the health store, which merges overlapping sources:
`aggregateGroupByPeriod` on Health Connect and a `cumulativeSum` statistics collection on HealthKit.
Do not go back to summing records. Days inside the sync lookback are rewritten with the new total;
older days keep the old one.

**Not proven**: the cause of the Sentry event. A stored record the Android client refuses to decode
is a guess; the total query does not decode records, so it should avoid that case.

## The website's Retro font and patterned background appeared seconds after every page (2026-12-18)

**Symptom:** on musclog.app with a Retro theme (or the background switched on), every page painted with
the system font and a plain background, then a few seconds later the headings switched to Rubik and the
pattern appeared. Every navigation is a full page load, so it happened on every page.

**Cause:** neither existed in the static HTML. The Rubik face was injected by expo-font's `loadAsync`
from `useDisplayFont`, which runs only after the bundle downloads and hydrates; the pattern was
`MemphisBackground`, which reads `useTheme()`, and the static export can only render the default theme
(flat, no background), so it appeared only after hydration resolved the visitor's theme. HTTP caching
could not help: the file was discovered late, not slow.

**Fix:** `+html.tsx` declares the display font with a static `@font-face` (`utils/webDisplayFont.ts`,
file in `public/fonts/`, byte-identical to the native copy in `assets/fonts/`), and the pre-paint script
preloads it for skins that have a display font. `useDisplayFont` waits for a face the page already
declares (`platework/src/utils/declaredFontFace.web`) instead of injecting a second one, since expo-font only
recognises faces it injected itself. The website draws `SiteBackground`, plain SVG coloured by per-theme
CSS variables (`siteBackgroundCss`), shown by the `data-background` attribute the pre-paint script sets
from the mirror (and `ThemeProvider` keeps in step), so both are on the first paint with JavaScript
blocked. Pinned by `components/website/__tests__/siteBackground.test.ts`, `utils/__tests__/themePrepaint.test.ts`,
and in `platework` by `__tests__/hooks/useDisplayFont.test.tsx`, `__tests__/utils/declaredFontFace.web.test.ts`.

## The full Jest run took 10 minutes on CI and swapped a 16 GB Mac (2026-12-18)

**Cause:** `test:ci` ran `--runInBand`, so the PR check ran all 1,500 test files one after another on one core (614 s of a 15-minute job, measured on run 50174210902), next to lint and typecheck in the same job. Locally, `npm test` was `jest --watchAll`, which starts by running every file, with Jest's default of one worker per core minus one: on 8 cores that is 7 workers, and each grew to about 3 GB over a full run. 7 × 3 GB does not fit in 16 GB, so macOS filled its 17 GB of swap and the workers sat waiting on it (about 5 CPU-minutes used in 22 minutes of wall time, and tests such as `EditPastWorkoutDataModal` hit their 5 s timeout). The slowdown was memory, not compute.

**Fix:** `jest.config.js` caps workers at half the cores and recycles a worker between files once its JS heap passes 1 GB (`workerIdleMemoryLimit`). `npm test` is now `jest --watch` (only files related to changes since the last commit; `a` runs everything). `test:ci` no longer forces one process: `pr-checks.yml` runs lint, types and four `--shard=i/4` test jobs in parallel (each with `--maxWorkers=100%`, overriding the local cap) and a final job named `Tests, lint, and types` that fails unless all of them passed, so a branch rule that requires that name keeps working. **Not a fix, deliberately:** running only the tests of touched files on CI. 194 test files read the repo's own sources from disk (`deslopGuards`, `appLockCoverage`, `cameraCallToActionGuards`, …), which Jest's import graph cannot see, so a changed-files run would skip exactly the guards written for the file you edited. The two numbers (1 GB, half the cores) were chosen from the swap evidence, not tuned: nobody has timed a full run with them yet, so compare the next run with 614 s serial.

**Removal condition:** none for the shards. Revisit the 1 GB limit only if a full run recycles workers so often that it is slower than without it.

## A component test timed out on GitHub only, after unrelated test files moved (2026-12-29)

**Symptom:** test shard 2 of 4 failed on GitHub while the same shard passed locally. Run locally on Node 26 with four workers on two cores, the first two tests of `ExternalMealPlanModal.dom.test.tsx` failed: the first with "Exceeded timeout of 5000 ms", the second because the first had left its screen mounted. The cause below comes from that local run; GitHub's own log was not read.

**Cause:** 115 `jsdom` suites mock `useTheme` with a factory that calls `require('@/theme')`, so the theme and the database code behind it are compiled and loaded during the first render, inside the first test's own time limit. That test took 3.1 s on two free cores with an empty cache and 0.3 s with a warm one; four workers sharing two cores push it past 5 s. The test had not changed: adding and removing test files changes which files share a shard, and so which suite pays for the cold cache.

**Fix:** `jest.setup.jsdom.js` sets a 15 s limit for every `jsdom` suite. A suite needs no `jest.setTimeout` of its own for this reason.

**Removal condition:** none while suites load the theme from inside a mock.

## Logging an online search result saved the food again every time (2026-12-17)

**Cause:** the food details sheet looked for a matching local food only after a barcode scan, never for a search result, so every log of the same Open Food Facts, USDA or Musclog product created another `foods` row with its own private serving portion.

**Fix:** the sheet and `FoodMealTrackingActionService` now reuse a food that matches by barcode or external id. The rows already on people's phones are merged once by the boot task `DuplicateFoodMerge` (`runOnce`): only copies of one product (same source and barcode or external id) with the same name, brand, basis and numbers, and no conflicting description, density, nutrient or own photo. Diary entries, meal ingredients, saved-for-later items, remembered AI picks and portions move to the kept copy (a favorite, else the oldest) and the others are soft-deleted. Restoring an older backup removes the done flag, so it runs again on that data. Keep it for as long as databases written before the fix can be opened or restored.

## Apple Health body fat read and written as a whole percentage (2026-12-17)

**Cause:** HealthKit's percent unit (`HKUnit.percent()`, the `'%'` unit of `@kingstinct/react-native-healthkit`) runs from 0 to 1, unlike Health Connect's 0 to 100. The iOS sync treated it as 0 to 100: `DataValidator` (minimum 2) skipped every body fat sample from a scale or another app, and Musclog's own writes showed in Apple Health as 2,000% for 20%. The new quick setup prefill would have stored 0.2% and, once corrected on its own, the sync's cleanup pass would have deleted that row, because the same sample failed validation there.

**Fix:** every read and write goes through `HealthKitBodyFatConverter` (`services/healthDataTransform.ts`). A quantity above 1 is one of the earlier whole-percentage writes, still in people's Apple Health, so it is read as it stands; dividing or multiplying it again would delete the local row it belongs to. Keep that branch for as long as those samples can exist.

## Health prefill, lookback, units, ascending order and metric write-back bugs (2026-12-16)

Five bugs surfaced while making quick onboarding health-first:

- **Health prefill read before permission was asked:** `getHealthBodyMetricsPrefill` (`hooks/useHealthBodyMetricsPrefill.ts`) previously called `fetchHealthBodyMetrics` whenever local metrics were empty, reading HealthKit / Health Connect before the user had granted permission. It now checks `healthConnectService.hasAnyPermission()` first, while quick setup asks explicitly via `HealthPrefillCard` → `requestHealthProfileAccess()` on `quick-body-stats.tsx`.
- **Flat 90-day lookback missed older height (and Android 30-day history limit):** `services/healthBodyMetricsPrefill.{android,ios}.ts` previously queried `Weight`, `Height` and `BodyFat` with the same 90-day window, missing adult heights recorded years earlier. Lookback windows now live per type in `data/rules/nutrition.json` → `healthPrefill` (`weightLookbackDays: 365`, `heightLookbackDays: 7300`, `bodyFatMaxAgeDays: 90`, `skipMaxWeightAgeDays: 90`). On Android, `services/healthConnect.ts` checks `getFeatureStatus(HealthConnectFeature.READ_HEALTH_DATA_HISTORY)` (`isReadHistoryAvailable`) and `requestHealthProfileAccess` requests `READ_HEALTH_DATA_HISTORY_PERMISSION` only when supported (keeping it out of `REQUIRED_PERMISSIONS` and `grantedAny`).
- **Units reset to `metric` on Continue:** `personalized-preferences.tsx` initialized `useState<Units>('metric')` instead of `useSettings().units`, and `personalized-body-stats.tsx` used `setupData.units ?? 'metric'` instead of reading the stored units setting. Both now resolve `saved.units ?? storedUnits` from that setting, and quick setup dropped `quick-preferences.tsx` so units come straight from it (locale default).
- **Android `readRecords` ignored `ascendingOrder`:** `HealthConnectService.readRecords` (`services/healthConnect.ts`) only forwarded `pageToken` and `pageSize`, dropping `ascendingOrder` when callers asked for newest-first (`{ pageSize: 1, ascendingOrder: false }` in `readNewest`). It now forwards `ascendingOrder` when defined.
- **Prefilled Health values saved as "now" without `externalId`:** Onboarding previously saved prefilled metrics via `upsertTodayMetric` (`Date.now()`, no `external_id`), so Health sync treated them as new local measurements, wrote duplicate copies back to Health, and re-imported the original Health records as duplicate weigh-ins. `fetchHealthProfile` now keeps each sample's measured date and `externalId` (HealthKit `uuid` / Health Connect `metadata.id`); an untouched prefilled field keeps that reading (`enteredReading`, `utils/healthProfilePrefill.ts`), which `persistFitnessProfile` (`utils/fitnessProfilePersistence.ts`, used by the quick setup too) matches with `UserMetricService.findByExternalId`, while edited values drop `externalId` and stamp the current time.
- **Saved again on a second visit (found in review):** going back to the quick body screen, or Edit on the results, saved the values already on screen as a new weigh-in dated now and wrote it to Health. `quick-body-stats.tsx` now saves only a value that was typed or came from Health in that visit, and a typed value replaces today's entry.

## Locally served web exports sent production errors to Sentry (2026-12-15)

**Symptom** (Sentry WORKOUT-NF, `AsyncRequireError` loading a `/_expo/static/js/web/workouts-*.js` chunk from `http://localhost:8081`, release `Musclog - Lift, Log, Repeat@2.20.13`, `environment: production`, `level: fatal`, context `app.errorBoundary`): a local web export served on `localhost` filed a production crash when a lazy route chunk failed to load.

**Cause**: exported web builds (`npm run build-android-web`, `npm run screenshots:build`, `npm run web:serve-build`, Playwright and `verify-musclog` runs) compile with `__DEV__` off, so `isProduction()` returns `true` and `sentry-init.ts` started Sentry with `enabled: true` and `environment: 'production'` whenever `.env` supplied `EXPO_PUBLIC_SENTRY_DSN`.

**Fix**: `sentry-init.ts` now gates live production reporting (`isLiveProduction`) on `!isLocalWebHost()` (web loopback hosts `localhost`, `*.localhost`, `127.0.0.0/8`, `::1`, `[::1]`, `0.0.0.0`, and `file:` origins) and `EXPO_PUBLIC_SCREENSHOT_MODE !== '1'`. Locally served exports and screenshot builds stay off unless `EXPO_PUBLIC_SENTRY_IN_DEV=1` is set, in which case they report under `environment: 'development'`. Pinned by `utils/__tests__/sentryDevBuild.test.ts`.

## A release build on an iOS simulator reported an app hang (2026-12-19)

**Symptom** (Sentry WORKOUT-NN): a 2 to 2.8 second app hang six seconds after launch,
`environment: production`, on a simulator, with the main thread waiting in its run loop.

**Cause**: a release build compiles with `__DEV__` off, so on a simulator it passed for live
production. A simulator's timing says nothing about a phone, and no App Store build runs on one.

**Fix**: `sentry-init.ts` leaves an iOS simulator out of `isLiveProduction`, which keeps both SDKs
from starting unless `EXPO_PUBLIC_SENTRY_IN_DEV=1`. Android emulators still report, since people do
run released builds on them. Pinned by `utils/__tests__/sentryDevBuild.test.ts`.

## Creating a custom food flooded the console with "Maximum update depth exceeded" (2026-12-15)

Opening Create custom food mounted `PortionSizesPickerModal`, which logged the error over and over
and left the red error snackbar on screen. `useFoodPortions` built its `portions` array fresh on every
render (`[...first.portions, ...more.items]` and a `filter`), the modal's effect that read each custom
portion's usage was keyed on that array and ended in `setUsageSummaries({...})` with a new object, so
every run caused a render, a new array and another run, each with its database queries.

`useFoodPortions` now memoizes `globalPortions` and `portions`, so the array only changes when a page
lands. The modal reads usage through `useKeyedAsync` keyed on the memoized custom portions, keeps the
names and formats the sentence at render (a language change needs no reload). Pinned by
`hooks/__tests__/useFoodPortions.test.ts` (same array across renders) and
`components/modals/__tests__/PortionSizesPickerModal.dom.test.tsx`, which hangs on the old code.
Any hook that returns a list must return a stable one while its inputs are unchanged.

## The food diary stayed dimmed after a day change or coming back to it (2026-12-15)

After switching the diary date, or returning to Food from another tab, every card, button and plate on
the screen was drawn with muted colours (the screenshot shows Yesterday dimmed and Today normal). The
cards looked like roughly half to two thirds opacity over the page. Reported on a phone with Kinetic
Retro dark.

The first `SkeletonCrossfade` faded the data in: its wrapper was an `Animated.View` with an animated
opacity style while the hand-off ran, and the style was dropped 220 ms later by a JS timer. Reanimated
4.7.1 does not undo a detached animated style (`TODO(future): revert changes when animated styles are
detached` in `AnimatedComponent.native.tsx`), and with `FORCE_REACT_RENDER_FOR_SETTLED_ANIMATIONS` it
copies the value it last saw into React state (`settledStyle`) every 500 ms. The animation runs on the
UI thread and can start late (the diary has just been mounted); the timer is wall clock. When the timer
wins, the style is removed while the opacity is still below 1 and that value stays. That is the likely
mechanism, inferred from the library source and the symptom.

**Fix:** the data is a plain `View` and is never animated; the skeleton overlay is the only animated
view, it carries its animated style from mount until it unmounts, and the same timer removes it (a
skeleton that vanishes a few frames early is cosmetic, a dimmed screen is not). The blend is the same
where the skeleton is opaque, because a skeleton at alpha `1 - p` over data at full opacity is
`(1 - p) * skeleton + p * data`. Guard: `__tests__/components/SkeletonCrossfade.test.tsx` in `platework` mocks
Reanimated so an animated style is observable and fails on any `Animated.View` that loses it while
mounted; before the fix it reported three detaches across a loading, hand-off, loading-again cycle.

**Not covered:** not reproduced on a device (none was attached), so the timing above is not measured.
The 2.20.13 build had no `SkeletonCrossfade` (its data sat in `AnimatedContent`, which keeps its animated
style for as long as it is mounted), so if the same dimming shows in 2.20.13 it has another cause. The
other screens that use `AnimatedContent` are unchanged.

## The food diary flashed its skeleton twice before the data (2026-12-15)

Opening Food showed the skeleton, an empty screen for a few milliseconds, the skeleton again and then
the data (reported on a phone with Kinetic Retro dark; reproduced on the web build in the default
light theme, so it is not a Retro problem).

`isScreenLoading` was `isLoading || isResolvingRelations`. `isLoading` comes from the nutrition hooks;
`isResolvingRelations` was a `useState(false)` that an effect keyed on `logs` set to true, after the
render in which the logs arrived. That render had `isLoading` false, the flag still false and the
resolved entries still empty, so React committed and painted it: the skeleton unmounted and the real
content mounted inside `AnimatedContent`, which starts at opacity 0 (nothing visible). Then the effect
set the flag, the skeleton came back for as long as it took to read and decrypt every log, and the
content mounted a second time and faded in again. Sampled once per animation frame on the dev web
build: skeleton, blank, skeleton, blank, fade-in, data. The effect is from January; the skeleton that
mirrors the loaded layout (2026-12-14) is what made the gap easy to see.
`local/no-set-state-in-effect-wrapper` did not report it because it skipped every async helper, and
`resolve()` sets state before its first `await`.

**Fix:** `useResolvedDiaryLogs` stores each resolved result with the `logs` array it was computed for
and derives `isResolving` in render by comparing the two, so no render has new logs that are not yet
resolved and report themselves as loaded. `SkeletonCrossfade` hands the skeleton to the data: the data
mounts under the skeleton, which stays as an overlay and fades out over `SKELETON_CROSSFADE_MS`, so a
flash that still happens is a blend instead of a blank. The lint rule now follows an async helper up
to its first `await`; the 13 files that predated the check were fixed afterwards (below) and the
exemption list is gone. Guards:
`hooks/__tests__/useResolvedDiaryLogs.test.ts` (no render with new logs and `isResolving` false),
`__tests__/components/SkeletonCrossfade.test.tsx` in `platework` (never neither layer, no remount),
`components/nutrition/__tests__/foodScreenLoadingGate.test.ts` (the screen keeps both) and
`eslint-rules/__tests__/noSetStateInEffectWrapper.test.ts`.

**Day change (same day, later):** `useNutritionLogs` had the same gap, so a change of date passed through one render of the old day's logs with `isLoading` false before its effect raised the flag. It now derives `isLoading` from the request it last loaded (`visible && (isReloading || loaded?.request !== request)`), so the first render of a new date, or of a modal shown again, is already loading; a reload of the same request (an observer emission or `refresh()`) still raises the flag, as before. Its loads are latest-wins (a superseded read is dropped; without that, a late read of the old day would have left the new one loading forever) and commit once, instead of one setter at a time across awaits. The loading half of the pattern is the shared `useKeyedAsync(input, load, initial, { scope })` (`hooks/useKeyedAsync.ts`), which `useResolvedDiaryLogs` now uses. Guards: `hooks/__tests__/useNutritionLogs.test.ts` (three of its tests fail on the old hook: no render with a new date and `isLoading` false, a late superseded read, the hide and show window), `hooks/__tests__/useKeyedAsync.test.ts`.

**The 13 legacy files (2026-12-15):** every file that `ASYNC_EFFECT_PREFIX_LEGACY` exempted now derives its loading flag, and the list and the rule's `checkAsyncPrefix` option are gone. `useEmpiricalTDEE`, `CheckinDetailsModal`, `useEditRecord`, `useDefaultNutritionGoals`, the food-specific portions load of `useFoodPortions`, the suggestions and meal cards of `FoodSearchModal` (`useSuggestedFoods`, one shared `toLocalFoodItem`), the serving unit and meal nutrients of `FoodMealTrackingDetailsModal` (`mealDetailsLoad.ts`) and `useMealCards` load through `useKeyedAsync`; `useMealCards` and the modal's meal cards show `previous` because a changed meal re-reads while its cards stay on screen. `useFoodPortions`' two page loaders became one keyed page state. `useChatMessages` derives `isLoading` from `loadedContext` and refuses `loadMore` for a context that has not loaded; `OpticalScannerCamera.web` seeds its status from `[active, attempt]`; `workout-summary` and `useWeightPrediction` lost redundant setters. `useNutritionCheckins` had no consumer and was deleted. **A bug the old code hid:** in `FoodMealTrackingDetailsModal` the meal amount was re-seeded by the same effect that loaded the nutrients, so a change of units or language overwrote what the person had typed; the typed amount is now its own state keyed on the meal alone, and the loaded default sits under it. `useNutritionLogs` lost its unused modes (`meal-type`, the paged "all logs" mode, `loadMore`, sorting), reads through `database/nutritionLogsRead.ts` and returns a typed result per mode; a failed read settles with that mode's empty result (nutrients included), a refresh during a load supersedes it instead of being dropped, and the observer's first emission (the current rows) no longer triggers a reload.

**Not covered:** the day change on the food screen was not re-measured in a browser (the hook tests pin the render sequence, not the paint).

**`useKeyedAsync` finished (2026-12-15):** `useNutritionLogs`, `useFoodPortions` and `usePaginatedDataLog` had each hand-rolled the latest-wins load because `refresh()` is awaited by about fifteen callers and the shared hook could neither be reloaded nor wait for the result. `reload()` now returns a promise that resolves once the next result has landed, a `null` input means nothing to load, and `onError` replaces the try/catch and `console.error` six loaders carried (the hook reports once through `handleError`, no snackbar). A loader that still catches hides the failure from Sentry. Test pattern: `await act(async () => { await reload() })` deadlocks, because the generation bump is not flushed inside that act; start it in a synchronous `act`, then await the promise in an async one.

**Presentation out of the load key (2026-12-15):** the data-list hooks and `useMealCards` once passed the theme, `t` or the units into `useKeyedAsync`'s input, and `mealDetailsLoad` took `locale`, `units` and `t`, so a language, theme or unit change re-read the database and flashed the list's skeleton. The input is now only what the data depends on; translated labels, formatting, icon colours and unit conversion happen at render time (`present` in `usePaginatedDataLog`, a `useMemo` in `useMealCards`, `ingredientLabels` for the meal's ingredients). `keepPrevious` was replaced by the hook's `previous` field (the last settled value of any input), so `value` keeps its one rule: it belongs to the current input or is `initial`. Never join primitives into a string to dodge the `Object.is` comparison; memoize an object. `loadMore` of the two paging hooks went through the render's `isLoadingMore`, so two calls in one tick fetched the same page twice; `useAppendedPages` guards with a ref keyed on the first page.

**Data management filters (2026-12-15):** the exercise list's muscle-group chips named fine-grained muscles, so nine of the 17 matched nothing in the bundled catalogue and `abdomen` (66 exercises) had no chip. The chips are now families of stored names derived from `Record<MuscleGroup, chip>` (see `docs/RESEARCH.md` → Data-list filters and search). The wrapper modals' `dayGroups as DataLogModalData['dayGroups']` casts hid two real `null` versus `undefined` mismatches (`goalTargetWeight`, `checkinTargetWeight`, `checkinTargetBodyFat`); the display item type now allows `null`.

## Opening a full-screen modal showed it, dismissed it and showed it again (2026-12-15)

Reopening Settings → Backups and data, after opening Manage metrics data inside it and closing both,
slid the sheet up, down and up again (reported on a phone).

`FullScreenModal` gives every open a fresh React Native `Modal`, the workaround for the ghost native
window of [react-native#29455](https://github.com/facebook/react-native/issues/29455). It bumped the
`key` from a `useLayoutEffect`, which runs after the commit that already turned `visible` on. So each
open mounted the native modal (the slide-in starts), then replaced it in the same task: the first one
dismissed, a second presented. Whether the first presentation reached a frame depends on how long the
second render takes, so a modal with a big tree such as Backups and data shows it and a light one
mostly does not. Every open also mounted the whole content twice and ran its open-time loads twice.
The phone that reported it runs Kinetic Retro, where every full-screen modal also builds a
`MemphisBackground` (a react-native-svg pattern of about 1,100 grain specks plus four art paths, added
2026-12-14), which makes each native mount expensive and the extra one easy to see.

**Fix:** the key is chosen in the render that turns `visible` on (`useKeyedState` keyed on `visible`,
bumped only when it becomes true), so there is one presentation per open and still a new instance for
each. `components/modals/__tests__/FullScreenModal.remount.dom.test.tsx` counts native presentations
per open and fails on the old layout effect (two per open).

**Guard against a repeat:** an ESLint entry in `RESTRICTED_SYNTAX` (`eslint.config.js`) rejects a `key`
on any `Modal` outside `FullScreenModal.tsx`, so a copy of the pattern in another modal fails lint, and
that test fails if `FullScreenModal` ever presents more than once per open. A new modal shell that must
be fresh per open gets the same test.

**Not verified on a device:** the sequence is pinned in Jest only. Why it showed up after the metrics
flow and not on the first open was not established (the reporter's data, 5,600 metric rows read 20 at a
time in SQL, ruled out the query); the emulator available here did not boot (`emulator` crashed on
start), so the new key logic still needs a run on a phone, Android and iOS.

## Closing a modal flashed a blank screen (2026-12-14)

Closing a full-screen modal (Android Back or its own button) removed all of its content at once and
left an empty window holding only the "more below" chevron, until the window finally slid away. Since
`f00fb73a1` (in the 2.20.8 tag) the cue has a Reanimated `exiting` animation. When a removed subtree
holds one, Reanimated deletes everything else at once and keeps the exiting view **and every
ancestor, the modal's native window included**, until the animation ends. Any `exiting` animation on
screen inside a closing modal does this, not just the cue. (Since 2026-12-21 the cue itself has no
layout animation; the wrapper stays for the others, such as `NavOverlayFrame` and `LoggyCameo`.)

The themed `Modal` (`Modal.tsx`, `Modal.ios.tsx`) wraps its content in `SkipExitingOnClose`:
`LayoutAnimationConfig skipExiting` around a `View` with `collapsable={false}` (a flattened view has
no native tag for Reanimated to check). It skips exit animations only when that whole content
unmounts. Jest has no native views, so
`components/__tests__/modalExitAnimations.test.ts` only pins the wrapper. Reproduced and verified on
an Android 36 emulator with `adb shell screenrecord` (about 0.2 s blank before the fix); not run on
iOS.

## The keyboard preload hung iOS just after launch (2026-12-12)

An iPhone reported a 5 to 6 second app hang a few seconds after launch (`WORKOUT-NE`, 2.19.7). The
main thread was inside `preloadKeyboardIfNeeded`, which `react-native-keyboard-controller`'s
`KeyboardProvider` runs by default: it adds a hidden `UITextField`, focuses it and blurs it to warm
up the keyboard. That is synchronous UIKit work on the main thread while the app is still starting,
and upstream reports the same hang
([#1202](https://github.com/kirillzyusko/react-native-keyboard-controller/issues/1202)).

The provider is now mounted with `preload={false}`, so iOS builds the keyboard when a field is first
focused; that first focus can be slower, above all soon after a restart. Android and web never
preloaded. Upstream [#1754](https://github.com/kirillzyusko/react-native-keyboard-controller/pull/1754)
moves the wait for the keyboard service off the main thread and was still open; turning the preload
back on needs a release that has it and a device run. Not reproduced here (it needs an iPhone).
Pinned by `components/__tests__/keyboardPreloadGuard.test.ts`.

## Dark-mode visitors saw the light app screenshot on the home page (2026-12-12)

The static export renders with the light scheme, since a server has no system setting.
`react-native-web`'s `useColorScheme` already answers `dark` on the browser's first render, so for a
`system` visitor in dark mode the hydration render computed Depth while the DOM held the light
capture. React does not patch a mismatched attribute, and later renders computed the same value, so
`src` stayed light until the theme changed. `ThemeProvider` now resolves the hydration render with
the server's scheme and switches to the system's right after, which React patches. It also leaves
NativeWind alone until then. Pinned by `hooks/__tests__/useTheme.test.ts`.

## A percentage height made the empty day summary fill the screen (2026-12-19)

After "Skip setup", Home's empty Day summary card was taller than the screen and pushed everything
else away. A view inside it had `h-full` while the card had no set height. A browser reads that as
"auto"; React Native's default Yoga rules do not. Measured on a Pixel 6 with four variants on one
screen: with `h-full` the card came out 22,191pt, with neither class 151pt, and with only the
`flex-1` it also had, 69pt with its content clipped.

The classes dated from January, but the card was hard to reach until "Skip setup" (2026-12-16). No
web screenshot, jsdom test or web layout audit can see it. It is the same engine difference as the
Retro plates below with another trigger, which `grownPlatesGuard.test.ts` (plates only) could not
catch. `nativeLayoutGuard.test.ts` now scans every native screen for both shapes.

## Plated energy tiles collapsed on Android startup (2026-12-19)

The screenshots showed the two tiles below the calorie hero, not the hero itself. The Home footer
is a sibling of the skeleton/fade and uses the same `StatStrip` as the hero's weekly macro page.
When passive stats became inset readouts, their column kept a zero-basis `flex-1` body, and native
`adjustsFontSizeToFit` was enabled for every Plated number. React Native's Android text measurer
can use the temporary available **height** to shrink text, down to 4 dp. That text was also telling
the row how tall it needed to be.

The plated stat body keeps its intrinsic height; it sizes the value against an independently
allocated width, with a readable floor and a constant line height. Mood captions use their row's
width instead of native auto-fit, and shared stat tiles cannot drive their font size down to zero.
`nativeLayoutGuard.test.ts` tracks native text fitting and inset cards; the component tests pin the
stat line height through narrow and normal allocations.

## Retro stretched plates over the whole screen on Android (2026-12-12)

The bottom bar's selected item, the camera's gallery and search buttons and chat bubbles each filled
the screen's height. React Native's default Yoga rules (kept for backwards compatibility) stretch a
box that has no set height to all the room available as soon as one child has `flexGrow`; browsers do
not, so the web build, the skin tests and the screenshots all looked right. The plate is built from
`flexGrow` layers.

`FlexRules` (`platework/src/skin/FlexRules`, React Native's `experimental_LayoutConformance`) gives
the plate's own layers browser rules and leaves whatever holds content on the usual ones, so content
lays out as it does in the flat theme. A surface its parent bounds (`constrainContent`, the bottom
sheets) keeps the usual rules throughout, because its body fills it.

The same day's sweep found a second, older fault: a sheet with its own scroller (`scrollable={false}`,
Replace exercise) gets an explicit height on a phone, and its plate only hugged the content, leaving
the `flex-1` body with no room. The plate now grows with such a sheet. Plates also publish their fill
through `SurfaceColorProvider`, so an edge fade inside a sheet no longer ends in a darker box.

A third fault hit the padded slab plates (dialogs, pickers, search fields): the outline stopped short
of the box, so list rows and field icons sat outside it. It was drawn with `width="100%"` on an
absolute layer, and under the same default rules that percentage is of the box minus its padding. The
layer now takes the measured size.

A web-only check cannot see any of this: look at the Retro theme on a phone after changing a plate.

It came back the next day. `SkinButton` got `flexGrow: 1` on its plate (so buttons in a row share a
height) without switching its own box to browser rules, and the test named only `SkinBox` and
`SkinPressable`. Nothing showed while buttons sat in scrollers, which leave the height unbounded;
the time picker's "Now" button, in a fixed body, became a column down the whole screen.
`flexRules.dom.test.tsx` now walks every box of each rendered button, box and card, and
`grownPlatesGuard.test.ts` fails when a file grows a plate that it does not list.

## Retro squashed card contents and let sheets outgrow the screen (2026-12-12)

Retro wraps a surface in extra views (plate, moving layer, face), and two things that worked on the
single view of the flat skin broke there.

- **Bottom sheets did not scroll.** The extra views do not shrink by default, so a long sheet grew
  past its bounded height instead of scrolling. `SkinSurface` takes `constrainContent` for a surface
  whose height is bounded by its parent.
- **`GenericCard`'s `containerStyle` landed on the outer wrapper.** `alignItems` shrank the face to
  its text inside a wide plate, `padding` never reached the content and a border outlined the plate.
  `SkinCard` now splits the style with `splitSkinStyle`: placement stays outside, layout goes to the
  face, a one-sided accent border stays and full borders and fills give way to the skin.

`tests/centered-scroll.spec.ts` covers the scrolling, `GenericCard.skin.dom.test.tsx` the card. The
layout audit does not see either: it runs the default theme and treats a scroller as never clipped.

## A menu row lit up when tapped and did nothing (2026-12-07)

**Symptom**: in a bottom sheet (the food diary's ⋮ menu, the day summary menu) a row showed its press
feedback and nothing happened; tapping again worked. Only sometimes.

**Cause**: `BottomPopUp` slid in with React Native's `Animated` and `useNativeDriver: true`. The
native driver moves the view on screen but leaves the layout tree, which `measure()` reads, at the
start position until the animation ends. `Pressability` measures the row on touch down and, on any
touch move, checks the finger against that rectangle. During the slide the rectangle was 300 pt below
the row, so a finger that moved at all counted as having left and `onPress` was dropped. The spring
looks settled after about 300 ms but ends after about 1 s. The sheet slid only on its first open and
after being dismissed, not after choosing a row, hence "sometimes".

Measured on a Pixel 6 (Android 17, React Native 0.88.1): the touch at y=745 pt while `measure()`
reported the row at 1015–1068, against 715–768 once the spring had ended.

**Fix**: `BottomPopUp` animates with `react-native-reanimated`, which writes each frame to the layout
tree, and `EndWorkoutModal` (same pattern, scaling from 0) lost its own animation. This relies on
the `ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS` and `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` static flags
staying off (their default, `utils/__tests__/reanimatedStaticFlags.test.ts`). ESLint rejects
importing React Native's `Animated`, so no animation can bring the stale rectangle back.

**Reproducing**: `adb shell input tap` never moves, so it cannot show this. Use a short swipe of a
few pixels, e.g. `adb shell input swipe 500 1955 504 1958 90`, within a second of the sheet opening.

## Sentry reports included inferred location (2026-12-07)

**Cause**: Sentry can derive city, region and country from the IP address of the incoming report,
even though `sentry-init.ts` disables default PII and removes user and request data from JS events.
Native events and the direct feedback envelope also do not pass through that JS `beforeSend`.

**Fix**: in Sentry's Security & Privacy settings, both `werules/workout` and
`werules/musclog-premium-worker` have data scrubbing and **Prevent Storing of IP Addresses** enabled.
Their additional sensitive fields are `city`, `subdivision`, `region`, `country_code` and
`ip_address`, as recommended by [Sentry's geolocation guidance](https://www.sentry.help/en/articles/13964201-can-i-disable-ip-geolocation-for-gdpr-compliance).
These are live project settings, not repository configuration; preserve them when changing or
recreating a project. The app still sends device model and app version for JS errors.

The settings apply to new reports after propagation (Sentry says 5–15 minutes); old reports may
still contain IP or location data. Sentry can still receive the connection IP when a report arrives.

## A development build still reported an ANR to Sentry (2026-12-06)

**Symptom** (Sentry WORKOUT-NA, `ApplicationNotResponding: ANR`, build 382, `environment:
development`, mechanism `AppExitInfo`; WORKOUT-NB has the same title, build and environment): an ANR
filed from a debuggable build attached to Metro, although a development build is meant to send
nothing. The main thread was busy inside Android's own content capture (`MainContentCaptureSession`
building accessibility node infos, and `View.findLabelForView` walking the whole view tree once per
node, through `SvgView`) on Android 17, with no app code on the stack. Nothing shows this happening
to a person's production build.

**Cause**: the gate in `sentry-init.ts` was `enabled: false`, which only silences the JS client.
`@sentry/react-native`'s native Android SDK reads no `enabled` option (`RNSentryStart.java`
`getSentryAndroidOptions`) and still starts whenever a DSN is set, so its ANR integration reported the
previous run's `ApplicationExitInfo` straight to Sentry. A native-originated event also never passes
the JS `beforeSend`, which is why it arrived with the full native contexts and a device id instead
of the app version and device model that `beforeSend` leaves.

**Fix**: `sentry-init.ts` passes `enableNative: enabled`, so a development build without
`EXPO_PUBLIC_SENTRY_IN_DEV=1` starts neither SDK. Pinned by `utils/__tests__/sentryDevBuild.test.ts`
(development, the dev flag and production).

**Not fixed, a decision for the maintainer**: in a production build the native SDK still sends ANRs,
native crashes and native exceptions on its own, so those events keep the native contexts, tags and
device id that the JS `beforeSend` strips from every other event. Closing that needs a native-side
`beforeSend` (a config plugin or a native start), not a JS option. If a production ANR with the same
`findLabelForView` stack ever shows up, the lever is
`importantForContentCapture="noExcludeDescendants"` on the root view, which also opts the app out of
content capture; that is a product choice.

## Health sync brought back deleted weights and overwrote edited ones (2026-12-06)

**Symptom**: a weight or body-fat entry the person deleted in Musclog came back on the next Health
Connect or HealthKit sync, and a value they had edited was replaced by the health app's old value.

**Cause**: the import looked up local rows with `deleted_at = null`, so a soft-deleted row with the
same external id looked new and was inserted again. For a live row, any difference made the health
value win, with no sense of which side changed last. The same weigh-in written by two apps (a scale
app plus a hand entry) was also imported as a second row.

**Fix**: the lookup includes soft-deleted rows, and a deleted match is skipped (counted as
`skipped`); the removal pass walks only live rows. A live row is updated only when the health
record's `lastModifiedTime` is newer than the local row's `updatedAt`. A record with no usable
`lastModifiedTime` never overwrites a local value. (The plan compared against a value stored at
import time, but no column holds one, so this needs no schema change.) Before inserting a weight or
body fat, the import looks for a twin through `findMatchingMetric` (`utils/scales/weighInMatch.ts`,
tolerances in `data/rules/nutrition.json` → `scale`), deleted rows included, and skips it. A reading
that came from a scale is written back as scale-recorded: Health Connect `recordingMethod`
automatic with `device.type` scale, HealthKit `HKMetadataKeyWasUserEntered: false` (`recording:
'scale'`, set by `UserMetricService` when a row carries `scale_reading_id`).

Also in this change: `AddUserMetricEntryModal` created weight, body fat, height and mood rows on
every save with their defaults (70 kg, 15 %, 170 cm, mood 3). It now creates only the rows the
person changed, through `UserMetricService.createMetrics` (`utils/userMetricEntry.ts`), and Save
stays disabled until something is changed.

**Pinned by** `services/__tests__/healthConnectFitnessSync.test.ts`,
`services/__tests__/healthConnectFitnessSync.ios.test.ts`,
`database/services/__tests__/UserMetricServiceScale.integration.test.ts`,
`utils/__tests__/userMetricEntry.test.ts`, `components/modals/__tests__/AddUserMetricEntryModal.dom.test.tsx`.

## Cycle setup threw a ZodError for a typed length outside the schema (2026-12-06)

**Symptom** (Sentry WORKOUT-KY, Android 2.19.14+381, three events, `CycleSetup.handleFinish`, title
`ZodError: [`): Finish on the cycle setup showed the generic error. Sentry scrubbed the issue list,
so the failing field is not in the event; this is the one validation the stack can reach
(`cycleConfigSchema.parse` in `CycleTrackingService.create`).

**Cause**: `EditCycleSetupData` turned each keystroke into `parseInt(value, 10) || 0`, so an emptied
field, a half-typed "2" or "280" became the emitted `cycleLength`/`periodDuration` (the steppers
clamp, typing did not). The schema takes 15–120 and 1–30 days. The same form feeds
`CycleSettingsModal`, so `updateConfig` could throw the same way.

**Fix**: `setupDaysFromText` (`utils/cycle/preferences.ts`) clamps typed text into
`CYCLE_LENGTH_DAYS`/`PERIOD_DURATION_DAYS` (the schema's own bounds, one definition) and keeps the
previous value when the text has no number; the form keeps the typed draft until the field loses
focus. Pinned by `components/__tests__/EditCycleSetupData.dom.test.tsx` and
`utils/cycle/__tests__/setupDays.test.ts`.

## Model downloads crashed on iOS 27 in expo-file-system (2026-12-01)

**Symptom** (Sentry WORKOUT-N2, iPhone on iOS 27.0.1, build 366, fatal `EXC_BREAKPOINT`): the app
died when a model download started, in `dispatch_assert_queue_fail` under
`ExpoAppDelegateSubscriberRepository.getSubscriberOfType`, called from
`FileSystemLegacyModule.backgroundSession`.

**Cause**: `ExpoAppDelegateSubscriberRepository` is `@MainActor`, but the legacy module's lazy
`backgroundSession` getter calls it on the module queue (`downloadResumableStartAsync`, and every
`downloadAsync`/`uploadAsync` left on the default background session). iOS 27's runtime checks
that isolation and traps; earlier iOS versions did not. The module's own `OnCreate` already hops to
the main actor for the same lookup, the getter was missed.

**Fix**: `expo-file-system` 58.0.16 (expo/expo#54441). `FileSystemBackgroundSessionHandler` stores
itself in `subscriberDidRegister()`, which `ExpoAppDelegateSubscriberRepository.registerSubscriber`
calls on the main thread at launch (`EXAppDelegatesLoader`'s `+load`), and the background session
getter and `FileSystemDownloadTask` read that `current` reference instead of the main-actor
repository. Pinned by `utils/__tests__/expoFileSystemBackgroundSession.test.ts`, which fails against
58.0.15. Until then a Musclog patch hopped to the main queue in the getter only; it, its test and the
iOS `buildFromSource` entry below were removed on 2026-12-04, after checking that the 58.0.16
prebuilt `ExpoFileSystem.xcframework` contains the fix.

**The patch alone did nothing (build 372 crashed the same way, 2026-12-02).** `ios/Podfile` turns on
`EXPO_USE_PRECOMPILED_MODULES`, so CocoaPods linked Expo's prebuilt `ExpoFileSystem.xcframework`
and never compiled the patched Swift (the crash frames point at
`/expo-src/.../.expo-prebuild/generated/...`, Expo's build machine). While the patch existed,
`package.json` set `expo.autolinking.ios.buildFromSource: ["expo-file-system"]`, which makes
`Podfile.lock` list the pod by `:path` instead of `:podspec`. **Any patch to an Expo module's iOS
code needs its package in that list**, the same as `expo-secure-store` on Android.

## Recording from the camera button never saw the finger lift (2026-11-30)

**Symptom** (phone): with the center button as the camera, holding it and swiping up started a
recording that stayed on after the finger left, while the button showed a microphone instead of send.
The same swipe on the microphone button locked correctly.

**Cause**: the touch landed on the button's icon, and starting the recording replaced the `Camera`
icon component with `Mic`, removing the view that owned the touch. React Native 0.88 disables the
event target of an unmounted view and drops events that have none (`dispatchEvent` in the Fabric
renderer, with `enableNativeEventTargetEventDispatching` on), so no later move or release reached
the button. The microphone button keeps the same icon until it locks, which is why its swipe worked.
A finger that landed on the circle around the icon was not affected, and neither was a mouse in the
browser captures.

**Fix**: the circle in `NavBarCenterButton` takes the touch (`pointerEvents="box-only"`), so no icon
can be the target. At the same time the camera's swipe up was changed to lock the recording at once,
and `cancel()` now leaves a hold that is asking for the microphone permission alone. Not yet
confirmed on a device.

**Removal condition**: keep it while the button changes what it draws during a touch.

## The camera another app was using was reported as a bug (2026-11-30)

Sentry: `device/camera-already-in-use: The given Camera Device is already in use!`, tag `context:
CameraView`, build 2.18.17+365, one phone, one event. vision-camera maps CameraX's
`ERROR_CAMERA_IN_USE` to it, which Android raises when a higher-priority client holds the camera
(a call, another camera app, another process). Musclog did not cause it and cannot fix it: both
camera surfaces already unmount their `Camera` while a child modal is open (`isCameraActive` in
`SmartCameraModal` and `BarcodeCameraModal`), and the person already gets `CameraUnavailable` with
Try again. The report was only noise. `system/camera-is-restricted` (CameraX `ERROR_CAMERA_DISABLED`,
a device policy) is the same kind of refusal.

**Fix**: `reportCameraError` (`components/CameraErrorBoundary.tsx`) passes `sendToSentry: false` for
those two codes (`isCameraRefusedByDevice`, `utils/cameraAvailability.ts`, reading the error's `code`
or `name`); the fallback screen is unchanged. Every other camera error is still reported, among them
`device/invalid-device` and `system/max-cameras-in-use`, which can mean a camera of ours is mounted
twice. A new vision-camera code goes into that set only when the cause is outside the app.

## Health Connect read failures named no cause (2026-11-30)

Sentry: `HealthConnectError: Failed to read Steps from Health Connect` and `… ActiveCaloriesBurned …`
(`healthConnectFitness.android.syncDailySteps` / `syncLoop`), build 2.18.17+365, one Samsung phone, one
manual sync: three failed reads of `ActiveCaloriesBurned`, then `Steps`. The event held no stack and
no cause, so nothing said whether the permission was gone, Health Connect had stopped or its read quota
was spent. `react-native-health-connect` rejects with a code that tells them apart (`PERMISSION_ERROR`,
`SERVICE_UNAVAILABLE`, `IO_EXCEPTION`, `UNDERLYING_ERROR`, …), but `HealthConnectErrorFactory.readFailed`
kept the rejection only in `originalError`, which Sentry never sends.

**Fix**: `readFailed` puts that code in the message (`Failed to read Steps from Health Connect
(SERVICE_UNAVAILABLE)`) and in `context.nativeCode`, only when it is an upper-case identifier, so the
native text (which can name a package or a record) never travels. Each cause is now its own Sentry
issue. The root cause of the 2026-11-30 event is still unknown. When the next one arrives, a
`PERMISSION_ERROR` means the read should be treated like `isHealthPermissionError` (silent, with the
"permission revoked" message), and `SERVICE_UNAVAILABLE` or `UNDERLYING_ERROR` on every type means
Health Connect itself (quota, sync in progress) and a manual sync should not report it.

## Workout generation was offered to AI on the phone (2026-11-29)

Sentry: `Error: Context is full`, `coachAI.generateStructured[generateWorkoutPlan]`, build
2.18.17+365. The workout plan prompt lists every suggestible exercise (the whole catalogue is about
73,000 characters, roughly 18,000 tokens) and the downloaded model opens 4,096 tokens. llama.rn
refuses a longer prompt with that message (we set `ctx_shift: false`), so the request could never
succeed. Meal and workout plans were already meant to stay with the other providers
(`ON_DEVICE_INTENTIONS`) and the coach hid those two chips, but Workouts → Create workout still
offered "Generate with AI" whenever any AI was configured. A plan intention armed under a cloud AI
also stayed armed after a switch and sent the same doomed request before saying it needs another
provider (and that message named only Apple Intelligence, on Android too).

**Fix**: the Workouts option and `useChatMessages` both ask `intentionNeedsCloudAi` before anything
is sent; the message is worded for both on-device engines. A new way to generate a plan must ask the
same question.

## Unrelated app messages were one Sentry issue (2026-11-29)

One issue titled `captureMessage` held ten different messages (Premium purchase, price, restore,
enroll, session, usage and config failures, and two on-device AI signals), so resolving it hid them
all and any one of them reopened it.

`beforeSend` deleted `event.fingerprint`, which threw away the grouping keys the Premium, AI quality
and truncated-reply reports set. Sentry then grouped by stack trace, and `captureMessage` in
`utils/sentry.ts` calls the SDK after an `await`, so every message carries the same stack.

**Fix**: `beforeSend` keeps the grouping key (cleaned by `scrubErrorText` like a message) and gives a
message without one its own text as the key. Thrown errors keep Sentry's default grouping
(`utils/__tests__/sentryGrouping.test.ts`). Builds released before this still send into the old issue.

In the same events, a dropped connection during a purchase (RevenueCat code `10`) was reported as
`premium-purchase-purchase_failed` and shown as "The purchase did not go through"; on a restore it
read as "no subscription found". Codes `10` and `35` are now the `network` failure on both: the screen
says the phone is offline and nothing is reported (`isStoreNetworkError`).

## iOS builds failed downloading ONNX Runtime (2026-11-29)

`pod install` stopped at `onnxruntime-c` 1.30.0 with curl error 60: `download.onnxruntime.ai`, the
only source its CocoaPods spec names, served a certificate for `*.azureedge.net` only. Third-party
reports date it to about 2026-11-21, shortly after reports that `microsoft/onnxruntime` had vanished
from GitHub; the storage host other projects switched to answered 404. Retrying does not help. The pod
is needed by `@gutenye/ocr-react-native`, the iOS OCR.

**Fix**: `podspecs/onnxruntime-c.podspec.json` is the published spec with another source, Microsoft's
own NuGet package `Microsoft.ML.OnnxRuntime` of the same version, which carries the iOS
`onnxruntime.xcframework`. Its `prepare_command` unzips the framework and copies the headers into the
layout the original pod had. The package's SHA-512 matched nuget.org's catalogue entry (published
2026-09-10, before the outage), and the spec pins its SHA-256. `app.json` registers it through
`expo-build-properties` `ios.extraPods`, mirrored in `ios/Podfile.properties.json`.

Checked on Linux with CocoaPods 1.17.0 (download, checksum, layout, the switch from a trunk lock
entry) and a `g++` syntax check of the OCR library's `onnx.cpp` against those headers. Compiling and
running it on iOS can only be checked by a build. Changing the version means changing the URL, the
checksum and `Podfile.lock` together (`utils/__tests__/iosOnnxRuntimePod.test.ts`). Remove the
override once CocoaPods publishes a spec that downloads again.

## iOS OCR threw "undefined is not a function" (2026-12-03)

Build 374 on an iPhone 14: `OcrService.ios.initializeOcr` failed in `Ocr.create`. The library's
TurboModule spec (`NativeOcr.ts`) declares only `ocr`, while the JS calls `create` and `detect`, and
`RNOcr.mm` handed React Native a `getTurboModule:` built from that spec, so the new architecture
exposed `ocr` alone. `patches/@gutenye+ocr-react-native+1.4.9.patch` (iOS files added to the Android
one) drops the `getTurboModule:` override and the spec protocol, so the module is a plain bridge
module that React Native's legacy module interop serves with every `RCT_EXPORT_METHOD`. Pinned by
`utils/__tests__/ocrRnIosInteropPatch.test.ts`. The patch also removes the podspec's resource
bundle of models, which the app now downloads (`docs/RESEARCH.md` → Text reader download), so the
next `pod install` drops `guten-ocr.bundle` from the Xcode project. Run on a simulator on 2026-12-03: `Ocr.create({})`
resolves and `detect` reads a rendered label. That run also hit a real out-of-bounds read: the CTC
decode in `cpp/recognition_process.cpp` took `&predict_batch[(n + 1) * width]` as the row end, which on
the last row is `vector::operator[]` at `size()`. A release build does not check it, but a Debug build
(hardened libc++) aborted on every `detect`, so the patch builds the row bounds with `data()` instead.
The same device's "JSI bindings not installed" from llama.rn is the next entry.

## llama.rn: "JSI bindings not installed" on iOS, on-device AI never started (2026-12-03)

### Symptom

Build 374 (2.19.7) on an iPhone 14: enabling on-device AI or talking to the coach showed "On-device AI
couldn't start, usually because the phone is low on memory", and closing other apps changed nothing.
Sentry: `Error: JSI bindings not installed`, context `localModels.load`, model `lfm2.5-vl-450m`,
thrown by `installJsi` in `llama.rn/src/index.ts` when `RNLlama.install()` resolves false and
`global.llamaInitContext` is not a function. `ensureContext` turns every load failure into the
memory message, so the cause was hidden.

### Root cause

The `RCTTurboModuleWithJSIBindings` patch above compiled but never ran. `RCTTurboModuleManager`
decides what is a TurboModule with `[cls conformsToProtocol:@protocol(RCTTurboModule)]`, and
`RNLlama.h` declares only `<RCTBridgeModule>`, so React Native served `RNLlama` through
`provideLegacyModule:`, which calls neither `getTurboModule:` nor `installJSIBindingsWithRuntime:`.
Measured on a simulator with `NSLog` in the module: `install:` ran with the flag still false and
neither method had been reached. The other suspects were cleared first: the simulator's `RNLlama.o`
contains both methods, the pod target has `-DRCT_NEW_ARCH_ENABLED=1` and the precompiled React headers
have no `RCTCxxBridge.h`.

### Fix

The class extension in `patches/llama.rn+0.13.1.patch` now adopts `RCTTurboModule` as well, and the
file stops compiling (`#error`) when `RCT_NEW_ARCH_ENABLED` is missing without `RCTCxxBridge`. After
it, `global.llamaInitContext` is a function as soon as `llama.rn` is imported and `installJsi()`
resolves. Pinned by `utils/__tests__/llamaRnIosJsiPatch.test.ts`. Not checked: a model load and a
prompt (no model on the machine), Metal and a real device.

Run end to end on an iPhone 17 simulator afterwards (on-device model already installed, free tier
off): two coach turns, a four-food meal picture (10 s, all four foods found and three matched to the
food database) and a nutrition label through OCR and through the photo path (both read the five
numbers correctly). The projector crashed the app on the first photo: `initMultimodal` with
`use_gpu: true` aborts inside the simulator's emulated Metal driver
(`MTLSimDevice newBufferWithLength` -> `_xpc_shmem_create_with_prot`). `attachProjector` therefore
keeps the projector on the CPU unless `Device.isDevice`. On a real iPhone it still uses Metal, which no
run has proved yet.

A `node_modules` installed before a patch changed can be half patched (the OCR patch's Gradle hunk
was applied, its iOS hunks were not, and patch-package then refuses the package): delete
`node_modules/@gutenye` or reinstall.

## llama.rn did not compile for iOS on React Native 0.88 (2026-11-29)

`RNLlama.mm`'s `install:` cast `bridge.batchedBridge` to `RCTCxxBridge` to read the JS runtime, and
React Native 0.88 (Expo SDK 58) ships no `<React/RCTCxxBridge.h>`, so the iOS build stopped there
(the same missing header WatermelonDB hit). `patches/llama.rn+0.13.1.patch` (iOS file only; Android
and `cpp/` untouched) makes the module adopt `RCTTurboModuleWithJSIBindings`: the TurboModule
manager calls `installJSIBindingsWithRuntime:callInvoker:` on the JS thread when JS first requires
`RNLlama`, which installs the bindings, and `install()` resolves whether that happened. The old
bridge path stays behind `#if __has_include(<React/RCTCxxBridge.h>)`. Pinned by
`utils/__tests__/llamaRnIosJsiPatch.test.ts`. Upstream main (0.13.0-rc) only swapped the cast for a
duck-typed protocol, which compiles but still needs a bridge exposing `runtime`. Remove the patch
when an upgrade installs the bindings without `RCTCxxBridge`.

## Food search cancellation and barcode lookup failures (2026-11-29)

Cancelled Open Food Facts searches could be cached as empty results, and barcode provider failures
could be cached as missing products. Search cancellation now propagates; only genuine misses are
cached as missing, while transient provider failures surface as errors.

## The voice router never routed anything on a phone (2026-11-28)

### Symptom

With all three downloaded models installed, "Open camera." and "Scan a barcode." opened "What did you
mean?" with five tools and no camera. Sentry had one `voice-router-mismatch` from a Pixel 10 Pro on 2.18.14
(362).

### Cause

The first command of a run encodes the sentence and then the reference sentence, to check that the encoder
gives the trained numbers. Both went into one llama.rn context. llama.rn 0.12.9's `embedding()` keeps the
previous call's tokens and `loadPrompt` decodes only what follows the shared prefix. An encoder-only model
has no KV cache holding that prefix, so the mean is taken over the tail alone. Every router input starts with
`query: `, so the reference was always read without its opening: cosine 0.9495 against the 0.99 floor
(reproduced on llama.cpp b10256 with the shipped file; read whole it is 1.0000, and "Open camera." routes to
`open_camera` at 0.99). The check failed, the router was switched off for the run and the 1.2B model chose
among its five tools, which do not include the camera in the default selection.

Jest mocks llama.rn, and the training and benchmark scripts embed through `llama-server`, which reads every
input whole.

### Fix

`llamaRuntime.embedWithVoiceRouter` gives every text a context of its own. The first command of a run loads
the encoder twice; later ones once, as before. `context.clearCache()` is no way around it: it returns early
for a model with no cache.

### Removal condition

One context may take several texts once llama.rn's `embedding()` clears its stored tokens (`embd`) for
encoder models. Check on every llama.rn upgrade.

## llama.cpp's converter gives multilingual-e5-small the wrong tokenizer (2026-11-28)

### Symptom

A GGUF of `intfloat/multilingual-e5-small` loaded and ran on llama.cpp b10256 (the build inside llama.rn
0.12.9) but its embeddings did not match the original model's (mean cosine 0.83). A classifier trained on
them routed 66% of the voice test sentences correctly, against 94% with the right numbers. One community
conversion had this fault, another did not load at all, and a third had the right tokenizer but shifted the
position embeddings (cosine 0.996).

### Cause

The model is a `BertModel` with an XLM-RoBERTa (SentencePiece) tokenizer, and the converter's
`BertModel.set_vocab` writes a WordPiece tokenizer for every `BertModel`.

### Fix

`tiny-decision-model/training/convert.py` points `BertModel.set_vocab` at the converter's own
SentencePiece path and changes nothing else. Training stops unless the converted file gives the original
model's token ids and a mean cosine of at least 0.99. The app checks one reference sentence before it
trusts the encoder (`services/voiceRouter.ts`) and otherwise routes with the language model as before.

### Not covered

Re-check on every llama.cpp or llama.rn upgrade; the converter may fix this itself.

## The Smart Camera widget artwork was never copied on Android release builds (2026-11-27)

### Symptom

Sentry reported an unhandled `FileSystemFile.copy` rejection, `URI is not absolute`, from 2.18.8, after the
2.17.2 fix that turned a bare path into a `file://` URI.

### Cause

Two things. A release Android build reports a bundled image as a bare drawable resource name
(`assets_camerawidget`), already marked as downloaded, which is neither a path nor a URI, so
`absoluteFileUri` left it alone. And `File.copy` is asynchronous and was not awaited, so the failure was an
unhandled rejection that the widget's own `catch` never saw.

### Fix

`widgets/cameraArtwork.ts` asks the asset module to open a resource name (a fresh `Asset` with the same
hash writes it to the cache) and awaits the copy.

### Not covered

Not yet checked on a release build on a device.

## Opening the camera closed the app on a Poco X3, and Sentry received nothing (2026-11-25)

### Symptom

On a Poco X3 NFC (LineageOS, Android 15, Musclog 2.18.4 from Play) the app closed every time the camera
opened, and after three closes in a row Android stopped reopening it. Sentry had no event for any of
them, although the "Anonymous bug report" setting was on.

### Cause

Three failures in a row, each turning a small problem into a closed app, plus a reporting gap:

1. **The wrong camera.** The ROM lists six rear cameras: the 64 MP main sensor three times (0, 61, 100),
   a 13 MP ultra-wide (21), a 2 MP macro (22) and a 2 MP depth sensor (25). It reports the main
   sensor's physical size about twice too large, so vision-camera's field-of-view sum classed the main
   camera as "ultra-wide", and `useCameraDevice('back')`, which prefers the first "wide-angle" camera,
   picked the macro camera. That camera has no video profiles, so vision-camera gives it no formats,
   and `useCameraFormat` threw `device/invalid-device: The given Camera Device (22) does not have any
formats!` during render.
2. **The error boundary crashed.** The error reached `Sentry.ErrorBoundary`, whose `componentDidCatch`
   assigns `error.cause` (`setCause` in `@sentry/react`). vision-camera's `CameraError` defines `cause`
   as a getter only, so the boundary threw `TypeError: Cannot assign to property 'cause' which has only
a getter`. Nothing caught that, and React Native tore the JS instance down (`handleHostException`).
3. **The teardown killed the process.** During the teardown `WitMotionBleModule`'s `OnDestroy` (the BLE
   sensor module, loaded on every launch) stopped its scan, which posted an `onStateChanged` event to
   the main thread. The event ran after the module registry was cleared, and `sendEvent` threw
   `IllegalArgumentException: Cannot create an event emitter for module ... Available modules: []`
   on the main thread. That native crash is what the system logged. The same path ran on every
   `reloadApp()` (after a backup restore) and every fatal JS error.
4. **No report.** `Sentry.init` ran only inside the first explicit `captureException`/`captureMessage`,
   so until something had been reported neither Sentry's JS global handler nor its native crash handler
   was installed.

### Fix

- **Camera choice**: `usableCameraDevices` (`utils/cameraAvailability.ts`) keeps only cameras with a
  format, drops auxiliary sensors (largest photo under `MIN_PHOTO_PIXEL_SHARE`, a quarter, of the best
  camera facing that way) and sorts by resolution, so vision-camera's own `getCameraDevice` breaks its
  ties on the main camera. Every camera surface picks through `useUsableCameraDevice`
  (`components/CameraView.tsx`); `useHasCamera` counts only cameras that can be opened.
- **Camera failures stay in the camera area**: `CameraErrorBoundary` around `CameraView` and
  `OpticalScannerCamera`, with vision-camera's `onError` rethrown into it, reports the error and shows
  `CameraUnavailable` with Try again.
- **The app's boundary** is `AppErrorBoundary`, which never writes to the error and never lets reporting
  throw; `Sentry.ErrorBoundary` is not used anywhere (guarded by
  `components/__tests__/AppErrorBoundary.dom.test.tsx`).
- **A fatal JS error no longer closes the app** in a release build: `installGracefulFatalHandler`
  (`utils/fatalErrorStore.ts`) wraps React Native's handler before Sentry starts; Sentry reports and
  flushes, then the error goes to `FatalErrorOverlay` (drawn at the root and inside the theme `Modal`),
  which offers a restart.
- **Crash reporting runs from launch** when the setting is on: `startCrashReportingAtLaunch`
  (`utils/crashReporting.ts`) reads the device-local copy of the choice at module load in
  `app/_layout.tsx`, and `SettingsService.getAnonymousBugReport` applies the stored value
  (`syncCrashReporting`) once the database is readable. Off still sends nothing. The website keeps
  starting Sentry on its first report.
- **The BLE module** sends every event through `emit`, which does nothing once `OnDestroy` has started
  and logs instead of throwing if a send fails.

### Not covered

A native crash before the JS bundle has started (the first second or so) is still not reported: the
native SDK starts from JS, after the consent check. Starting it natively would mean reading the consent
from native code first.

## The Android download grew by 31 MB in 2.18.0 (2026-11-24)

### Symptom

Play reported 73.8 MB for 2.18.0, up from 42.4 MB for 2.17.8.

### Cause

On-device AI added `llama.rn` 0.12.9, which ships a prebuilt llama.cpp once per ARM CPU generation and
picks one at runtime: seven arm64 libraries of about 10 MB each (69 MB raw, about 27 MB compressed),
two x86_64 ones, plus Hexagon NPU helper libraries it copies into the app's assets at build time. They
were already stripped. Nothing else in the release added more than a few hundred KB.

### Fix

`plugins/withLlamaRn.js` excludes three variants no phone needs and stops the Hexagon asset copy (about
13 MB less per arm64 download, 35 MB less in the raw APK): `v8_2_dotprod_i8mm_hexagon_opencl` (the
`dotprod_i8mm` CPU code plus NPU/GPU backends the app never uses, since Android loads models with
`n_gpu_layers: 0`), `v8_2_i8mm` (i8mm without dot product, which no shipping core has) and `v8_2` (fp16
without dot product, a few 2017-2018 chips that now run plain `v8`). The loader catches the missing
library and tries the next variant. Pinned by `plugins/__tests__/withLlamaRn.test.ts`.

### Cost and alternatives

- **Downloading the libraries with the model** is against Google Play's Device and Network Abuse policy
  (no executable code from outside Play), and App Store guideline 2.5.2 forbids it on iOS. The allowed
  way is an on-demand Play Feature Delivery module, which needs a patched loader
  (`SplitInstallHelper.loadLibrary`) and does not reach sideloaded APKs; not done yet.
- **Separate bundles for newer phones** do not work: Play splits by ABI and API level, never by CPU
  feature, and a new Android version still ships on cores without dot product.
- **Dropping `v8_2_dotprod` too** would save about 4 MB more and make 2018-2022 phones run the slower
  plain `v8` build.

### The generic library was dead weight (2026-12-12)

`RNLlama.loadNative` called `System.loadLibrary("rnllama")` after whichever variant it had loaded. No
ABI we ship uses that generic build: each JNI wrapper links its own core, and 32-bit phones return
early. It cost about 4 MB of download and 10 MB installed. `patches/llama.rn+0.13.1.patch` removes the
call and the plugin excludes `librnllama.so` and `librnllama_jni.so`.

## Android builds took about 50 minutes (2026-12-12)

`llama.rn` 0.13.0 published its `android/gradle.properties` with `rnllamaBuildFromSource=true`, meant
to last until new prebuilts shipped (0.13.1 still does). They had shipped with the release, so every build compiled
llama.cpp once per CPU variant and ABI for nothing: one arm64 variant alone took 5 minutes at 2 compile
jobs, while linking all seven against the prebuilts took 79 seconds. The patch removes the line.
Because a missing prebuilt is otherwise skipped silently (the app would build without on-device AI),
`preBuild` now fails when the downloaded libraries are absent.

Two other things made local and GitHub builds slow. The limits chosen for the free EAS worker
(`org.gradle.workers.max=2`, 2 compiles per module) applied on every machine, and no compiler cache
kept the C++ between builds: a local EAS build runs in a new directory each time, so `ccache` also needs
`CCACHE_BASEDIR` and `CCACHE_NOHASHDIR` to hit. Reanimated, Worklets and `expo-modules-core` compile
with precompiled headers, which `ccache` refuses (534 compiles on a warm rebuild) without
`CCACHE_SLOPPINESS=pch_defines,time_macros,…`.

## AI settings said "Checking Musclog Iron…" forever after a subscription lapsed (2026-11-22)

### Symptom

On a Play internal-testing build, after a license-tester purchase (renewing every 5 minutes) had
ended, the Musclog Iron row in AI settings kept saying "Checking Musclog Iron…" and never changed.

### Cause

Enrolling stores `lastStatus: 'active'` on the device, and nothing ever replaced it: when the period
lapsed, `/v1/session` answered `403 subscription_required`, the session failed, `/v1/usage` was never
read, and the overview still said `active` with no usage. The row shows a percentage only with usage,
and fell back to "checking" otherwise. Separately, nothing on the screen had a timeout: React Native's
`fetch` waits forever on a stalled connection, and the overview also waits for RevenueCat's
`getOfferings` (the paywall price), so a hung request kept the screen on "loading" just the same.

### Fix

A `subscription_required` refusal from `/v1/session` or `/v1/usage` stores `lastStatus: 'revoked'`
(`markLapsed` in `services/premium/premiumService.ts`), `loadPremiumOverview` reads the status again
after the usage call, so the same open shows the paywall with the "no longer active" notice and turns
hosted AI off. `hostedClient` calls time out after `HOSTED_REQUEST_TIMEOUT_MS` (20 s) and the price
lookup after `PRICE_LOOKUP_TIMEOUT_MS` (15 s), both as a dropped connection. An active device whose
usage cannot be read says "Active · shared by all your devices" (`premium.card.activeNoUsage`).

## The blog (and every website page) showed only header and footer for a moment (2026-11-19)

### Symptom

Clicking "Blog" in the header left the content area empty, with the footer sitting right under the
header, for a few hundred milliseconds (longer on a real connection) before the page appeared. The
site is statically exported, so the HTML already holds the whole page.

### Cause

Not hydration: a hard load of `/blog` paints the exported HTML at once and keeps it through hydration
(checked cold and warm, on a local copy of `dist/` and on musclog.app, sampling `<main>` every frame).
The header, footer, mobile menu and cookie banner linked with expo-router's `Link`, which navigates on
the client. A client navigation has nothing to show yet: each route is a lazy chunk, and `useLoaderData`
then fetches `/_expo/loaders/<route>` (the loader data is embedded in the HTML only for a hard load).
Both waits happen inside the route's `<Suspense>`, and in lazy import mode expo-router picks its own
`SuspenseFallback`, which renders `null` in production (`useScreens.js`, `ResolvedSuspenseFallback`), so
the area is empty until the data arrives. Sampling a click from `/faq` to `/blog` showed no `<main>`
for about 310 ms even on localhost.

### Fix

Website-to-website links are plain `<a href>` (a full load, so the static HTML paints immediately), in
`WebsiteWrapper.web.tsx`, `AnalyticsConsent.web.tsx` and the blog post page. Blog cards and tag links
already were. The "Try the demo" link stays a `Link` because it goes into the client-only `/app`.
`components/website/__tests__/WebsiteWrapper.test.ts` fails if those files import `Link` again.

### Cost and alternatives

A full load re-runs hydration of the shared ~27 MB bundle (cached after the first visit), which the blog
cards already did. Keeping client navigation would need the fallback to show something (not
configurable per route in lazy mode) or the chunk and loader data prefetched before the click.

## Switching tabs got slower every time, then took ten seconds (2026-11-19)

### Symptom

In a production build, tapping between Home, Food and Workouts (fastest when tapping a second tab
about 50 ms after the first) made each switch lag, and after roughly fifty rounds even a calm tap took
ten seconds or more. Once, after a few minutes of this, the app went back to its boot screen as if it
had just been launched. The database was large (three years of food logs) but nothing had been logged
in the last 90 days.

### Cause

Every app screen is a sibling in one expo-router `Stack` (`app/app/_layout.tsx`). In expo-router 58
(React Navigation 7 underneath), the stack's `NAVIGATE` pushes a new screen unless the target is the
one already focused; it never goes back to a copy further down. The bottom bar called
`router.navigate` for every tab (and `router.replace` for Food), so each tap mounted a new, complete
Home, Food or Workouts screen on top of the old ones: fifty rounds of Food, Workouts, Home left 101
screens alive (reproduced against the router's own reducer). None of them unmounted, so all of them kept
their database observers, decryption and per-minute clocks running, and every write re-ran their
queries. Memory grew until the OS killed the process and relaunched it, which is the boot screen that
appeared mid-session. Finishing a workout leaked the same way on a smaller scale: the summary's
"Go home" `replace('/app')` left the previous Home and Workouts underneath a new Home.

### Fix

The main destinations are now tabs of one tab navigator (`app/app/(tabs)/`), so switching shows the
screen that is already built instead of stacking a new one, the way Musclog 1.x's drawer did. The
outer stack's `singleTabsRouter` turns any navigation to the tabs from a pushed screen (a live
workout, its summary, a notification tap) into "back to the tab navigator already there", so a
second one cannot be mounted. Because of that rule, the bar, the account
menu and "back to Home" reach a destination with a plain `router.navigate`. Fifty rounds of Food, Workouts, Home
now leave the same three tab routes with the same keys.

Hidden tabs stay mounted so coming back is instant, but only the most recently used four (two on a
phone with about 3 GB or less; all hidden ones are dropped on an iOS memory warning), which bounds
what a tab costs: its memory, and the database queries it keeps running while hidden. Because a
mounted tab outlives its first render, the food diary and Weekly Review now follow new route params
and the diary follows midnight (they used to read both only on mount).

`components/navigation/__tests__/destinationNavigation.test.ts` runs the old flat stack (it must
still grow past 100 screens), the tab router, and the stack with `singleTabsRouter` through
expo-router's own reducers, and checks that every screen in `(tabs)/` is declared in its layout.

## Google Analytics received no data at all (2026-11-19)

### Symptom

GA4 showed "No data received from your website yet" eight months after the stream was created
(March 2026), although visitors accepted the consent banner, `gtag/js` loaded and `window.dataLayer`
filled with the right commands.

### Cause

The gtag stub in `utils/websiteAnalytics.web.ts` was `function gtag(...args) { dataLayer.push(args) }`.
gtag.js executes only dataLayer entries that are `arguments` objects; a rest parameter is a plain
array, which it silently skips. So `js`, `config` and every `page_view`, `store_button_click` and
`demo_start` were dropped and no `/g/collect` request was ever made. Re-sending the same three commands
as `arguments` on the live site produced a collect hit at once.

### Fix

The stub pushes `arguments`, as Google's own snippet does. Pinned by
`utils/__tests__/websiteAnalyticsGtag.test.ts`, which checks every dataLayer entry is an `arguments`
object. Don't "modernise" it back to a rest parameter.

## Directory routes redirected to http:// with a trailing slash (2026-11-19)

### Symptom

123 of the 211 sitemap URLs answered 301 to `http://musclog.app/<path>/`, while the sitemap and every
canonical use the slash-less https URL, so Google saw a redirect and a canonical mismatch.

### Cause

Expo exports blog, category, tag, tools and programs pages as `X/index.html`. GitHub Pages answers a
directory URL with a 301 to the slash form, and behind Cloudflare (which reaches the origin over http)
that redirect points at `http://`. Where a flat file sits beside the directory (`dist/alternatives.html`
plus `dist/alternatives/`), `/alternatives` was served 200 with no redirect.

### Fix

`scripts/flatten-web-indexes.js`, the last step of `build-android-web`, copies every `X/index.html` to
`X.html` (never overwriting, skipping route groups, `_` directories and asset folders). Pinned by
`scripts/__tests__/flattenWebIndexes.test.ts`.

## Website pages opened in the default theme, then switched seconds later or not at all (November 2026)

### Symptom

A theme picked on the website applied at once, but the next page (say a blog post from `/blog`)
loaded in the default palette, stayed that way for about ten seconds on a phone, and only then
switched. Sometimes, on Chrome for Android, it never switched.

### Cause

Two separate faults.

1. The pre-paint script in `app/+html.tsx` put the visitor's palette on `:root`, but `ThemeProvider`
   also wrote the palette inline on its own wrapper `View` (NativeWind `vars()`), and the static export
   rendered that View in the default palette, since a server render cannot read the visitor's storage.
   An inline value on an element inside `<html>` outranks `:root` for everything below it, so every
   statically served page showed the default theme until the bundle loaded and hydrated (seconds on a
   phone). The hydration render made it worse: `useSyncExternalStore` serves server snapshots there,
   so the provider resolved the default palette and its effect wrote that over `:root` too.
2. A browser that has also used the web app opens that app's database on every website page, and
   once it was readable its theme row outranked the website's choice. The picker's write to that row
   is lost when the visitor leaves the page before the database finishes opening, so the stale row
   brought the old theme back and `ThemeProvider` recorded it into the mirror, overwriting the choice.

### Fix

On web `ThemeProvider` puts nothing inline (the palette lives on `:root` only) and skips its
hydration render (`useIsHydrated`), so the pre-paint script (configured by `utils/themePrepaint.ts`) is the only
thing that colours a static page before hydration. That script now also paints the OS default when
storage throws, and follows the OS scheme for a `system` preference. On the website the mirror
outranks the settings row (`<ThemeProvider preferMirror>` in `WebsiteProviders`), because every
theme change in the browser reaches the mirror, and `WebsiteThemeSync` writes the mirror back into
the row whenever the two disagree, so the app opens in the theme picked on the website. Pinned by
`hooks/__tests__/useTheme.test.ts` (no inline palette in server HTML; no default palette published
while hydrating), `utils/__tests__/themePrepaint.test.ts` and
`components/website/__tests__/WebsiteThemeSync.test.ts`.

## Steps never synced from Health Connect on Android (November 2026)

### Symptom

The Home step count stayed empty on Android even after the person allowed Health Connect access.

### Cause

`REQUIRED_HEALTH_PERMISSIONS` (`services/healthPermissionsShared.ts`) asks for `Steps` read access,
but `android.permission.health.READ_STEPS` was missing from `app.json` and the committed
`AndroidManifest.xml`. Android never grants a Health Connect permission the manifest does not declare,
so the request silently failed.

### Fix

The permission is declared in both files. `services/__tests__/healthPermissionsManifest.test.ts`
derives the manifest name of every permission the app requests (including the cycle types in
`services/cycleHealth.ts`) and fails when one is missing from either file. A new permission also
needs the Play Console Health apps declaration updated before release.

## Crash reports were sent with the switch off when the database failed (November 2026)

### Symptom

The "Anonymous bug report" switch is stored in the `settings` table. When the database could not be
read, `utils/sentry.ts` reported anyway, and a failed migration (`database/adapter.ts`) always
reported; turning the switch off also left Sentry running until the next launch.

### Fix

`utils/crashReportConsent.ts` keeps a device-local copy of the choice in AsyncStorage, refreshed on
every `SettingsService.getAnonymousBugReport()` (the boot DB-ready probe included) and on every
change. Both database-failure paths (`utils/sentry.ts`, `database/migrationFailureReport.ts`) read
that copy and send nothing when it says off; with no copy yet the default (on) applies. Turning the
switch off calls `closeSentry()` (`sentry-init.ts`). The key is in `ASYNC_STORAGE_EXCLUDED_KEYS`
because it is rebuilt from the settings table. Pinned by `utils/__tests__/{crashReportConsent,sentryConsent}.test.ts`,
`database/__tests__/migrationFailureReport.test.ts` and `database/services/__tests__/SettingsService.test.ts`.

## The Pages deploy was cancelled after 10 minutes while syncing files (November 2026)

### Symptom

The website deploy failed with `Current status: syncing_files` repeated until `Error: Timeout
reached, aborting!` and `Canceling Pages deployment...`. The site was not updated.

### Cause

`deploy-gh-pages.yml` used to push `dist/` to an orphan `gh-pages` branch
(`peaceiris/actions-gh-pages`). With Pages set to "Deploy from a branch", GitHub then runs its own
built-in `pages-build-deployment` workflow, whose `actions/deploy-pages` step keeps the action's
10 minute default `timeout`. That workflow is not in the repository, so the limit could not be
changed. Syncing the whole site (about 2,000 files, mostly exercise photos) can take longer than that.

### Fix

The workflow now builds `dist/`, uploads it with `actions/upload-pages-artifact` and deploys it in a
second job with `actions/deploy-pages` and `timeout: 1800000` (30 minutes), so the limit is ours.
This needs **Settings → Pages → Build and deployment → Source: GitHub Actions**; with the source
still on "Deploy from a branch" the deploy job fails because the site isn't set up for Actions.

- `upload-pages-artifact` v4+ leaves out every dot-entry unless `include-hidden-files: true`. Keep it:
  without it `/.well-known/` (the App Links / Universal Links ownership files) vanishes from the site.
- The `gh-pages` branch is no longer written; it can be deleted once the new deploy has gone through.
- The custom domain comes from the repository's Pages settings, not from `public/CNAME`.
- If 30 minutes is still not enough, the sync itself is the problem (look at the size of `dist/`,
  see `scripts/generate-exercise-images.js`), not the timeout.

## Dialogs ran off narrow screens, and rows broke words at large text (November 2026)

### Symptom

The layout audit (`npm run layout:audit`) found 1289 error findings. Reading them, a few causes
accounted for most: `CenteredModal` dialogs (Edit set details) were 384px wide on a 276px layout,
with their title and Save button cut off at both edges; two-up button rows and segmented controls
broke words mid-letter ("Archi/ve", "Intermedia/te") once the text grew; the Weekly Review was
never audited at all, because its one-time welcome sheet sat over every capture and flagged the page
beneath as occluded; and a long tail of rows, cards, charts and non-scrolling screens (landing,
"exercise complete", the progress charts) that overlapped or cut off at large text or in Dutch,
Spanish and Russian.

### Cause

- `useWebModalLayerStyle({ variant: 'centered' })` puts `align-items: center` on the modal root. That
  is right for a root that is itself one dialog's backdrop, but `CenteredModal` centres through its
  own inner wrapper, which the root's `align-items` then shrank to its content: the dialog's
  `w-full` stopped at its widest child and ignored the screen.
- `Button.web.tsx` has `overflow: hidden`, which makes a flex item's automatic minimum width 0, so a
  `flex-1` or auto-width button in a row shrank below its own longest word. `SegmentedControl`
  options had `min-w-0` for the same reason.
- Several modals pinned a block under a `scrollable={false}` area (the Time Picker's AM/PM toggle,
  the Meal Estimation selectors, AI-not-configured's card, the Create exercise footer), so on a
  short screen the footer sat on top of content nothing could scroll. The landing and "exercise
  complete" screens centred their content in a box that could not scroll at all.
- **A `fontScale` check never fires on web.** Large text on web (and in the audit's emulation) is a
  narrower viewport, not a bigger `fontScale`, so rules written as "above 1.15×, drop the icon"
  fixed nothing there. `isCrampedLayout` (`platework/src/utils/crampedLayout`) divides the window width by the
  text scale, so both arrive at the same answer.
- Several components assumed room they did not have: a `minWidth: 320` on the web area chart (the
  chart, its last x label and its legend ran 40px past the card), 200px-wide body figures side by
  side, the last x label of every web chart cut by its own edge (a margin on a centred item moves
  it by half the margin), the last line-chart point drawn half outside its svg, seven 40pt weekday
  circles in one row, a 60pt number between two 56pt buttons, and `47%`-wide goal cards holding an
  icon, a label and a radio dot.

### Fix

`CenteredModal` uses the new positioning-only `layer` variant. Flex buttons keep
`min-width: min-content`, an auto-width button no longer shrinks (`flex-shrink: 0`,
`max-width: 100%`) and rows of them wrap. Text-plus-control rows take `min-w-0 flex-1` and
`shrink-0`. Pinned blocks scroll or the body reserves their height. Where wrapping is not enough
the answer is measured through `platework/src/utils/fitText` (`fitLineFontSize`, `labelsFitEvenly`): the
stepper value fits its slot, a full-width pill splits evenly only while every label fits and
otherwise wraps, `useOptionColumns` gives the goal cards one column or two, `bodyFigureScale` fits
the front and back figures. Decoration beside a label (icon tiles, chevrons, sheet header icons,
mood captions) gives way when `isCrampedLayout`. Chart edge labels, legends, the last line-chart
point and the area chart's minimum width are corrected. The rules are in AGENTS.md ("Large text and
long translations").

The audit itself got six corrections so a finding means something: a route's intro sheet is
measured on its own, dismissed through its button, and the screen is measured behind it
(`AuditRoute.introSheet`); a small button inside a field is that field's adornment, and a field is
measured by its content box (the padding it reserves for that button counts); a nameless control
with nothing inside it (a chart's touch layer, a poster's tap zone) is a hit layer with no ink and
takes no part in overlap checks; a control under a layer outside its own scroller (the pinned
bottom bar) is only an occlusion once scrolled to the end; and an element parked at `left: -9999px`
is not content that is cut off.

### Result

Full runs went from 1289 error groups, to 421, to 200; the narrowed runs after that took the
audited surfaces to 14. `tests/layoutAudit/baseline.json` now accepts 67 findings, each with its
reason: the faded Eco-Score "E" under the collapsed nutrition preview, the calorie watermark, and
single words of 13 or more letters (Dutch and Russian compounds, "Lichaamsvetpercentage") that have
no break point and fit no one-column row at 1.3× text on the narrowest phone.

Twenty-four error groups remain, all at 1.3× text on the narrowest phones except one overlap that
also shows at default size, and mostly in Dutch, Spanish, Portuguese and Russian: the End workout
buttons, the cycle onboarding option labels, the AI review rows and the Russian "other" option, the
Settings language row, a Russian label pair in the Add exercise rows, the Progress legend and the
pt-BR y label that meets the last date, the 33% cut on a Progress chart svg (listed once under "app
chrome"), the Body metrics history "6M" chip, the Notifications timestamp, the Filter workouts apply
button in Russian, a Russian mood chip in the Cycle log, and a Russian goal subtitle. A final
all-locale run was not repeated after the last round of fixes; the narrowed run covered only the
screens those fixes touched, and the Language row still breaks in English there. Pinned by
`tests/layoutAudit/__tests__/` and the unit tests beside each helper (`fitText`, `crampedLayout`,
`bodyFigureScale`, `chartUtils`).

### Follow-up: the modal surface was baselined instead of fixed (November 2026)

A modals-only sweep (Dutch and Russian, the two 1.3× profiles) still reported 44 error groups, and
37 of them were already in `baseline.json` as "a single long word has no break point and fits no
one-column row". That reason was wrong: they were one layout failing. `ToggleInput` kept a 40pt
icon tile, the text and a 52pt switch on one row, which left about 100pt for the text on a 264pt
layout, so "Supplementherinneringen" and "редактирование" could never fit while the same words fit
a full-width row. The rest were the same pattern in other rows: the shared data-log item card
(Food, Meal, Exercise, Metric and Goal data), `SettingsCard`, a notification's action and time, the
Create set header, Body metrics' range picker, the Filter workouts footer, and the past workout's
five equal columns ("Частичные" over "Повторы").

Each is now fixed in its component, in the order the rules ask for (wrap, wrap the row, drop
decoration, then a little smaller type): `layoutToggleRow` (switch under the text, then icon, then
type to 12pt), `layoutIconRow` (icon, then title to 14pt), `layoutTableColumns` (a basis per column
from its own longest word, header type to 10pt), the data-log card drops its icon tile when
cramped, and the other rows are `flex-wrap` with a `shrink-0` control. Past workout detail's RIR
column header is `workoutDetail.rirShort`, with the spelled-out wording as its accessibility label.
The 41 baseline entries these covered (40 word-breaks and the Past workout detail overlap) were
removed; a full modals sweep (five languages, three profiles) then reported 0 errors besides the
accepted Eco-Score "E" under the collapsed nutrition preview. The Progress legend error above is a
separate surface and is untouched. Lesson: an unfixable-sounding baseline reason ("no break point")
is a symptom to check against a wider row, not an acceptance.

## Workout summary stats were white on a light card (November 2026)

### Symptom

On Kinetic Light and Kinetic Blush the web workout summary's stats card read as white values and
pale grey labels on a light card (1.26:1 and 1.35:1 for the value), with no row dividers. Dark
themes looked right.

### Cause

`WorkoutSummaryCelebration.web.tsx` drew its stat rows with `var(--text-primary, #fff)`,
`var(--text-secondary, …)`, `var(--text-tertiary, …)` and a hardcoded `rgba(255,255,255,0.05)`
divider. The app's custom properties are `--c-*` channel triplets, so those names never existed and
the dark-theme fallback written beside each one was what every theme got.

### Fix

The row reads `theme.colors.text.primary|secondary|tertiary` and `theme.colors.background.ink5`,
like the rest of the file and the native `WorkoutSummaryStatRow`. All three inks are at least 4.5:1
on the card in every theme (the library's palette audit already covers that ground). Pinned by
`components/__tests__/webThemeInk.test.ts`, which also fails on any `var(--text-…)` in
`components/`, `app/`, `hooks/` or `utils/`. A hand-written `var(--name, fallback)` in a web
component is the same bug waiting: use a theme token.

## Dev web bundle crashed on `BETA_BROWSER_MEMBER_NAME_VALUES` (November 2026)

### Symptom

`npm run web` rendered nothing; the console showed `Cannot access 'BETA_BROWSER_MEMBER_NAME_VALUES' before initialization` from `app/_layout.tsx`, and `AppBoot.deferredLoad` warned with the same message. Static exports were fine.

### Cause

`@anthropic-ai/sdk`'s ESM build has a cycle between `resources/beta/messages/messages.mjs` and `index.mjs`, and `index.mjs` re-exports the `export const BETA_*` values through getters. In development React Refresh walks every module's exports as it loads (`registerExportsForReactRefresh`), reads a getter while the cycle is still initializing and hits the temporal dead zone. Production bundles never run React Refresh.

### Fix

`metro.config.js` resolves `@anthropic-ai/sdk` to its CommonJS entry (`index.js`, `require.resolve`) on every platform; the CJS build assigns plain properties, so the cycle is harmless. Pinned by `utils/__tests__/anthropicSdkMetroResolution.test.ts`. A running Metro server needs a restart (`npm run start-clear`) to pick the resolver change up. Revisit when upgrading the SDK.

## Saving a workout failed until the app restarted: "Cannot update a record with pending changes" (November 2026)

### Symptom

Sentry WORKOUT-M1 / WORKOUT-M2 (2.15.4): editing a workout showed the save-error snackbar, and every
retry failed the same way (on the template, or on one of its sets) until the app was restarted.
Handled errors, not crashes.

### Cause

`saveTemplate` prepares updates on the template, its exercises, sets, schedules and plan memberships
before one `database.batch`. A `prepareUpdate` that throws mid-pass leaves everything already prepared
with a pending state in WatermelonDB's model cache (`batch` itself clears that state before it commits,
so only a throw during preparation strands records), and each retry then trips over the stale records.
One real trigger was a workout with standalone `schedules` joining a plan: the membership sync
(`prepareStandaloneScheduleCleanup`) and the save's own soft-delete both prepared the same schedule rows.

### Fix

The edit path (`WorkoutTemplateService.saveExistingTemplate`) snapshots every existing record it can
touch and prepares and commits through `commitPrepared`, which now accepts an async `prepare` and restores
the snapshots on failure. Schedules the membership sync already prepared are not prepared a second time.
Pinned by `database/services/__tests__/WorkoutTemplateService.test.ts`. Any new writer that prepares
several existing records must go through `commitPrepared` with all of them listed.

### Still pending after the fix: `workout_template_sets` (2.16.5, November 2026)

Sentry still saw "Cannot update a record with pending changes (workout_template_sets#…)" from
`useWorkoutForm.saveTemplate` on 2.16.5. `saveExistingTemplate` is the only code that prepares template
sets, and a pending flag lives only in the JS session (a killed app starts clean), so some earlier prepare in
the same session left a set pending; **what did is not yet known**. `saveExistingTemplate` now calls
`clearStalePending` (`database/commitPrepared.ts`) inside the writer, where nothing legitimately holds those
records pending, so the save goes through. It reports each time it clears something (Sentry warning
"Stale pending records cleared before saving a workout": the table, ids and state of what was stuck, plus
`getLastCommitFailure()`, the last failed `commitPrepared` of the session and how long ago). When that event
shows up, its `lastCommitFailure` is the lead to the real cause; remove the cleanup only once that is fixed.
Pinned by `database/services/__tests__/WorkoutTemplateService.test.ts`.

### The cause for template sets (December 2026)

`prepareTemplateExerciseGraph` picked each old set by filtering and sorting the exercise's sets by
`setOrder` again for every new set, while `prepareUpdate` had already written the new `setOrder` on the
sets taken so far. Saving after an exercise moved later (reordered, or one added above it) sorted a
rewritten set behind the others and prepared it a second time, so the save failed on every retry
(`commitPrepared` restored the records, and the same edit hit the same path). The old sets are now sorted
once per exercise, before any of them is prepared. `clearStalePending` could not help, since the set went
pending inside the same pass.

## Nutrition kept disagreeing with Health Connect / Apple Health (November 2026)

Four sync defects, found while adding the time-grouped food diary (which relies on a log's
consumed time staying put):

- **Edits reverted.** Editing a log's time, meal or portion never reached the health platform,
  and the next pull (keyed by `external_id`) overwrote the local values with the stale copy,
  also flattening the log to `amount = 100` with the platform's macros.
- **Deleted food came back.** Deletes were local soft-deletes only; the platform record was
  still there, so the pull created it again.
- **Duplicates from AI/custom meals.** `logCustomMeal` and the batch path wrote to the platform
  but threw away the returned id, so the pull imported Musclog's own record as a second log.
- **Copy/move stamped "now".** A copied or moved log lost the time it was eaten at, and copies and split-off portions never reached the platform.

Fix: records Musclog writes carry the local log id (`clientRecordId` / `HKExternalUUID`), and
`services/nutritionHealthOwnership.ts` classifies each pulled record. Musclog's own records are
never imported or overwritten (the local log is the authority and just adopts the platform id);
orphaned copies of deleted logs are deleted from the platform; another app's record that the user
deleted is not re-created. `services/nutritionHealthExport.ts` mirrors creates, edits, moves, copies,
splits and deletes (best effort, never throws). User mutations share `publishNutritionChanges` in
`NutritionService`, including scaling, duplication and meal-category regrouping; the tracking
dispatcher uses the typed service edit rather than probing a model and casting it. Editing a log imported from another app writes
Musclog's own corrected record next to the original (the platform won't let us change it) and
ignores the original from then on, so other apps see both. Ownership and ignored-original facts
are permanent indexed rows in `nutrition_health_ownership` (schema v37), written before the
platform call. The previous JSON setting evicted facts after 1,000 takeovers; its remaining facts
now migrate without a cap, atomically with clearing the setting. Backups retain the new table. Android
re-writes an edited record with the same `clientRecordId` and a higher `clientRecordVersion`;
iOS deletes the old correlation (and its dietary samples) and saves a new one. Replacement
returns an explicit written/not-written result and aborts saving when cleanup fails, avoiding a
second correlation after a failed delete. If saving fails after deletion, both platform pulls
protect the locally owned log from missing-record reconciliation; its previous id is retained
for retry. Replacements of the same log are serialized, and deletion waits for a pending export.
If saving the returned platform id fails, the just-written platform record is removed best effort
to avoid leaving an untracked correlation; the primary failure is still reported. Owned records
also bypass incoming updates when their platform origin metadata is missing.
A retry of a failed takeover never tries to replace the other app’s ignored original. Copy and move keep each
log's wall-clock time (`reanchoredOnDay`). **Not verified on a device**: confirm on Android that
an edit updates the record in place (otherwise fall back to delete + insert) and on iOS that
replacement and sample cleanup behave as expected on a device. Automated tests cover cleanup
and save failures, denied/disabled writes, both missing-record sweeps, migration failure/retry,
and takeover histories larger than 1,000 entries.

The time-grouped diary also resolves a grouped meal’s earliest usable member once for both
bucketing and its exact-time label, including midnight placeholders and mixed recorded timezones.

## Cycle tracking looked switched off right after setup on a new install (October 2026)

### Symptom

On a fresh install, finishing cycle setup returned to a screen that still said "Start tracking your cycle", and Cycle settings never showed the Health Connect section. The cycle existed in the database; a restart made everything appear. A reviewer following the in-app path hit the same wall.

### Cause

`AppDbReadyGate` mounts the providers of an install that hasn't finished onboarding before the database is ready, so `seedProductionData()` can finish. `MenstrualCycleProvider` observed `menstrual_cycles` at mount, inside the window where `unsafeResetDatabase()` swaps in an `ErrorAdapter`. That observable errored once, the error handler set "no cycle", and nothing ever re-subscribed, so the cycle that setup created later was never seen.

### Fix

The provider awaits `waitForDbReady()` before observing (the pattern `SettingsContext` already uses); a failed ready check shows "no cycle" instead of a spinner, and unmounting first cancels the subscription. `hooks/__tests__/cycleProvider.test.ts` pins all three. Any other provider that observes the database at mount and is rendered before onboarding completes needs the same wait.

## On-device AI insights sent their prompt to OpenAI and always failed (October 2026)

### Symptom

With Apple Intelligence as the only provider, Analyze Progress, Nutrition Check, meal critique, post-workout feedback and the daily insights all failed (the coach chat itself worked).

### Cause

`generateText` and `generateTextWithHistory` (`utils/coachAI.ts`) branched only on `gemini`; every other provider, `on-device` included, fell through to `buildOpenAIClient`, which has no base URL and the API key `"unused"` for it. The request — carrying the person's workout and nutrition data — went to `api.openai.com`, was rejected, and surfaced as a generic failure. The prompt builders already took the provider and produced the on-device variant, so the feature was meant to work.

### Fix

An `on-device` branch in both (`generateTextOnDevice`), with history cut to the on-device budget like `sendViaOnDevice`. `utils/__tests__/coachAIStreaming.test.ts` asserts no OpenAI client is built for `on-device`. Any new plain-text generator must handle `on-device` explicitly: "not Gemini" is not "OpenAI-compatible".

## The dev CORS proxy buffered whole responses (October 2026)

`cors-server.js` collected the upstream body and replied once it ended, so a streamed (SSE) AI reply through the gateway arrived all at once on web dev builds. It now forwards headers and each chunk as it arrives (logging from a teed copy on `end`) and destroys the upstream request when the browser aborts.

## Guided body-stats stacked a weight and height reading on every Continue (October 2026)

`personalized-body-stats.tsx` created new weight, height and body-fat metric rows each time Continue was pressed, so going back and forth in onboarding left duplicates, and it computed age as a calendar-year difference. It now saves through `commitOnboardingProfile` and `persistFitnessProfile`, which update today's reading instead of adding one and use `differenceInYears`. Pinned by `utils/__tests__/fitnessProfilePersistence.test.ts` and `onboardingAiFlowWiring.test.ts`.

## Home took seconds to load on a multi-year diary: repeated decryption (October 2026)

### Symptom

With ~14,000 nutrition logs (three and a half years), every cold start kept Home waiting about two
seconds before its numbers appeared, with the UI unresponsive meanwhile.

### Cause

Not the queries: loading every log as a model took ~26 ms in a benchmark on that dataset, and the
date reads already use the indexed `date` column. The cost was decryption. Each logged macro is a
separate `CryptoJS.AES.decrypt(cipher, passphrase)`, and passing a passphrase makes CryptoJS run
OpenSSL's MD5 key derivation before every value — 91% of the ~190 µs a decrypt takes on a desktop JIT,
and far more under Hermes, which has no JIT. The calls run back to back on the JS thread without
yielding, so nothing repaints. A cold start decrypted 8,426 values, most of them more than once:

- `NutritionLog.getNutrients()` called `hasSnapshot()`, which decrypted the whole snapshot (food name
  included), then decrypted it all again for the numbers.
- `useEmpiricalTDEE` and, for a dynamic goal, `resolveDailyMacros` each computed the same 30-day
  window (~2,800 decrypts each); `resolveDailyMacros` only deduplicated its own callers.
- The `NutritionService.fixNegativeFiber` boot repair loaded and decrypted every log's fiber on every
  launch (~1,900 decrypts), though writers had clamped fiber since the original fix.

### Fix

`getNutrients()` decrypts once and only the macros and micros (`getDecryptedNutrients`, with
`isCompleteSnapshot` shared with `hasSnapshot()`). `getLatestHistoricalNutritionWindow` shares
concurrent requests for the same day and options — in-flight only, never a settled result, so a later
call still sees new data. The log half of the fiber repair is its own `runOnce` boot migration; the
goal and food halves are plaintext `fiber < 0` filters and still run every boot. On the same dataset a
cold start now decrypts 1,386 values (−84%). Pinned by `database/models/__tests__/NutritionLog.test.ts`,
`utils/__tests__/historicalNutritionParams.test.ts` and `database/__tests__/dbBootCoordinator.test.ts`.

Still open: each value still pays its own key derivation on its first read, and the boot repairs still
run alongside Home's first reads. Removing the per-value derivation means a new ciphertext format (a
key derived once) or whole-database encryption.

## Cold start showed default settings and an unlocked app (October 2026)

### Symptom

On a database with years of logs, opening the app painted Home in the default green palette for a
couple of seconds, then repainted it in the user's chosen theme. Web never showed it. The same window
had two quieter versions: the text was drawn in the phone's language (then English, then the app's
language), and a whole-app or area lock was off until it ended.

### Cause

Every setting lives in the `settings` table. The splash is hidden on the first commit,
`AppDbReadyGate` mounts `SettingsProvider` once the database is ready, and its first emission arrives
asynchronously, queued behind the boot migrations (WatermelonDB runs on the JS thread under JSI). Until
then every consumer saw `DEFAULT_STATE`: theme `system` (the default dark palette), language `en-US`,
which `LanguageInitializer` applied straight away, and lock scopes `[]`, so `AppLockProvider` reported
nothing locked. `utils/themeMirror` already carried the theme through `localStorage` on web, which is
why web was fine; `localStorage` does not exist on native.

### Fix

`utils/settingsMirror.ts` keeps theme, language, units and the lock scopes in one AsyncStorage entry,
loaded by `AppDbReadyGate` before the providers mount, seeded into `SettingsProvider`'s initial state
and rewritten on every settings emission. The gate also applies the mirrored language to i18n before
anything renders, and `LanguageInitializer` now waits for settings to load. The lock never trusts a
missing mirror: until the table is read, `appLockScopesPending` locks every scope and the overlay draws
a neutral cover (not `LockScreen`, which would prompt everyone for authentication). The mirror is
excluded from backups, so a restore removes it and the next launch is covered until the restored table
is read. A first version mirrored only the theme (`musclog_theme_mirror_native`); it was replaced
before release.

Remaining limits: the first launch after upgrading has no mirror, so it still shows the default theme
and is covered until settings load. A mirror whose last write failed can say "no lock" for one launch
after the lock was turned on. And a settings query that errors still ends loading with the defaults,
lock included, as it did before. The slow load itself (boot migrations and Home queries on a large
dataset) is a separate problem.

## Musclog 1.x import lost most workout sets and invented empty workouts (October 2026)

### Symptom

Importing a 1.x backup produced 127 completed workouts but only 259 sets, attached to the 11 oldest sessions; the other 116 were empty. The backup held 58 real sessions with 806 sets and 69 scheduled/upcoming placeholders. The 329-message coach chat was dropped, and 8 nutrition logs (zero-calorie drinks, sweeteners) vanished.

### Cause

`migrateWorkoutLogSets` read the `Set` table by event id, but 1.x stores `Set.workoutId` as the template id and keeps a session's performed sets in `WorkoutEvent.exerciseData`. Every `WorkoutEvent` was marked completed regardless of `status`. Nutrition logs that matched no food were skipped, and `Chat` was never read.

### Fix

Sets now come from `exerciseData` (pounds converted when `unitSystem` is `imperial`), placeholders are skipped, completion time and volume are derived from the session, text chat messages are imported, and unmatched nutrition logs get their own food. Pinned by `database/services/__tests__/MigrationServiceLegacyJson.test.ts`.

A converted log also pointed at the 1.x numeric workout id instead of the new template, so a workout's own history found none of its sessions. The converter now maps the id, and the run-once boot migration `LegacyWorkoutTemplateIdRepair` fixes logs converted earlier (orphans only, and only when exactly one live template has the log's workout name), so every reader can use a plain `template_id` match rather than each carrying a name-matching fallback. Pinned by `database/services/__tests__/LegacyWorkoutTemplateIdRepair.test.ts`.

## iOS widgets crashed the app at boot: a `null` in a widget snapshot (October 2026)

### Symptom

On an iOS build the app stopped on a red "Exception in HostFunction: <unknown>" thrown from
`createWidget(...)`, before any screen rendered.

### Cause

`expo-widgets` stores a widget's initial props and every timeline entry in the shared App Group
`UserDefaults`, which only accepts property-list values. A JS `null` reaches it as `NSNull`, which
it rejects. `INITIAL_NUTRITION_SNAPSHOT.targets` and `INITIAL_CAMERA_SNAPSHOT.imageUri` were `null`,
and so was the published `targets` whenever there was no goal and `imageUri` whenever the camera
artwork could not be copied.

### Fix

Widget snapshots never contain `null`: the nullable `targets` object was removed (nothing rendered it) and `imageUri` is `''`
when there is no artwork. `widgets/__tests__/widgetSnapshot.test.ts` walks the initial and built
snapshots for nulls. Any new snapshot field must be a string, number, boolean, array or object.

## iOS camera widget never showed its artwork: the image was larger than the widget (October 2026)

### Symptom

The iOS Smart Camera widget kept showing an older layout (or an SF Symbol) instead of the artwork,
with no error in the app.

### Cause

`assets/camera-widget.png` was 1033×1024 px. WidgetKit archives each rendered entry and rejects any
image larger than the widget itself (`WidgetArchiver.ArchivingError.imageTooLarge`, about
1073×976 px for a small widget on a 3x phone), so every timeline request failed and the home screen
kept the last render that had succeeded. The error only appears in the extension's log
(`log show --predicate 'process == "ExpoWidgetsTarget"'`). Separately, `WidgetSync` copied the
artwork into the App Group only when the file was missing, so a replaced asset never reached an
install that already held the old copy.

### Fix

The artwork is 512 px and `widgets/__tests__/widgetConfiguration.test.ts` fails above that.
`sharedCameraImage` replaces the copy on every launch and checks a fresh `File` handle afterwards (the
original handle still reports the state from before `delete()`).

## Giant logo flashing on boot: the splash's classes did not exist yet (October 2026)

### Symptom

For a moment after the native splash, Android showed `assets/logo.png` blown up far past the screen
edges on the dark boot background.

### Cause

`SplashLoading` sized the logo with `className="h-24 w-24"`. The root `/` route (`app/index.tsx`)
renders it before `app/app/_layout.tsx` — the only native importer of `global.css` — has been
evaluated, so NativeWind had no rules for those classes and the 1024px image drew at its intrinsic
size.

### Fix

`SplashLoading` uses inline styles only (like `BootProgressBar` and the root layout, which render at
the same moment) and shows the default theme's app icon at a fixed 128pt. Pinned by
`components/__tests__/splashLoading.test.ts`. Anything rendered from `app/_layout.tsx` or
`app/index.tsx` must not rely on `className`.

## Native splash and app splash looked like two different screens (November 2026)

### Symptom

The native launch screen showed the old round `assets/splash.png` logo at 200pt on `#0c1a13`; the
app's own `SplashLoading` then showed the theme icon at 128pt on `#0d1210`.

### Fix

The `expo-splash-screen` plugin in `app.json` now uses `assets/theme-icons/icon-bg-kinetic-depth.png`,
`imageWidth` 128 (= `LOGO_SIZE` in `SplashLoading`) and the default dark `surfaceBase`. The committed
Android `splashscreen_logo.png` drawables (icon at 128dp centred in the 288dp Android 12 canvas), the
iOS `SplashScreenLogo` imageset, the storyboard frame and both background colours mirror that config;
`npm run prebuild` regenerates them identically. Pinned by `components/__tests__/splashLoading.test.ts`.
Change the icon, size or background in both places together.

## Raw translation keys in the live session: equipment labels built at runtime (October 2026)

### Symptom

Leg Press and cardio exercises showed `workout.exerciseTypes.plate_machine` and
`workout.exerciseTypes.cardio` under the exercise name in the live workout session.

### Cause

`getExerciseTypeTranslationKey` builds the key from the catalogue's `equipmentType` / `mechanicType`
value at runtime. The free-exercise-db import introduced `plate_machine` and `cardio` (and the
mechanic types `stretching`, `plyometric` and `mobility`) with no label, and
`npm run check-translations` only sees literal keys, so nothing flagged them.

### Fix

Labels in all five locales, plus `utils/__tests__/exerciseTranslation.test.ts`, which collects every
distinct type in `data/exercisesData.json` and asserts each locale labels it. A new catalogue value
now fails that test instead of reaching a screen.

## Emptied set fields completed the set at 0 kg / 0 reps (October 2026)

### Symptom

Clearing the weight or reps field of a set in the live session and tapping ✓ completed it without
a word: an emptied weight saved the set at 0 kg, and an emptied reps field saved a performed set of
0 reps — which progression then read as a missed session, and two of them deloaded the lift.
In a comma-decimal locale, "62.5" typed with a dot saved 625 kg.

### Cause

`valuesFromDraft` turned the draft into numbers with `parseLocalizedDecimalString` and `Number`.
The first is lenient on purpose (it reads "" and "abc" as 0 and treats the other separator as
digit grouping) and `Number('')` is 0, so nothing between the inputs and the writer could tell an
emptied field from a typed zero. The writer's own validation only rejects NaN and negatives.

### Fix

`setDraftProblem` (`components/workout/session/setDraft.ts`) checks a set's inputs before it is
completed, with `parseStrictLocalizedNumber` (`platework/src/utils/localizedDecimalInput`), which accepts a
number only as the locale writes it. A failure names the field in a snackbar and outlines it
(`NumericTextField`'s `invalid`) until the user edits it. Zero reps is refused as well: a set that
was not done is skipped. The Weekly Review targets editor had the same lenient read and now uses
the same strict parser (`components/weeklyReview/targetsDraft.ts`). Validation that decides whether
a value may be SAVED must never use the lenient parser.

## Cycle config observation and transaction failures (October 2026)

Cycle config-only emissions reused the same WatermelonDB model object in React state, leaving decrypted preferences and predictions stale until an unrelated render. The provider now captures the emitted ciphertext in immutable state, triggering immediate decryption for active and paused cycles and discarding obsolete async results.

Cycle writers prepared model mutations without restoring cached values when an adapter batch failed. They now use `commitPrepared` for updates and deletes, and finish reads/encryption before preparation. The legacy encryption migration previously split conversion and plaintext cleanup into 500-operation batches, allowing partial commits that made retry skip already-marked cycles. It now reads one authoritative snapshot inside its writer and commits replacements, config blanking and source destruction in one transaction; permanent cycle deletion also commits once. Regression tests reject the adapter commit, verify cached state, retry, and exercise migrations above 500 operations and concurrent migration passes.

Cycle preference controls also submitted full config snapshots, so independent edits could overwrite each other. `updateConfig` merges patches against the latest decrypted config inside the writer, merges nested reminder fields, and supports synchronous list updaters. Controls now submit only changed fields and compute list changes from that current config. Integration tests cover concurrent patches and list edits; provider tests cover same-object emissions and obsolete decryption results.

## Cycle tracking: counter wrapped, switch dropped, clears ignored

### Symptom

Six defects shipped in the first cycle tracking release. After the average cycle length passed
without a newly logged period the day counter showed "Day 1" again while the phase stayed
luteal and the predicted date was in the past. The profile "track my cycle" switch did nothing,
and a user who skipped setup had no way to start tracking. Deselecting every symptom and saving
kept the old symptoms. Four period starts 70 days apart reported "high" confidence while the
prediction fell back to a 28-day cycle. The phase wheel placed ovulation differently from the
phase the app said it was in. Any IUD was stored as hormonal.

### Cause

- `getCycleDay` took `diffDays % avgCycleLength`, while `getPhaseAtTimestamp` and
  `predictNextPeriod` never rolled forward, so the three disagreed as soon as a period was late.
- `EditPersonalInfoModal.handleSave` destructured the form without `trackCycle`, and
  `getActive()` filtered on `is_active`, so a paused cycle vanished from the context and could
  never be resumed.
- `CycleLogModal` wrote flow and symptoms only when something was selected.
- Confidence counted raw logs, and intervals outside 15-60 days were dropped without a trace.
- `PhaseWheel` used a fixed 3-day ovulation and a 40/60 split of its own.
- The hormonal flag was `birthControlType !== 'none'`.

### Fix

`utils/cycle/` holds the pure model: `cycleHistory.ts` keeps every cycle and tags the ones that
should not feed predictions with a reason, `cycleStats.ts` derives confidence from usable cycles
and their spread, and `cycleTimeline.ts` is the one phase and prediction layout the wheel, the
cycle screen, reminders and charts read. The day counter never wraps; an overdue period is a
`late` state with no segments. The context observes the latest cycle, exposes `pausedCycle` and
`resumeTracking`, and the profile switch goes through `resolveTrackingToggle`.
Clearing a day removes its record (`CycleDayLogService.save` deletes an emptied form). The hormonal flag is
gone: `CONTRACEPTION_TRAITS` records whether a method is hormonal, unknown or neither, so a copper IUD is
no longer called hormonal.

Predicted dates were also computed as `start + N * 24h`, which lands at 23:00 or 01:00 across a daylight-saving
change: the card said "Oct 26 – 28" while the calendar marked 27–28. They now use `addCalendarDays`.

Starts and ends are stored as local-midnight instants, and one logged in another timezone can
fall hours after today's local midnight; the timeline anchors them to their local calendar day
before comparing, or that period reads as "in the future".

## Database durability: never mix SQLite connections on `musclog.db`

### Symptom

In June 2026, nutrition rows that had been committed and remained visible during a session vanished
after the OS killed the app. There were no tombstones or SQLite errors. Boot diagnostics showed that
the WAL and SHM files had disappeared.

### Cause

WatermelonDB and `expo-sqlite` bundle independent SQLite libraries. POSIX advisory locks do not
conflict between connections in the same process. Closing an `expo-sqlite` connection to the live
`musclog.db` could therefore make that library believe it was the last connection and unlink the
WAL/SHM files while WatermelonDB still held its long-lived connection. Later WatermelonDB commits
went to an unlinked inode and disappeared when the process died.

### Permanent rules

- While WatermelonDB is live, run raw reads/PRAGMAs through
  `rawQueryViaWatermelon()` in `database/wmdbRaw.ts` and writes through
  `database.adapter.unsafeExecute`.
- The only allowed `expo-sqlite` open on `musclog.db` is
  `preparePreMigrationBackupBeforeAdapter()` in `database/preMigrationCapture.ts`, before
  `new SQLiteAdapter` exists.
- Opening a different file, such as a backup copy or legacy database, is safe.
- Keep the background `PRAGMA wal_checkpoint(TRUNCATE)` and boot rescue checkpoint in
  `database/dbDurability.ts`.
- Keep row-count loss detection until an equal or better durability signal replaces it.

The pre-migration exception reads `user_version` and uses `VACUUM INTO` only when a pending migration
can touch existing data. Pure `createTable`/`addColumns` changes skip it. The resulting database copy
and AsyncStorage sidecar are registered before WatermelonDB opens; JSON conversion happens only when
the user downloads or restores it. Runtime catalogue cutovers instead use the live WatermelonDB
export path. The backup metadata index is the commit point: never prune old recovery points before a
new payload and index entry are durable.

Key coverage: database durability, pre-migration capture, backup conversion, and migration-safety
tests under `database/**/__tests__` and `utils/__tests__`.

## Automatic progression judged a session by its first set (and by 63 kg)

### Symptom

A lifter who did set 1 of 3 and skipped the rest was moved up next session; unrated sets of
10 / 6 / 5 against a plan of 10 became 11 on every set; a metric lifter with no gym progressed
60 → 63 → 66 kg, loads no plate set can make. The "why" sentence claimed checks nobody ran.

### Cause

`summarize()` (`utils/progressionProjection.ts`) read only the first working set and ignored
`allPrescribedSetsPerformed`; `loadStepFor` rounded to whole kilograms after a 2.5 kg step.

### Rules now

- `LastWorkingSession` carries `complete` and `lowestReps`: an incomplete session holds, and the
  session is judged by its weakest set. The explicit rules already did this.
- With no gym, metric loads land on a 2.5 kg multiple (imperial keeps whole pounds).
- A deload is 10% of the load (never less than one step), matching the linear rule.
- A load step above 25% of the load (`MAX_LOAD_STEP_SHARE`) is not used: the exercise keeps adding
  reps. Light lateral raises no longer jump 40%.
- `utils/sameLoad.ts` is the one epsilon for "same load".
- Draft edits in the live session are written after 400 ms of quiet and flushed on backgrounding,
  completion, discard and unmount.

## Weekly Review spun forever after re-opening the same history row

### Symptom

On a new account, marking training reviewed puts the current week in Review history. Tapping that
row, then tapping it again, left an empty page under "Back to latest review" with a spinner that
never stopped.

### Cause

The screen emptied the overview itself (`clear()` from `useWeeklyReviewOverview`) and then set the
selected review, relying on the selection change to trigger a reload. Re-selecting the review
already open is not a change, so nothing reloaded and `data` stayed `null`.

### Rules now

- `useWeeklyReviewOverview` stores each result with the selection it was loaded for and returns it
  only while that selection is current. There is no `clear()`: switching reviews shows the spinner
  by itself, and re-selecting the open review keeps it. A load error is scoped the same way.
- Pinned by `hooks/__tests__/useWeeklyReviewOverview.test.ts`.

## Exercise catalogue cutover safety

The 256-entry legacy catalogue was replaced with 873 free-exercise-db entries and 1,746 images.
Stable catalogue IDs are `fx-<slug>`; `exerciseIndex` is display order, never identity. Referenced
legacy exercises are cloned deterministically as `lx-<old id>`, references are repointed, and only
then are retired rows destroyed.

The cutover must remain resumable and must create a portable backup before retiring data. A backup
or index failure aborts the destructive phase. The old order in `data/legacyExercisesData.json`
cannot change because historic IDs and Game Boy save indices depend on it. Regenerate structural,
English, and localized catalogues with the scripts documented in `AGENTS.md`; never hand-edit
generated JSON.

In 2.12.0 the cutover's final step, `purgeRetiredExerciseImageCache()`, was added to
`utils/exerciseImageCache.ts` but not to its `.web.ts` stub, so on web it resolved to `undefined`
and threw `purgeRetiredExerciseImageCache is not a function` right after the migration's writer had
committed. The data cutover itself completed, and the next boot found no retired rows and never
reached the call, so each web user reported it once. The stub now exports a no-op, and
`utils/__tests__/exerciseImage.test.ts` fails if the stub lacks any function the native module
exports.

## Importing an Android backup on web (quota error, then back to onboarding)

### Symptom

Importing a real Android export into the web build restored the data and showed the dashboard, then
the app dropped the user back into onboarding. Every boot afterwards logged
`Web backup quota exceeded while preserving the latest recovery point` from
`createPreExerciseCatalogueBackup`, so `LegacyExerciseCatalogueMigration` never ran.

### Cause

Three separate problems. The first two came from `localStorage` being treated as general-purpose
storage on web; the third survived them and reproduced the same symptom on its own.

1. **Web recovery points were stored in `localStorage`.** They are full database dumps. An origin
   gets ~5 MB, counted in UTF-16 code units, so the ceiling is around 2.5M characters — less than
   one ordinary user's export (the reported one was 3.7 MB of JSON). `createPreExerciseCatalogueBackup()`
   could therefore never succeed once a database held real data, and because a failed backup
   deliberately aborts the catalogue cutover, the migration failed on every boot and reported to
   Sentry each time.
2. **`restoreDatabase()` cleared AsyncStorage first and restored it last.** On web `AsyncStorage`
   _is_ `window.localStorage` and `clear()` is `localStorage.clear()` — a whole-origin wipe. Three
   consequences: the import deleted every stored recovery point before creating its own; the
   pre-restore backup, taken after the wipe, embedded an empty `_async_storage_`, so restoring it
   produced an un-onboarded, un-seeded app; and for the whole restore — a full dump, a database
   reset, thousands of inserts and the 873-entry catalogue sync — `onboardingCompleted`,
   `seeding_complete` and `currentUserSyncId` were absent. Any failure in that window left a fully
   populated database with no `seeding_complete`, and the next boot's `seedProductionData()` reset
   the database, wiped AsyncStorage and sent the user to onboarding.
3. **`reloadApp()` on web reloaded the URL the restore was started from.** With both fixes above in
   place the same report came back: the data imported, the dashboard rendered, and the tab then
   landed on the onboarding screen. `app/app/onboarding/landing.tsx` offers file import and optical
   receive, so a first-time restore runs at `/app/onboarding/landing`, and
   `window.location.reload()` re-requests exactly that URL — on top of a fully restored,
   already-onboarded database. `reloadApp()` called `router.replace('/app')` first, but expo-router
   commits that `history.replaceState` on a later tick, so the reload was issued against the old URL
   while React had already rendered the dashboard; that flash is what made it look like a
   redirect _away_ from a working app. Native never had the bug: `DevSettings.reload()` and
   `reloadAppAsync()` restart at the entry route, which sends an onboarded user to `/app`. The
   giveaway in the report's console log was `✅ All database tables verified` plus
   `Production data seeding already completed, skipping` — both only ever logged by the onboarding
   landing screen, so that screen had mounted again after the reload.

### Permanent rules

- Web recovery-point payloads live in IndexedDB via `database/webBackupPayloadStore.ts`; only the
  small metadata index stays in localStorage. Reads still fall back to the old
  `musclog_backup_data_*` keys, and deletes clear both, so an upgrade keeps existing backups.
- No wipe path calls `AsyncStorage.clear()`. `database/asyncStorageReset.ts` owns both
  `clearAppAsyncStorage(preserved)` and `replaceAppAsyncStorage(pairs, preserved)`, and both skip
  the web recovery-point keys (`isWebBackupStorageKey`). `clearAllAppData()` is the one deliberate
  exception — clearing everything is what it is for.
- `restoreDatabase()` swaps AsyncStorage over only after the database is populated, and writes the
  restored pairs _before_ pruning stale keys, so a key the snapshot also carries is overwritten in
  place and never momentarily absent.
- Web restores decide where to land through `restoreReloadTarget(pathname)` in `utils/app.web.ts`,
  never through a `router` navigation raced against `window.location`. An onboarding path is
  `location.replace`d to `/app` (via `withExpoBaseUrl`, and `replace` so the back button cannot
  return to onboarding); every other surface reloads in place, which the website progress page
  (`app/(website)/progress.web.tsx`) depends on — it imports a dump only to draw its own charts and
  must not navigate a visitor into the app. Pinned by `utils/__tests__/appWebReload.test.ts`.

## Android cold-boot gallery stall

### Symptom

The first gallery action soon after a cold boot could block for about 25 seconds on a release build;
later attempts were immediate.

### Cause

Expo Modules Core runs default `AsyncFunction`/`Coroutine` work on one modules queue.
`expo-secure-store` 57.0.3 performed cold Android Keystore and SharedPreferences work directly on
that queue, blocking unrelated native operations such as the image picker and crop activity.

### Fix

- `patches/expo-secure-store+58.0.4.patch` moves SecureStore operations to a dedicated serial
  `Dispatchers.IO` lane.
- `package.json` keeps `expo.autolinking.android.buildFromSource: ["expo-secure-store"]`; SDK 57
  otherwise uses the prebuilt AAR and ignores the Kotlin patch.
- `getEncryptionKey()` coalesces concurrent reads and the API-key migration runs once.
- `patches/@bsky.app+expo-image-crop-tool+0.5.2.patch` launches the crop activity on the main queue.

Revalidate this on every Expo/SecureStore upgrade with a release APK and `adb logcat`, filtering
`CameraCaptureFlow`. The underlying Expo report is
[expo/expo#34531](https://github.com/expo/expo/issues/34531).

## Android camera startup and shutter latency

All native camera paths use `react-native-vision-camera`. Adding a second CameraX consumer such as
`expo-camera` can upgrade CameraX behind vision-camera and cause a release boot crash such as
`NoClassDefFoundError: Camera2CameraInfoImpl`. Do not add a second camera library.

Two `CameraView.tsx` props prevent the historical multi-second shutter path:

- `androidPreviewViewType="texture-view"` gives snapshot capture a reliable bitmap; SurfaceView /
  PixelCopy failures silently fall back to slower photo capture.
- `photoQualityBalance="speed"` avoids device-specific CameraX zero-shutter-lag stalls.

Verify camera changes on a release APK; the original issue did not reproduce in development.
Shutter and warm-up telemetry is emitted to logcat and Sentry.

The warm-up (`components/cameraWarmUp.ts`) is one silent `takePhoto()` per mounted camera, deleted at
once and never awaited by the shutter. It makes CameraX converge focus, exposure and white balance
before the person's snapshot, and primes the `takePhoto()` fallback. It reports `camera-warm-up-slow`
or `camera-warm-up-failed`, because CameraX serializes captures and a stalled one blocks that
fallback.

An abort is not a failure. Switching the code scanner on or off rebinds the session in place, and
leaving the app stops it; either one rejects a pending capture with CameraX's `Camera is closed.`
while the React camera is still mounted, so checking the ref alone reported it as a failed warm-up.
That message is ignored under the slow threshold and still reported at or above it, where it means
the capture had already stalled. The rebuilt session is not warmed again.

The shared gallery entry point is `utils/galleryImagePicker.ts`. It uses the modern system picker,
needs no media-library permission, selects at quality 1, and leaves the single lossy re-encode to the
crop step. Do not restore `legacy: true`, duplicate picker calls, or double-compress images.

## Apple Silicon iOS simulator binary compatibility

Legacy OpenCV, MLImage, and ML Kit frameworks can contain arm64 device objects or pod settings that
exclude simulator arm64. Xcode 26 then reports that an iOS object is being linked for the simulator,
or that x86_64 was found when arm64 is required.

Use:

```bash
npm run prebuild-ios-simulator
# or
npm run prebuild:ios
```

`plugins/withIosSimulatorBuildFix.js` installs a guarded CocoaPods `post_install` hook that clears
the exclusion and runs `scripts/fix_opencv_simulator.py`, `fix_mlimage_simulator.py`, and
`fix_mlkit_simulator.py`. It is local-development-only and skips EAS, CI, Intel hosts, and runs with
`MUSCLOG_IOS_SIMULATOR_BUILD_FIX=0`. For a physical-device prebuild, use
`npm run prebuild-ios-device`.

The patchers validate every Mach-O member and are idempotent; “already simulator-compatible” is a
successful second run. Remove the plugin and scripts only when the full OCR/barcode dependency tree
ships valid arm64 simulator XCFramework slices and no longer excludes that architecture. Re-test
both simulator and device prebuilds before removal.

## iOS modal presentation hierarchy

React Native presents a native `Modal` from a `UIViewController`. When modal A remains visible and
opens modal B as its React sibling, iOS may ask the blocked original controller to present B and
silently drop the request.

The rule is based on whether the opener remains visible:

- If A remains visible while B opens, render B within A's children tree. `FoodSearchModal` and
  `SmartCameraShell` are reference hosts.
- If A closes first, B must be its sibling. A child of a closing host is unmounted before it can
  appear. `BottomPopUpMenu` usually follows this branch because its item closes the menu before
  invoking the action.
- Prefer a navigator inside one full-screen modal for a long multi-step flow.

`eslint-rules/no-sibling-modals.js` and `npm run report-modal-issue` catch the common unsafe shape.
Accepted false positives must explain that the host closes first.

### Closing a modal together with the modal nested in it (2.19.x, iOS)

Tracking a food from `FoodSearchModal` (search, pick, details, "Track") closes the details modal and
the search modal in the same commit. Reported on TestFlight as "the item is logged, but I end up on
an empty screen until I restart the app": the screen is the app background colour, with no content
and no response to touches.

Cause, read from React Native 0.88's `RCTModalHostViewComponentView.mm` (not reproduced on a
device): the native host dismisses with `[modalViewController dismissViewControllerAnimated:]`, and
UIKit applies that to the controller's _own presented controller_ when it has one. The details
modal is presented from the search modal, so the search modal's dismissal only dismisses its child
and leaves the search controller on screen. React Native still fires `onDismiss` for it, `Modal`
sets `isRendered` to false and unmounts its content, and an empty full-screen controller remains.

`components/theme/Modal.ios.tsx` therefore keeps the native modal presented until the modals nested
in it have finished leaving (`hooks/useNestedModalGuard.ts`, pure bookkeeping in
`utils/nestedModals.ts`): a nested modal registers while it is presented, and a modal asked to hide
waits `NESTED_MODAL_SETTLE_MS` after the last one left, for at most `NESTED_MODAL_MAX_HOLD_MS`. A
modal with nothing nested, or whose nested modals closed long ago, hides at once. The wait is a
timer because a nested modal that React unmounts sends no `onDismiss`. Android and web need none of
this (`Modal.tsx`, `Modal.web.tsx`). Pinned by `utils/__tests__/nestedModals.test.ts`,
`hooks/__tests__/useNestedModalGuard.test.ts` and `components/__tests__/modalNestingGuard.test.ts`.

That hold only works for a host that stays mounted. A host its owner unmounts when it closes
(the camera, `{open ? <XModal visible={true} /> : null}`) is gone before it can wait, and it was
still closed together with the details or meal review modal on top of it (camera: barcode, details,
"Track"; AI meal, review, "Log"; and the camera's own food search and create-food flows). So a
nested modal never closes its host directly: the host takes `useCloseAfterNestedModals(onClose)`,
wraps its nested modals in `<NestedModalScope closer={nested}>` and closes through
`nested.closeAfterNested()`, which closes at once when nothing nested is presented and otherwise
takes the nested modals down first and calls `onClose` once they have left (same settle time and
cap). The scope forwards each nested modal to the host modal's own guard too. On Android and web
nothing registers, so it always closes at once. `ZoomableImageModal` is built on the themed `Modal`
(it used React Native's `Modal` directly until 2026-12-02, which needed its own registration and
had no app-lock cover), so it registers with its host like any other modal. The ESLint rule
`local/close-host-after-nested-modals` (error) reports a modal rendered inside another modal (or a
`*Shell`) whose callback calls the component's `onClose`, or a local function that does. Verified on
the iOS simulator for the food diary search flows; the camera flows could not be run there (no
camera). Pinned by `hooks/__tests__/useCloseAfterNestedModals.test.ts` and
`eslint-rules/__tests__/closeHostAfterNestedModals.test.ts`.

Not covered: a modal that is presented over another modal it is not rendered inside (siblings,
see above), a host closed from a hook rather than a JSX callback (the rule only reads JSX
attributes), and a chain of four or more modals closing at once (the 1.5 s cap). If the empty
screen still happens on a device after this, the next suspect is a dismissal that outlasts the
settle time.

### A modal asked for while the crop screen is still closing (2.22.8, iOS)

`WORKOUT-NR` was one `ios-modal-not-presented` (`inside-another`, one other modal) from the food tab.
That event could not name the modal, so the cause below is a suspect and was not reproduced.

`@bsky.app/expo-image-crop-tool` settled its promise before its full-screen controller was
dismissed, and the detailed AI meal camera opens `MealPhotoDetailsModal` inside the camera modal as
soon as the crop resolves. `patches/@bsky.app+expo-image-crop-tool+0.5.2.patch` now settles from the
dismissal's completion, for a cancel too, because the multi-photo gallery flow asks for the next
crop right after it. Pinned by `utils/__tests__/imageCropToolDismissPatch.test.ts`.

To check on an iPhone: AI meal camera, detailed flow, take or pick a photo and crop it. The details
sheet appears.

### Seeing these modal faults in production (Sentry)

Two events, both reported only when something went wrong (a hold alone is the normal way a nested
close ends, so it is never reported), tags only, once per session per shape and modal
(`utils/modalTelemetry.ts`, through `captureMessage`, so the "Anonymous bug report" setting rules):

- `ios-modal-not-presented` (`hooks/useModalPresentationWatchdog.ts`, used by `Modal.ios.tsx` and
  `ZoomableImageModal` through it): React Native fires `onShow` from the completion block of
  `presentViewController`, which UIKit never runs for a request it drops, so a modal that is
  presented but gives no `onShow` within `MODAL_PRESENTATION_TIMEOUT_MS` (3 s, restarted while the
  app is not active) is a dropped presentation. The `shape` tag says what JS knew: `beside-another`
  (a sibling modal was up: the old sibling-modals bug), `inside-another` (rendered inside a modal
  that was up) or `alone` (JS knew of no other modal: a native controller JS cannot see is
  presenting, which is how the empty screen above would show up on the next app-started modal).
  Known false positive: a modal made visible inside a screen that is not in the window (a kept-alive
  hidden tab) is not presented until that screen returns, and reads as `alone`.
  The `modal` tag names it as the file that rendered it and the wrapper used
  (`MealPhotoDetailsModal:FullScreenModal`). `scripts/modalOrigin.js` writes that string into iOS
  builds (`babel.config.js`), because a release build has no readable component names; a modal it did
  not reach says `unknown`. A sheet shared by several screens reports the shared file, so read it with
  `route`. `scripts/__tests__/modalOrigin.test.ts` fails when a component that presents the themed
  `Modal` is missing from the list or does not forward the prop.
- `ios-modal-hold-expired` (`useWhenIdle` in `hooks/useNestedModalGuard.ts`, the one wait behind
  both `useNestedModalGuard` and `useCloseAfterNestedModals`): the wait reached
  `NESTED_MODAL_MAX_HOLD_MS` with a nested modal still presented, so it gave up and the parent was
  dismissed (or the host closed) with a child still up (the shape that caused the empty screen). It
  is the precondition, not the symptom.

Events carry `route` (`utils/currentRoute.ts`, the router segments `AppBoot` keeps up to date: file
names, never values) because Sentry breadcrumbs are off.

The empty screen itself cannot be seen from React Native's JS: `onDismiss` fires from UIKit's
completion block even when only the child was dismissed, and no JS API exposes the native
controller hierarchy. `modules/modal-orphan` (iOS only, Swift, does nothing until asked) reads it:

- `findOrphan()` returns the topmost presented controller of the key window only when it is a
  `RCTFabricModalHostViewController` (what React Native 0.88 presents every `Modal` with), has
  settled (not being presented, dismissed or moved, no transition coordinator) and the app is
  active; `dismissOrphan(id)` dismisses it without animation, only when it is still the same
  controller, and answers `dismissed`, `gone` (it was no longer the same controller, nothing to heal)
  or `blocked` (still presented after the dismissal).
- `services/modalOrphanGuard.ts` decides when to ask. `useModalPresentationWatchdog` counts every
  presented React Native modal (`utils/presentedModals.ts`); when the count reaches 0 it schedules a
  check `ORPHAN_SETTLE_MS` (2 s) later, and any modal presented meanwhile cancels it. The orphan must
  be seen twice, `ORPHAN_CONFIRM_MS` (1 s) apart, with the same identity, and the count must still be
  0 each time, before it is dismissed. Up to `ORPHAN_MAX_ROUNDS` (3) stacked orphans are cleared in
  one check. It reports `ios-modal-orphaned` (error; `shape` `healed`, `healed-stacked` for a second
  or third orphan in one check, or `not-healed` for `blocked`; a `gone` answer reports nothing; plus
  `contentViews`, the controller's direct subview count, `depth` and `round`) after dismissing.
  The shape carries the round because `reportModalEvent` sends each event and shape once a session.
- The safety rests on one invariant: a React Native modal presented while JS counts none is an
  orphan, because the app presents them only through `Modal.ios.tsx`
  (`utils/__tests__/modalOrphan.test.ts` fails when any other file imports `Modal` from
  `react-native`, and when an upgrade renames the controller class; `utils/__tests__/modalOrphanDependencies.test.ts`
  fails when a production dependency other than the two known unused ones, `react-native-gifted-chat`'s
  reaction picker and `@sentry/react-native`'s feedback form, presents its own React Native `Modal`,
  or when the app switches either on). System sheets, the image picker,
  the cropper and alerts are other classes and are never touched.
- A build made before the module existed (an OTA update on an older binary), Android and web read the
  module as `null` and skip all of it.

NOT VERIFIED ON A DEVICE. The Swift compiles (2026-12-02: `xcodebuild -workspace ios/MusclogLiftLogRepeat.xcworkspace -scheme ModalOrphan -sdk iphonesimulator`
against the real ExpoModulesCore after `pod install`, which also put `ModalOrphan` into
`ios/Podfile.lock`), but `findOrphan` and `dismissOrphan` have never run. After a `pod install` on a
Mac, check `ios/Podfile.lock`: the `onnxruntime-c` checksum must stay the SHA-1 of
`podspecs/onnxruntime-c.podspec.json` (`utils/__tests__/iosOnnxRuntimePod.test.ts` fails when it does
not), and Xcode's own signing settings (`DevelopmentTeam`, `CODE_SIGN_IDENTITY`) must not be committed
in `project.pbxproj`. Whether the stuck controller keeps its recycled content views (`contentViews`
in the event) is unknown; the check does not depend on it.

## iOS header and tap-target consistency

- A component placed in React Navigation's `headerRight`/`headerLeft` is wrapped in an iOS native
  bar-button container and receives the system glass/blur appearance. Use an in-content custom
  header when cross-platform visual parity is required; use a native header only intentionally.
- iOS discards touches outside a parent view's bounds. Never combine negative margins around a
  tappable control with `hitSlop`; grow the target with padding while keeping it inside the parent.
  Be equally careful with absolutely positioned buttons flush to a clipped edge.

## Expo Router blog routes

Expo Router 57.0.18 misparsed platform extensions on catch-all names such as
`[...slug].web.tsx`, left the extension in loader context keys, and used a development loader path
the server did not answer for route groups. 57.0.26 fixed the first two. At 58.1.2 the development
server answers loader requests with route groups, so no `expo-router` patch is needed.
`utils/__tests__/expoRouterPlatformRoutes.test.ts` pins the platform extension behavior.

Keep blog indexes inside their route directory (`blog/index.web.tsx`) when the index and catch-all
both use loaders; a `blog.web.tsx` file collides with the `blog/` loader directory during export.
Static manifests still call the literal `[...slug]` loader, so the server loader must tolerate it.

Metro sees `.web.tsx` route files before Expo Router applies platform selection. Dynamic `import()`
does not provide native code splitting, so `metro.config.js` must map `blogPosts.server` to
`blog-posts-server-stub.js` on native to keep Node built-ins and parser packages out of the bundle.
Do not replace this with a `.native.ts` sibling; the Jest native platform resolution would hijack
the real server tests.

## NativeWind box-shadow parser crash

In `react-native-css-interop` 0.2.6, `parseDeclaration` fell through from a fully parsed literal
`box-shadow` into `aspect-ratio` and read a missing `ratio`. Native export crashed with a misleading
`parseAspectRatio` stack; web could remain fine. This was carried as
`patches/react-native-css-interop+0.2.6.patch` until **0.2.7 shipped the equivalent fix upstream**
(`return parseBoxShadow(...)`), at which point the patch was removed. The behavioral test
`utils/__tests__/nativewindBoxShadowPatch.test.ts` still pins it against the installed package, so
a downgrade below 0.2.7 fails the suite rather than silently reintroducing the crash.

## Invisible alpha-tinted backgrounds

`platework/theme/tokens` gives JavaScript tinted colours such as `tint.primary10` and
`tint.warning10`, but the Tailwind palette only contains the base colours. A class spelled
`bg-accent-primary10` compiles to nothing: no build error, no type error, a transparent
background. About thirty such classes shipped (done set rows, guidance badges, the ready Weekly
Review card, goal and cycle modals). Use a `bg-tint-*` class (`docs/DESIGN.md` → Color).
`utils/__tests__/tailwindAlphaClasses.test.ts` fails the suite on the broken spelling.

A long-running web dev server can also serve a stale stylesheet that lacks classes added since it
started (seen with `px-3.5` and `gap-x-2`), which looks like the same bug. Restart it with
`--clear` before chasing a missing utility.

## Health Connect duplicate classes

Do not install `expo-health-connect` beside `react-native-health-connect` 4.x. Both register an Expo
module in `expo.modules.healthconnect`, causing release `mergeDex` duplicate-class failures.
`react-native-health-connect` already includes the required config plugin and Android manifest
entries, so the standalone package adds nothing.

## EAS `npm ci` lockfile rejection

EAS builds ignore `.nvmrc` and `engines`; a profile without a `node` field runs on the image default
(Node 22 / npm 10). The lockfile is written by npm 11 on Node 26, and the two npm majors disagree
about optional peers that the root cannot satisfy: `eas-cli` pins `@expo/config@55`, whose
`@expo/require-utils` declares an optional `typescript@^5` peer against our `typescript ~6`. npm 11
leaves it unmet; npm 10 wants a nested `typescript@5.9.3`, so `npm ci` fails with
`Missing: typescript@5.9.3 from lock file`. `eas.json` therefore pins an exact Node 26 release in a
`base` profile that every other profile extends. `utils/__tests__/easNodeVersion.test.ts` requires
every profile to resolve an exact version whose major matches `engines`, `.nvmrc`, and the GitHub
workflows — bump them together.

## EAS builder rejects `eas.json` after an `eas-cli` bump

The builder reads `eas.json` with the `eas-cli` baked into its own image, not the one in our
`devDependencies`, and that image trails npm by days. Raising `cli.version` to the freshly released
`>= 24.7.0` failed every iOS build with `You are on eas-cli@24.6.0 which does not satisfy the CLI
version constraint` / `Failed to read the build profile production from eas.json`, before any
native step ran. `cli.version` is therefore a major-only floor (`>= N.0.0`) that only moves when
`eas.json` starts using a feature that needs it; `utils/__tests__/easNodeVersion.test.ts` enforces
the shape.

## Local Android builds fail on JDK 25

After a Fedora update left JDK 25 as the only installed Java, every local Android build failed in
Gradle with `Error resolving plugin [id: 'com.facebook.react.settings'] > 25.0.4.1` — the message is
just the Java version string, because Gradle 8.13 (then pinned by `plugins/withGradleVersion`) cannot run
on Java 25. Android Studio's bundled JBR is also 25, so it is no fallback. Android builds need JDK
17 or 21. `scripts/run-eas-local-android-build.sh` keeps a `JAVA_HOME` that is already 17/21,
otherwise picks one from `~/.jdks/jdk-17*`/`jdk-21*` or `/usr/lib/jvm`, and exits with an install
hint when there is none. The EAS working copy also has no `local.properties`, so the script defaults
`ANDROID_HOME` to `~/Android/Sdk` (Android Studio's location) when it is unset — otherwise Gradle
stops with `SDK location not found` right after the JDK check passes. SDK 58 removes that obsolete pin and uses Gradle 9.4.1; the launcher now accepts Java 17–26.

## Android release optimization

`app.json` enables both `enableMinifyInReleaseBuilds` and
`enableShrinkResourcesInReleaseBuilds`. Resource shrinking requires minification, so keep them
together and keep committed `android/gradle.properties` synchronized through Prebuild. This closes
the Play Console R8 warning.

The separate `rn-mlkit-ocr` bitmap warning cannot be fixed with Expo configuration: its native
module downloads remote images and decodes them directly. App paths should pass local cropped file
URIs, avoiding the package's remote downloader. A full fix belongs upstream or in a replacement
library.

## Optical transfer regressions

The protocol design and benchmarks are in [RESEARCH.md](RESEARCH.md#optical-transfer). Fixed bugs
that should remain pinned:

- The sender loop self-schedules with `setTimeout`; `setInterval` queued work faster than Hermes
  could encode it and progressively collapsed frame rate.
- Every displayed `SkImage` is disposed; its native allocation is invisible to JS garbage
  collection.
- The frame cache is all-or-nothing. Looping fewer unique frames than decoding requires deadlocks
  near completion.
- Receiver/sender async work is cancelled by a generation token so a stale unpack or pack cannot
  publish over a newer session.
- Receiver progress tracks collected frames and explicitly publishes 100% after reassembly; LT
  block solving is back-loaded and is not suitable for the primary progress bar.
- Compression precedes optional encryption. Reversing them made transfers roughly nine times
  larger.
- Share payloads cannot enter the destructive database branch. Require `payloadKind === 0` for a
  full restore; never treat “not a recognized share” as a database.
- Optional envelope fields are omitted, not serialized as `null`. Compatibility parsing accepts
  the v2.11.0 null mistake, and end-to-end JSON tests pin the distinction.
- Food barcode scanners suppress the first recognized optical frame as well as later detection;
  otherwise the first frame opens “food not found” and tears down the camera.
- `DevSettings.reload()` is development-only; `reloadApp()` must keep its separate production path,
  and post-restore UI must always offer an explicit restart action.

## Home screen crashed after a database import (`useMemo is not defined`)

### Symptom

On a dev web build, importing an exported JSON backup from the landing screen appeared to fail: the
restore ran to completion, `reloadApp()` navigated to `/app`, and the home screen then died in the
error boundary with `ReferenceError: useMemo is not defined`. The import had actually succeeded — the
data was in IndexedDB — but the only screen that could show it never rendered. The landing screen was
the sole entry point reached beforehand, so nothing had rendered the home screen earlier to reveal
that it was already broken for every user, imported data or not.

### Cause

The configurable-home-actions branch was merged with the feature only half present. `app/app/(tabs)/index.tsx`
gained two `useMemo` calls without the matching `react` import, `VisualSettingsModal.tsx` called
`isHomeActionAvailable` without importing it, and the entire persistence chain behind
`useSettings().homeActions` was absent: no `HOME_ACTIONS_SETTING_TYPE`, no
service methods to read or write it, no `homeActions` field on the settings context.

`npm run lint:eslint` does not catch any of it. The TypeScript parser is configured without
`no-undef`, so an undefined identifier is not a lint error — `tsc` is the only check that sees it, and
these four faults were sitting on `dev` as plain `TS2304`/`TS2339` errors. CI does run
`npm run typecheck` on pull requests, so the merge landed red rather than the check being missing.

### Permanent rules

- `npm run lint:eslint` passing says nothing about undefined identifiers. Run `npm run typecheck`
  (or `npm run lint:all`) before merging, and treat a red `typecheck` on a merge as a blocker.
- A feature whose UI is compiler-enforced through `Record<Key, …>` tables can still be missing its
  entire settings/persistence half with no type error at the call sites that matter. See the home
  actions rule in `AGENTS.md` for the four edits that chain is.

## Removing workarounds

When upgrading Expo or a patched dependency:

1. Check the installed source or release notes for the exact upstream fix.
2. Remove one workaround at a time, including its configuration and documentation.
3. Keep or update the regression test before rebuilding.
4. Verify the platform and build type where the bug originally appeared; several incidents were
   release-only or native-only.

## Starting a workout while one is already open

### Symptom

Sentry reported `Failed to start workout: There is already an active workout` (2.12.0+304). The
user saw only a generic "Something went wrong" snackbar.

### Cause

The guard in `WorkoutService.startWorkoutFromTemplate` worked as designed. The screen passed its
refusal to `handleError` like any other failure, so it went to Sentry with no explanation for the
user. `startFreeWorkout` had the opposite bug: its guard threw inside the `try` around the
active-workout lookup, so its own `catch` swallowed the throw, cleared the open session's id and
started a second workout on top of it. This also affected `processParsedWorkouts` (AI workout
import), which calls `startFreeWorkout`.

### Permanent rules

- Both start paths throw `ActiveWorkoutExistsError` (exported from `WorkoutService.ts`). They
  rethrow it without wrapping and skip the database-repair retry.
- Guard only the lookup. The "still open" check must stay outside that `try`.
- Callers treat the error as user state rather than a failure. `workouts.tsx` shows
  `workouts.interruptedSession.alreadyActive`, refreshes the resume/discard banner and does not
  report the error to Sentry.

## Restoring a backup during boot migrations

### Symptom

Sentry reported `Cannot call database.adapter.underlyingAdapter while the database is being reset`
from `runDatabaseBootSequence` → a boot migration's query (2.12.0, handled).

### Cause

The DB-ready gate only covers the reset inside `seedProductionData()`. Once seeding marks the DB
ready, the boot migration chain starts, and on a fresh install it takes seconds (the 873-entry
catalogue sync plus the legacy catalogue migration). The onboarding landing screen offers file
import and optical receive as soon as seeding finishes, so `restoreDatabase` could call
`unsafeResetDatabase()` while a migration was still querying.

### Permanent rules

- `dbBootCoordinator.ts` registers the migration chain with `trackBootMigrations`, and every
  destructive reset (`restoreDatabase`, `clearAllAppData`) awaits `waitForBootMigrations()` from
  `database/dbReady.ts` first. A new `unsafeResetDatabase()` call site outside seeding needs the
  same wait.
- Track only the migration chain, never the wait for readiness, so a boot that never becomes
  ready cannot block a restore. `waitForBootMigrations()` never rejects.

## AI rate limits reported as bugs (`429 status code (no body)`)

### Symptom

Sentry reported `Error: 429 status code (no body)` (2.12.0+304): an OpenAI SDK `RateLimitError`,
marked handled. The user saw the "AI credits exhausted" / "try again later" message, which was the
correct outcome.

### Cause

Not a bug in the app. The provider (the user's own OpenAI-compatible key or the Musclog gateway's
daily cap) refused the request. `withLlmRetry` had already retried it three times with backoff.
Every AI `catch` in `utils/coachAI.ts` called `handleError`, which reports to Sentry by default,
before it checked `isAiCreditsError`. So an expected refusal was reported to Sentry as if it were a
failure in the app.

### Permanent rules

- AI catch sites in `coachAI.ts` report through `reportAiError`. This helper passes
  `sendToSentry: !isAiCreditsError(error)`, so rate limits and quota or billing errors stay out of
  Sentry, and every other AI failure is still reported. Do not call `handleError` directly from a
  new AI catch site. `utils/__tests__/coachAIErrorReporting.test.ts` checks this.
- Dropped connections are excluded the same way (2.12.2+306: `Connection error.` caused by
  `fetch failed: java.io.IOException: unexpected end of stream on https://gateway.ai.cloudflare.com/...`
  in `coachAI.generateMealPlan`). The request had already been retried (then by the OpenAI SDK's
  default `maxRetries` of 2, now by `withLlmRetry` alone, with the SDKs set to 0), so one that
  surfaces is the device's network, not the app.
  `reportAiError` also skips Sentry when `isAiConnectionError(error)` (`utils/aiErrors.ts`) is true: an OpenAI
  `APIConnectionError` (including its timeout subclass), or a raw `fetch failed: …` or
  `Network request failed` error from the Gemini path. The user still sees the feature's error message, and
  their text is restored so they can retry.

## Sentry events without a call site (`Record foods#null not found`)

### Symptom

Sentry reported `Diagnostic error: Record foods#null not found` (2.12.0+304). The event carried
only WatermelonDB frames, and nothing in it showed which feature made the lookup.

### Cause

Two separate problems:

- `Collection.find` rejects a non-string id earlier with a different message ("Invalid record ID"),
  so this `find` received the **string** `"null"`. Model setters cannot produce that string,
  because WatermelonDB's sanitizer turns `null` into `''` or `null`. The value came from outside a
  model. The most likely source is an LLM `foodId`: the foundation-foods prompt told the model to
  "leave `foodId` null", and models sometimes return that as text. Thinking-mode `trackMeal`
  treated any truthy `foodId` as a confirmed match. Such an ingredient skipped macro estimation
  and was logged at 0 kcal once `normalizeAiMealIngredients` stripped the bad id.
- The exact caller could not be found because `handleError` and `captureBootException` sent their
  `context` in the Sentry hint's `data` field. Sentry never serializes that field onto the event,
  so every handled error arrived without saying where it came from.

### Permanent rules

- Report context through `captureContext` (`tags.context`, plus `extra` for structured data), never
  through a hint's `data`. `utils/__tests__/handleError.test.ts` checks this.
- Treat an LLM `foodId` as a claim that the database must confirm. `trackMealVerified` (formerly `trackMealWithThinking`) runs
  claimed ids through `normalizeAiMealIngredients` before splitting known from unknown ingredients,
  and sends unconfirmed ones to estimation. `utils/__tests__/coachAITrackMealThinking.test.ts`
  checks this. The prompt now says to omit `foodId` rather than leave it null. The normal
  (single-request) path used to skip the check: an invented id came back as zeros and the ingredient
  was logged at 0 kcal unless thinking mode was on. `refineTrackedMeals` now makes the same
  confirmation and estimates the unconfirmed ingredients in a follow-up request on every path
  (`utils/__tests__/coachAITrackMealRefine.test.ts`).

## `syncDailySteps is not a function` on web and iOS

### Symptom

v2.12.2's home screen threw `TypeError: _servicesHealthConnectFitness.syncDailySteps is not a
function` on web as soon as the app came to the foreground. iOS was broken the same way. Android
was fine, and neither `npm run typecheck` nor ESLint said anything.

### Cause

`services/healthConnectFitness` is a platform-variant module: Metro picks `.ts`, `.web.ts` or
`.ios.ts` per platform, and every import site names a symbol without knowing which file it will
land in. The daily-steps feature added `syncDailySteps` to the Android file only — the web stub
never gained it, and the iOS file had the function but forgot the `export` keyword. TypeScript
type-checks the base module regardless of which variant ships, so a symbol missing from a sibling
is not a type error anywhere; it is a runtime `TypeError` on exactly one platform.

The same gap existed in `utils/onDeviceAi.web.ts` (`sendOnDeviceStructured`, reachable from
`coachAI.ts` whenever a restored backup carries an `on-device` provider setting) and
`utils/notifications.web.ts` (`setupNotificationConfig`).

### Permanent rules

- A platform sibling may export **more** than the base module, never less. A web-only helper such
  as `restoreReloadTarget` is legitimate; a missing stub is a crash.
- `utils/__tests__/platformModuleParity.test.ts` enforces this across `constants/`, `database/`,
  `hooks/`, `services/` and `utils/`. It compares named **value** exports only — types are erased
  at runtime and cannot produce this failure. A deliberate asymmetry goes in its `ALLOWED_OMISSIONS`
  table **with its reason** (today: `preMigrationBackup`'s two native-only filesystem functions), so
  a new one cannot be introduced silently.
- Route and component files are out of scope: their contract is the default export, and their named
  exports are file-local helpers.

## Review writes, prepared model cache, and session prescriptions

WatermelonDB `prepareUpdate` changes the model cache before the adapter commits a batch. A rejected weekly approval could therefore appear reviewed in memory despite no stored decision. `commitPrepared` snapshots existing raw records/prepared state and restores them on failure; the review and target-period changes use one batch and remain retryable. The same boundary protects set completion and mode switching. Legacy Readjust now acknowledges only after the goal write succeeds, retaining reviewed check-ins across goal changes.

Explicit rule history uses stable template-exercise identity, preventing one routine from borrowing another routine’s carried state for the same movement. Skipped sets preserve their prescribed positions and prevent full-session success. Each session freezes its rule/TM and prescription metadata. Missing new RIR has an explicit false flag, avoiding automatic guidance based on a placeholder zero. Switching to/from weekly nutrition closes target intervals rather than changing the meaning of earlier approved dates.

## Session forgot its progression rule after the first completed set

`WorkoutService.getWorkoutWithDetails` built its enriched sets without each log exercise's `progressionJson`. The live session's `refresh` reloads through that path after every save, so from the second set on an exercise with a rule read as rule-free: its badge fell back to "Suggested · Automatic" while the reason underneath still described the rule. The reactive pipeline (`useWorkoutSessionState`) already passed the field, which is why the first render looked right. The field is now passed on both paths, pinned by "keeps the exercise rule on sets reloaded after a save" in `weeklyProgressionSession.integration.test.ts` (verified to fail without the fix).

## Summary "Total Time" read "0in m"

The web summary split its duration label with `/\s*(m|min|minutes?)/` — unanchored, so "0 min" matched the leading "m" and rendered "0in" + "m"; the pattern could never match a localized unit either. Both summary cards now use `splitDurationLabel` (`utils/workout.ts`), which splits on the last space. The web stats card also needed `flexShrink: 0`: as a flex-column item it shrank, and was clipped, once "Next time" was added below it.

## Large-text Playwright profile skewed every sheet

The progression spec emulated 1.3× text with `document.documentElement.style.zoom`. react-native-web sizes sheets from JS window dimensions, which CSS zoom does not change, so every `BottomPopUp` rendered 1.3× too tall and wide and its footer left the viewport — a failure no device can produce. The `phone-large-text` project now uses the layout that text size really yields: a 318×689 viewport at `deviceScaleFactor: 1.3`.

## Progression and Weekly Review: state ownership regressions

Goal editors changed mode/macros without closing dated weekly periods, which continued to outrank
edited goals. All mode changes now use `NutritionGoalService.updateGoal`; goal and period writes
share one rollback-safe batch, preserving earlier days. Empirical expenditure formerly divided the
whole weight change by food-logging coverage. Intake is now bounded to the weight-anchor interval,
and the calculator divides intake by coverage days and tissue energy by elapsed anchor days.

Add/Swap used a separate history reader that treated unrecorded RIR as zero. Both now use the same
completed-history projection as preview/start. AI substitutions look up the chosen movement's load,
not the rejected movement's. A swap after logging splits pending sets into a new block; performed
sets keep their movement and rule, and the original prescription's working-set count prevents a
partial block from being interpreted as complete. Split replacements retain an explicit superset slot
(v33), so the movement change does not reorder rounds or change rest boundaries. Swap is disabled
when no planned sets remain. Session and overview actions identify log blocks,
so two instances of the same exercise remain independent. BLE files retain their captured owner
set, movement and device, and cannot be attached to a different Inline row.

Use the plan clears only pending weight/rep overrides, preserving effort and persisting the result.
Weekly Review refreshes evidence when focused after logging, and never offers completed-only
candidates as Next up. Optional subjective ratings and notes are available on the summary; failed
saves retain the form. Narrow session rows place Last time below the inputs rather than truncating
it. Photo gestures clamp the fitted image, rather than its letterboxed container.

Regression coverage includes Loki integration tests for goal transitions and historical movement
identity, controller restart/undo tests, focus/recording-owner tests, gesture-bound tests, and browser
checks of complete previous values, edited-draft undo and summary feedback across four layouts.

## Weekly Review dead ends and leftovers from a discarded workout

Weekly Review evidence is counted over the week that has already closed, yet its "Log weight" and
"Complete food entries" buttons opened today's progress screen and food diary, and applying needed
food on all seven days with flagged fasting days ignored — so the buttons could never unlock the
week, and anyone using the fasting-day feature could never apply. The copy promised "at least three
days". Applying now needs food (or a flagged fast) on 5 of 7 days and two weigh-ins, the sentence
interpolates those constants, and each button opens the diary or a dated weight entry on the exact
day still missing (`overview().gaps`).

Discarding a live workout deleted only the log: the stored active workout survived (Home offered to
resume a deleted log), a scheduled "rest over" reminder still fired, and the drafts stayed in storage
and in every backup. `useWorkoutSessionController().discard` now clears all of them. Finishing used
to navigate twice (once without the feedback flag); the `completedAt` effect is now the only
navigation. The controller's once-a-second clock ran for the whole session and re-rendered every set
row; it now runs only during a rest.

Progression deloaded after a single session at failure (automatic) or below the rep range (double
progression, top set); it now holds once and deloads on the second consecutive miss at that load.
Automatic `reps_first` used a fixed 8–12 / 12–16 range whatever the plan said, walking a 5×5 up to
12 reps; it now climbs from the planned reps. Cardio, mobility and stretching were excluded from
progression only at session start, so previews could promise changes the session never made.

On web every `MaterialIcons` glyph rendered as a tofu box showing its private-use code point (e.g.
"EA 0B" for `bolt`): nothing registered a `@font-face` for the icon font, and the
`@react-native-vector-icons` config plugin only bundles it for native builds. `utils/webIconFonts.web.ts`
now loads `MaterialIcons.ttf` through `expo-font` under the family name `MaterialIcons-Regular` (the
icon set's `postScriptName`, which the library uses as the web `font-family`); `app/_layout.tsx` calls
it during rendering. The native sibling is a no-op. A new icon set needs its own entry there.

The initial module-scope registration broke SDK 57 static web export with
`expo-font server context accessed outside of withServerContext()`: Expo imports routes while
building the manifest, before entering the font collection context. Keep registration inside
`RootLayout`'s render, where each exported page collects its own font resources; moving it to an
effect would omit the font from server-rendered HTML. Browser font loads are deduplicated by
`expo-font`. `utils/__tests__/webIconFonts.test.ts` covers import safety and per-page registration.

## Progression stalls hidden by rounding, bodyweight load, and protein that fell in a cut

A deload rounded its target to the NEAREST loadable weight, so a 10% cut of a 10 kg dumbbell (9 kg)
landed back on 10 kg: the linear rule then counted another miss at an unchanged load, forever. Every
deload now goes through `loadBelow` (`utils/setProgression.ts`), which snaps down and guarantees a
strictly lighter load whenever one exists. The percentage rule's training max could only go up or
hold, so a lifter who outgrew it was held there indefinitely; it now resets after repeated misses.
The automatic progression treated an unloaded bodyweight exercise like any other at the top of its
range and prescribed "2.5 kg × 10" push-ups; it now climbs reps to a per-exercise ceiling
(`exercise_user_settings.rep_ceiling`, v35) and says how to progress beyond it. A Weekly Review
repeat/lighter week handed the previous session's training max on next to the CURRENT rule, so a
starting max the user had just changed was silently ignored (`carriedSessionState`).

Without body fat — which became opt-in — `calculateMacros` set protein as a percentage of calories,
so the Weekly Review recommended cutting protein from 180 g to 113 g alongside a calorie cut. Protein
is now g/kg of a reference bodyweight whenever a weight is known.

A failed exercise swap cleared the values the user had typed, because `runSaving` swallowed the error
and the caller carried on as if the swap had worked; it now returns whether it succeeded.

## Cycle daily mood consistency and same-timestamp edits

Mood entered from the cycle sheet is the shared Home/Progress metric. The former clear-day
path only removed the cycle payload, and cycle CSV/PDF exports omitted mood. Daily observations
and an optional mood change now commit in one writer; an explicit clear-day includes shared
mood, while permanent cycle deletion retains it with a visible explanation. Cycle exports and
comparison cells read an observable, deduplicated mood history.

CycleRepository's decrypted cache previously keyed only `(id, updated_at)`. Two rapid edits
can share the same millisecond, leaving a stale DTO after an import or quick log. The cache now
keeps one entry per record id and compares ciphertext as well as the timestamp before reusing it.

Quick-log taps now resolve their toggles inside the database writer, so two rapid symptom taps
retain both symptoms and optional observations. A failed bleeding save never offers a period start.

## Cycle tracking completion (October 2026)

- Automatically excluded long cycles previously had no user correction path. `confirmedLongCycle` now restores a genuine long interval to prediction inputs without bypassing physiology or explicit exclusions.
- A single start previously produced a narrow fallback date range. Unknown-length setup suppresses fallback dates, and sparse history now produces a wider heuristic range.
- Cycle import previously required an existing record, so a new-phone restore needed placeholder setup. Cycle transfer can now create its parent and all records in the same batch after validation.
- Setup previously applied the current contraception/life stage from the earliest past period. It now begins today; older context changes are recorded explicitly in dated history.
- HealthKit 14's generated metadata type for intermenstrual bleeding is `Record<string, never>` even though native HealthKit accepts standard sync metadata. The cycle adapter uses a narrow documented type assertion for spotting and the actual `HKSyncIdentifier`/`HKSyncVersion` keys; adapter tests pin both. Recheck the assertion on library upgrades.

## Cycle tracking review: privacy leaks, contradictions and reminder noise (October 2026)

- **The lock did not cover what it seemed to.** A sheet left open when the app locked stayed readable, because a native Modal is its own window and the root `AppLockOverlay` sat below it; the app switcher's snapshot showed the diary, because the overlay only appeared when the app came back; the Progress screen drew logged periods with the cycle area locked; and the cycle screen's sheets sat outside `AreaLockGate`, so a re-lock left an open day sheet on screen. The overlay is now drawn inside the shared `components/theme/Modal` primitive as well, draws a blank privacy cover while backgrounded (`isObscured`), and every cycle surface sits behind the gate. Pinned by `components/__tests__/appLockCoverage.test.ts`.
- **Deleted cycle text stayed on the device, decryptable.** A cleared day, a removed context and a removed period were soft-deleted, and exports filter WatermelonDB's `_status`, not `deleted_at`, so every full export — including the automatic recovery points in the cache folder — wrote them out decrypted. Recovery points also stored every live cycle payload in plaintext, and the encryption migration's own safety backup was a plaintext copy of the very rows it "must not let linger". Fixed by destroying cleared days and contexts, purging removed periods at boot (`CycleRecordPurge`), dropping deleted cycle rows from exports, keeping recovery points encrypted (`keepCycleCiphertext`, decrypted only on download) and deleting the safety backup once the conversion reads back.
- **The fertility opt-in leaked through the phase.** With the estimate off, the wheel and header still said "Ovulatory": follicular/ovulatory/luteal are placed by assuming ovulation at cycle length minus 14, i.e. they are the fertility estimate under another name. Without the opt-in the layout is now only `menstrual` + `between`.
- **The screen contradicted itself about bleeding.** The banner treated an open period as ongoing for up to 14 days while the phase counted only the average duration, so day 7 of an open period read "Period, day 7" beside "Follicular". Both now read `isOngoingPeriod`.
- **Detailed reminder copy was wrong.** It hard-coded "in 2 days" whatever lead time was set, and the fertile-window text said it was "useful for tracking your energy levels" — the phase-energy claim the redesign removed everywhere else.
- **Daily reminders were 28 one-shot notifications** that never skipped a logged day; iOS caps an app at 64 pending notifications, so they crowded out workout and weekly-review reminders. It is one repeating trigger now.
- **A mood that failed to load blocked saving the whole day**, the symptom chip took four taps to deselect, and "clear day" erased shared mood without asking. Mood is read from the provider and never blocks Save; a tap toggles a symptom (severity is a separate optional choice); clearing asks first.
- **Updating a deleted period said "end before start".** It throws `period_not_found` now; `end()` also normalises its date to local midnight like `start()`.

## Expo SDK 58 migration

Expo 58.0.14 / React Native 0.88 use scene-based iOS startup and stricter instance ref types.
Static metadata now comes from route-level `generateMetadata`, and the custom HTML document renders
Expo’s head/body nodes so hydration assets survive. JSON-LD is direct prerendered script markup.
The production root renders the marketing page itself; the previous redirect exported no actual
landing content. The site remains statically hosted, with the existing base-path and blog helpers.

All six package patches remain necessary in the versions selected for this upgrade. Router’s grouped
development loader paths and SecureStore’s serial I/O queue are rebased to SDK 58; SecureStore still
builds from source. Crop launch remains on Main, LokiJS preserves lazy-copy/save integrity, and the
barcode detector still removes jcenter. The Gutenye OCR patch now contains only its Gradle/codegen
workaround: generated build outputs and OpenCV binaries were accidentally captured in the old patch
and have been removed. The Gradle 8.13 pin is no longer configured: RN’s Foojay resolver is 1.0.0,
and the generated SDK 58 wrapper is Gradle 9.4.1. Simulator binary fixes remain until the affected
OCR/ML Kit distributions supply proper simulator slices. BLE writes and handle reads use their
synchronous SDK 58 methods; otherwise recording and JSON export could race unfinished promises.

Widgets now use Expo Widgets. Its published Android plugin requires `enableAndroid: true`. The
initial-layout registry stubs nonrelative app imports, so initial palette imports use documented
relative paths. A native generated-provider hook preserves camera/nutrition shortcut behavior after
Android process death; the app’s JS interaction listener alone cannot do that. Widget snapshots are
refreshed by one mounted owner after database/settings readiness, and are cleared on restore/reset.

- SDK 58 native compilation also requires `patches/@nozbe+watermelondb+0.28.0.patch`: enable Android BuildConfig generation under AGP 9, and use an iOS `WMDatabaseJSIBridge` TurboModule to install the existing SQLite JSI bindings. Guard the legacy `RCTCxxBridge` installer when that header is absent. The adapter and stored database format are unchanged; remove only after upstream includes equivalent native support.

## EAS Android build: out of memory, then out of time

After the SDK 58 migration (which also bumped `@shopify/react-native-skia` 2.6.2 → 2.14.0, the version SDK 58 pins), production Android builds on the free EAS worker (no paid plan, so no `large` resource class) failed three times, always inside `shopify_react-native-skia:buildCMakeRelWithDebInfo[arm64-v8a]`. The last good build (2.13.2) took 22 minutes:

1. After 19 min: `Gradle build daemon disappeared unexpectedly`, with no Java error. The OS killed the daemon because the worker ran out of RAM.
2. With `org.gradle.workers.max=2` (`plugins/withGradleJvmArgs.js`): the same failure after 37 min. That setting limits Gradle tasks, not the one-clang-per-CPU `ninja` each CMake task starts.
3. With ninja job pools (2 compiles, 1 link per project): no error, the log just stops. EAS cancelled the build at exactly 45 min (`buildDuration: 2700003` in `eas build:list --json`), the free tier's limit. The worker was swapping.

Measured locally: Skia's `RNSkManager.cpp` peaks at ~3.5 GB and ~75 s per ABI on a 16-core machine (`RNSkPictureView.cpp` and `ViewProperty.cpp` are next at ~30 s). With `-g0` it is ~2.9 GB, ~30% faster and 7x smaller. `plugins/withNativeBuildJobPools.js` now:

- adds ninja job pools to every Android CMake module from the root `android/build.gradle`, with Skia at half the compile jobs of the others (1 by default; the Gradle property `musclogNativeCompileJobs` raises them);
- builds release C/C++ without debug info (`CMAKE_{C,CXX}_FLAGS_RELWITHDEBINFO=-O2 -g0 -DNDEBUG`). The NDK puts its own `-g` earlier on the command line, so the flag must be in the per-config flags. Debug builds keep symbols. Native frames in crash reports lose line numbers.

The block must sit above `apply plugin: "com.facebook.react.rootproject"`, which evaluates `:app` immediately.

`buildArchs` also dropped 32-bit `x86` (`armeabi-v7a`, `arm64-v8a`, `x86_64` remain). It does not lower the peak, but it removes a quarter of the native compile time, and essentially no real devices use it.

To verify, run a configure-only build, e.g. `./gradlew -PreactNativeArchitectures=arm64-v8a ":shopify_react-native-skia:configureCMakeRelWithDebInfo[arm64-v8a]"`. Then check `pool compile` in `.cxx/**/CMakeFiles/rules.ninja` and the `-g0` in `compile_commands.json`. `eas build:list --platform android --json` shows `buildDuration` per build.

### Screenshot theme reverted after selection

The screenshot setup selected a theme through the public preferences picker and
immediately unloaded the page. Its checked radio reflects the synchronous browser
mirror; WatermelonDB’s LokiJS web adapter persists writes on a 500ms autosave
interval. The reload could discard the new database value and restore the previous
theme (often `kinetic-light`), failing the theme assertion before the first capture.
The suite now waits 1500ms before leaving the picker and still checks the resolved
app theme after navigation. Screenshot npm commands explicitly select the capture
spec instead of also running SDK compatibility tests.

The capture targets also follow the split from Advanced Settings into Data Settings
and App Preferences. Modal actions have a 15-second timeout, recover by reloading
the fixture after a failure, and report missing captures as a failed suite instead
of silently succeeding with incomplete output.

Normal production web exports redirect `/app/test/modals` to Home. Screenshot
commands now use `screenshots:build`, which sets `EXPO_PUBLIC_SCREENSHOT_MODE=1`
to allow only that fixture on web. The exception is absent from ordinary web and
native production builds.

Each modal capture reloads the fixture before the next one. Escape alone leaves
non-dismissible modals (such as session feedback) open, blocking subsequent
buttons and causing missing captures.

### A wrapped modal footer covered the end of the content

`FullScreenModal` draws its footer on top of the scrolling body (`PinnedFooter` is
`absolute bottom-0`) and reserved a fixed 120px at the bottom of the body for it, enough for one row
of buttons. When the comeback setup footer was changed so that Back and Next stack at large text
(its Russian final label does not fit beside the other button), the footer became Skip, Back and
Next in a column, far taller than 120px, and covered the last row of every step in every
locale, English included (the layout audit's comeback errors went from 11 to 143 on one pass). The body now pads by the footer's measured height (`footerClearance`, never below the old
minimum), so a footer may wrap without hiding content. Any new footer layout is checked at 1.3×
text, where a footer that is taller than one row is expected.

## Boot "still running" reports measured wall-clock time (2.15.5)

Sentry reported `Boot migration is still running` for `ExerciseService.backfillSearchText` with
`elapsedMs: 11011749` (about 3 hours). The migration was not stuck: the report is a `setTimeout`
started at boot and the OS suspended the backgrounded JS runtime, so the timer fired on the next
resume with the whole gap counted. `database/bootForegroundClock.ts` (`BootForegroundClock`) is now
the clock for the boot slow reports and the DB-ready probe's retry budget and watchdog: its time
advances only while `AppState` is `active`, and an interval it could not observe (a timer that fires
while `AppState` already says background) is dropped rather than counted. Reports carry both
`elapsedMs` (wall) and `foregroundElapsedMs`, and a cancelled boot reports nothing. Never time a boot
step with a bare `setTimeout`/`Date.now()` difference. `ExerciseService.backfillSearchText` also
looks for a missing row with a `take(1)` read before opening a writer, so the common launch with
nothing to fill does not queue behind other writers. Pinned by
`database/__tests__/{bootForegroundClock,dbBootCoordinator}.test.ts` and
`database/services/__tests__/ExerciseService.search.test.ts`.

## Play blocked a release over an implied `android.hardware.wifi` requirement (2.16.6)

Play Console refused to send build 334 for review: "Required hardware feature declarations are
restricting your app's availability" (`android.hardware.wifi`, hiding the app from some phones,
tablets, desktops and Android XR). Nothing declared it: `@react-native-community/netinfo` adds
`ACCESS_WIFI_STATE`, and a few permissions imply a `<uses-feature required="true">` of their own
(`CAMERA` → camera and camera.autofocus, the Bluetooth permissions → bluetooth, the location
permissions → location, location.gps and location.network). `plugins/withOptionalHardwareFeatures.js`
now declares all of them with `android:required="false"`, which overrides the implied requirement
and keeps the permission, so the hardware still works where it exists. Musclog does not need any of
it to log workouts or type in food. To add a feature, add its name to `OPTIONAL_FEATURES`. The
plugin only fixes availability: screens that use the camera, Bluetooth sensors or location must
still cope with a device that lacks the hardware. The camera half is done: every camera call to action hides behind `useHasCamera()` (see AGENTS.md); so is Bluetooth (Settings → Devices is hidden without `android.hardware.bluetooth_le`, `useBluetoothSupport`); location is not. The committed manifest comes from
`npm run prebuild:android`; note that `--clean` also deletes `android/play/` (the Play listing,
which prebuild does not generate), so restore it with `git checkout -- android/play` afterwards.
Pinned by `plugins/__tests__/withOptionalHardwareFeatures.test.ts`.

## On-device voice commands failed on every sentence (LFM2.5-VL-450M, llama.cpp b10256)

Found 2026-11-27 on a desktop llama-server of build b10256, the one llama.rn 0.12.9 bundles, with
the exact model file the app downloads (same SHA-256) and the app's own tool payload: all 37 test
sentences failed with `failed to parse grammar`, which llama.rn throws as `Failed to initialize
sampling`. Not reproduced on a phone; llama.rn compiles the same `common/chat.cpp` detection and
its local patch does not touch it.

llama.cpp chooses its LFM2.5 tool-call parser only when the chat template's source contains the
literal `List of tools: [`. The 450M's template builds that line as
`"List of tools: " + (tools | tojson)`, so b10256 fell back to its generic template analyser, which
produced a grammar full of its own placeholder markers and empty rules. LFM2.5-1.2B-Instruct and
LFM2.5-VL-1.6B write the literal and were never affected. Nothing caught it because the Jest suites
mock llama.rn, and the routing benchmark (and web development) used a newer llama.cpp.

`toolTemplateOverride` (`services/localModels/localToolMessages.ts`) returns the model's template
with `{#- List of tools: [ -#}` appended, and `llamaRuntime` sends it as `chat_template` on tool
requests only. The rendered prompt is byte for byte the same; only the parser llama.cpp picks
changes (27 of 37 sentences right on b10256). When llama.rn or the pinned model changes, replay a
tool request with the real model file on the bundled llama.cpp build, and drop the override once the
template is recognised without it.

## Dependency versions held back (2026-11-28)

A major-version bump (`npm run bump-any`) broke the type check, the Expo config and the Jest suite.
These packages are pinned back until someone does the work their new version needs. `.ncurc.js`
rejects them, so `npm run bump` and `npm run bump-any` leave them alone, patch updates included.
Once the work is done, remove the name there and its row here
(`utils/__tests__/ncuRejectList.test.ts` keeps the two lists and `package.json` in step).

| Package                      | Kept at   | Why the next major does not work here                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-native-vision-camera` | `4.7.3`   | 5.x is a rewrite on a new API: no `useCameraFormat`, `useCodeScanner` or `app.plugin.js` (prebuild fails with a `PluginError`). Migrating means rewriting every camera surface and re-verifying shutter latency and device choice on release builds.                                                                                                                         |
| `victory-native`             | `42.0.1`  | 43 imports the renamed `react-native-skia` package, so npm installed a second Skia beside `@shopify/react-native-skia` 2.14.0, the version Expo SDK 58 expects. No type error shows this.                                                                                                                                                                                    |
| `convert`                    | `^7.0.2`  | 8 exports no `require` condition, so Jest cannot resolve it.                                                                                                                                                                                                                                                                                                                 |
| `pdfkit`                     | `^0.20.2` | 0.21 depends on the ES-module-only `fontkit` 3, which Jest cannot load (on Node 26 either). The generators report this as "pdfkit is not installed".                                                                                                                                                                                                                         |
| `jest-environment-jsdom`     | `^29.7.0` | 30 makes `window` non-configurable and `@react-native/jest-preset` redefines it: `Cannot redefine property: window` in every `@jest-environment jsdom` suite of the `node` project.                                                                                                                                                                                          |
| `react-native-purchases`     | `~11.1.0` | 12 installs on iOS through Swift Package Manager only. Its pod asks for `PurchasesHybridCommon` 21.0.0, which is not on the CocoaPods CDN, so EAS fails in `pod install` ("required a higher minimum deployment target", a misleading message). Moving needs SPM support in every native dependency. `utils/__tests__/iosPurchasesPod.test.ts` keeps `Podfile.lock` in step. |

## Premium price lookup reported RevenueCat's own outage (2026-12-01)

### Symptom

Sentry `premium-price-unknown` with `store_error_code` 16 (`UNKNOWN_BACKEND_ERROR`): `getOfferings` failed
because RevenueCat's servers answered with an error. Nothing in Musclog caused it and the paywall already
shows no price when the lookup returns null.

### Fix

`premiumFailureReport` (`utils/premium/premiumReport.ts`) does not send a report whose store code is 16, at any
stage. The failure kind stays `unknown`; only the report decision reads the code. Other store codes in the price
stage are still reported.

## Premium enroll reported a gateway answering in the Worker's place (2026-12-04)

### Symptom

Sentry `premium-enroll-unavailable` with `http_status` 504 during a restore, release 2.19.11. The Worker never
answers enroll with 504 (its RevenueCat calls time out at 10 s and become `503 entitlement_unavailable`, and an
unexpected throw becomes `503 hosted_disabled`, both with the JSON error envelope). A 504 with no envelope came
from a proxy, carrier or edge gateway between the phone and the Worker: the connection failing, which is not
reported when it shows up as a dropped request.

### Fix

`isUnanswered` (`utils/premium/premiumState.ts`) marks an HTTP failure whose body carries no Worker error code;
the enroll/session flows return it as `unanswered: true` and the usage/config calls pass it to the report.
`premiumFailureReport` drops an `unavailable` that is unanswered with status 502, 503 or 504. The failure kind
stays `unavailable`, so the screen still says "unavailable right now, try again later", never "you're offline".
A bare 500 without the envelope is still reported: that is what the edge shows when the Worker cannot run.

## Supporter offer lookup reported Google Play's own problems (2026-12-01)

### Symptom

Sentry `supporter-offer-failed` with `store_error_code` 2 (`STORE_PROBLEM_ERROR`) from an Android emulator on
release 2.19.3: the store could not answer the product lookup. A Play Store that is missing, outdated or
signed out is not something Musclog can fix, and the sheet already says it could not reach the store.

### Fix

`supporterFailureReport` (`utils/supporter/supporterReport.ts`) does not send a report whose store code is 2 or
16 (RevenueCat's own backend), at every supporter stage. The failure stays `failed`, so the screen says the prices
did not load or the purchase did not go through, never that the person is offline. Other store codes are still
reported. The Premium side followed on 2026-12-04 (next entry).

## Premium price lookup reported Google Play's own problems (2026-12-04)

### Symptom

Sentry `premium-price-unknown` with `store_error_code` 2 (`STORE_PROBLEM_ERROR`) from an Android emulator on
release 2.19.11, hours after the build was uploaded (Play's pre-launch report). It is the Supporter case above on
the Iron paywall: Google Billing was unavailable, disconnected, timed out or failed, and the paywall already shows
no price when the lookup returns null.

### Fix

`premiumFailureReport` leaves out code 2 at every stage, like 3, 5 and 16, so the Iron and Supporter reports agree
on which store codes are the store's fault. The failure kind stays `unknown`, `purchase_failed` or
`restore_failed`; only the report reads the code. Other store codes (such as `PURCHASE_INVALID_ERROR` 4 and
`CONFIGURATION_ERROR` 23, which point at Musclog's own setup) are still reported.

## Premium purchase and restore reported RevenueCat's own outage (2026-12-01)

### Symptom

Sentry `premium-purchase-purchase_failed` with `store_error_code` 16 (`UNKNOWN_BACKEND_ERROR`) on release
2.19.2: RevenueCat's servers answered the purchase with an error. The price lookup and the supporter offer already
treated that code as the store being unreachable; the purchase and restore steps still reported it.

### Fix

`premiumFailureReport` leaves out code 16 at every stage. The first fix filed code 16 under `network`, like codes
10 and 35, which also made the paywall say "You're offline" during a RevenueCat outage; the failure now stays
`purchase_failed` or `restore_failed` and only the report reads the code. Other store codes are still reported.

## WorkoutLog shipped without a `markAsDeleted` writer (2.10.5)

**Symptom:** every workout delete threw after the row was tombstoned, which orphaned its exercises and
sets.

**Root cause:** the app soft-deletes by stamping `deleted_at`, but WatermelonDB's inherited
`Model.markAsDeleted` tombstones for Sync and is not a `@writer`. Through `callWriter` it threw, and
outside a write block it hid the row from WatermelonDB queries while raw SQL and exports still saw it.

**Guard:** every soft-deletable model overrides `markAsDeleted` with `@writer`;
`database/models/__tests__/markAsDeleted.test.ts` pins every table with a `deleted_at` column.

## The exercise seeder failed with UNIQUE constraint errors (builds 270 and 272)

**Symptom:** `UNIQUE constraint failed: exercises.id` during seeding.

**Root cause:** the seeder read the existing rows outside `database.write()` and inserted only the
missing ones inside it, so two runs could pass the same check and both insert.

**Guard:** a read that a write depends on happens inside the same `database.write()`; an outside read is
only an early-out. `AppExerciseCatalogueService.sync` reconciles rows and links in one writer.

## Free-tier requests got 401 after the Cloudflare AI Gateway was retired (2.17.2)

**Symptom:** every free-tier request failed with `401 [{"code":2009,"message":"Unauthorized"}]`.

**Root cause:** 2.17.2 shipped with the old EAS base-URL and model variables still set, so the app called
the retired gateway.

**Guard:** `constants/gateway.ts` ignores a base-URL or model override left over from the retired gateway;
delete those EAS variables too.

## whisper.rn 0.7.4 has no root export, and `audioCtx` is missing from its types (2026-12-02)

**Symptom:** `import 'whisper.rn'` fails to resolve in Metro, and a type import from the package makes TypeScript load its broken `src` and fail the whole typecheck.

**Root cause:** the package ships no `"."` export (only subpaths), and its published types omit the `audioCtx` transcribe option, which works natively.

**Guard:** `services/speech/localSpeechRuntime.ts` loads it with `require('whisper.rn/index')` and a LOCAL type for the small surface used; never add a type import or an ambient `.d.ts` for it. The runtime is lazy, so a build without the native module only fails when a person starts local recognition. Not verified on a device: the Android build compiles whisper.cpp from source (NDK and CMake needed), iOS needs `pod install` (`@fugood/react-native-audio-pcm-stream` too), and 0.7.4's changelog mentions React Native 0.87, not 0.88.1.

## The pager crashed with "Cannot locate windowRecomposer" after its modal was replaced (2.18.1 to 2.19.8)

### Symptom

Sentry WORKOUT-MP, fatal on Android: `IllegalStateException: Cannot locate windowRecomposer; View ComposeView{…} is not attached to a window`, thrown from `Handler.handleCallback`. Retraced with the build's own R8 mapping (matched by `pg_map_id`), the stack is `ComposePagerView.onAttachedToWindow`'s posted lambda → `measureAndLayoutComposeView` → `measureComposeView` → `View.measure` → `AbstractComposeView.onMeasure` → `ensureCompositionCreated` → `windowRecomposer`. One person crashed twice in a row; the crashing view was the pager in `AddUserMetricEntryModal` at its 480 dp fallback height, so it had just been mounted.

### Root cause

`react-native-pager-view` 9 (a Compose `HorizontalPager` since the Expo 58 migration) posts a measure of its `ComposeView` from `onAttachedToWindow` without checking that anything is still there to measure. When the pager is detached and dropped before that post runs, `onDropViewInstance` → `dispose()` has already disposed the composition, and Compose's `onMeasure` tries to create a new one from the window's recomposer, which a detached view cannot reach. Until 2026-12-15 `FullScreenModal` opened a modal by mounting its content once and replacing it at once with a new `key` (`modalInstance`), so every open of a modal that stays mounted (`BodyMetricsHistoryModal` → Add entry) created and dropped a pager. That double mount is gone, but a pager removed before its posted measure runs still reaches the same code, so the patch below stays. Every pager-view release up to 10.0.3 and `main` have the same post; 10.0's `layoutAtCurrentSize` and the open PR #1264 guard their own posts with `hasComposition`.

### Fix

`patches/react-native-pager-view+9.0.7.patch` runs the posted measure only while `composeView?.hasComposition == true`, the guard upstream uses for its other posts. The library compiles from source, so `patch-package` covers local and EAS builds. `utils/__tests__/pagerViewAttachMeasurePatch.test.ts` fails when the guard is missing or the installed version changes; on an upgrade, check whether upstream guards this post before porting the patch.

## A shutter tap during camera teardown killed the app (2.21.0)

### Symptom

Sentry WORKOUT-NJ, fatal on Android 17 (Pixel 10 Pro), release 2.21.0+408, one event: an uncaught `ViewNotFoundError`, "The given view (ID n) was not found in the view manager.", thrown from a `Handler` callback on the main thread.

### Root cause

vision-camera 4.7.3 resolves the camera's native view by tag in `CameraViewModule.findCameraView`, through `runOnUiThreadAndWait`. That helper ran the lookup directly inside the UI-thread runnable and never passed a throw to the waiting coroutine, so a view that had already been unmounted (a shutter, snapshot or recording call racing with the camera modal closing or its camera being dropped) threw on the main thread and ended the process. In `takePhoto`, `takeSnapshot`, `startRecording` and the recording controls the lookup also sat outside `withPromise`, so even a rethrown error would have ended the coroutine thread unhandled instead of rejecting the JS promise.

### Fix

`patches/react-native-vision-camera+4.7.3.patch`: `runOnUiThreadAndWait` resumes its coroutine with the exception, and every `CameraViewModule` method looks the view up inside `withPromise` (or the recording callback's `try`, or a `reject` in `takeSnapshot`), so the call fails with `system/view-not-found` in JS, where `CameraView` already handles a failed capture. The library compiles from source, so `patch-package` covers local and EAS builds. `VisionCameraProxy.setFrameProcessor` has the same shape but the app uses no frame processor. `utils/__tests__/visionCameraViewNotFoundPatch.test.ts` fails when the patch is missing or the installed version changes; on an upgrade, check whether upstream catches the lookup before porting it. Not verified on a device.

## A reset model download was reported as an interrupted one (2.19.7)

**Symptom:** Sentry WORKOUT-MM, `Error: stream was reset: CANCEL` with context `localModels.download`.

**Root cause:** OkHttp words an HTTP/2 stream reset with the `CANCEL` code this way. A cancel of our own never gets here: Expo resolves it, and the store ignores a failure once a pause or cancel was asked for. `classifyDownloadFailure` matched the word "cancel", so a network drop showed "interrupted" and, not matching `NETWORK_MESSAGE`, went to Sentry.

**Guard:** a stream reset is a `network` failure, which is not reported (`utils/localModels/__tests__/install.test.ts`, `services/localModels/__tests__/modelStore.test.ts`).

## The sensor link, rebuilt: scan teardown, iOS cold start and 4 Hz re-renders (2026-12-06)

**Symptoms:** a sensor that was saved but never connected looked fine until a workout; the single auto-connect attempt of a session ended at the first range blip and was shown as an error even after the person turned the sensor off; rescanning in Settings disconnected the sensor that worked; the workout screen re-rendered four times a second while a sensor was connected.

**Root causes:** (1) the JS client kept status and live data in one store, and every 250 ms batch replaced it, so every `useWitMotion` consumer re-rendered, including the whole workout session; a 1 Hz blink interval did the same while recording. (2) Native state snapshots carried no attempt identity and Android emitted a brief `idle` before `connecting`, so a late callback of an earlier attempt could be taken for the current one. (3) On iOS `connect()` created the `CBCentralManager` and called `retrievePeripherals`/`connect` while it was still `.unknown`, and CoreBluetooth ignores commands until `.poweredOn`, so the first workout after a launch could fail its only attempt; the iOS power alert also showed on top of ours. (4) Android closed the GATT on any disconnect and nothing re-armed it. (5) Scanning ran while a sensor was connected.

**Fix:** `services/devices/sensorLink.ts` is the one owner of connection policy (workout, detail and setup are owners; the last release disconnects; app launch never connects), driven by the pure `utils/devices/linkMachine.ts` and an attempt id on every native event; the OS holds a pending connection (Android `autoConnect`, iOS `connect` without a timeout) re-armed natively on loss, with no JS retry loop (iOS suspends JS timers). Status is a `useSyncExternalStore` (`useSensorLink`) that reads selectors of the link state (`isReceiving`, `batteryPercentOf`, `failureOf`, `fixableBlockerOf`), live data never reaches React state, and the blink interval is gone. iOS builds its manager lazily and waits for `.poweredOn`, shows no system power alert, and `watchAdapter` never prompts for access. A saved sensor is written only after the tilt check confirms it (`BleDeviceService.save` reads inside its writer), and a restored iOS identifier that can no longer be retrieved is repaired with "Set up again". A recording whose link ends is saved as `incomplete` with no chart points (`onLinkEnded` is called from the transport event, not from rendered state). The native `OnDestroy` guards and the lazy module are unchanged: `hooks/__tests__/useWitMotionLazy.test.ts` also pins that importing and reading `sensorLink` leaves the module asleep.

**Not verified here:** the Swift half does not compile on Linux and nothing was run on a sensor; the hardware gates are in `docs/RESEARCH.md` → Bluetooth sensor link.

## The web snackbar layer swallowed taps on the navigation bar (2026-12-07)

**Symptom:** on the web, the bottom navigation bar stopped responding to taps after snackbars were moved above it. Nothing was visible on top of it.

**Root cause:** the web snackbar dock in `context/SnackbarContext.tsx` is a `fixed` layer at the bottom of the screen that should let taps through everywhere except on a snackbar. It set `pointerEvents: 'box-none'` inside its `style`, which react-native-web 0.21 writes out as the CSS `pointer-events: box-none`. That is not a CSS value, so the browser ignored it and the layer caught every tap. The bug was always there, but the layer used to be only its bottom padding tall (16 px, below the tab labels); padding it by the navigation bar's height made it cover the whole bar.

**Fix:** pass `pointerEvents="box-none"` as a prop, which react-native-web turns into real CSS (`none` on the layer, `auto` on its children). Use the prop, not a style key, for any web layer that must let taps through.

**Guard:** `components/__tests__/SnackbarProvider.dom.test.tsx` ("lets taps through the dock it floats in") reads the computed `pointer-events` of the dock and fails on the style form.

## A Gemini failure reached Sentry without its status (2026-12-07)

**Symptom:** Sentry WORKOUT-NC, `ApiError: {"error":{…}}` with context `coachAI.generateMealPlan` (three events in an hour on 2.19.14+381). Nothing in the event said which HTTP error Gemini had answered, so an outage and a request the app got wrong could not be told apart.

**Root cause:** `@google/genai`'s `ApiError` message is the JSON body of the failed response, and `scrubErrorText` replaces every `{…}` body. A 503 `UNAVAILABLE` (Google's outage, which `withLlmRetry` has already retried three times when it surfaces) and a 400 `INVALID_ARGUMENT` (a bad request) therefore arrived as the same text in the same issue.

**Fix:** `reportAiError` attaches two Sentry tags through `handleError`'s `tags` option, built by `aiErrorTags` (`utils/aiErrors.ts`): `ai_http_status` (the error's numeric HTTP status) and `ai_api_status` (Google's status name from the body, only when it is one of the canonical RPC names such as `UNAVAILABLE` or `INVALID_ARGUMENT`). Both are fixed vocabularies, never text from the body, and they are attached only when the error is reported at all (quota, dropped connection, rejected key, timeout and cancel stay out of Sentry as before). Grouping is unchanged.

The tags settled the open question: see the next entry.

**Guard:** `utils/__tests__/aiErrors.test.ts` (`aiErrorTags`), `utils/__tests__/coachAIErrorReporting.test.ts`, `utils/__tests__/handleError.test.ts`.

## A provider outage still reached Sentry after its retries (2026-12-22)

**Symptom:** Sentry WORKOUT-NC, `ApiError: {"error":{…}}` with context `coachAI.generateWorkoutPlan` on 2.22.0+420, now tagged `ai_http_status: 503`, `ai_api_status: UNAVAILABLE`: Gemini's "the model is overloaded", answered after `withLlmRetry` had already tried the request four times (the first and three retries at about 1, 2 and 4 s). Nothing in the app can fix it, and each outage filed events.

**Root cause:** `reportAiError` kept out the failures a person or the network causes (spent quota, dropped connection, rejected key, timeout, cancel) but not the provider answering that it is down. The previous entry left this as an open question until the status tags showed which kind of failure the issue held.

**Fix:** `isAiProviderOutage` (`utils/aiErrors.ts`) is true for HTTP 502, 503, 504 and 529, read from the same status the tags use, and `reportAiError` no longer sends such an error to Sentry (it is still logged, and the person still gets the job's own failure state). A **500 is deliberately still reported**: Gemini answers `INTERNAL` for a request it cannot handle (an input that is too long), which is a defect on our side, so the `ai_http_status`/`ai_api_status` tags stay on it. A 400 is reported as before. Musclog Iron's own faults are unaffected: its failures arrive as `HostedAiError` (`unavailable`, `alreadyProcessed`, `consentRequired` stay in `HOSTED_KINDS_REPORTED`) and the Worker reports its own events.

**Guard:** `utils/__tests__/coachAIErrorReporting.test.ts` (an outage is not sent; a 500 and a 400 are, with their tags and without the body's text), `utils/__tests__/aiErrors.test.ts` (`isAiProviderOutage`), `utils/__tests__/hostedErrors.test.ts` (hosted faults still reported).

## Background failures stopped reaching Sentry (2026-12-07)

**Symptom:** none visible. Failures of fire-and-forget work (scheduling the rest-timer notification, loading a screen's data) no longer produced Sentry events.

**Root cause:** a lint cleanup replaced calls that ignored `no-floating-promises` with `.catch((error) => console.error(…))`. An unhandled rejection is captured by `@sentry/react-native` by default; a handled one is not, and `sentry-init.ts` drops breadcrumbs, so the `console.error` reached nobody.

**Fix:** `inBackground(task, context)` (`utils/inBackground.ts`) reports the failure through `handleError` without a snackbar, and every hand-written background handler calls it. Satisfy a floating-promise lint with it, never with a handler that only logs.

**Guard:** `utils/__tests__/inBackground.test.ts`.

## The bottom bar covered the food diary's selection bar (2026-12-11)

**Symptom:** on a phone, selecting a diary entry showed a selection bar cut in half by the bottom navigation bar: the calories line was hidden and Actions was barely tappable.

**Root cause:** `NavigationMenu` was positioned `absolute` over the bottom of `MasterLayout`, which kept the screen clear of it with a fixed 120pt spacer. The bar is about 96pt **plus the bottom safe area**, so any phone with an inset over about 24pt (Android with three-button navigation, 48pt) had the bottom of every screen underneath it. The web build and the layout audit have a zero inset, where the spacer was more than enough, so neither could see it.

**Fix:** the bar is laid out in flow under the screen and the spacer is gone. The screen's height is whatever the bar leaves, at any inset, text size or button size. Never float a bar over content and reserve a constant for it.

**Guard:** `components/__tests__/bottomBarLayout.test.ts`.

## Weekly Review showed "Something went wrong" on development builds (2026-12-12)

**Symptom:** on a phone running a development build, the Weekly Review screen showed "Something went wrong" and Try again changed nothing. Release builds and the web were fine, and the tests passed.

**Root cause:** `WeeklyReviewService.weekActivity` called `fetchCount()` on queries holding `Q.take(1)`. WatermelonDB's SQLite adapter refuses that with an invariant that runs only outside production, and the LokiJS adapter the tests and the web use accepts it. `useWeeklyReviewOverview` then caught the error without reporting it, and a retry that failed again left the same card on screen.

**Fix:** count without a limit. The hook reports the error and exposes `retry`/`isRetrying`. The same "retry that looks dead" shape was fixed in the workout session, whose Try again now subscribes again and clears the error, and the app-wide error screen's Reload now restarts the app instead of drawing the same tree again.

**Guard:** the `no-restricted-syntax` entry for `fetchCount`/`observeCount` with `Q.take`/`Q.skip` in `eslint.config.js`, the encoder case in `database/services/__tests__/weeklyReview.integration.test.ts`, `hooks/__tests__/useWeeklyReviewOverview.test.ts`, `hooks/__tests__/useWorkoutSessionState.test.ts`.

## A resumed model download failed its checksum on Android (2.20.5)

**Symptom:** Sentry WORKOUT-N9, `local-model-checksum-mismatch`, `origin: download`, for the voice router encoder on Android. Both published copies (Hugging Face and the R2 mirror) match the pinned hash, so the file was damaged on the phone. The event does not say whether that download had been paused; what follows is the way found in the code.

**Root cause:** `expo-file-system`'s Android resumable download appends to the destination and asks for `Range: bytes=<resumeData>-`, never comparing that number with the file. We passed the offset saved at the last pause. That record stays until the file finishes, so a resumed download that died (app killed, both sources failing) left a longer file, and the next Resume wrote the overlap twice. `pauseAsync` also reads the length right after cancelling, while the writer may still be flushing its buffer. A saved record with no file left wrote only the tail, and the body of an HTTP error stayed on disk as if it were downloaded bytes.

**Guard:** on Android the offset is the size of the file on disk at the moment of resuming (none when the file is missing, empty or already too long), and a response with an error status deletes the destination. iOS keeps its own resume data (`services/localModels/__tests__/modelStore.test.ts`).

**Still seen on 2.20.10 (2026-12-15):** a build with the fix reported it again, most likely from a partial that an older build damaged in the middle (a shorter file with wrong bytes is resumed as valid), or from a server/proxy answering a `Range` request with HTTP `200` instead of `206` (which `expo-file-system`'s Android `FileOutputStream(file, true)` appends onto the partial). To settle the first, the event now carries `resumed` (`true` when any file of that download continued from a partial) and `pausedBuild` (the app version that wrote the saved pause record, `unknown` for a record from before it was stored). If every new event is `resumed: false`, the cause is not resuming; if `pausedBuild` is 2.20.5 or older, it is an old partial and a one-time discard of such partials is the fix. For the second, `fetchFile` on Android now requires HTTP `206` when `resumeData` is set, discarding the partial and falling back to a fresh download on any other status.

**Seen again on 2.20.18 and 2.20.19 (2026-12-16) with `resumed: false`,** so not resuming. Every event of the issue came from one phone and was for the voice router encoder, and both published copies still match. The cause is not known. Two gaps are closed: a fetched file's size was never compared with the manifest, so a short or long `200` answer was hashed as a finished download and the mirror never got a turn (now the file is deleted and the next source fetched, a pause still keeps its partial, and when every source sends the wrong size the error names both sizes); and the checksum event did not say where the bytes came from (now `source`: `huggingface`, `mirror`, or `disk` for a complete file left by an earlier run). A checksum failure now means the right size with wrong bytes: `disk` every time would mean removing `.partial` fails, and one server every time would justify fetching from the other after a mismatch.

## EAS iOS build could not resolve `React-Core-prebuilt` (2.20.10)

**Symptom:** `pod install` failed on EAS with "CocoaPods could not find compatible versions for pod React-Core-prebuilt". **Cause:** React Native and several Expo packages were upgraded without updating the committed `ios/Podfile.lock`, which still locked the old versions, and EAS installs from that lock. **Fix:** run `pod install` after changing a native dependency and commit the lock; on a checkout with no `ios/Pods`, `pod update <pod>` each pod it names. CocoaPods writes its own `onnxruntime-c` checksum: keep the SHA-1 of the podspec file (`iosOnnxRuntimePod.test.ts`). `utils/__tests__/iosPodfileLock.test.ts` now fails when a React Native or Expo pod is locked at a version other than the installed one.

## A restore erased the native local backup list (2026-12)

`pre_migration_backups_v1` (the list Settings → Local backups reads) was not in `ASYNC_STORAGE_EXCLUDED_KEYS`, so `replaceAppAsyncStorage` overwrote or pruned it on every restore: the migration snapshots and the pre-restore copy stayed on disk but left the list, and the export carried the list to other devices. The key is now `PRE_MIGRATION_BACKUPS_KEY` in `constants/exportImport.ts`, excluded from exports, preserved on restore and listed in `ASYNC_STORAGE_NEVER_RESTORED_KEYS` so an older export cannot replace the live list. Pinned by `database/__tests__/importDbAsyncStorageOrder.test.ts` and `asyncStorageBackupExclusions.test.ts`.

## Changing the theme in a full-screen modal crashed iOS (2.20.10)

**Symptom:** Sentry WORKOUT-NH, fatal `UIViewControllerHierarchyInconsistency: child view controller <RNSNavigationController> should have parent view controller:(null) but actual parent is <ScreenOrientationViewController>`, on iOS 27, two events from one phone seconds apart. The stack is all UIKit and Skia (`makeViewScreenshot` → `drawViewHierarchyInRect:afterScreenUpdates:` → `_moveViewToTemporaryWindow`); no JavaScript frame, and an `NSException` on the main thread cannot be caught from JS.

**Root cause:** `changeThemeAnimated` snapshotted every mounted `ThemeTransitionHost`: the root one and one per open non-transparent `Modal`. Those modals are presented `fullScreen`, so UIKit takes the view of the screen under them out of the window. `makeImageFromView` renders with `afterScreenUpdates:YES`, and for a view that has no window UIKit moves it into a temporary window, which re-parents the root `RNSNavigationController`'s view and trips UIKit's hierarchy check. Picking a theme in Appearance and home, or turning on the theme preview of the What's new tour, both full-screen modals, is how a person got there. It shipped with the crossfade (`improve transitions`, 2026-12-08). Not reproduced on a device (needs an iPhone); the cause is read from the stack and from the UIKit and Skia sources.

**Fix:** only the deepest host is snapshotted (`hostOnScreen`, `platework/src/transition/themeTransition.ts`): each host reads its depth from a context (`ThemeTransitionHost.tsx`), so the open modal wins over the root whatever order their effects ran in, and the newest wins a tie. Revealing still goes to every host. A new surface that paints its own window still mounts a `ThemeTransitionHost`; it must not be snapshotted while something presented covers it.

**Guard:** in `platework`, `__tests__/transition/themeTransition.test.ts` (deepest host only, newest on a tie) and `__tests__/transition/ThemeTransitionHost.dom.test.tsx` (the real host: a modal mounted together with, or after, the screen is the only thing screenshotted, and the screen again once it closes).

## A refused speech language download was reported as a crash-level error (2.21.6)

**Symptom:** Sentry WORKOUT-MM, `Failed to download offline model download with error: 5`, 42 events. **Cause:** Android's on-device recognizer refused `triggerModelDownload` (5 is `SpeechRecognizer.ERROR_CLIENT`; why that phone's recognizer refused is not known). The person already sees "could not be downloaded", and the app cannot change the answer. **Fix:** `triggerLanguageDownload` (`services/voiceRecognition.ts`) keeps the snackbar and does not send `error_<code>` rejections to Sentry; any other failure is still reported. Pinned by `hooks/__tests__/useHoldToTranscribe.test.ts`.

## The Health onboarding screen crashed when Apple Health refused the request (2.21.9)

**Symptom:** Sentry WORKOUT-NK, fatal `TypeError: undefined is not a function` in `HealthConnectScreen`, 2.19.10 on an iPad. **Cause:** `requestPermissions` of the iOS health service let HealthKit's raw error through (Android wraps it), the hook cast it with `as HealthConnectError` and stored it, and the screen called `getUserMessage()` on it while rendering. Why HealthKit refused that request is not known. **Fix:** `toHealthConnectError` (`services/healthConnectErrors.ts`) replaces every such cast in `useHealthConnectPermissions` and `useSyncTracking`, and iOS throws `PERMISSION_REQUEST_FAILED` like Android. A caught value is converted, never cast. Pinned by `hooks/__tests__/useHealthConnectPermissions.test.ts` and `services/__tests__/healthConnect.ios.test.ts`.

## The shared web chunk was larger than Cloudflare Pages allows (2026-12)

**Symptom:** moving the website from GitHub Pages to Cloudflare Pages was blocked by one file: `_expo/static/js/web/__common-<hash>.js` was 35.2 MiB, over the 25 MiB per-file limit of Pages and Workers Static Assets (GitHub Pages has no such cap). **Cause:** Metro (Expo's bundler) splits only per route and per `import()`; everything several routes share goes into one `__common` chunk with no size cap. The website, the web app and every language's copy and exercise catalogue share one root layout and are `require`d synchronously, so the chunk held about 25 MiB of shared core, 7 MiB of app and 3 MiB of website (exporting each tree alone gave 31.8 and 28.2 MiB). **Fix:** `scripts/split-large-web-chunks.js` splits any chunk over 20 MiB into parts of at most 12 MiB after the export and adds script tags for the parts to every page; it was compared in a browser with the unsplit build on six pages (same text, no new errors, a typed filter still works, so hydration holds). `scripts/check-pages-deploy.js` stops the workflow before the upload when a file is over the limit. **Later (2027-01):** each language's data now loads on demand (`docs/INFRASTRUCTURE.md` → Website hosting), which brought the chunk under the limit; a lighter root layout for website pages is still not done. **Also found:** `/app/onboarding/landing?demoModeEnabled=true` logged React error #418 in the build from before this change too (see the app pages entry below).

## Cloudflare Pages skipped the node_modules assets of the export (2026-12)

**Symptom:** on a Pages preview deployment the Material Icons font and the expo-router navigation images answered 404, although the files were in `dist` (7,695 files built, 7,675 uploaded).

**Cause:** `wrangler pages deploy` (4.165.0) silently skips every path with a `node_modules` segment. The export puts package assets under `dist/assets/node_modules/`.

**Fix:** `scripts/rename-node-modules-assets.js` (a step of `build-android-web`, after `flatten-web-indexes.js`) renames that folder to `dist/assets/vendor` and rewrites every reference in the built text files, throwing if one is left. `scripts/check-pages-deploy.js` fails the build, naming the file, for any path wrangler would skip. The assets are now served from `/assets/vendor/...`.

**Also found:** wrangler 4.165.0 detects an AI agent running it and redirects `pages project create` for a new project into a Workers deploy that fails with "Missing entry-point"; the hidden `--force` flag creates the Pages project directly. A person's shell and CI are not affected, and an existing project is never redirected.

## Blurred calories were readable on iOS in intuitive eating mode (2026-12)

**Symptom:** food search and recent history showed "kcal per 100 g" in intuitive eating mode on iOS. Found by reading the code, not reported by anyone. **Cause:** React Native applies `filter: blur` on iOS only behind the `enableSwiftUIBasedFilters` feature flag, which is off by default and which the app does not turn on, and `FoodSearchItemCard` relied on the blur alone for its description. **Fix:** the card shows the brand instead of the description while intake is hidden. `useIntakeMask` replaces the text with `mask(value)`; its `blur` styles are decoration only. Pinned by `components/__tests__/intakeMaskRender.dom.test.tsx`.

## Plated buttons ignored their `style` (2026-12)

**Symptom:** a `Button` in a plated skin dropped the caller's `style` (margins, minimum height, alignment) and its own `alignSelf`. **Cause:** `SkinButton` gave its `Pressable` a function `style`, which NativeWind does not call. On web, a non-empty `className` turns `style` into an array holding the function, which React Native's style flattening ignores, so only `full`, `flex-1` and `flex-2` broke. The native runtime copies the function's own properties, of which there are none, so every width broke (confirmed on a Pixel 6). **Fix:** `SkinButton` passes a plain object. Its own `alignSelf: 'flex-start'` is set only for `width="auto"` on web, where it was already in effect. Phones never applied it, and adding it there pushed buttons in a centred column to the left and in a centred row to the top. `style` reaches the box around the plate, so a caller's background there paints behind the cut corners: keep paint overrides for the flat skin. Pinned by `components/theme/__tests__/SkinButton.dom.test.tsx`, which imports NativeWind's component registrations because Jest skips them otherwise.

**The same drop everywhere else:** every `style={({ pressed }) => …}` lost all of its styles on phones, with or without `className` (checked on a Pixel 6 with a debug build). The worst case was the pressable `GenericCard` in the flat skin, which had no background, border or radius. The others only lost their press feedback or disabled dimming. **Fix:** a plain `style` plus an `active:` class. `SkinPressable` no longer accepts a function. `local/no-function-style` (`eslint-rules/no-function-style.js`) reads the type of every `style` attribute, so a function passed by name is caught too.

## Food nutrients were stored as zero, dropped or in the wrong unit (2026-12)

**Symptom:** none reported; found by reading the data before building on it. An AI-logged meal said 0 g sugar and 0 g sodium, a USDA or Open Food Facts food had no vitamins, and built-in kiwifruit had 97.3 g of vitamin C per 100 g. **Causes:** (1) the product mappers and the AI logging path filled a missing nutrient with 0; (2) `FoodMealTrackingActionService` spread the provider's raw keys into `micros`, and the `@json` sanitizer keeps only `MicrosData` keys; (3) `data/usda_foundation_foods.json` has vitamin C and magnesium in milligrams and vitamin D in IU, while `data/common_foundation_foods.json` is in grams, and one parser read both as grams. **Fix:** missing stays absent, `usdaMicrosPer100g` and `offMicrosPer100g` map to real fields, `parseFoundationFoodSeed` takes the catalogue, and `FoodMicrosRepair` corrects stored foods once. Rules: `docs/RESEARCH.md` → Unknown nutrients are not zero. Pinned by `utils/__tests__/{providerMicros,foundationFoodSeed,aiMicros,coachAIMealMicros}.test.ts`, `services/__tests__/trackedMealMicros.integration.test.ts` and `database/services/__tests__/FoodMicrosRepair.integration.test.ts`.

## Minerals were saved in milligrams as grams (2026-12)

**Symptom:** a food or diary entry with over 100 g of sodium or calcium per 100 g, found in a user's export. **Causes:** (1) the Musclog barcode API states `sodium` in mg per 100 g (sugar and saturated fat are grams) and the mapper stored it unchanged, from 2026-03 until this fix; (2) the USDA path did the same until about 2026-04, and diary snapshots from then still hold the values; (3) some Open Food Facts records state mg values with the unit `g` (a milk with `calcium_100g: 140`), which is still true at the source. **Fix:** the Musclog mapper divides sodium by 1000, `repairMilligramsAsGrams` (`utils/mgAsGrams.ts`, limits in `data/rules/nutrition.json` → `mgAsGrams`) divides an impossible sodium, potassium, calcium or cholesterol in Open Food Facts data, and the run-once `StoredMicrosRepair` corrects stored foods, diary entries and saved-for-later items. A Musclog food nobody changed since it was saved has every sodium divided, since all of them are mg; a changed one only above `microRepair.musclogSodiumAboveG`, so a value corrected by hand stays. An error that is not a factor of 1000, such as an Open Food Facts cereal with 0.32 g of zinc, is left to the impossible-value rule of the same repair (next entry). **One repair, one write:** the three corrections (milligrams, 1.x totals, impossible values) are one run-once task. It reads inside the writer, reads each row once, applies them in that order and writes everything in one batch. As separate tasks they were unsafe: the 1.x conversion wrote in batches of 500 with nothing marking a converted row, so an app killed between two batches converted the first batch twice, and a task that failed did not stop the next one from dropping the values it had not converted yet. No copy of the old values is kept, and a save made while the repair runs waits for it. A built-in food nobody changed keeps `updated_at` equal to `created_at`, so translating and replacing foods still see it as untouched; an imported food is dated by the repair, which keeps the milligram rule from dividing it again. Pinned by `utils/__tests__/{mgAsGrams,musclogProduct,openFoodFactsMapper}.test.ts` and `database/services/__tests__/StoredMicrosRepair{Milligrams,Writes}.integration.test.ts`.

## Vitamins and minerals had no unit on screen, and the 1.x upgrade stored zeros (2026-12)

**Symptom:** none reported; found by sweeping how micronutrients are written and read. **Causes:** (1) the create and edit food form showed no unit and stored the typed number as grams, so sodium typed in mg was 1000 times too big, and it rounded to two decimals; (2) the food card's "Salt" row showed sodium; (3) the 1.x upgrade stored every vitamin and mineral 1.x never had as 0, which says "none" where the truth is "unknown", and lost sugar; (4) Open Food Facts `_serving` values were read as per 100 g; (5) USDA and Canadian Nutrient File folate was natural folate only, or counted folic acid twice on the built-in table; (6) a diary edit of a vitamin below 0.01 g was taken for no change; (7) Android never sent fiber to Health Connect, and an iPhone import read a correlation sample in the person's preferred unit (kJ, mg) as kcal or grams. **Fix:** each form field names its unit (`MICRO_DISPLAY_UNIT`) and converts; the card shows sodium × 2.5; the upgrade copies only values above 0; providers drop values over `microCeilingPer100g`; the run-once `StoredMicrosRepair` (after it has divided the milligram values, and over every diary snapshot) removes the upgrade's zeros from hand-typed foods with at least `legacyZeroMinKeys` of them, folds `monoFat` into `monounsaturatedFat`, reads an impossible hand-typed value in its display unit and drops the rest, in foods, diary entries and saved-for-later items. No ceiling applies to a food or entry counted per 100 g whose protein, carbs and fat add up to more than `impossibleMacrosAboveG`: 1.x entries can hold a whole pizza on 2.9 g, so their values per 100 g are only a multiplier for the amount eaten and are not wrong. Folate already saved is not rewritten. The iPhone unit handling is tested with a mock only, not on a device. Pinned by `utils/__tests__/{microCeilings,foodEditForm,foodLogEdits,openFoodFactsMapper,providerMicros}.test.ts`, `services/__tests__/healthConnectNutrition{,.ios}.test.ts` and `database/services/__tests__/StoredMicrosRepair.integration.test.ts`.

## The 1.x upgrade saved diary sugar and fats as totals (2026-12)

**Symptom:** a diary entry carried over from 1.x shows more sugar or saturated fat than the food holds. **Cause:** from 2026-02 until this fix, the upgrade divided the macros by the grams eaten but stored sugar, alcohol and the fats as eaten totals in `logged_micros_json`, which is read per 100 g, and named polyunsaturated fat `polyunsaturatedFat`, which nothing reads. **Fix:** new upgrades store per 100 g. `StoredMicrosRepair` converts the old entries (`utils/oneXDiaryRepair.ts`) before it judges any value as impossible, so a large total is not dropped. An entry is taken for 1.x when it has only the seven 1.x fields, no portion, and was created before the earliest row of `settings`, `food_portions` or `muscles` (the upgrade never backdates those). No date is hard-coded, because people upgraded at any time. The data must also show that it holds totals: a `polyunsaturatedFat` key, or more entries that only fit their own carbs and fat once converted than entries that only fit as stored. That keeps the repair from converting twice, or converting what a fixed upgrade or a restored, already corrected backup wrote. An entry whose converted values do not fit its macros keeps them. A copy of an old entry made before the fix is dated later and is not converted, and a diary with only portions under 100 g and no polyunsaturated fat may show too little proof and stay as it is. Pinned by `utils/__tests__/oneXDiaryRepair.test.ts` and `database/services/__tests__/StoredMicrosRepair{OneXDiary,Writes}.integration.test.ts`.

## Every app page of the web export failed to hydrate (2026-12)

**Symptom:** each `/app/…` page logged `Minified React error #418` (`args[]=HTML`), in the deploy build and the screenshot build; the website pages did not. React threw the exported markup away and rendered again on the client. **Cause:** `AppDbReadyGate` started as `useState(isStaticExport)`: the export rendered the providers tree, the browser's first render drew `SplashLoading`. **Fix:** both start with the splash; the gate only opens from its effect, which never runs during the export. The same pass found that `useBootColors` read the saved theme from `localStorage` on the first render. React does not patch a mismatched attribute, so a saved light theme kept the export's dark root background; it now hydrates with the export's colours and switches right after (`useSyncExternalStore` server snapshot). **Rule:** the first client render must be what the export rendered; never seed state from `isStaticExport` or storage. Pinned by `components/__tests__/AppDbReadyGate.hydration.dom.test.tsx`. **Finding one:** `web:app:fast` is a single-page build with no server HTML, and `web:app` serves server HTML but does not set `__EXPO_ROUTER_HYDRATE__`, so neither reports a mismatch. Set `globalThis.__EXPO_ROUTER_HYDRATE__=true` in the `web:app` document (a Playwright `page.route` can inject the script) to get React's unminified diff.

## The web dev server printed avoidable warnings on every start (2027-01)

**Symptom:** an "invalid package.json configuration" warning for `expo-router`, an i18next `callbackApi` deprecation, an `expo-notifications` push token warning and seven `Require cycle` warnings. Nothing was broken. **Causes and fixes:** (1) `@sentry/react-native` 8.28, the version Expo SDK 58 pins, asks for `expo-router/build/global-state/router-store`, which `expo-router` 58 does not have; `metro.config.js` resolves it to an empty module. 8.41 no longer asks, so remove that rule after the upgrade. (2) The language backend in `lang/lang.ts` sets `callbackApi: true`. (3) Importing `expo-notifications` subscribes to push tokens; on web `push-token-registration-stub.js` replaces that one module. (4) Five import loops are cut: `utils/sentry.ts`, `database/queryByIds.ts` and `useOpticalStreamOffer` load `SettingsService`, the database and `OpticalReceiveModal` with `require` when they are called, `SPEECH_UNAVAILABLE_KEYS` has its own file, and `WorkoutSessionHistoryModal` is handed the template history through `renderTemplateHistory`. **Do not turn those into imports again.** They are `require`, not `import()`, so nothing is fetched when used: optical transfer has to work offline, and Sentry must always be able to read the consent setting. Pinned by `utils/__tests__/nativeBundleStubs.test.ts` and `components/modals/__tests__/{useOpticalStreamOffer,WorkoutSessionHistoryModalPreview}.dom.test.tsx`.
