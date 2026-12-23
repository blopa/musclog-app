import { action } from 'storybook/actions';

import type { WitMotionState } from '@/modules/witmotion-ble/src/types';

const state: WitMotionState = {
  bleState: 'unsupported',
  isScanning: false,
  discoveredDevices: [],
  liveData: {
    accel: null,
    gyro: null,
    angle: null,
    magnetic: null,
    batteryVoltage: null,
    batteryPercent: null,
    updatedAt: null,
  },
  packetCount: 0,
  scanError: null,
  link: null,
};
const unsupported = async () => {
  action('Bluetooth unavailable in catalogue')();
  return false;
};

const noop = async () => {};

const subscribe = () => () => {};

export const witMotionClient = {
  isAwake: () => false,
  onBatch: subscribe,
  onLink: subscribe,
  watchAdapter: () => 'unsupported' as const,
  readNativeState: async () => state,
  requestEnableBluetooth: unsupported,
  authorization: () => 'denied' as const,
  requestAuthorization: async () => 'denied' as const,
  subscribe,
  getSnapshot: () => state,
  requestPermissions: unsupported,
  startScan: unsupported,
  stopScan: () => {},
  connect: async () => {
    throw new Error('Bluetooth unavailable in catalogue');
  },
  disconnect: unsupported,
  reset: noop,
  setOutputRate: noop,
  setBandwidth: noop,
  setAngleZero: noop,
  startMagCalibration: noop,
  stopMagCalibration: noop,
  requestMagneticField: noop,
  requestBattery: noop,
  sendRawCommand: noop,
};
