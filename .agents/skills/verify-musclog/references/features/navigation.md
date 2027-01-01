---
id: navigation
title: Navigation
summary: The bottom bar, its user-chosen shortcuts, the center button, the account menu and how every main screen is reached and left.
area: shell
platforms: [android, ios, web]
status: shipped
keywords: [bottom bar, tabs, menu, back, center button, shortcuts]
routes:
  - /app
  - /app/nutrition/food
  - /app/workout/workouts
  - /app/profile
  - /app/progress
  - /app/cycle
  - /app/settings
  - /app/notes
sources:
  - components/NavigationMenu.tsx
  - components/navigation/
  - components/modals/UserMenuModal.tsx
  - components/ScreenLayout.tsx
  - components/theme/ScreenHeader.tsx
  - hooks/useNavigationItems.ts
  - hooks/useNavCenterAction.ts
  - app/app/(tabs)/_layout.tsx
  - app/app/_layout.tsx
  - app/_layout.tsx
  - components/SplashLoading.native.tsx
  - components/BootProgressBar.tsx
  - hooks/useBootProgressDisplay.ts
  - utils/bootProgress.ts
  - app/+native-intent.tsx
  - modules/modal-orphan/
tests:
  - components/navigation/__tests__/destinationNavigation.test.ts
  - components/navigation/__tests__/CenterNavControl.dom.test.tsx
  - components/__tests__/ScreenLayout.dom.test.tsx
  - hooks/__tests__/useNavigationItems.test.ts
  - hooks/__tests__/useNavCenterAction.test.ts
  - utils/__tests__/navigationReachability.test.ts
  - utils/__tests__/tabKeepAlive.test.ts
  - components/navigation/__tests__/TabKeepAlive.dom.test.tsx
  - components/__tests__/splashLoading.test.ts
  - components/__tests__/BootProgressBar.dom.test.tsx
  - components/__tests__/AppDbReadyGate.dom.test.tsx
settings: [nav_slot_1, nav_slot_2, nav_slot_3, nav_center_action]
related: [tracking-focus, home, notes, settings, cycle-tracking, ai-coach, voice-commands, weekly-review, workout-library, food-diary]
runtime: [web, android]
---

# Navigation

## Overview

Musclog has one bottom bar with a fixed Home button and a center button, plus up to three shortcuts the person chooses. Everything else is reached from the account menu (the avatar button on Home opens it). The main screens are tabs of one navigator, so switching between them does not stack screens. Every other screen is pushed over the tabs and is left with the header's back button.

## Availability

- Platforms: the bar and account menu render on Android, iOS and web from the same code (`components/NavigationMenu.tsx`).
- The center button's behavior is chosen by `nav_center_action` (`auto` default, `camera`, `voice`). `resolveNavCenterAction` (`utils/voiceInput.ts`) resolves `auto` to `voice` on a `workout` focus when `voiceCommandsReady` (`isSpeechReady` + `isAiConfigured`), otherwise `camera` if a camera is present, else `voice` if ready, else hidden (`null`). Explicit `camera` or `voice` picks stay untouched. The Center button picker in Appearance and home lists Automatic, Camera and Voice to text, and `useNavCenterAction` (`hooks/useNavCenterAction.ts`) is the one place the bar and that picker resolve the choice. Its gesture code is `components/navigation/CenterNavControl.tsx`; voice input needs a speech engine (see [voice-commands](voice-commands.md)).
- Cycle is offered in the bar and menu only while cycle tracking is enabled (`isNavItemAvailable` in `hooks/useNavigationItems.ts`).
- Coach is always listed. Tapping it with no AI provider opens an "AI not configured" sheet instead of the chat.
- Shortcut slots hold any `NavItemKey` (`workouts`, `food`, `profile`, `coach`, `cycle`, `settings`, `progress`, `checkin`, `notes`); Home and the center button never move.

## Sub-features

- `launch`: the native launch image hands off to an animated Loggy loading screen. The artwork stays still with system reduced motion enabled. The migration warning, progress bar and percentage appear only after boot progress has been active for 200 ms. Completion immediately hides them; this presentation timer never delays navigation.
- `bottom-bar`: Home, the center button and up to three configurable slots. In Retro Dark a label too long for its slot shrinks instead of being cut.
- `center-button`: `auto` (default, focus- and capability-aware), `camera`, or `voice`, set in Settings. In Retro Dark, holding the camera shows a paper title slab and outlined swipe targets.
- `account-menu`: the user menu sheet (`UserMenuModal`) with every destination.
- `screen-background`: `ScreenLayout` and `FullScreenModal` draw the Retro Memphis texture behind their content on both Retro Dark and Retro Light, leaving headers, footers, the bottom bar and opaque surfaces unchanged (see [appearance](appearance.md)).
- `screen-header`: `ScreenHeader` for pushed screens, with back.
- `deep-links`: notification and widget taps and the Open link route, handled by `app/+native-intent.tsx`.

