# witmotion-ble

Musclog's own Expo module for WIT Motion Bluetooth LE motion sensors. The scan, the GATT link, the
packet parsing, the polling and the 250 ms batching are written in Kotlin (`android/`) and Swift
(`ios/`); `react-native-ble-plx` is installed only for its config plugin (permissions and usage
strings).

## Usage

The app does not call this module from screens. `services/devices/sensorLink.ts` owns the
connection (who wants it, reconnecting, timeouts) through the transport in
`services/devices/witMotionTransport.ts`. The developer screens and the live data preview use
`useWitMotion` and `witMotionClient` directly.

## Link events

`connect(deviceId, { attemptId, rearm })` opens one link. Every `onLinkChanged` event and every
`onDataBatch` carries that `attemptId`. A link reports the phases `connecting`, `linkUp`,
`notifying` and `streaming` (the first motion packet), and ends with a reason (`requested`, `lost`,
`failed`, `bluetoothOff`) and a stable error code. With `rearm`, native code opens a pending
connection again after a loss or a failure, and again when Bluetooth comes back. A scan never
changes the link.

The module sleeps until it is used (see AGENTS.md): importing it does nothing.
