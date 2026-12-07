# Smart scales plan: Bluetooth scale weigh-ins

Status: Phases 0 to 2 done, Phase 3 is next (updated 2026-12-06). An active plan (see "Keep documentation in sync" in `AGENTS.md`): update the status table as phases ship, fold lasting rules into `AGENTS.md` and `docs/CURRENT_FEATURES.md`, and delete this file when it is done.
Markers: **[V]** verified in source (path:line), **[U]** verified in upstream source or docs, **[A]** assumption to confirm in Phase 0 or on hardware. The 2026-12-06 fud-ai review (below, "What the fud-ai review changed") ported its technical parts into the dev-only engine; its user-facing ideas are listed there for Phase 3. Everything from "Context" down is the plan as approved on 2026-12-06 and was not rewritten after the hardware work: read "What changed since the plan was written" first, because several statements below are superseded. What was learned on hardware, and why, is in `docs/RESEARCH.md` → Smart scales.

## Status

| Phase | What                                                                           | State                         | What is left                                                                                                                                                                                                                                                                                                         |
| ----- | ------------------------------------------------------------------------------ | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | Feasibility: vendored adapters, ble-plx radio, dev capture screen              | **Done on Android**           | iPhone run; InBody capture; a weigh-in with a person standing on the scale (the lock flag was seen only on a hand press); the exact Renpho ES-26 suffix; the email to the BSS maintainer (App Store permission, helper split) is the owner's to send and has not been sent; no release build has been run on a phone |
| 1     | Data foundations and health integrity (invisible)                              | **Done**                      | See "Left over from Phases 1 and 2" below. `ScaleReadingService`, which the plan put here, landed with Phase 2                                                                                                                                                                                                       |
| 2     | Scale engine (dev-visible only)                                                | **Done** (commit `975f64903`) | A scale scan running beside a live WitMotion workout link is unmeasured. See "Left over from Phases 1 and 2"                                                                                                                                                                                                         |
| 3     | MVP user experience (first release)                                            | **To do**                     | Everything in §8 and §14 Phase 3; start from "Before starting Phase 3"                                                                                                                                                                                                                                               |
| 4     | Broader compatibility and composition                                          | To do                         | §14 Phase 4. Ten broadcast decoders exist dev-only (see "What the fud-ai review changed"); each still needs a real capture. AES-CCM is not available yet (Mi Scale 2 and other encrypted beacons need it)                                                                                                            |
| 5     | Automatic weigh-ins                                                            | To do                         | §10 and §14 Phase 5. Needs native code for the Android background scan                                                                                                                                                                                                                                               |
| 6     | Advanced: history download, PIN and keyed scales, diagnostics, InBody, website | To do                         | §14 Phase 6                                                                                                                                                                                                                                                                                                          |

**Phases 0 to 2 ship dark.** The scale feature has no user-facing surface: the capture screen is `app/app/test/scale-capture.tsx` behind the `/app/test` production guard, nothing outside it and the engine files imports the engine, and nothing imports it at app start (`utils/__tests__/scaleEngineIsolation.test.ts`; `services/scales/__tests__/scaleLazy.test.ts` pins that no `BleManager` and no permission prompt exist before a dev-screen action). Three parts of Phases 0 to 2 do reach every user in a release: the Phase 1 health-sync fixes (a weight deleted in Musclog is no longer re-imported from Health Connect or Apple Health, a local edit is no longer overwritten by an older health value, and a weight another app already wrote for the same weigh-in is skipped), `AddUserMetricEntryModal` saving only the rows the person touched through `UserMetricService.createMetrics` (so manual entries now export to Health when that opt-in is on), and database version 41.

## What changed since the plan was written