## User navigation

- Bottom bar: Home (the house), up to three shortcut slots, and the center button. Accessibility labels are the destination label ("Review" for the check-in slot, which the account menu calls "Weekly Review"), plus the ready text when a review is due.
- A bottom bar button answers a touch as soon as the finger lands: it fades, and in flat themes Android also draws a ripple (plated themes take no ripple).
- On Android and iOS, tapping a bottom bar button or selecting an account menu item gives subtle selection feedback when supported by the device; web does not vibrate.
- Account menu: opened from the account button on Home (test id `home-account-menu`). It lists only the destinations that are not already on the bottom bar. Labels are in `lang/locales/en-us/userMenu.json`: "Profile", "Progress", "Cycle" (only while cycle tracking is on), "Workouts", "Food", "Coach", "Weekly Review", "Notes", "Settings". With the default `both` focus bar (Workouts, Food, Coach — `FOCUS_PRESETS.both`, where slot 3 is `coach`) the menu shows Profile, Progress, Cycle, Weekly Review, Notes and Settings. Switching tracking focus updates uncustomized slots via presets (see [tracking-focus](tracking-focus.md)); hidden areas stay reachable in the account menu.
- Shortcut slots are chosen in Settings → Appearance and home → "Navigation bar" (section title "Navigation bar").
- Back: tabs go back to Home (`backBehavior="initialRoute"`); from Home the back gesture leaves the app. Pushed screens go back to where they were opened.
- Web: the browser back button works the same way.

## User journeys

