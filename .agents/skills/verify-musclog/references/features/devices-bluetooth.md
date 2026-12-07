---
id: devices-bluetooth
title: Devices and Bluetooth
summary: Pair a WitMotion motion sensor that records how a set moves, and read smart scale weigh-ins over Bluetooth LE.
area: integrations
platforms: [android, ios]
status: experimental
keywords: [bluetooth, sensor, witmotion, motion sensor, smart scale, ble, devices]
gates: [areSensorsSupportedHere, bluetooth permission]
routes:
  - /app/devices
  - /app/devices/add
sources:
  - components/modals/BleDevicePreviewModal.tsx
  - components/modals/BleWorkoutDataModal.tsx
  - app/app/devices/
  - components/devices/
  - services/devices/
  - modules/witmotion-ble/
  - hooks/useSessionBleTracking.ts
  - utils/bleWorkoutDataStorage.ts
  - services/scales/
  - utils/scales/
  - database/services/ScaleReadingService.ts
  - database/services/weighInTwins.ts
  - app/app/test/scale-capture.tsx
tests:
  - services/devices/__tests__/
  - utils/scales/__tests__/
  - services/scales/__tests__/
testIds:
  - device-setup-continue
  - device-setup-allow
  - device-setup-confirm
  - device-setup-done
  - device-connect
  - device-forget
  - session-sensor-bar
  - session-sensor-toggle
  - session-sensor-manage
settings:
  - sensor_auto_connect
  - ble_generate_chart_payload
tables: [user_metrics, ble_devices, scale_readings]
related: [workout-session, body-metrics, settings, health-integrations]
runtime: []
---

# Devices and Bluetooth

## Overview

Musclog talks to Bluetooth hardware on the phone and never sends that data off the device. Two kinds exist. A WitMotion motion sensor is clipped to the lifter or the bar and records movement during a set, so a rep count and a movement trace can sit next to the logged set. A smart scale sends a weigh-in over Bluetooth LE, and Musclog keeps it as a body weight entry. The sensor part is in the app; the scale part currently has no production screen (see Availability).

## Availability

- Platforms: Android and iOS. The Settings row is shown only when `areSensorsSupportedHere()` is true (`app/app/(tabs)/settings.tsx`), which is false on web and on a phone without Bluetooth LE.
- Web: there is no Bluetooth. The sensor transport can be simulated on web only in `__DEV__` or a screenshot build, when localStorage `musclog_sensor_simulation` holds one of the scenarios `normal`, `none`, `twoSensors`, `dropAfter`, `connectFails`, `bluetoothOff`, `accessDenied` (`services/devices/transport.ts`, `services/devices/simulatedTransport.ts`). Production web never runs a sensor.
- Permissions: Android asks for Nearby devices (and Location on older Android versions); iOS asks for Bluetooth. Both are requested from the Devices screens when a sensor is added, never at launch (`services/devices/bluetoothAccess.ts`).
- Smart scales: `services/scales/` and `utils/scales/` hold the radio, the reading policy and the weigh-in matching. The only importer of the live scale listener in `app/` is the developer route `app/app/test/scale-capture.tsx`, so no user-facing scale pairing screen was found. Treat scale pairing as not user-visible in this build.
- Experimental: the sensor is shipped to native users; the scale is not reachable from a normal screen.

## Sub-features

- `sensor-pair`: add a WitMotion sensor from Devices → Add device (setup flow with a tilt check).
- `sensor-manage`: rename, set up again, or forget a saved sensor on its detail screen. Saved sensors are the `ble_devices` rows (name, nickname, last connected time).
- `sensor-auto-connect`: connect automatically when a workout starts (setting `sensor_auto_connect`, shown as "Connect automatically").
- `sensor-record-set`: during a live set, the session bar's Record control captures that set's movement; the recording is attached to that set only.
- `sensor-session-bar`: the bar and panel inside a live workout show sensor status (Ready, Receiving data, Reconnecting, and so on).
- `scale-weigh-in`: smart scale readings are kept only through the reading policy and matched against existing weigh-ins so a repeat is not counted twice (developer route only). Each kept reading is a `scale_readings` row (measured time, timezone, status) that links to its weigh-in in `user_metrics`.

## User navigation

- Settings (tab) → the row whose title is "Devices" (the subtitle reads "Add a motion sensor" until one is saved, then "Motion sensor added"). It opens `/app/devices`.
- `/app/devices` (screen title "Devices"): the list "Your devices" with each sensor's status and battery. The empty state is "No devices yet" with "Add device".
- "Add device" opens `/app/devices/add` ("Add a motion sensor"): "Get your sensor ready", then "Looking for sensors…", then "Connect" next to each found sensor, a tilt check ("Tilt the sensor", "That's my sensor" or "Not this one"), and "Sensor added" with "Done".
- Tapping a saved sensor opens its detail screen (`/app/devices/<id>`), where "Forget sensor" asks "Forget {{name}}?" with the confirm button "Forget".
- In a live workout, the session sensor bar (`session-sensor-bar`) shows the sensor state; its toggle and "manage" entry open the sensor panel.
- Leave any Devices screen with the back control; on web the Settings row is absent.

- Generate chart data (`ble_generate_chart_payload`, on the Devices screen) includes signal and rep annotations for the chart after each set. `BleDevicePreviewModal` shows a sensor's live angle, acceleration and gyro values. `BleWorkoutDataModal` is opened from Data management and shows recorded workout sensor data.

