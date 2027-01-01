---
id: app-lock
title: App lock
summary: "Asks for fingerprint, face or device PIN before showing the whole app or chosen areas (cycle, workouts, nutrition, progress); native only."
area: system
platforms: [android, ios]
status: shipped
keywords: [passcode, biometrics, fingerprint, face id, pin, privacy, lock, cycle privacy]
gates: [canEnableAppLock, isAppLockSupported]
routes:
  - /app/settings
sources:
  - components/lock/AppLockSettings.tsx
  - components/lock/AppLockOverlay.tsx
  - components/lock/AreaLockGate.tsx
  - components/lock/lockAreas.ts
  - components/lock/LockScreen.tsx
  - components/modals/PrivacySettingsModal.tsx
  - context/AppLockContext.tsx
  - utils/appLock.ts
  - utils/appLock.web.ts
  - utils/appLockState.ts
  - utils/appLockScopeChange.ts
tests:
  - components/__tests__/appLockCoverage.test.ts
  - utils/__tests__/appLockState.test.ts
  - utils/__tests__/appLockScopeChange.test.ts
  - components/lock/__tests__/lockPending.test.ts
  - components/home/__tests__/HomeLockGating.dom.test.tsx
  - components/__tests__/progressAndProfileScreens.dom.test.tsx
  - components/modals/__tests__/DataSettingsModal.dom.test.tsx
  - components/modals/__tests__/PrivacySettingsModal.dom.test.tsx
settings: [app_lock_mode]
tables: [settings]
related: [settings, cycle-tracking, workout-session, food-diary, progress-analytics, weekly-review, year-in-review, appearance]
runtime: []
---

# App lock

## Overview

App lock keeps Musclog's records behind the phone's own screen lock. A person can lock the whole app, or only the areas that hold sensitive records: cycle tracking, workouts, nutrition and progress. The lock uses the device's fingerprint, face or PIN, and it is a screen lock only: data stays on the phone and exported backups are separate files.

## Availability

- Native only: Android and iOS. `utils/appLock.web.ts` sets `isAppLockSupported` to false, so on web the Settings row and its modal are "Privacy" and have no app lock (`app/app/(tabs)/settings.tsx`, `components/modals/PrivacySettingsModal.tsx`) and the cycle settings row is hidden too (`components/modals/CycleSettingsModal.tsx`).
- Enabling any lock needs a device credential. `canEnableAppLock` reads the enrolled security level; with none, the change is refused with "Set up a screen lock or biometrics on your device first."
- Stored as a set of scopes in the `settings` table under the key `app_lock_mode`, comma separated. The old values `off`, `cycle` and `app` still read correctly.
- No subscription, no flag.

## Sub-features

- Whole app (`app`): asks before anything in Musclog is shown. Other scope switches are disabled and say "Covered by locking the whole app".
- Cycle tracking (`cycle`): periods, symptoms and predictions. Hint: "Periods, symptoms and predictions".
- Workouts (`workout`): plans, sessions and workout history.
- Nutrition (`nutrition`): food diary, meals and weekly targets.
- Progress (`progress`): charts, trends and body measurements.
- Background cover: while the app is in the background with any lock on, the screen shows a blank cover in the app switcher.

## User navigation

- Settings → "Privacy and app lock" (modal `PrivacySettingsModal`, subtitle "PIN or fingerprint lock, crash reports"). Its "App lock" section holds the hint "Ask for your fingerprint, face or device PIN before showing the areas you choose. They lock again after the app has been in the background for 30 seconds.", one toggle per scope and the note about screen locks. The "Crash reports" section below it is not part of app lock.
- Cycle settings also has a lock control for cycle tracking, on native only (`components/modals/CycleSettingsModal.tsx`).
- There is no deep link. Leaving a locked area means using the navigation bar; the bar stays reachable behind the lock.

## User journeys

1. Turn on one area. Settings → "Privacy and app lock" → turn on "Workouts". The device asks for fingerprint, face or PIN. Authenticate and the switch stays on; open a workout screen and it shows "Workouts are locked" until you authenticate again.
2. Cancel. Turn a switch on, then dismiss the device prompt. The switch does not change.
3. No device lock. Without a screen lock set, turning any switch on shows the snackbar "Set up a screen lock or biometrics on your device first." and nothing changes.
4. Turn off a lock. Turning a switch off also asks to authenticate first.
5. Whole app. Turn on "Whole app". The other switches show "Covered by locking the whole app" and are disabled. Background the app for more than 30 seconds, come back, and the lock screen asks to authenticate.
6. Quick return. Background the app for less than 30 seconds and come back: no prompt.
7. Locked area. With "Cycle tracking" on, opening the cycle screen shows "Cycle tracking is locked" and "Authenticate to see your cycle records." Authenticate to see the records. Other areas stay open.
8. Lock settings still loading. On launch, before the stored scopes are read, areas render nothing (`AreaLockGate` returns null while pending) and the root overlay shows a neutral cover with a lock icon, not the prompt.

