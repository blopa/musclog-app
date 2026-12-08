# Verifying on iOS

iOS cannot be verified from a Linux machine. Building, signing and running the app needs macOS with Xcode, and nothing in the repository emulates an iPhone. Treat every `ios` claim in a feature page as source-read until a person with a Mac (or a TestFlight device) has exercised it, and say so in the report instead of inferring behaviour from the web or Android runs.

App id and URL scheme are `com.werules.logger`; the widget extension is `com.werules.logger.ExpoWidgetsTarget`.

## What can be checked without a Mac

- **Source and config.** Whether a feature has an iOS path: `.ios.tsx` and `.ios.ts` siblings, `Platform.OS === 'ios'` branches, the iOS entries in `app.json` (usage descriptions, `privacyManifests`, `associatedDomains`, `extraPods`). The generated `ios/` project is never edited by hand; `npm run prebuild:ios` regenerates it, and `--no-install` works on Linux.
- **Structure and parity tests.** `utils/__tests__/iosPrivacyConfig.test.ts`, `utils/__tests__/platformModuleParity.test.ts`, `utils/__tests__/modalOrphan.test.ts` and the other Jest suites named on a feature page run on Linux.
- **Compliance gate.** `scripts/release-ios.sh check` and `scripts/appstore.sh validate` are allowed (`docs/APP_STORE.md`). They never upload anything.

## What needs a Mac or a device

- `npm run ios` (`expo run:ios`) for a simulator or device build, `npm run ios-simulator` (`expo run:ios --device`, which asks for a target); EAS builds through `scripts/release-ios.sh`.
- The Swift native modules (`modules/modal-orphan`, `modules/theme-app-icon`), the WidgetKit target, HealthKit, alternate app icons, Face ID, Apple's system language model and the iOS-only modal behaviour (a nested modal that closes its host) only exist on a device or simulator.
- A simulator has no camera, no Bluetooth LE and no HealthKit data beyond what is added by hand.

## Driving a simulator or device from a Mac

The `agent-device` skill (`.claude/skills/agent-device/SKILL.md`) automates iOS simulators and devices with the same loop as Android: `agent-device open com.werules.logger --foreground`, act with refs, verify with `wait text`. There is no demo seeder on native (see [test-data.md](test-data.md)); finish onboarding through the UI, or restore a throwaway backup.

## Hard rules

Never run `release-ios.sh testflight` or `submit`, `appstore.sh up`, `asc auth login`, or any `asc` or `eas` call that changes the live account unless the user asks for it in that conversation. API keys stay in `~/keys` and never enter a report or a commit.

## What to record

A feature page's `runtime` field gets `ios` only when a run on a simulator or device exercised the feature. When this machine is Linux, write "iOS: not exercised, no macOS host" in the report and keep the page's Verification status honest.
