import type { BluetoothReadiness } from './bluetoothReadiness';
import { DEVICE_ERROR_CATEGORY, type DeviceErrorCode } from './deviceErrors';
import type { DeviceStatus } from './linkMachine';

export type SetupDevice = { id: string; advertisedName: string };

export type SetupView =
  | { step: 'prepare' }
  | { step: 'access'; blocked: boolean }
  | { step: 'bluetoothOff' }
  | { step: 'unsupported' }
  | { step: 'searching'; ended: boolean; error: DeviceErrorCode | null }
  | { step: 'connecting'; device: SetupDevice }
  | { step: 'tilt'; device: SetupDevice }
  | { step: 'failed'; device: SetupDevice; code: DeviceErrorCode }
  | { step: 'done'; device: SetupDevice };

export type SetupState = { view: SetupView; round: number; failures: number };

export type SetupEvent =
  | { type: 'readiness'; readiness: BluetoothReadiness; fromAction: boolean }
  | { type: 'searchAgain' }
  | { type: 'searchEnded' }
  | { type: 'scanError'; code: DeviceErrorCode }
  | { type: 'pick'; device: SetupDevice }
  | { type: 'link'; status: DeviceStatus; failure: DeviceErrorCode | null }
  | { type: 'retry' }
  | { type: 'reject' }
  | { type: 'confirm' };

export const INITIAL_SETUP_STATE: SetupState = { view: { step: 'prepare' }, round: 0, failures: 0 };

const FAILURES_BEFORE_OTHER_APP_HINT = 2;

export function showOtherAppHint(state: SetupState): boolean {
  return state.failures >= FAILURES_BEFORE_OTHER_APP_HINT;
}

function search(state: SetupState): SetupState {
  return {
    ...state,
    round: state.round + 1,
    view: { step: 'searching', ended: false, error: null },
  };
}

function readinessView(readiness: Exclude<BluetoothReadiness, 'ready'>): SetupView {
  switch (readiness) {
    case 'needsAccess':
      return { step: 'access', blocked: false };
    case 'accessBlocked':
      return { step: 'access', blocked: true };
    case 'bluetoothOff':
      return { step: 'bluetoothOff' };
    case 'unsupported':
      return { step: 'unsupported' };
  }
}

function onReadiness(
  state: SetupState,
  readiness: BluetoothReadiness,
  fromAction: boolean
): SetupState {
  const { step } = state.view;
  const waitingForBluetooth = step === 'access' || step === 'bluetoothOff';
  if (!fromAction && !waitingForBluetooth && step !== 'searching') {
    return state;
  }

  if (readiness === 'ready') {
    return step === 'searching' ? state : search(state);
  }

  return { ...state, view: readinessView(readiness) };
}

function onLink(
  state: SetupState,
  status: DeviceStatus,
  failure: DeviceErrorCode | null
): SetupState {
  const { view } = state;
  if (view.step !== 'connecting' && view.step !== 'tilt') {
    return state;
  }

  switch (status) {
    case 'ready':
      return view.step === 'tilt'
        ? state
        : { ...state, view: { step: 'tilt', device: view.device } };
    case 'couldNotConnect':
    case 'notFound':
    case 'unsupported': {
      const code = failure ?? 'connectFailed';
      return {
        ...state,
        failures: DEVICE_ERROR_CATEGORY[code] === 'retry' ? state.failures + 1 : state.failures,
        view: { step: 'failed', device: view.device, code },
      };
    }

    case 'bluetoothOff':
      return { ...state, view: { step: 'bluetoothOff' } };
    case 'needsAccess':
      return { ...state, view: { step: 'access', blocked: false } };
    case 'connecting':
    case 'notConnected':
    case 'off':
    case 'preparing':
    case 'reconnecting':
      return state;
  }
}

export function setupReducer(state: SetupState, event: SetupEvent): SetupState {
  const { view } = state;

  switch (event.type) {
    case 'readiness':
      return onReadiness(state, event.readiness, event.fromAction);
    case 'searchAgain':
      return view.step === 'searching' && !view.ended ? state : search(state);
    case 'searchEnded':
      return view.step === 'searching' && !view.ended
        ? { ...state, view: { ...view, ended: true } }
        : state;
    case 'scanError':
      if (view.step !== 'searching') {
        return state;
      }

      if (event.code === 'bluetoothOff') {
        return { ...state, view: { step: 'bluetoothOff' } };
      }

      if (event.code === 'accessDenied') {
        return { ...state, view: { step: 'access', blocked: false } };
      }

      return { ...state, view: { step: 'searching', ended: true, error: event.code } };
    case 'pick':
      return view.step === 'searching'
        ? { ...state, view: { step: 'connecting', device: event.device } }
        : state;
    case 'link':
      return onLink(state, event.status, event.failure);
    case 'retry':
      return view.step === 'failed'
        ? { ...state, view: { step: 'connecting', device: view.device } }
        : state;
    case 'reject':
      return view.step === 'tilt' || view.step === 'failed' ? search(state) : state;
    case 'confirm':
      return view.step === 'tilt'
        ? { ...state, view: { step: 'done', device: view.device } }
        : state;
  }
}
