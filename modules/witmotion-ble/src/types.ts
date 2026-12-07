export type WitMotionConnectionStatus = 'idle' | 'scanning' | 'connecting' | 'connected' | 'error';

export type WitMotionAdapterState =
  'unknown' | 'unsupported' | 'unauthorized' | 'resetting' | 'poweredOff' | 'poweredOn';

export type WitMotionAuthorization = 'allowedAlways' | 'denied' | 'restricted' | 'notDetermined';

export type WitMotionLinkPhase = 'connecting' | 'linkUp' | 'notifying' | 'streaming';

export type WitMotionLinkEndReason = 'requested' | 'lost' | 'failed' | 'bluetoothOff';

export type WitMotionErrorCode =
  | 'unsupported'
  | 'bluetoothOff'
  | 'accessDenied'
  | 'scanFailed'
  | 'scanThrottled'
  | 'deviceNotFound'
  | 'connectFailed'
  | 'serviceNotFound'
  | 'notifyFailed'
  | 'linkLost'
  | 'turnedOff';

export interface WitMotionLinkEnd {
  reason: WitMotionLinkEndReason;
  code: WitMotionErrorCode;
  detail?: string | null;
}

export interface WitMotionLink {
  attemptId: string;
  deviceId: string;
  phase: WitMotionLinkPhase | null;
  end: WitMotionLinkEnd | null;
}

export interface WitMotionScanError {
  code: WitMotionErrorCode;
  detail?: string | null;
}

export interface WitMotionDevice {
  id: string;
  name: string;
  localName?: string | null;
  rssi?: number | null;
  lastSeenAt?: number | null;
}

export interface WitMotionVector3 {
  x: number;
  y: number;
  z: number;
}

export interface WitMotionLiveData {
  accel: WitMotionVector3 | null;
  gyro: WitMotionVector3 | null;
  angle: WitMotionVector3 | null;
  magnetic: WitMotionVector3 | null;
  batteryVoltage: number | null;
  batteryPercent: number | null;
  updatedAt: number | null;
}

export interface WitMotionState {
  bleState: WitMotionAdapterState;
  isScanning: boolean;
  discoveredDevices: WitMotionDevice[];
  liveData: WitMotionLiveData;
  packetCount: number;
  scanError: WitMotionScanError | null;
  link: WitMotionLink | null;
}

export interface WitMotionConnectionView {
  status: WitMotionConnectionStatus;
  isConnected: boolean;
  connectedDevice: WitMotionDevice | null;
  error: string | null;
}

export interface WitMotionScanOptions {
  autoConnect?: boolean;
  namePrefix?: string;
  timeoutMs?: number;
}

export interface WitMotionConnectOptions {
  attemptId?: string;
  rearm?: boolean;
}

export interface WitMotionActionApi {
  requestPermissions: () => Promise<boolean>;
  startScan: (options?: WitMotionScanOptions) => Promise<boolean>;
  stopScan: () => void;
  connect: (
    deviceOrId: string | WitMotionDevice,
    options?: WitMotionConnectOptions
  ) => Promise<WitMotionDevice>;
  disconnect: () => Promise<boolean>;
  reset: () => Promise<void>;
  setOutputRate: (value: 1 | 5 | 10 | 50 | 100 | 200) => Promise<void>;
  setBandwidth: (value: 5 | 10 | 20 | 42 | 98 | 188) => Promise<void>;
  setAngleZero: () => Promise<void>;
  startMagCalibration: () => Promise<void>;
  stopMagCalibration: () => Promise<void>;
  requestMagneticField: () => Promise<void>;
  requestBattery: () => Promise<void>;
  sendRawCommand: (bytes: number[], persist?: boolean) => Promise<void>;
}

export interface WitMotionHookResult
  extends WitMotionState, WitMotionConnectionView, WitMotionActionApi {}

export interface WitMotionDataBatch {
  attemptId?: string | null;
  packets: WitMotionPacket[];
  liveData: WitMotionLiveData;
  packetCountDelta: number;
  packetCountTotal: number;
  receivedAt: number;
}

export interface WitMotionNativeModule {
  requestPermissions: () => Promise<boolean>;
  startScan: (options?: WitMotionScanOptions) => Promise<boolean>;
  stopScan: () => void;
  connect: (deviceId: string, options: WitMotionConnectOptions) => Promise<WitMotionDevice>;
  watchAdapter: () => WitMotionAdapterState;
  requestEnableBluetooth?: () => Promise<boolean>;
  authorization?: () => WitMotionAuthorization;
  requestAuthorization?: () => Promise<WitMotionAuthorization>;
  disconnect: () => Promise<boolean>;
  reset: () => Promise<void>;
  setOutputRate: (value: 1 | 5 | 10 | 50 | 100 | 200) => Promise<void>;
  setBandwidth: (value: 5 | 10 | 20 | 42 | 98 | 188) => Promise<void>;
  setAngleZero: () => Promise<void>;
  startMagCalibration: () => Promise<void>;
  stopMagCalibration: () => Promise<void>;
  requestMagneticField: () => Promise<void>;
  requestBattery: () => Promise<void>;
  sendRawCommand: (bytes: number[], persist?: boolean) => Promise<void>;
  getState: () => Promise<WitMotionState>;
}

export type WitMotionPacket =
  | {
      kind: 'motion';
      timestamp: number;
      accel: WitMotionVector3;
      gyro: WitMotionVector3;
      angle: WitMotionVector3;
    }
  | {
      kind: 'magnetic';
      timestamp: number;
      magnetic: WitMotionVector3;
    }
  | {
      kind: 'battery';
      timestamp: number;
      voltage: number;
      percent: number;
    };