## User journeys

1. Add a sensor (native). Settings → Devices → Add device. Continue past the prepare step; allow Nearby devices if asked. The list shows the nearest sensor; tap Connect. Tilt it: the dot follows the sensor. Tap "That's my sensor". The screen reads "Sensor added". Expected: the Devices list shows it with a status.
2. Wrong sensor. In the tilt check tap "Not this one": the sensor is not saved and the search continues.
3. Not found. If no sensor appears, the screen shows "No sensor found" with the tips and "Search again". Searching again after a very quick repeat shows "Wait a few seconds before searching again."
4. Bluetooth off. With Bluetooth off the screen shows "Bluetooth is off" with "Turn on" (Android) or a hint to use Control Center or Settings (iOS).
5. Record a set. Start a workout, log a set. Tap "Record" on the session sensor bar (accessibility label "Record this set with the motion sensor"). Complete the set. Expected: the set keeps the recording; stopping uses "Stop recording this set".
6. Auto connect. With "Connect automatically" on, starting a workout with the sensor nearby connects it without a tap.
7. Forget. Devices → sensor → Forget sensor → Forget. The sensor disappears from the list. Sets already recorded stay.
8. Cancel or error. "Couldn't connect" with "Make sure the sensor is on and close by, then try again." Saving a sensor can fail with "The sensor couldn't be saved. Try again."
9. Busy workout. Adding a sensor while a workout runs shows "Finish or pause your workout to set up a sensor."

## Programmatic interaction

- Routes: `/app/devices`, `/app/devices/add`, `/app/devices/<id>`. Reach them by tapping the Settings row.
- Test ids present in source: `device-setup-continue`, `device-setup-allow`, `device-setup-confirm`, `device-setup-done`, `device-connect`, `device-forget`, `session-sensor-bar`, `session-sensor-toggle`, `session-sensor-manage`.
- Accessible names come from `lang/locales/en-us/devices.json`, for example "Add device", "Forget sensor", "Record".
- Simulated sensor on web (dev or screenshot build only): set localStorage `musclog_sensor_simulation` to one scenario, then `page.goto` (the choice is cached per page load). The existing driver is `tests/screenshot-devices.spec.ts`.
- Real hardware is required for: a WitMotion sensor (pairing, streaming, recording), a smart scale (any weigh-in), Android Nearby devices and location permission prompts, and iOS Bluetooth prompts.

## Verification

- Without hardware: unit tests for the session link, the simulated transport and the scale policy run in Jest (see Verification status). The web simulation drives every sensor state for screenshots.
- With hardware (not run here): a sensor appears in the setup list, the tilt dot moves, a recorded set stores a recording linked to that set only, and Forget removes the saved sensor while keeping old sets.
- Persistence: saved sensors survive restart; a forgotten sensor does not reconnect after restart.
- Scale: a weigh-in that matches an existing one (same day and reading within the matching rule) does not create a second `user_metrics` row. Rows from a scale carry `scale_reading_id`.
- Platform difference: web shows no Devices row and cannot connect; a missing Bluetooth LE radio hides the row.

## Implementation references

- Screens: `app/app/devices/index.tsx`, `app/app/devices/add.tsx`, `app/app/devices/[id].tsx`, `components/devices/` (setup, rows, session bar and panel).
- Transport and link: `services/devices/transport.ts` (scenario selection, `areSensorsSupportedHere`), `services/devices/sensorLink.ts` (connection policy, owners `workout`, `detail`, `setup`), `services/devices/witMotionTransport.ts`, `services/devices/simulatedTransport.ts`, `services/devices/workoutSensorSession.ts`, `hooks/useSessionBleTracking.ts`.
- Native module: `modules/witmotion-ble/` (lazy: it is created on the first subscription or action).
- Recordings: `utils/bleWorkoutDataStorage.ts` (directory `ble-workout-tracking`).
- Scales: `services/scales/blePlxScaleRadio.ts`, `services/scales/scaleListener.ts`, `utils/scales/readingPolicy.ts`, `utils/scales/weighInMatch.ts`, `database/services/ScaleReadingService.ts`, `database/services/weighInTwins.ts`. The protocol code under `vendor/ble-scale-sync/` is generated and never hand-edited.

## Gotchas

- Intended: the sensor module sleeps until a sensor screen or the workout uses it; launch never connects.
- Intended: a scale reading is never saved with a body fat figure derived from BMI.
- Intended: Bluetooth permission is requested from the Devices screens when a sensor is added, never at launch.
- Observed: `app/app/test/scale-capture.tsx` is the only route that imports the scale listener; I did not confirm a production pairing path for scales in this build.
- Observed: the Settings row subtitle is "Motion sensor added" once any sensor is saved, even if it is later out of range.
- Bug: none found in source during this pass.

## Verification status

- Source: inspected the Devices screens, `services/devices/`, the WitMotion module entry, the scale services and the Settings row gate.
- Tests: `services/devices/__tests__/` (sensor link, transport, radio arbiter), `utils/scales/__tests__/` (reading policy, weigh-in matching, broadcast), `services/scales/__tests__/` (listener, radio, simulated scale). No test drives the Devices screens end to end. `tests/screenshot-devices.spec.ts` captures the screens on web with the simulated transport.
- Runtime: not exercised.