| Plan section       | The plan said                                                                                     | What is true now                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §3, §4, §8.2 A     | The owner's QN scale is read over GATT (connect, notify, a few seconds of frames)                 | It is a Renpho ES-26, a broadcast-only QN variant: it never accepts a connection, and connecting stops the scan and loses the weigh-in. The weight is in every advertisement. Setup and Weigh in for this scale must never connect                                                                                                                                                      |
| §4, §7.2           | QN scales give body fat (BIA or scale-computed)                                                   | The ES-26 broadcast carries weight only (no impedance). Upstream computes body composition for such scales from BMI, which Musclog never saves, so this scale gives weight only. Journey A's "weight and body fat" result cannot be tried on the owner's scale                                                                                                                          |
| §6.1, §14 Phase 2  | `adapterBridge.ts` between the adapters and the listener                                          | There is no such file. GATT scales go through `services/scales/liveSession.ts` (the vendored session driver over `GattSession`) and `adapterRegistry.ts`; the ES-26 path is our own decoder, `utils/scales/qnBroadcast.ts`, because the vendored `parseQnBroadcast` rejects these frames (it requires status bit 0x20)                                                                  |
| §6.1               | `WeighInPhase` is `idle \| blocked \| listening \| connecting \| measuring \| complete \| failed` | The engine's `utils/scales/weighInMachine.ts` is `idle \| live \| final \| error`; `useWeighIn` has to map listener and machine state onto the screen's phases                                                                                                                                                                                                                          |
| §6.2               | `scaleIdentity.ts`, `scaleErrors.ts`, `scaleCatalogue.ts`, the hooks and the screens              | Not created yet (Phase 3). `utils/devices/deviceErrors.ts` is already neutral (Phase 2). `ble_devices.kind`, `adapter` and `settings_json` exist in the schema, but `BleDeviceService` and the Devices screens do not use them                                                                                                                                                          |
| §6.3               | Read BSS trace JSON with our own reader                                                           | Upstream traces are TypeScript fixtures replayed through BSS's own session driver, so the driver is vendored too. The rewrites are named, counted TypeScript AST transforms. 51 session goldens replay (44 QN, 7 SIG)                                                                                                                                                                   |
| §7.3 "Stable only" | Save once the scale marks the weight final, or the same value repeats twice 1 s apart             | Final when the scale says so (the QN lock flag, which flipped about 3.6 s after the value stopped changing on hardware, or the adapter's complete reading over GATT), or, for a family whose frames carry no lock flag, when the weight holds still for `scale.stability` frames and time (`utils/scales/broadcastWeighIn.ts`). A flagged-unlocked frame needs the longer settling time |
| §7.4 point 2       | Compare a health edit against the value stored at import time                                     | No value is stored at import. A live row is updated only when the health record's `lastModifiedTime` is newer than the local `updatedAt`; no schema change                                                                                                                                                                                                                              |
| §7.3, §7.4         | A matching weight from another app is "linked, not re-inserted"                                   | A match writes nothing and does not stamp `scale_reading_id` on the other app's row                                                                                                                                                                                                                                                                                                     |
| §7.3 household     | Pending and dismissed ledger rows purged after 7 days by a boot task                              | `ScaleReadingService.purgeExpired` exists and is tested, but nothing calls it yet                                                                                                                                                                                                                                                                                                       |
| §6.2, §14 Phase 4  | Xiaomi and other encrypted scales need a small AES-CCM later                                      | Confirmed: the `crypto` shim throws on `createDecipheriv`, and `mibeacon.ts` (AES-128-CCM) returns no reading. Nothing allowlisted decrypts anything                                                                                                                                                                                                                                    |
| §6.1               | The GATT reading carries composition with a method                                                | The GATT path produces no `scaleEstimate` composition (the QN adapter's own estimate is not mapped), only an impedance estimate when height, sex and birthday allow it                                                                                                                                                                                                                  |

## Left over from Phases 1 and 2

- The "linked, not re-inserted" rule above (a duplicate of another app's weight stamps nothing on that row).
- A boot task that calls `ScaleReadingService.purgeExpired`.
- Mapping the QN adapter's own body-fat estimate to `scaleEstimate` on the GATT path (only if Phase 3 or 4 wants it; the owner's scale does not need it).
- Whether a scale scan can run beside a connected WitMotion sensor (`radioArbiter` shares the Android scan-start budget and refuses a scale scan while something else holds the radio, but nobody has run both on a phone).
- `react-native-ble-plx` on the new architecture is confirmed only for scanning, on Android. A GATT weigh-in session (connect, notify, write) against a real scale has not run on hardware, because the owner's scale never accepts a connection; an InBody capture or another scale would exercise it. iOS is untested.

## Hardware gates still open

Run by the owner; results go to `docs/RESEARCH.md` → Smart scales, and none is to be claimed before then.

1. A person standing on the ES-26: confirm the lock flag arrives, that the scale's display agrees with the decoded weight (0.01 kg unit), and how long it takes. The flag was seen only on a hand press.
2. The iPhone: the Self-test button, the advertisements of the ES-26 (iOS hides MAC addresses; the MAC echoed inside the frame identifies the scale) and the InBody.
3. The InBody scale: a Connect-and-log capture with the phone close (it advertises a Nordic UART service; the protocol is unknown, and no open implementation exists).
4. A release APK on a phone (everything so far ran in a dev client), and a scale weigh-in with a WitMotion workout running.
5. Health Connect with the maker's own app writing the same weigh-ins, to prove the duplicate path.

## What the fud-ai review changed (2026-12-06)

A sibling project, [fud-ai](https://github.com/apoorvdarshan/fud-ai) (MIT), had just shipped broadcast scales. Its technical parts went into the dev-only engine at once; what it does for the person is listed here for Phase 3. Provenance, licences and the full list of what was ported are in `docs/RESEARCH.md` → Smart scales → "The fud-ai review", and the layout credits are `utils/scales/broadcast/NOTICES.txt`.

**Ported (dev-only).** Ten broadcast families behind `utils/scales/broadcast/decodeBroadcast.ts`; the stability fallback and quiet-gap rules; the QN FT-26R lock signature; the Undo-then-weigh-again window; the household threshold that grows with the age of the last weigh-in; body fat from impedance (`impedanceEquation`, needs height and sex only); the iComon "resistance comes a few seconds after the weight" hold; `data/smartScales.json` → `broadcastFamilies`; the capture screen's per-device "Broadcast: family · live weight" line, sorted first, which is the "pick the one that shows the number on your scale's display" step. Every family except QN and iComon is synthetic evidence only, so Phase 4 still needs a real capture per family before it is offered.

**For Phase 3 (not built; none of it needs more than the engine):**

- **Find my scale.** Show each candidate with its live decoded weight and ask the person to step on and pick the one that matches the display; keep a candidate only after three sightings, so a neighbour's scale that passes once is not offered. The capture screen already shows the live weight per device; Phase 3 turns it into the setup step (§8.2 A).
- **A short intro** before Bluetooth is asked for, saying what is read (the weight, and the resistance when the scale sends it), that nothing leaves the phone, and that the first reading is checked before it is saved.
- **A scoped Undo card** on the result: it undoes that weigh-in only (the ledger row and its `user_metrics` rows) and survives leaving the screen for the length of `scale.duplicate.undoRepeatSeconds`, not forever.
- **A "From scale" button beside Log weight** on the body metrics screen and the Home weight action, so the scale is one tap from where the person already logs weight.
- **Body fat step-off copy**: for an iComon-style scale, tell the person to stay on until the second reading appears (the resistance frame follows the weight), and label the number "Estimate". The equations need `trained`: map the profile's activity level through `trainedFromActivityLevel` (rule `scale.trainedMinActivityLevel`, 4) when the screen exists; until then nothing passes it.
- **A late resistance** (fud-ai attaches body fat to an already-saved weigh-in within 120 s when the weight agrees within 0.15 kg, each measurement once): decide whether to attach to the saved row or ask.
- **A diagnostics disclosure** that exports the advertisement frames of the chosen device (the capture screen's JSON, with addresses removed) for a support request, and the maker-app echo check (does the Renpho app write the same weigh-in to Health Connect within `scale.duplicate.metricWindowMinutes`? fud-ai ignores the maker's echo for 3 h; Musclog's window is 10 minutes and has not been tried against it: hardware gate 5).
- **Platform notes**: Android 11 and older want Location switched on for a scan even when the permission is granted (`bluetoothAccess` does not check it yet); the scale's own clock is not trusted for memory timestamps until it agrees with the phone's (Phase 5).

**Left out on purpose:** fud-ai's connected iComon framings (needs a GATT adapter and a capture of one), its profile-weight fallback for a first household check (the current weight lives in `user_metrics`, so the first reading has nothing to be compared with), and any scale it lists that Musclog has no frame for.

## Before starting Phase 3

- Answer the open questions in §16 (2 to 6). Question 4 (Android first) and 5 (the Home action) change the scope.
- What exists to build on: `scaleListener` (events), `weighInMachine`, `radioArbiter`, `bluetoothAccess`, `simulatedScaleRadio` (the screens can be built and audited on the web with the "Simulated scale" scenarios), and `ScaleReadingService` (`saveReading`, `confirmPending`, `dismissPending`, `undo`, `purgeExpired`; its `pending` result is the "Is this you?" case).
- What is missing: `useWeighIn`, `useSavedScales`, `useLatestScaleReading`, `app/app/weigh-in.tsx`, `components/scales/*`, the Devices kind step and scale setup, the entry points of §8.1, `scaleErrors`, `scaleIdentity`, `scaleCatalogue`, the `purgeExpired` boot task, copy in all ten locales, What's new, `docs/CURRENT_FEATURES.md` and `docs/FUTURE_FEATURES.md`.
- The Bluetooth usage string in `app.json` (`bluetoothAlwaysPermission`) still says "a motion sensor"; reword it, then `npm run prebuild:ios` (`iosPrivacyConfig.test.ts`).
- `scaleEngineIsolation.test.ts` fails by design when the first real screen imports the engine; update its allowed importers then, and keep nothing importing the engine at app start.
- The ES-26 setup flow identifies the scale from live broadcast frames and never connects (see "What changed"); a GATT scale keeps the plan's connect-after-identify flow.

## Decisions taken with the user (2026-12-06)

- **Hardware**: a Renpho/FITINDEX/Arboleaf (QN-family) scale and an InBody scale. Exact models still to be read off the devices.
- **Licensing**: vendor BLE Scale Sync's adapters (GPL-3.0, compatible with Musclog's GPL-3.0-or-later) and ask its maintainer for written App Store permission before the first iOS release.
- **Body fat**: saved by default and labelled as an estimate. A per-scale switch turns it off. It feeds calculations only through the existing body-fat opt-in.

---

## Context

People with a Bluetooth scale today type their weight in by hand, or go through the maker's app → Health Connect/Apple Health → Musclog import. That route needs a vendor account, is slow, and creates duplicates (see §2.3).

The goal is a mainstream feature: "Musclog works with your scale". Install, add the scale, step on it, and the weight appears. Everything stays local and offline, with no vendor app or cloud. The Devices area and `sensorLink` built for the WitMotion sensor (commit `3d9c2736b`) are the starting point, but a scale is an episodic device, not a streaming one, and most of that stack does not fit it unchanged (§2.1).

---

## 1. Executive summary

- **Transport.** Use `react-native-ble-plx` JS (already installed; today only its config plugin is used, `app.json:196-203` [V]) for scales. ble-plx was rejected for WitMotion only because of 100 Hz notifications over the bridge (`docs/RESEARCH.md` [V]). A scale sends a few frames a second for a few seconds, so that reason does not apply. Scales need raw advertisement bytes and generic GATT, which neither the WitMotion native module nor its transport offers (§2.1). ble-plx's old-architecture bridge module on SDK 58's new architecture is the Phase 0 gate [A]. If it fails, the fallback is adding a generic scan/GATT surface to our own native module.
- **Protocols.** Vendor a pinned, allowlisted subset of BLE Scale Sync (BSS) adapters with a deterministic copy-and-transform script. Adapters talk only to an abstract `ConnectionContext` [U], so a ble-plx bridge can drive them unchanged. Upstream improvements arrive by bumping the pinned commit. In parallel, offer upstream a split of the Node-only helpers, which would make the transform trivial. No code from JoyoFit (AGPL) or openScale.
- **Data.** Weight goes into `user_metrics` as today. Every scale reading also lands in a new encrypted `scale_readings` ledger (method per value, impedance, device, review status), linked from `user_metrics.scale_reading_id`. A body-fat value inferred from BMI is never saved.
- **Integrity.** One weigh-in-matching rule (`utils/scales/weighInMatch.ts`) dedupes within a session, across re-broadcasts, against the scale's stored history, and against Health Connect/HealthKit copies written by the maker's app. Two existing health-sync bugs (deleted weights come back, edits get overwritten) are fixed first, because a scale would multiply them.
- **UX.** Devices gains a "What are you adding?" choice. Weigh-ins happen on a full-screen **Weigh in** screen, reached from the Profile weight tile, body metrics history, an opt-in Home action, and the Weekly Review's missing weigh-in. A sleeping scale is never shown as "disconnected"; the status line is "Last weigh-in 3 Dec".
- **MVP.** QN-family scales (the user's Renpho) plus the Bluetooth SIG Weight Scale/Body Composition services, in the foreground, on Android and iOS (iOS once permission is granted). Weight plus scale-provided or impedance-based body fat. Background sync, history download, encrypted/keyed scales, households and diagnostics export come later.
- **InBody is unsupported everywhere checked** (BSS, openScale) [U]. It becomes a capture-and-research target and the test device for the Health Connect/Apple Health duplicate path [A: whether the InBody app writes there].

---

## 2. Findings from the Musclog codebase

### 2.1 Bluetooth stack today

| Piece                      | Path                                                                                                                                                                                                 | Fit for scales                                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `SensorTransport`          | `services/devices/types.ts:17-29`                                                                                                                                                                    | Shape is generic, but every type is WitMotion's (`WitMotionDataBatch`, `WitMotionLink`) [V]. No advertisement payloads                        |
| Discovery                  | `utils/devices/discovery.ts:3-8,41`                                                                                                                                                                  | `DiscoveredDevice {id, advertisedName, rssi, lastSeenAt}`; drops anything not prefixed `WT` [V]                                               |
| Link machine and owners    | `utils/devices/linkMachine.ts:13`, `services/devices/sensorLink.ts:25,42`                                                                                                                            | Continuous-link states (`ready` means motion data). One link app-wide [V]. Wrong model for a scale that wakes for 20 s                        |
| Native module              | `modules/witmotion-ble/` (`.kt:37,746,762,816`, `.swift:9,437,798`)                                                                                                                                  | Native `WT` name filter, unfiltered scan, reads name/rssi only, GATT hardcoded to `ffe5/ffe4/ffe9`, `0x55` frame parsing [V]. No generic GATT |
| ble-plx                    | `package.json:283` (3.5.1), `app.json:196-203`                                                                                                                                                       | Config plugin only; no runtime import [V]. Native side is a bridge module (`BlePlx.m:24` `RCT_EXPORT_MODULE`; new-arch interop) [V]           |
| Readiness, notices, errors | `utils/devices/bluetoothReadiness.ts:12`, `components/devices/BluetoothNotice`, `utils/devices/deviceErrors.ts`                                                                                      | **Reusable** (deviceErrors uses `WitMotionErrorCode`; it needs a neutral union)                                                               |
| Support check              | `hooks/useBluetoothSupport.ts`, `services/devices/transport.ts:58-64`                                                                                                                                | Reusable; `areSensorsSupportedHere` is false on web [V]                                                                                       |
| Persistence                | `database/schema.ts:726-737`, `database/models/BleDevice.ts`, `database/services/BleDeviceService.ts`                                                                                                | `ble_devices`: no kind, adapter or settings column [V]; DB version 40 (`constants/database.ts:3`)                                             |
| Screens                    | `app/app/devices/{index,add,[id]}.tsx`, `components/devices/*`                                                                                                                                       | List and detail reusable per kind; setup has a WitMotion `tilt` step (`utils/devices/setupFlow.ts:14`) [V]                                    |
| Settings row               | `app/app/(tabs)/settings.tsx:141-150`                                                                                                                                                                | Copy says "Add a motion sensor"; it does not check BLE hardware (screens do) [V]                                                              |
| Permissions                | `AndroidManifest.xml:2-7,50-51`; iOS `NSBluetoothAlwaysUsageDescription` "…a motion sensor…" (`Info.plist:77`)                                                                                       | Usage string must be reworded (`app.json`, then `npm run prebuild:ios`, `iosPrivacyConfig.test.ts`)                                           |
| Crypto/Buffer              | `buffer` 6.0.3 (dep, unused at runtime), `crypto-js`, `@noble/hashes`; `@noble/ciphers` 1.3.0 only transitively via pdfkit, with ctr/cbc/ecb/gcm and **no CCM** [V]                                  | Enough for MVP adapters, which need no crypto. Xiaomi S400 (AES-CCM) would need a small CCM on top of `@noble/ciphers`                        |
| Docs                       | `docs/FUTURE_FEATURES.md:144-151` (scales deferred; a device-kind registry and AccessorySetupKit/CDM "with a second device kind"), `docs/CURRENT_FEATURES.md:247` ("No scales…"), AGENTS.md rule (4) | All change with this feature                                                                                                                  |

**What to reuse:** Devices routes and list, `BleDeviceService`, readiness/notice/error copy, permission requests (`witMotionTransport.ts:19-26` logic lifted into a shared `services/devices/bluetoothAccess.ts`), the simulated-transport pattern, `useDeviceDiscovery`'s scan budget (5 starts per 30 s, which is a **per-app** Android limit and must be shared across both stacks).
**What not to reuse:** `sensorLink`, `linkMachine`, the WitMotion native module, the tilt setup step.

### 2.2 Body metrics

- `user_metrics` (`schema.ts:362-375`): `type`, `value`/`unit` encrypted, `date`, `timezone`, `external_id` (health record id only), no source column [V]. Types already include `weight`, `body_fat`, `muscle_mass`, `lean_body_mass`, `basal_metabolic_rate`, `bmi` (`database/models/UserMetric.ts:15-43`) [V]. No app writer sets `muscle_mass`/`bmi` today. BMI and FFMI are computed for display (`BodyMetricsHistoryModal.tsx:112-127`, `ProgressService.ts:520-549`) [V].
- Writers: `UserMetricService.createMetric/createMetrics` (`:234,238`) export to Health when no `externalId` [V]. `AddUserMetricEntryModal.tsx:190-275` writes directly with `database.write`, so it never exports, and it always creates weight, fat, height and mood rows [V]. The voice sheets use `createMetric` [V].
- Several weights per day are allowed; charts average them by day (`utils/trendWeight.ts:11`) [V].
- Profile for body composition: `users.gender` (`male|female|other`), `date_of_birth` (nullable), height as the latest `height` metric (`getLatestHeightCm`, `UserMetricService.ts:50`) [V]. `asBirthday` / `ageForCalculations` (`utils/ageGate.ts:19,30`) [V]. Formulas exist in `utils/nutritionCalculator.ts` (`isValidBodyFat` 5–60 %, `:542`) [V].

### 2.3 Health Connect / HealthKit

- Export (`services/healthConnectFitness.ts:75-117`, `.ios.ts:144`): weight, height, body_fat, lean_body_mass. `clientRecordId = metric.id`, `RECORDING_METHOD_MANUAL_ENTRY` [V]. Opt-in through `write_health_data`, default off [V].
- Import (`syncOneMetricType`, `:378-524`): matches **only** on health record id vs `external_id` [V]. Three consequences:
  1. **No origin filter**: the maker's app's copy of a weigh-in imports as a second row.
  2. **Deleted rows come back**: the lookup excludes `deleted_at` (`:445`), so a synced weight deleted in Musclog is re-imported.
  3. **Edits are overwritten**: a local edit loses to the health value (`:484-496`).
- Metrics have no ownership mechanism like `nutrition_health_ownership` [V].

### 2.4 Entitlements

`isPremiumUiEnabled` is a UI flag, not an entitlement. Supporter is a one-time RevenueCat entitlement `supporter`, stored locally in `SUPPORTER_DEVICE_STATE`, used only for badges (`utils/supporter/supporterState.ts:81`, `services/supporter/supporterStore.ts:34`) [V]. There is no generic feature-access helper.

---

## 3. External projects

|                 | BLE Scale Sync                                                                                        | openScale                         | JoyoFit                                                          | SyncScale                                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| License         | GPL-3.0 [U]                                                                                           | GPL-3.0-or-later [U]              | AGPL-3.0-or-later [U]                                            | Proprietary                                                                                                         |
| Stack           | TypeScript ESM, Node ≥22, vitest; BlueZ/noble/ESPHome/MQTT transports [U]                             | Kotlin Android                    | Expo 57 + custom native module, TS decoders, `@noble` crypto [U] | iOS 17+ only                                                                                                        |
| Scale code      | ~42 adapters `src/scales/*`, `ScaleAdapter` = core + capability mixins [U]                            | ~75 handlers + body-comp libs     | Decoders ported from openScale                                   | 28 models                                                                                                           |
| Fixtures        | 104 fixture files, 339 golden traces, provenance-labelled `captured`/`derived`/`characterization` [U] | Kotlin unit tests                 | openScale vectors; one family hardware-tested                    | 1 model hardware-verified                                                                                           |
| npm             | **Not published** (404) [U]                                                                           | n/a                               | n/a                                                              | n/a                                                                                                                 |
| Activity        | 237★, release v1.43.0 2026-11-30 [U]                                                                  | 2.7k★, active                     | 31★                                                              | Released 2026-11                                                                                                    |
| Use for Musclog | **Vendor adapters**                                                                                   | Reference for formulas and models | Proof that Expo + Hermes + `@noble` works; **no code**           | Product reference: $4.99 one-time unlock, no profiles, "close the maker's app first", honest background-sync caveat |

**BSS adapter contract [U]** (`src/interfaces/scale-adapter.ts`):

- `matches(BleDeviceInfo)`, `parseNotification(Buffer)`, `isComplete`, `computeMetrics(reading, profile)`.
- Optional mixins: `GattWiring` (notify/write chars), `Unlockable` (unlock commands + interval), `BroadcastSource` (`parseBroadcast(mfrData)`, `parseServiceData(uuid, data)`), `AckProtocol`, `HoldForComposition`, `onConnected(ConnectionContext)`.
- `BleDeviceInfo` = `{localName, address?, serviceUuids, manufacturerData?{id,data}, serviceData?[], characteristicUuids?}`.
- `ConnectionContext` exposes `write/read/subscribe`, `profile`, `scaleAuth`.
- Identification: `MatchDescriptor` (names, service/char UUIDs, manufacturer id, MiBeacon PID, custom) with priorities.

**Hermes/React Native blockers [U]**, all handled by the vendor transform (§6.3):

1. Global `Buffer` in adapters and types.
2. `node:crypto` in `mibeacon.ts`, `eufy-p2.ts`, `huawei-ch100.ts` (none in the MVP set).
3. `src/ble/types.ts` mixes the helpers adapters need (`bleLog`, `normalizeUuid`, `LBS_TO_KG`) with `process.platform` and `node:child_process`.
4. `process.env` in `renpho-msc04.ts` and `logger.ts`.
5. ESM `.js` import suffixes.

**Challenge to the initial idea.** "Reuse BSS with ble-plx" is right, but not as a dependency: there is no package to consume. Options compared:

| Strategy                                   | Duplication                  | Upstream benefit                 | Native work | Verdict                                                                                                                             |
| ------------------------------------------ | ---------------------------- | -------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1. Vendor pinned subset + transform script | None (copied, not rewritten) | Bump commit, re-run script       | None        | **Recommended**                                                                                                                     |
| 2. Maintain a fork with an RN transport    | None                         | Merge conflicts on every release | None        | Ongoing cost for no gain over 1                                                                                                     |
| 3. Contribute RN support upstream          | None                         | Best long term                   | None        | **Do in parallel**: ask for the helper split and explicit `Buffer` imports, which shrinks the transform to near zero. Not a blocker |
| 4. Standalone RN smart-scale package       | None                         | Only with upstream buy-in        | None        | Later, if the maintainer wants it (Phase 6)                                                                                         |
| 5. Native Kotlin/Swift protocols           | Full rewrite                 | None                             | Large       | Rejected. Native code only for background (Phase 5)                                                                                 |

**Licensing.** Vendored BSS code is GPL-3.0 inside a GPL-3.0-or-later app, so the combination is distributed under GPL-3.0, which is compatible. Apple's App Store/TestFlight terms are the known GPL conflict: only BSS's copyright holder can grant a GPLv3 §7 additional permission. Plan:

- Write to the maintainer in Phase 0.
- Android ships when ready.
- iOS ships when permission is granted. If it is not, iOS gets SIG-standard scales only, written in-house from the public specification (`utils/scales/sigWeightScale.ts`, a clean-room ~150 lines), with no vendored code in the iOS bundle (a Metro platform stub, the same pattern as `blog-posts-server-stub.js`).
- Attribution goes into Settings → Third-party notices (`data/openSourceNotices.json` gets a manual entry; the generator covers npm dependencies only).

Not legal advice; the plan records the decision.

---

## 4. Device compatibility matrix

Evidence levels: **C** = BSS has captured fixtures (real scale bytes); **D/Ch** = derived or synthetic fixtures only; **P** = physically verified by us (none yet). iOS ✗ means the protocol depends on the MAC address, which iOS never exposes [U].

| Family (BSS adapter)                                                                         | Mode                                     | Android | iOS                           | Weight      | Fat                             | Impedance  | Key / pairing                                        | History        | Background feasible                                 | Evidence                                                                             | Musclog phase                                   |
| -------------------------------------------------------------------------------------------- | ---------------------------------------- | ------- | ----------------------------- | ----------- | ------------------------------- | ---------- | ---------------------------------------------------- | -------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------- |
| **QN: Renpho ES-CS20M/ES-32MD/Elis 1, FITINDEX, Arboleaf 19-byte, GE, Sencor** (`qn-scale/`) | GATT (AE00/FFE0/FFF0) + 0xFFFF broadcast | ✓       | ✓                             | ✓           | BIA or scale-computed (19-byte) | ✓          | Jieli auth on some (pure TS); `qn_user_key` on CS10K | ✓ `fromMemory` | GATT: Android pending connect, iOS service-filtered | **C** (cs10e/g/k, es26m)                                                             | **MVP** (user's scale) [A: exact model]         |
| **SIG Weight Scale 0x181D / Body Composition 0x181B** (`standard-gatt.ts`)                   | GATT                                     | ✓       | ✓                             | ✓           | if BCS                          | flag       | none; user slot 1                                    | SIG timestamps | ✓ service UUID filter                               | D/Ch + public spec                                                                   | **MVP**                                         |
| Renpho ES-26BB-B (`renpho-es26bb.ts`)                                                        | GATT                                     | ✓       | ✓                             | ✓           | ✓                               | ✓          | –                                                    | –              | ✓                                                   | Ch (SyncScale says verified)                                                         | P4                                              |
| Renpho ES-CS20M on 0x1A10 (`es-cs20m.ts`)                                                    | GATT                                     | ✓       | ✓                             | ✓           | scale                           | ✓          | –                                                    | –              | ✓                                                   | D                                                                                    | P4 [A: may be the user's revision]              |
| Renpho ES-WBE28 / A-R003 (`renpho.ts`)                                                       | GATT                                     | ✓       | A-R003 ✗ (no name, needs MAC) | ✓           | –                               | –          | consent                                              | SIG time       | ✓                                                   | C (wbe28)                                                                            | P4                                              |
| Renpho R-MSC04 (`renpho-msc04.ts`)                                                           | GATT                                     | ✓       | ✓                             | ✓           | scale (needs profile byte)      | –          | handshake                                            | –              | ✓                                                   | C                                                                                    | P4                                              |
| Xiaomi Mi Scale 2 / Body Comp 2 (`mi-scale-2.ts`)                                            | Adv (service data 0x181B)                | ✓       | ✓                             | ✓           | BIA (Mi formula)                | ✓          | none                                                 | no             | Android PendingIntent scan; iOS ✗ in background [A] | D/Ch                                                                                 | P4                                              |
| Xiaomi XMTZC04HM (`xiaomi-mi-scale-legacy.ts`)                                               | Adv 0x181D                               | ✓       | ✓                             | ✓           | ✗ (BMI only, not saved)         | ✗          | –                                                    | –              | as above                                            | D/Ch                                                                                 | P4 (weight)                                     |
| Xiaomi S400 / S800                                                                           | Adv MiBeacon v5                          | ✓       | partly (MAC from beacon)      | ✓           | BIA / ✗                         | ✓ / –      | **Mi cloud bind key**                                | –              | Android                                             | D                                                                                    | P6 (needs AES-CCM + key UX)                     |
| Eufy C1/P1/A1 (`one-byone.ts`)                                                               | GATT                                     | ✓       | ✓                             | ✓           | BIA                             | ✓          | –                                                    | –              | ✓                                                   | C (c1)                                                                               | P4                                              |
| Eufy P2/P2 Pro (`eufy-p2.ts`)                                                                | GATT + Adv                               | ✓       | ✗ (key = md5(MAC))            | ✓           | BIA                             | ✓          | derived from MAC                                     | –              | Android                                             | Ch                                                                                   | P6 Android                                      |
| Eufy C20/P3 (`eufy-c20-p3.ts`)                                                               | Adv, MAC echo                            | ✓       | ✗ [A]                         | ✓           | ✗                               | ✗          | –                                                    | –              | Android                                             | C                                                                                    | P4 Android                                      |
| Yunmai Signal/Mini/Mini 2/SE (`yunmai.ts`)                                                   | GATT                                     | ✓       | ✓                             | ✓           | scale/Yunmai                    | ✓ (not SE) | –                                                    | –              | ✓                                                   | C (mini2)                                                                            | P4                                              |
| Beurer BF720/105/500/915/950 (`beurer-bf720.ts`)                                             | GATT SIG + UDS                           | ✓       | ✓ [A: iOS bonding prompt]     | ✓           | scale                           | ✓          | **bonding + consent PIN + user slot**                | stored         | ✓                                                   | C                                                                                    | P6 (PIN UI)                                     |
| Beurer BF700/710/800, Sanitas SBF70/75 (`beurer-sanitas.ts`)                                 | GATT                                     | ✓       | ✓                             | ✓           | scale                           | ✓          | BF710: register in vendor app first                  | –              | ✓                                                   | C                                                                                    | P4                                              |
| Medisana BS430/440/444 (`medisana-bs44x.ts`)                                                 | GATT                                     | ✓       | ✓                             | ✓           | scale                           | –          | –                                                    | stored         | ✓                                                   | C                                                                                    | P4                                              |
| Etekcity ESF-551 (`etekcity-esf551.ts`) / Fit 8S                                             | GATT / Adv MAC echo                      | ✓       | ✓ / ✗                         | ✓           | BIA / ✗                         | ✓ / ✗      | –                                                    | –              | ✓ / Android                                         | C / D                                                                                | P4                                              |
| OKOK / Chipsea (`okok-chipsea.ts`)                                                           | Adv, MAC echo                            | ✓       | ✗ [A]                         | ✓ (kg only) | ✗                               | ✗          | –                                                    | –              | Android                                             | D                                                                                    | P4 Android                                      |
| Huawei CH100/AH100                                                                           | GATT, AES-CTR keyed by MAC               | ✓       | ✗                             | ✓           | scale                           | –          | vendor bind                                          | –              | Android                                             | Ch                                                                                   | Not planned                                     |
| Huawei Scale 3 / Honor Scale 2 (Hagrid)                                                      | GATT                                     | ✓       | needs typed MAC               | ✓           | scale                           | ✓          | **CAK + C1 + C2 keys**                               | ✓              | –                                                   | none in BSS                                                                          | Not planned (not in BSS)                        |
| Salter, Trisa, Digoo, Excelvan, Hesley, Inlife, Koogeek…                                     | GATT                                     | ✓       | ✓                             | ✓           | BIA/weight                      | mostly     | –                                                    | Trisa          | ✓                                                   | Ch/D only                                                                            | P6, case by case                                |
| Fitdays / AiLink / AAA                                                                       | Adv (TEA)                                | –       | –                             | –           | –                               | –          | –                                                    | –              | –                                                   | not in BSS (openScale/JoyoFit only); iComon broadcast decoder (dev-only, 2026-12-06) | Dev-only decoder; needs a real weigh-in capture |
| Tuya beacon                                                                                  | Adv 0xD007, XXTEA                        | –       | –                             | –           | –                               | –          | **Tuya local_key**                                   | –              | –                                                   | JoyoFit only (AGPL)                                                                  | Not planned                                     |
| **InBody H20N/H30** [A: model]                                                               | unknown                                  | ?       | ?                             | ?           | ?                               | ?          | ?                                                    | ?              | ?                                                   | **No open implementation found**                                                     | Research (P0 capture, P6)                       |

Best initial targets: the **QN family** (user's hardware, captured fixtures, pure-TS auth, both platforms) and **SIG standard** (spec-defined, both platforms, background-friendly). Second wave: Eufy C1, Yunmai Mini 2, Medisana, Beurer BF700 (all with captured fixtures, connection-based, no keys) and Mi Scale 2 (most popular advertisement scale). Hardware to buy if wanted: a Xiaomi Body Composition Scale 2 (advertisement path) and any SIG-standard scale [A: pick a model during Phase 0].

---

## 5. Recommended architecture

```
Scale (advertisement or GATT)
   │
ScaleRadio ── blePlxScaleRadio (ble-plx BleManager, created lazily)
           └─ simulatedScaleRadio (Jest, dev builds, screenshot web build)
   │  ScaleAdvertisement / GattSession (Uint8Array)
adapterBridge ── vendored BSS adapters (vendor/ble-scale-sync, allowlisted)
   │  ScaleReadingDraft { weightKg, impedance?, composition{value, method}, measuredAt, fromMemory }
scaleListener (module-level, owners: weighIn | setup | autoListen)
   │  weighIn state machine (pure), per-session collapse
readingPipeline (pure policy + one service write)
   ├ plausibility (bounds from data/rules/nutrition.json scale block)
   ├ weighInMatch (dedupe vs readings, metrics, deleted rows)
   ├ householdGuard (pending review when far from the last weight)
   └ bodyComposition policy (method labels; drop BMI-derived values)
   │
ScaleReadingService.save → scale_readings + user_metrics (UserMetricService.createMetrics)
   │
Health export (existing opt-in, recording method automatic) / import with cross-source match
```

Key choices

- **Two Bluetooth stacks, one arbiter.** The WitMotion native module stays (throughput). Scales use ble-plx. A small `services/devices/radioArbiter.ts` owns the shared Android scan-start budget and refuses a scale scan during sensor setup. A connected motion sensor and a scale scan can coexist [A: verify on hardware].
- **Lazy BleManager.** Constructing it creates a `CBCentralManager`, which shows the iOS permission prompt. It is created only after an explicit intent (setup _Continue_, Weigh in) and destroyed after 60 s idle (the AGENTS rule (4) principle applied to ble-plx).
- **Episodic, not linked.** No `sensorLink` reuse. A weigh-in is a session: listen → (connect) → measuring → stable → reading → end. Connections are closed as soon as the reading completes; nothing ever reconnects in the background in the MVP.
- **Identification** runs the allowlisted adapters' `matches()` in priority order on each advertisement. Saved scales are then matched by identity: Android address; iOS peripheral UUID; plus adapter name, so an iOS scale that changed UUID is re-identified only through _Set up again_, never silently.
- **Platform matrix in data.** `data/smartScales.json` lists each allowlisted adapter: display name, families, `platforms`, `mode`, `evidence` (`physical` | `captured` | `synthetic`), `needsKey`, `bodyFat` (`scale` | `impedance` | `none`). It feeds both the supported-scales browser and the runtime allowlist, so the UI cannot claim more than the code does.
- **Web**: hidden, as today (`areSensorsSupportedHere`).

---

## 6. Interfaces, modules, files

### 6.1 TypeScript sketches

```ts
// services/scales/types.ts
export interface ScaleAdvertisement {
  address: string; // Android MAC, iOS per-phone UUID
  localName: string | null;
  rssi: number | null;
  serviceUuids: string[];
  manufacturerData: { companyId: number; data: Uint8Array } | null;
  serviceData: { uuid: string; data: Uint8Array }[];
  seenAt: number;
}
export interface GattSession {
  characteristics: string[];
  read(characteristic: string): Promise<Uint8Array>;
  write(characteristic: string, bytes: Uint8Array, withResponse: boolean): Promise<void>;
  subscribe(characteristic: string, onData: (bytes: Uint8Array) => void): Promise<() => void>;
  onLost(callback: () => void): () => void;
  close(): Promise<void>;
}
export interface ScaleRadio {
  readAccess(): Promise<BluetoothAccess>; // shared with sensors
  requestAccess(): Promise<BluetoothAccess>;
  readAdapter(): AdapterState;
  subscribeAdapter(cb: (s: AdapterState) => void): () => void;
  scan(options: {
    serviceUuids: string[] | null;
    onAdvertisement: (a: ScaleAdvertisement) => void;
    onError: (code: DeviceErrorCode) => void;
  }): () => void;
  connect(
    address: string,
    options: { timeoutMs: number; signal: AbortSignal }
  ): Promise<GattSession>;
}

// utils/scales/types.ts (pure)
export type MeasurementMethod = 'measured' | 'scaleEstimate' | 'impedanceEstimate';
export type CompositionMetric =
  'bodyFat' | 'muscleMass' | 'leanMass' | 'water' | 'boneMass' | 'visceralFat';
export interface ScaleReadingDraft {
  scaleDeviceId: string; // ble_devices row id
  adapter: string; // BSS adapter name, stable
  measuredAt: number; // scale clock when it has one, else first stable frame
  fromScaleClock: boolean;
  fromMemory: boolean;
  weightKg: number;
  impedanceOhm: number | null;
  composition: Partial<Record<CompositionMetric, { value: number; method: MeasurementMethod }>>;
  userSlot: number | null;
}
export type WeighInPhase =
  'idle' | 'blocked' | 'listening' | 'connecting' | 'measuring' | 'complete' | 'failed';
export type ReadingDecision =
  | { kind: 'save' }
  | { kind: 'duplicate'; of: 'reading' | 'metric' | 'deletedMetric' }
  | { kind: 'review'; reason: 'farFromLast' | 'noProfileForFat' | 'implausible' }
  | { kind: 'reject'; reason: 'outOfRange' };
```

There is no `bmiEstimate` method: the bridge drops any composition BSS computed from BMI alone. That is enforced by type and tested.

### 6.2 Directory layout

New

- `vendor/ble-scale-sync/`: `LICENSE` (GPL-3.0 copy), `upstream.json` (repo, commit, allowlist, per-file SHA-256), `src/**` (transformed adapters), `fixtures/**` (transformed traces). Excluded from ESLint and Prettier, included in typecheck, and kept in EAS uploads (it ships in the bundle; only `vendor/ble-scale-sync/fixtures/` goes into `.easignore`).
- `scripts/vendor-ble-scale-sync.js` + `scripts/__tests__/vendorBleScaleSync.test.ts`. Hashes match `upstream.json`, so a hand edit fails the test, the same pattern as `generateWorkoutLog`.
- `vendor/ble-scale-sync/shims/`: `bleTypes.ts` (the pure helpers), `crypto.ts` (later: `@noble/ciphers` CBC/CTR + CCM), `logger.ts` (no-op in release builds; never logs payloads).
- `services/scales/`: `types.ts`, `blePlxScaleRadio.ts`, `simulatedScaleRadio.ts`, `adapterBridge.ts`, `scaleListener.ts`, `scaleCatalogue.ts` (reads `data/smartScales.json`).
- `services/devices/radioArbiter.ts`, `services/devices/bluetoothAccess.ts` (lifted from `witMotionTransport.ts:19-26`).
- `utils/scales/` (pure, Jest `node`): `weighInMachine.ts`, `readingPolicy.ts` (plausibility + composition methods), `weighInMatch.ts`, `householdGuard.ts`, `scaleIdentity.ts`, `scaleErrors.ts`.
- `database/models/ScaleReading.ts`, `database/services/ScaleReadingService.ts`, migration `database/migrations/2026/12/migration-v41.ts`.
- `hooks/useWeighIn.ts`, `hooks/useSavedScales.ts` (`observeWithColumns`), `hooks/useLatestScaleReading.ts`.
- `app/app/weigh-in.tsx` (pushed over tabs; `MasterLayout` + `ScreenHeader`).
- `components/scales/`: `WeighInDisplay` (big number, `tabular-nums`, `fitLineFontSize`), `ReadingResultCard`, `MeasurementSourceLabel`, `ScaleSetupSteps`, `SupportedScalesList`, `HouseholdReviewSheet`, `scaleCopy.ts` (whole-key tables).
- `data/smartScales.json` + `data/__tests__/smartScales.test.ts` (every entry maps to a vendored adapter and vice versa).
- `app/app/test/scale-capture.tsx` (dev-only, Phase 0).

Modified

- `database/schema.ts`, `database/models/BleDevice.ts`, `BleDeviceService.ts` (kind, adapter, settings), `database/database-instance.ts`, `constants/database.ts` (`REPAIR_DESCRIPTORS`), `constants/exportImport.ts` (`RESTORE_ORDER`: `scale_readings` after `ble_devices`, before `user_metrics`), `database/exportDbCore.ts` / `importDb.ts` (decrypt and restore `scale_readings.payload`; the `user_metrics` branch lists `scale_reading_id`), `database/models/UserMetric.ts`.
- `services/healthConnectFitness.ts` / `.ios.ts` (§7.4).
- `app/app/devices/{index,add,[id]}.tsx`, `components/devices/*`, `utils/devices/setupFlow.ts` (kind step; scale branch), `utils/devices/deviceErrors.ts` (neutral codes).
- `app/app/(tabs)/settings.tsx` (row copy "Devices": "Scales and sensors").
- `app/app/(tabs)/profile.tsx`, `components/modals/BodyMetricsHistoryModal.tsx`, `components/cards/HistoryBodyMetricCard.tsx`, `components/modals/AddUserMetricEntryModal.tsx` (entry points, source labels).
- `constants/homeActions.ts`, `components/home/homeActions.ts`, `app/app/(tabs)/index.tsx`, `constants/settings.ts`, `SettingsService`, `context/SettingsContext.tsx` (the `weigh_in` action and its persistence chain, AGENTS "Home actions" rule).
- `app.json` (Bluetooth usage string), `metro.config.js` (iOS stub if permission is withheld), `data/openSourceNotices.json`.
- Docs: `docs/CURRENT_FEATURES.md`, `docs/FUTURE_FEATURES.md`, `docs/RESEARCH.md` (Smart scales: decisions, evidence levels, Phase 0 numbers), `docs/FIXES.md` (health-sync resurrection fix), `AGENTS.md` (a short "Smart scales" bullet: vendor script only, never hand-edit `vendor/`; BMI-derived values never saved; one matching rule; lazy BleManager; arbiter owns scans), `docs/PREMIUM_APP.md` only if an entitlement is added.

### 6.3 Vendor transform (deterministic, reviewed in tests)

1. Download the pinned commit tarball. The script runs by hand and never in CI.
2. Copy allowlisted `src/scales/<adapter>.ts`, their imports, `src/interfaces/scale-adapter.ts`, `match-descriptor.ts`, `body-comp-helpers.ts`, and the matching `tests/fixtures`/`tests/golden` traces.
3. Rewrite:
   - `.js` import suffixes to bare paths.
   - Imports of `../ble/types.js` to `shims/bleTypes`.
   - `node:crypto` to `shims/crypto`.
   - Insert `import { Buffer } from 'buffer'` where `Buffer` is used.
   - Replace `process.env.X` with `undefined`.
4. Write `upstream.json` hashes.

Each rewrite is a named rule with a count. The script fails if an expected count is 0 (the `.bundle` patch lesson).

---

## 7. Database and measurement model

### 7.1 Migration v41 (additive)

- `ble_devices`:
  - `kind` (string, optional; null means `motion_sensor` for old rows).
  - `adapter` (string, optional).
  - `settings_json` (string, optional; plain preferences: `saveBodyFat`, `userSlot`, `autoListen`). Keys never go here.
- `scale_readings` (new):
  - `ble_device_id` (string, indexed)
  - `measured_at` (number, indexed)
  - `timezone` (string)
  - `payload` (string, **encrypted** JSON of `ScaleReadingDraft` minus ids)
  - `memory_key` (string, optional, indexed: `<device>:<scale clock ms>` only for `fromMemory` history records, so a re-download is a no-op without decrypting)
  - `status` (`saved` | `pending` | `dismissed`)
  - `created_at`, `updated_at`, `deleted_at`
  - Model with `@writer markAsDeleted`.
- `user_metrics.scale_reading_id` (string, optional, indexed).
- The parity test needs no unit-suffix rename: weights live inside the encrypted JSON.

### 7.2 What is stored where

| Value                     | Stored as                                      | Rule                                                                                                                                                                                                                     |
| ------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Weight                    | `user_metrics` `weight` (kg) + ledger          | Always, after plausibility (20–300 kg, from `data/rules/nutrition.json`)                                                                                                                                                 |
| Body fat                  | `user_metrics` `body_fat` + ledger with method | Only `scaleEstimate` or `impedanceEstimate`. Impedance needs height, an `asBirthday` birthday and `male`/`female`. **Never `ASSUMED_AGE`; never BMI-derived.** Off with the per-scale switch. Must pass `isValidBodyFat` |
| Impedance                 | ledger only                                    | Kept so a later profile fix can recompute (Phase 4)                                                                                                                                                                      |
| Muscle mass, lean mass    | `user_metrics` existing types                  | Phase 4, scale-provided only                                                                                                                                                                                             |
| Water, bone, visceral fat | ledger only, shown on the reading detail       | Phase 4. No new metric types until a chart needs them                                                                                                                                                                    |
| BMI, BMR                  | not stored                                     | The app already computes both from its own inputs                                                                                                                                                                        |
| Metabolic age             | never                                          | Shown nowhere: demographic arithmetic presented as a measurement                                                                                                                                                         |

Labels shown to the person (`MeasurementSourceLabel`):

- `measured`: "From your scale"
- `scaleEstimate`: "Estimated by your scale"
- `impedanceEstimate`: "Estimated from your scale's reading"
- manual: "Logged by you"
- health: "From Health Connect" / "From Apple Health"

### 7.3 Reading pipeline rules (pure, `utils/scales/`)

- **Stable only.** Adapters' `isComplete` plus our own rule: the weight is saved only once the scale marks it final, or the same value repeats in two frames at least 1 s apart. Live, unstable values are displayed but never stored.
- **Session collapse.** One weigh-in session produces at most one reading. Duplicate notifications and repeated final broadcasts collapse.
- **Cross-session dedupe (`weighInMatch`).**
  - Same device, |Δt| ≤ 3 min and |Δw| ≤ 0.1 kg → duplicate. Advertisement scales re-broadcast the final value for a while after stepping off.
  - `fromMemory` records dedupe by `memory_key`.
  - A memory record matching a live reading within the window is a duplicate.
- **Against existing metrics.** A weight row from any source (including soft-deleted rows) with |Δt| ≤ 10 min and |Δw| ≤ 0.1 kg means the reading is linked, not re-inserted. A deleted match stays deleted, so deleting a weigh-in in Musclog keeps it deleted.
- **Timestamps.**
  - Live readings use phone time at the first stable frame.
  - Memory records use the scale clock only when it is plausible (not in the future, not more than 1 year old). Otherwise they go to review.
  - `nutrition_logs` conventions do not apply: `user_metrics.date` from a scale is the actual instant (as health imports already store), with `timezone` from `getCurrentTimezone()`.
- **Household guard.** If the weight differs from the latest saved weight by more than max(3 kg, 4 %), plus 0.5 kg for each week since that weigh-in and never more than 15 kg, the reading becomes `pending`. The result screen asks **"Is this you?"** and offers _Yes, save it_ or _Not me_, which dismisses it and keeps no weight in `user_metrics`. The ledger's pending/dismissed rows are purged after 7 days (`runOnce`-style boot task over the plaintext `status` + `measured_at`). Thresholds live in `data/rules/nutrition.json` (`scale.household`: `deltaKg`, `deltaShare`, `weeklyGrowthKg`, `maxDeltaKg`), per the product-rules rule.
- **Implausible** values (out of range, impedance outside 150–1200 Ω [U]) drop that value and show a note.

### 7.4 Health platform integrity

Prerequisite fixes (Phase 1, test-first):

1. Import lookup by `external_id` includes soft-deleted rows, so a deleted weight is never re-imported (`healthConnectFitness.ts:445` and its iOS twin).
2. A row edited locally after import is not overwritten by an unchanged health value. Compare against the value at import time; if only the local value changed, local wins.

Then: 3. **Cross-source match on import.** Before inserting a health weight or body fat, run `weighInMatch` against existing rows, including deleted ones. A match is skipped (the maker's app wrote the same weigh-in). This is deterministic, so no ownership table is needed. Cost: one indexed query of a ±10 min window per imported record. 4. **Export** of scale-derived rows goes through `UserMetricService.createMetrics` (existing opt-in). Android uses `RECORDING_METHOD_AUTOMATICALLY_RECORDED` and `metadata.device` type scale [A: field names in react-native-health-connect]; iOS sets `HKMetadataKeyWasUserEntered: false`. `clientRecordId`/`HKExternalUUID` stay the metric id, so our own records are never re-imported (existing behaviour). 5. **Setup tip** (shown once): "If your scale's own app also sends weights to Health Connect, Musclog skips the copies, so you won't see each weigh-in twice."

---

## 8. UX strategy and navigation

### 8.1 Entry points

| Place                                                                                                        | What                                                                                       | When shown                              |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | --------------------------------------- |
| Settings → **Devices** (existing row, moved from Training to the top-level connections group next to Health) | "Scales and sensors"                                                                       | Native only                             |
| Devices → _Add device_                                                                                       | New first step **What are you adding?** Smart scale / Motion sensor                        | Always (two kinds now)                  |
| Profile weight tile                                                                                          | Long-standing tile gets a **Weigh in** button                                              | A scale is saved                        |
| Body metrics history                                                                                         | Header action _Weigh in_                                                                   | A scale is saved                        |
| `AddUserMetricEntryModal`                                                                                    | One quiet line under weight: "Have a Bluetooth scale? **Connect it**", dismissible forever | No scale saved, native, never dismissed |
| Home                                                                                                         | `weigh_in` action, offered in the picker                                                   | A scale is saved (`isAvailable`)        |
| Weekly Review missing weigh-in                                                                               | Button becomes _Weigh in with your scale_                                                  | A scale is saved                        |
| What's new                                                                                                   | One page for the release (hero, `steps` block for add → step on → saved)                   | Release                                 |
| Website (Phase 6)                                                                                            | `/scales` supported list from `data/smartScales.json`                                      | Later; SEO                              |
| Onboarding                                                                                                   | **Not** included. Contextual only                                                          | –                                       |

Health Connect/Apple Health stay where they are (integrations, not devices). Devices links to them from the scale detail ("Also send weigh-ins to Health Connect" opens the existing settings).

### 8.2 Journeys

**A. Add a scale**

1. Devices → _Add device_ → **Smart scale**.
2. **Before you start**: step on to wake it, close the maker's app, Bluetooth used only for the scale.
3. _Continue_: permission (only now) → Bluetooth-off handling.
4. **Step on your scale**: listening for 30 s; live weight appears on the matching card.
5. A supported scale is identified (name from `smartScales.json`, e.g. "Renpho (QN)", with the live weight as proof). One result is pre-selected. Several results: the one showing a weight is ranked first; others are listed as "Another scale nearby".
6. _This is my scale_ → the first reading completes → **Scale added** with the reading (weight, body fat with its label) → name, _Save body fat_ switch → _Done_.

Nothing is saved before a stable reading arrives. The first reading is saved like any weigh-in, after the household guard.

Unsupported (a scale-like advertisement that no allowlisted adapter matches, such as an InBody): "We found a scale we can't read yet" + supported list + _Help us support it_ (Phase 6 diagnostics; before that, the GitHub issue link from `utils/feedbackLinks.ts`).

**B. Daily weigh-in (MVP)**

1. Tap _Weigh in_ (Home, Profile, history).
2. The screen listens for saved scales only (service-UUID-filtered where the adapter allows).
3. "Step on your scale" → live digits → stable → **Saved: 82.4 kg** (−0.3 kg since 2 Dec), body fat 18.2 % with "Estimated from your scale's reading".
4. _Undo_ (soft-deletes rows; still blocks re-import via the deleted-match rule) and _Done_.
5. The screen stops scanning on blur, background or done.
6. Screen stays awake while listening (`expo-keep-awake`, like the barcode scanner rule).

**C. Automatic (Phase 5).** Per-scale _Save weigh-ins automatically_:

- Android: weigh-ins are saved when the app is open, and with a native PendingIntent scan in the background.
- iOS: GATT scales via a pending connection and state restoration; advertisement-only scales only while open. The setting copy says so per platform.
- An optional notification after an import: "Weigh-in saved: 82.4 kg".

**D. Household.** "Is this you?" review (§7.3). Scales with user slots (Beurer) ask for the slot in setup (Phase 6).

**E. Manage.** Scale detail: last weigh-in, _Weigh in_, name, _Save body fat_, _Automatic weigh-ins_ (Phase 5), Health export shortcut, Troubleshooting, Technical details (adapter, address, evidence level), _Set up again_, _Forget scale_ (readings and weights stay).

**F. New phone / restore.** `ble_devices` restores same-platform only (`importDb.ts:197`) [V]. Android addresses survive; iOS UUIDs do not, so the detail shows _Set up again_ (existing pattern). Readings and metrics always restore.

### 8.3 Wireframes and copy (en-US; ten locales each phase)

Add device

```
< Add device
 What are you adding?
┌──────────────────────────────────────┐
│ ⚖  Smart scale                     › │
│    Save your weight and body fat     │
│    when you step on it.              │
├──────────────────────────────────────┤
│ ◉  Motion sensor                   › │
│    Record how you move during sets.  │
└──────────────────────────────────────┘
 Which scales work?  ›                     (supported scales browser)
```

Before you start

```
< Add a smart scale
 Get your scale ready
 1  Close your scale's own app. A scale talks to one phone app at a time.
 2  Keep your phone close by.
 3  Step on the scale to wake it up when we ask.
 Musclog uses Bluetooth only to read your scale. Your measurements stay on this phone.
                   [ Continue ]
```

Searching / identified

```
 Step on your scale
        (scale illustration, pulsing ring off under reduced motion)
 Looking for your scale…
┌──────────────────────────────────────┐
│ ⚖ Renpho scale          82.4 kg      │  live weight = proof it's yours
│   Shows weight and body fat          │
│                 [ This is my scale ] │
└──────────────────────────────────────┘
 Another scale nearby (weight only)  ›
 ─ 30 s, none ─ We can't find your scale
   • Step on it again; most scales sleep after a few seconds
   • Close the scale's own app, or turn off Bluetooth on other phones nearby
   • Check that your scale is on our list  [ See supported scales ]
   [ Try again ]
```

Weigh in (live, then saved)

```
< Weigh in
            82.4 kg          ← large, tabular figure; "Hold still…" while unstable
        Hold still…
───────────────────────────────
 ✓ Saved
 Weight      82.4 kg   −0.3 kg since 2 Dec
 Body fat    18.2 %    Estimated from your scale's reading  (i)
 [ Undo ]                        [ Done ]
```

Is this you?

```
 Is this you?
 This weigh-in is 9.1 kg away from your last one (2 Dec).
 If someone else used the scale, we won't save it.
 [ Not me ]                [ Yes, save it ]
```

Body fat note when the profile is incomplete: "Add your height, birthday and sex in Profile to see body fat from your scale." _Open Profile_. The note never says the scale "can't" do it.

Scale detail

```
< Bathroom scale
 Last weigh-in  Today, 07:12 · 82.4 kg
 [ Weigh in ]
 Name                         Bathroom scale ›
 Save body fat                         [on ]
   Your scale estimates body fat from a small electrical signal. It's an
   estimate, and it changes with hydration and time of day.
 Automatic weigh-ins (Phase 5)         [off]
 Send weigh-ins to Health Connect            ›
 Troubleshooting                             ⌄
 Technical details                           ⌄   adapter · address · "Tested with captured scale data"
 [ Forget scale ]
```

Devices list rows: scale "⚖ Bathroom scale · Last weigh-in 3 Dec"; never "Disconnected". Settings row subtitle: "1 scale, 1 sensor".

Supported scales browser: grouped by brand, each with "Weight and body fat" or "Weight only", platform notes ("Android only") and the evidence wording ("Tested on our own scale", "Tested with real scale data", "Experimental"), plus "My scale isn't listed".

### 8.4 Accessibility, i18n, visual rules

- The live weight is announced politely only on stable values. Statuses pair icon shape and text.
- Figures go through `useFormatAppNumber` and `kgToDisplay`; units come from `useSettings().units` (imperial tested).
- `WeighInDisplay` uses `fitLineFontSize` (Russian, 360×640, large text).
- Theme components only (`ScreenHeader`, `Button`, `ListRow`, `SegmentedControl`); no glow on the "stable" state (fill + icon).
- Loggy: none on these screens (body surfaces are on his never-list).

---

## 9. Error handling

`ScaleErrorCode` (closed union, a `Record` copy table) extends the neutral device codes:

| Code                                                           | Shown                                                                                     | Action                     |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------- |
| `bluetoothOff`, `accessDenied`, `accessBlocked`, `unsupported` | Reuse device copy and `BluetoothNotice`                                                   | Turn on / Open settings    |
| `noScaleFound`                                                 | "We can't find your scale" + checklist                                                    | Try again (budgeted)       |
| `unsupportedScale`                                             | "We found a scale we can't read yet"                                                      | Supported list / help link |
| `connectFailed` (×2)                                           | "Couldn't connect to your scale. Close its own app, then step on it again."               | Try again                  |
| `interrupted`                                                  | "We didn't get a full reading. Step on the scale again and stay still until it finishes." | Try again                  |
| `unstable`                                                     | "Your weight didn't settle. Stand still in the middle of the scale."                      | –                          |
| `noBodyFat` (weight-only scale)                                | Silent on the result; "Weight only" on the scale's detail                                 | –                          |
| `profileIncomplete`                                            | The body fat note above                                                                   | Open Profile               |
| `duplicate`                                                    | "Already saved: this weigh-in is in your history."                                        | View                       |
| `needsKey` / `needsPin` (Phase 6)                              | "This scale needs a code from its maker before Musclog can read it."                      | Explained setup            |
| `backgroundUnavailable`                                        | Setting footnote per platform                                                             | –                          |

Telemetry goes through `reportMessage`, tags only (adapter, code, phase, platform): `scale-connect-failed`, `scale-no-reading`, `scale-unsupported-seen` (manufacturer id/service UUID only: no name, address, weight or impedance). Never log payloads; the shim logger is a no-op in release builds.

---

## 10. Background synchronization (Phase 5)

| Platform | Advertisement scales                                                                                                                                                                                                                                                                                                                                   | GATT scales                                                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Android  | Native `BluetoothLeScanner.startScan(filters, settings, PendingIntent)`, filtered by saved addresses. Survives process death; a small receiver decodes through a headless JS task, or a native shim queues raw frames for the next launch [A]. Needs native code (a new small module, or added to `modules/witmotion-ble` renamed to a generic module) | `connectGatt(autoConnect=true)` pending connection while the app process lives; no foreground service                                                                                                      |
| iOS      | Not possible: background scans need a service-UUID filter and coalesce duplicates; manufacturer-data-only scales are invisible [U]. Mi Scale 2's service data under 0x181B [A]                                                                                                                                                                         | `connect` pending to a known peripheral + `restoreStateIdentifier` (ble-plx supports it) + `bluetooth-central` mode (already in `Info.plist:136-141`, though `app.json` lists only `fetch` [V]: reconcile) |

Promise nothing absolute. Copy: "Musclog saves weigh-ins in the background when your phone allows it. If one is missing, open Musclog and step on the scale again; your scale may also keep it until then." The last clause only appears for scales with memory.

---

## 11. Privacy and licensing

- Offline only: no account, no cloud, no maker SDK. Readings are encrypted at rest (ledger payload, metric values).
- Sending height/age/sex to a scale that computes on-device (some QN, R-MSC04) is local Bluetooth. The setup screen says so.
- Keys (Phase 6) live in `expo-secure-store` by scale row id, excluded from backups. After a restore: "Enter your scale's code again".
- Diagnostics export (Phase 6): an explicit screen that records advertisements and the GATT exchange for 60 s into BSS's trace JSON format (provenance `captured`), shows what is inside (including weights measured during capture, and the address with a _Hide address_ option), and shares only on tap. Its stated purpose: attach it to a BSS or Musclog issue.
- Play Data safety and App Store labels: unchanged (no new collection or transmission) [A: re-read `android/play/data-safety.csv` in Phase 3].
- Licensing as §3: vendored GPL-3.0 with notice; App Store permission requested; iOS fallback is the clean-room SIG decoder.

---

## 12. Monetization (no paywall now)

- The seam, if ever wanted: one function `canUseSmartScaleSync()` in `utils/featureAccess.ts`, read only at **setup start** and **weigh-in start**. Never in protocol, radio, pipeline or health code.
- Saved readings, metrics and exports are never locked.
- A lifetime unlock would be a new RevenueCat entitlement modelled like `supporter` (`isSupporterInfo` pattern). Supporter itself must keep giving "a badge and nothing else" (AGENTS).
- Nothing is added now. SyncScale's $4.99 one-time unlock is the market reference.

---

## 13. Testing strategy

Automated (Jest)

- **Vendored adapters**: a replay harness (`vendor/ble-scale-sync/__tests__/replay.test.ts`, our own small reader of BSS trace JSON) runs every vendored `captured`/`derived` trace through `adapterBridge` and asserts BSS's golden readings. Also `vendorBleScaleSync.test.ts` (hashes, allowlist ↔ `smartScales.json`).
- **Pure**: `weighInMachine`, `readingPolicy` (BMI-derived dropped; age missing → no fat; `ASSUMED_AGE` never used; impedance bounds), `weighInMatch` (windows, deleted rows, memory keys), `householdGuard`, `scaleIdentity` (iOS UUID vs Android address), `scaleErrors` (every code has copy).
- **Services**: `ScaleReadingService` integration with a real DB (encrypted payload round trip, metric link, Undo, purge, backup export/import with and without the table), `scaleListener` with `simulatedScaleRadio` and fake timers (session collapse, timeouts, arbiter refusal, BleManager destroyed after idle).
- **Health**: tests for the two prerequisite bugs (written failing first), cross-source skip, our own export not re-imported, recording method set.
- **Lazy creation**: importing scale modules or rendering Devices/Profile constructs no `BleManager` (a `useWitMotionLazy` analogue).
- **DOM**: setup (one, two, none, unsupported, blocked), weigh-in (unstable → saved, Undo, Is this you?, profile-incomplete), detail.
- **Guards**: `routes.test.ts` / layout audit flow `scale` (simulated radio), `deslopGuards` Phase 8 list, `iconOnlyTouchables`, `check-translations`, `check-locale-consistency`, `migrationSchemaParity`, `markAsDeleted`, `platformModuleParity`, `iosPrivacyConfig`, `homeActions` reachability.
- **Regression**: the WitMotion suites (`useWitMotionLazy`, `useSessionBleTracking`, `sensorLink`, `DeviceScreens.dom`) stay green; `devices` setup with the kind step.

**Simulated smart scale** (dev builds, screenshot web build, layout audit): `simulatedScaleRadio` replays real captured traces (QN, SIG, Mi Scale 2), with scenarios `normal`, `weightOnly`, `unstableThenStable`, `household`, `none`, `unsupported`, `interrupted`, `bluetoothOff`. It is selected like `simulatedTransport` (Debug toggle). The full UX can be run on the web dev server without hardware.

Hardware (Phase 0 and every phase gate): the user's QN Renpho on the Android phones and the iPhone; InBody capture; the WitMotion sensor connected while a scale weigh-in runs; Health Connect with the Renpho app and the InBody app writing the same weigh-ins (duplicate path).

---

## 14. Phased roadmap

Each phase leaves the app working and ships its copy in ten locales. Orchestration per AGENTS: design, interfaces, review and validation kept; judgment work to `worker`, mechanical work (translations, doc sync, data entries) to `worker-lite`.

### Phase 0: Feasibility (on a branch; nothing user-facing) [DONE on Android]

- **Scope**:
  - ble-plx `BleManager` on SDK 58 (new arch) on Android and iOS: scan with manufacturer/service data, connect, notify, write.
  - Coexistence with the WitMotion module.
  - Vendor script with the QN + SIG adapters; replay tests green; Hermes release bundle builds.
  - Dev-only `app/app/test/scale-capture.tsx`, which logs advertisements and the GATT exchange to a file.
  - Identify the exact Renpho model and protocol revision.
  - Capture the InBody.
  - Email BSS's maintainer: App Store permission, the helper split, offering captured traces.
- **Acceptance**: a stable weight decoded live from the user's Renpho on an Android phone and the iPhone (dev builds); replay tests pass; ble-plx works or the fallback decision is recorded; findings in `docs/RESEARCH.md`.
- **Risks**: ble-plx interop failure (fallback: generic GATT in our module); the user's Renpho uses an adapter outside the MVP set (switch the allowlist).
- **Complexity**: M. **Files**: `scripts/vendor-ble-scale-sync.js`, `vendor/`, `services/scales/blePlxScaleRadio.ts`, `app/app/test/scale-capture.tsx`.

### Phase 1: Data foundations and health integrity (invisible) [DONE]

- **Scope**:
  - Migration v41, `ScaleReading` model and service.
  - Backup/restore registration.
  - Pure `readingPolicy`, `weighInMatch`, `householdGuard`.
  - The two health-sync fixes (test-first), cross-source match, automatic recording method.
  - `AddUserMetricEntryModal` routed through `UserMetricService.createMetrics`, so manual entries get the same export path (create only the rows the person filled in).
- **Acceptance**: integration and parity tests; a deleted health-synced weight stays deleted; the same weigh-in from another app is skipped.
- **Risks**: changing health import behaviour for existing users. Mitigation: the deleted-row match only suppresses, never deletes.
- **Complexity**: M. **Files**: §6.2 database + health files, `AddUserMetricEntryModal.tsx`.

### Phase 2: Scale engine (dev-visible only) [DONE, `975f64903`]

- **Scope**: `ScaleRadio` (ble-plx + simulated), `radioArbiter`, `bluetoothAccess` extraction, `adapterBridge`, `scaleListener`, `weighInMachine`, `data/smartScales.json`, neutral `deviceErrors`.
- **Acceptance**: dev screen weighs in end-to-end on hardware and in the simulator; WitMotion suites green; no BleManager before intent.
- **Complexity**: M–L.

### Phase 3: MVP user experience (first release) [TO DO]

- **Scope**:
  - Devices kind step, scale setup, Weigh in screen, result, Is this you?, scale detail, supported scales browser.
  - Entry points (Profile, history, add-entry hint, Home `weigh_in`, Weekly Review).
  - Source labels in history and the metric card; Settings row move and copy; Bluetooth usage string.
  - What's new page; docs.
- **Supported**: the QN family as allowlisted after Phase 0, plus SIG 181D/181B. Android first; iOS when permission is granted (otherwise iOS with SIG only).
- **Acceptance**: a person adds the Renpho and weighs in without docs; no duplicate with Health Connect running the Renpho app; DOM, guard and layout-audit checks; the hardware checklist.
- **Risks**: an unsupported scale reported as broken (mitigated by the unsupported copy and list).
- **Complexity**: L.

### Phase 4: Broader compatibility and composition [TO DO]

- Adapters with captured fixtures: Renpho ES-26BB/ES-CS20M 0x1A10/R-MSC04/ES-WBE28, Eufy C1/P1, Yunmai, Medisana, Beurer BF700 family, Etekcity ESF-551, Mi Scale 2 (+ legacy, weight only), Eufy C20/OKOK on Android.
- Muscle and lean mass; reading detail with water/bone/visceral; recompute from impedance after profile changes.
- **Acceptance**: replay tests per adapter; evidence levels shown honestly. **Complexity**: M per batch.

### Phase 5: Automatic weigh-ins [TO DO]

- Foreground auto-listen; Android background (PendingIntent scan; native); iOS pending connect + state restoration for GATT scales; optional notification.
- **Acceptance**: measured battery cost over a day (Android Battery Historian; iOS energy log) under a budget in `docs/RESEARCH.md`; weigh-ins saved with the app closed on Android (advertisement scales) and backgrounded on iOS (GATT).
- **Risks**: OEM battery killers; iOS restoration flakiness. **Complexity**: L.

### Phase 6: Advanced [TO DO]

- Scale history download (`fromMemory`); Beurer consent PIN and user slot; keyed scales on Android (S400 bind key with a small AES-CCM, Eufy P2).
- Diagnostics export; InBody decoder if the captures make it feasible (contributed upstream).
- Upstream contributions; website supported-scales page; a standalone package if upstream wants one; entitlement only if decided.

---

## 15. Risks

| Risk                                                                      | Kind           | Mitigation                                                                                                     |
| ------------------------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| ble-plx bridge module misbehaves under new arch / two BLE stacks conflict | Tech           | Phase 0 gate; fallback generic GATT in own module                                                              |
| App Store GPL permission refused                                          | Legal/product  | iOS SIG-only clean-room path                                                                                   |
| Upstream breaking change to the adapter interface                         | Tech           | Pinned commit; the bump is a reviewed PR with replay tests                                                     |
| Fixture-only adapters fail on real units                                  | Product        | Evidence levels in the UI; MVP limited to captured + physical                                                  |
| Body-fat estimates mislead                                                | Product/health | Method labels, an explanation, separate calc opt-in, BMI-derived never saved, `HealthDisclaimer` on the detail |
| Household weights pollute trends                                          | Product        | Is this you? guard; Undo                                                                                       |
| Duplicates with the maker's app via Health                                | Data           | Cross-source match + deleted-row match                                                                         |
| Background promises                                                       | Product        | Phase 5 only, platform-specific copy                                                                           |
| iOS MAC-dependent protocols                                               | Tech           | Marked Android-only in data; hidden on iOS                                                                     |
| Android scan throttling across two stacks                                 | Tech           | Shared arbiter budget                                                                                          |
| InBody unsupported                                                        | Product        | The user's second scale can't be MVP; research track                                                           |

---

## 16. Open questions for you

1. Exact Renpho model (label under the scale) and InBody model (H20N? H30?). Phase 0 confirms by capture anyway. **Answered in part (2026-12-06):** the scale is a Renpho ES-26 (the suffix after ES-26 is not read yet); the InBody model is still unknown.
2. Do you want a second test scale bought now (Xiaomi Body Composition Scale 2 for the advertisement path, or a SIG-standard scale)? **Open.** The owner's scale is broadcast-only and weight-only, so no GATT scale and no body-fat path has been tried on hardware.
3. If the BSS maintainer declines App Store permission: is iOS with SIG-only scales acceptable, or should iOS wait? **Open** (the email has not been sent).
4. Should the first release be Android-only even if permission arrives, to shorten the hardware loop? **Open.**
5. Is the Home `weigh_in` action worth adding in the MVP, or are the Profile/history entry points enough? **Open.**
6. Notification after automatic imports (Phase 5): on by default or off? **Open.**

## 17. MVP scope

Phases 0–3:

- QN family + SIG scales, foreground Weigh in, weight + labelled body fat.
- Dedupe and health integrity, household guard, Devices kind step, entry points, supported list, simulator, ten locales.

## 18. Explicitly deferred

Background sync; scale history download; keyed or PIN scales; multi-user slots; muscle/water/bone/visceral; metabolic age (never); BMI-derived body fat (never stored); diagnostics export; InBody; Huawei/Honor, Tuya, Fitdays/AiLink; heart-rate monitors; website page; standalone package; any paywall; AccessorySetupKit/CompanionDeviceManager (revisit after Phase 3 permission-friction data).

---

## Verification (per phase)

1. Jest:
   - `npx jest --runTestsByPath <suites in §13> --selectProjects node`
   - jsdom DOM tests
   - WitMotion regression suites
   - replay tests
2. `npm run typecheck`, `npm run lint:eslint`, `npx prettier --check` on changed files, `npm run check-translations`, `npm run check-locale-consistency` (never `lint:all`).
3. Web dev server with the simulated scale: setup → weigh-in → Is this you? → detail, in light/dark, Russian, 360×640, large text; `npm run layout:audit` for the new screens.
4. Release builds (`npm run build-android-apk-local`; iOS via EAS) with the user's Renpho: setup, ten weigh-ins, Undo, household case, Health Connect running the Renpho app (no duplicates), WitMotion workout still recording.
5. `git status --short`; no commits unless asked.