## Programmatic interaction

- Route: `/app/settings`, then the "Privacy and app lock" row. No `testID` values exist in the lock components; locate by the titles above.
- Native automation needs a device or emulator with a screen lock and an enrolled fingerprint or PIN. The web build cannot show these screens.
- The lock prompt is the operating system's; automation cannot fill it in without the device's credential.

## Verification

- With a credential, enabling a scope shows the device prompt; after success the `settings` row `app_lock_mode` lists the scope (survives restart).
- A locked screen (for example Progress) shows its locked title and no records until the prompt succeeds.
- After 30 seconds in the background the area locks again; under 30 seconds it does not.
- Whole app on: the app switcher shows the blank cover, not the content.
- Which screens each scope gates: `components/__tests__/appLockCoverage.test.ts` lists them (cycle, progress, food diary, weekly review and year in review, workout screens). It also checks the lock overlay is drawn inside `components/theme/Modal.tsx` and `Modal.ios.tsx`.
- Covered by Jest: `utils/__tests__/appLockState.test.ts` (background grace and scope rules), `utils/__tests__/appLockScopeChange.test.ts` (authenticate before a change, credential refusal), `components/lock/__tests__/lockPending.test.ts` (locked until settings are known). `components/home/__tests__/HomeLockGating.dom.test.tsx`, `components/__tests__/progressAndProfileScreens.dom.test.tsx`, and `components/modals/__tests__/DataSettingsModal.dom.test.tsx` cover per-area lock gating on Home, Progress, Profile, and Settings → Backups and data. Nothing tests the device prompt itself.

## Implementation references

- Settings UI: `components/lock/AppLockSettings.tsx`, `components/modals/PrivacySettingsModal.tsx`.
- Gate and cover: `components/lock/AreaLockGate.tsx`, `components/lock/AppLockOverlay.tsx`, `components/lock/LockScreen.tsx`.
- Area copy: `components/lock/lockAreas.ts` (`LOCK_AREA_COPY`).
- State: `utils/appLockState.ts` (reducer, grace period, `isScopeLocked`), `context/AppLockContext.tsx` (provider; `pending`, `obscured`).
- Authentication: `utils/appLock.ts` (`canEnableAppLock`, `authenticateToUnlock`), `utils/appLockScopeChange.ts` (`changeLockScope`).
- Cycle widget: AGENTS.md says a cycle or whole-app lock hides the day count on the home screen widget.

## Gotchas

- Intended: until the stored scopes are read, every scope counts as locked and the neutral cover is shown. The lock prompt is never triggered by the cover itself.
- Intended: a whole-app lock makes the per-area switches read "covered" rather than being turned off in storage.
- Intended: the grace period is 30 seconds and is measured from the last backgrounding, not from the last unlock.
- Intended: per-area locks also hide their records on shared surfaces: Home replaces locked workout or nutrition summaries and recent lists with an inline Unlock card, omits locked heatmaps and comeback offers, and asks to unlock before opening a locked action or modal; Progress omits charts from locked `nutrition`, `workout` or `cycle` areas, and the average intake card when `nutrition` is locked; Profile hides body stats, BMI, weight prediction and history while `progress` is locked and skips cycle toggles while `cycle` is locked; and Settings → Backups and data asks to unlock when any area is locked before exporting, opening local backups or starting Optical Transfer. Profile identity and the AI coach stay open.
- Observed: `isAppLockSupported` is a constant per platform, so a person cannot reach the lock on web to check it; test it on a device.
- Observed: on Android the cover and the lock draw both at the app root and inside each native modal, because a native modal is its own window (`components/theme/Modal.tsx`).

## Verification status

- Source: read the settings components, the lock components, the reducer, the scope-change helper and the web stub.
- Tests: the coverage, state, scope-change and pending tests exist; nothing drives the device prompt or the screens end to end.
- Runtime: not exercised.