1. Switch tabs. Tap Food in the bar: the Food screen replaces the current tab without adding a screen. Tap Home: back on Home.
2. Open a pushed screen. From Home tap "Recent foods" → "See all": the Food diary opens over Home. Use the header back button to return.
3. Open from the menu. Tap the account button on Home → "Notes" (or any listed destination): that screen opens; the menu closes. A destination already on the bar is not repeated in the menu.
4. Change a shortcut. Settings → Navigation bar: pick a different destination for one slot. The bar updates; Home and the center button stay in place.
5. Hide Cycle. Turn off cycle tracking: Cycle disappears from the bar and the menu.
6. Coach with no AI. Tap Chat (the bar's label for the Coach destination) while no provider is set up: "AI not configured" sheet, with an "Open AI settings" action. No chat opens.
7. Center button. Tap it: the camera (or voice, if chosen) opens. Hold the voice option to talk; release to finish.
8. Notification tap. A reminder opens its screen through `app/+native-intent.tsx`; the bar stays available afterwards.

## Programmatic interaction

- Routes: `/app` (Home) and the tab routes listed in the frontmatter. Tab names, and which of them show the bar, are declared in `TAB_ROUTES` in `components/navigation/tabRoutes.ts`.
- Bottom bar buttons are found by accessible name (the destination label, e.g. "Food", "Workouts"), not by test id. Account button: test id `home-account-menu`.
- Test routes exist only in development or screenshot builds (`app/app/test/_layout.tsx`); `/app/test/debug` and `/app/test/debug-shortcuts` are not production routes.
- No automated test drives the bar end to end; `components/navigation/__tests__/destinationNavigation.test.ts` pins tab reducers.

## Verification

- Cold start on Android and iOS: confirm the launch image fades into Loggy flexing in place above the fixed Musclog wordmark, with no position jump.
- A quick boot under 200 ms never draws the migration warning or percentage; a slow boot draws both after 200 ms, even if the loading screen remounts. The ready screen opens immediately on completion in either case.
- Tapping a bar destination shows that screen and no second copy of the tab stack (switching ten times does not grow the screen count).
- On a phone, tap Home, a shortcut and the center button and check for subtle feedback, including when Home is already selected.
- Settings → Navigation bar: a changed slot appears in the bar after returning to Home.
- The Cycle entry follows the tracking setting; with it off, the bar has no Cycle item.
- Back from a pushed screen returns to the previous screen; back on Home leaves the app.
- Android release smoke test: in both gesture and three-button navigation modes, open Home and a pushed screen. Check that the header and bottom controls clear the transparent system bars and that system icons remain legible in light and dark themes. The web navigation check does not exercise Android system insets.
- Unit coverage: `destinationNavigation.test.ts` (tab and single-stack routing), `useNavigationItems.test.ts` (availability), `navigationReachability.test.ts` (every destination reachable).

## Implementation references

- `components/NavigationMenu.tsx` is the bar with its camera and coach actions, and slots; the box and its buttons are `NavBar`, `NavBarItem` and `NavBarCenterButton` in the `platework` package, with their flat drawings in `platework/src/flat/`. The tab navigator mounts one for all tabs (`visible` hides it on barless tabs without tearing down its subscriptions); pushed screens with a bar pass `bottomBar={<NavigationMenu />}` to `components/ScreenLayout.tsx`. Tab screens and screens without a bottom bar use `components/ScreenLayout.tsx` directly (`components/navigation/BarBelowContext.ts` tells it the navigator's bar is below).
- `components/navigation/navDestinations.ts`: destination icons, labels and routes (`NAV_DESTINATIONS`, `HOME_ROUTE`).
- `components/navigation/singleTabsRouter.ts`: keeps a tap from a pushed screen from mounting a second tab navigator.
- `components/navigation/TabKeepAlive.tsx`: keeps the most recent tabs mounted and releases the rest. A hidden kept tab is wrapped in `ThemeFreeze` (`context/ThemeContext.tsx`), so a theme change does not re-render it; it takes the current theme in the render that focuses it. Shortly after Home mounts, `usePreloadTabs` mounts the tabs of the destinations in the bottom bar behind it (Coach is a modal, not a tab), so the first tap on them is quick; a tab whose area has an app lock is left alone, and a tab screen holds back anything that opens or syncs until it is focused.
- `hooks/useNavigationItems.ts`: `isNavItemAvailable`.
- `app/app/(tabs)/_layout.tsx`: the tab navigator; its `tabBar` is the app's own bar, not a native one.

## Gotchas

- Intended: every main destination is a tab; a plain `router.navigate` to a main route is a tab switch from a tab and a pop from a pushed screen.
- Intended: Home and the center button cannot be moved or removed from the bar.
- Intended: the Coach destination has no route; it opens a modal.
- Intended: a screen not listed in `TAB_ROUTES` is treated as hidden and redirected to Home, so a new tab screen must be added to that list.
- Observed: the center button's voice path depends on the speech engine on the device; the web behavior is not verified here.
- Observed on web: the bar's destination button is labelled "Chat" while the account menu calls it "Coach".
- Observed on web: the first client-side visit to the food diary after a page load draws a blank screen; the second visit draws it. `AGENTS.md` records the same open bug. A script must open the diary, go back Home and open it again.
- Observed on web: tab screens stay mounted and hidden copies are `inert`, so a text or role match can find a bar button that cannot be clicked. Exclude them with `:not([inert] *)`.
- Intended: on iOS, `modules/modal-orphan/` (through `services/modalOrphanGuard.ts`) dismisses a React Native modal that is still presented about three seconds after no modal is open, the empty-screen left by closing a host and its nested modal together. A person should never see it; it is the safety net behind the modal layer, not a navigation feature.

## Verification status

- Source: read for the bar, the destinations table, the tab layout and the account menu.
- Tests: reducer and availability tests exist; no test drives the bar on a device. The splash test compares the native and app loading artwork settings. Boot progress and database-gate DOM tests exercise the 200 ms reveal, cancellation, remounting and immediate navigation with controlled timing.
- Runtime: exercised 2026-12-07 on web (screenshot-mode export, demo seed) by `.agents/skills/verify-musclog/scripts/checks/navigation.mjs`: the Food, Workouts and Home slots land on `/app/nutrition/food`, `/app/workout/workouts` and `/app`; the account menu lists exactly the destinations not on the bar; its "Notes" item opens `/app/notes`; browser back returns to Home. On 2026-12-12, a separate Android development build on a phone showed matching artwork positions in the native and app loading frames. The release handoff and a full flex loop were not observed. Not exercised: shortcut customisation, the center button (`auto` / focus resolution), focus-seeded nav slots, the Coach sheet with no AI, notification taps, native navigation or iOS.
