# Verifying on Android

Use Android for anything the web build cannot show: Health Connect, widgets, notifications, Bluetooth, the app lock, the launcher icon switch, on-device AI, the real camera pipeline, and release-only behaviour. It is slower and less deterministic than the web, so reach for it only when a feature page lists `android` and the web build cannot prove the claim.

App id, package and URL scheme are all `com.werules.logger`.

## Targets

- **Emulator.** List what is installed with `emulator -list-avds` (the SDK's `emulator` binary is usually not on `PATH`; it is under the SDK's `emulator/` folder) and start one with `emulator -avd <name>`. An emulator has no Bluetooth LE hardware, so sensors and scales cannot be verified on it, and its CPU speed says nothing about on-device AI latency.
- **Physical device.** Enable USB debugging and confirm `adb devices` lists it. Needed for Bluetooth, widgets on a real launcher, notification delivery under battery rules, and anything measured for speed.

`adb` comes from the Android SDK's `platform-tools`. `ANDROID_SERIAL=<serial>` picks one device when several are attached.

## Getting a build onto it

| Need | Command |
| --- | --- |
| Development build on an emulator or the single attached device | `npm run android` (`expo run:android`; needs the Android SDK, a JDK, and a generated `android/` project) |
| Development build on a physical device without the build cache | `npm run android-device` |
| Release-signed APK built locally, for release-only bugs | `npm run build-android-apk-local` |
| Release APK built by EAS | `npm run build-android-apk` |

Native changes (config plugins, `app.json`, native modules, new permissions) need `npm run prebuild` first. A release build is the only trustworthy one for camera shutter latency, minification and shrinking effects (`AGENTS.md` explains which two camera props must not be changed without a release-build check). Never run a store upload, `play.sh up`, a promote or a rollout; verification stops at an installable APK.

## No demo seeder on native

`shouldSeedDevData()` is `false` outside the web (`utils/file.ts`), so the demo seed in [test-data.md](test-data.md) does not exist here. Start from onboarding and complete it through the UI ([onboarding](../features/onboarding.md)), then create only the records the feature needs through the app itself. `adb shell pm clear com.werules.logger` returns the app to first launch.

## Driving it

1. Preferred: the `agent-device` skill (`.claude/skills/agent-device/SKILL.md`). `agent-device open com.werules.logger --foreground` starts the session and returns a snapshot with element refs; act with `press`, `fill`, `scroll`, `back`, then verify with `wait text "..."` or a fresh snapshot. Follow the skill's own guidance rather than probing first.
2. Deep links open a route directly: `adb shell am start -a android.intent.action.VIEW -d "com.werules.logger:///app/notes"`. The path is `/app` plus the route, exactly as the web URL (`tests/layoutAudit/android.ts` `deepLink`). The onboarding must already be complete or the app routes to it.
3. Plain `adb` for the rest: `adb exec-out screencap -p > shot.png` for a screenshot, `adb logcat` filtered on the tags a feature page names, `adb shell uiautomator dump` for the accessibility tree (it fails while an animation runs; retry).

The repository's own Android check is `npm run layout:audit:android` (`tests/layout-audit-android.spec.ts`): it changes the device's display size, density and font scale per profile, walks `MAIN_ROUTES` and the modal fixture routes through deep links, and restores the display afterwards. It is marked experimental in `AGENTS.md`.

## Feature-specific notes

- **Health Connect**: needs the Health Connect provider on the device and the permission prompts accepted. Seed values through the Health Connect app, not through Musclog. Read [health-integrations](../features/health-integrations.md) for the data types.
- **Widgets**: add them from the launcher's widget picker; the widget code reads snapshots written by `WidgetSync`, so open the app once first. See [widgets](../features/widgets.md).
- **Notifications**: grant the permission when the feature asks; scheduled ones fire in real time, so use the shortest lead time the feature allows, and `adb shell dumpsys notification` to list what is scheduled. See [notifications](../features/notifications.md).
- **App lock** needs a device screen lock. An emulator without one makes the app refuse to enable it, which is correct behaviour. See [app-lock](../features/app-lock.md).
- **Launcher icon switch** applies when the app is next backgrounded, not at once.
- **On-device AI** downloads a model over the network and runs on the CPU; check the state and the files, not the answer quality. See [on-device-ai](../features/on-device-ai.md).

## Cleanup

`adb shell pm clear com.werules.logger` for data, `adb uninstall com.werules.logger` to remove the build, and `emulator` shutdown with `adb emu kill`. If a layout audit changed the display and was interrupted, restore it with `adb shell wm size reset`, `adb shell wm density reset` and `adb shell settings put system font_scale 1.0`.

## What to record

State which target (emulator image or device model, Android version), which build (development or release), and whether the run began from `pm clear`. A feature page's `runtime` field gets `android` only when a run on one of these targets actually exercised the feature.
