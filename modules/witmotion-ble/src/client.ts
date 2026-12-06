import { type EventEmitterType, requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type {
  WitMotionActionApi,
  WitMotionAdapterState,
  WitMotionAuthorization,
  WitMotionConnectOptions,
  WitMotionDataBatch,
  WitMotionDevice,
  WitMotionLink,
  WitMotionLiveData,
  WitMotionNativeModule,
  WitMotionScanOptions,
  WitMotionState,
} from './types';

function createEmptyLiveData(): WitMotionLiveData {
  return {
    accel: null,
    gyro: null,
    angle: null,
    magnetic: null,
    batteryVoltage: null,
    batteryPercent: null,
    updatedAt: null,
  };
}

const DEFAULT_STATE: WitMotionState = {
  status: 'idle',
  bleState: 'unknown',
  isScanning: false,
  isConnected: false,
  connectedDevice: null,
  discoveredDevices: [],
  liveData: createEmptyLiveData(),
  packetCount: 0,
  error: null,
  scanError: null,
  link: null,
};

type WitMotionBleEvents = {
  onStateChanged: (nextState: WitMotionState) => void;
  onDataBatch: (batch: WitMotionDataBatch) => void;
  onLinkChanged: (link: WitMotionLink) => void;
};

type WitMotionBleModule = WitMotionNativeModule & EventEmitterType<WitMotionBleEvents>;

function cloneDevice(device: WitMotionDevice | null): WitMotionDevice | null {
  if (!device) {
    return null;
  }

  return { ...device };
}

function cloneState(state: WitMotionState): WitMotionState {
  return {
    ...state,
    scanError: state.scanError ? { ...state.scanError } : null,
    link: state.link
      ? { ...state.link, end: state.link.end ? { ...state.link.end } : null }
      : null,
    connectedDevice: cloneDevice(state.connectedDevice),
    discoveredDevices: state.discoveredDevices.map((device) => ({ ...device })),
    liveData: {
      ...state.liveData,
      accel: state.liveData.accel ? { ...state.liveData.accel } : null,
      gyro: state.liveData.gyro ? { ...state.liveData.gyro } : null,
      angle: state.liveData.angle ? { ...state.liveData.angle } : null,
      magnetic: state.liveData.magnetic ? { ...state.liveData.magnetic } : null,
    },
  };
}

function sameVector(
  a: { x: number; y: number; z: number } | null,
  b: { x: number; y: number; z: number } | null
) {
  return a?.x === b?.x && a?.y === b?.y && a?.z === b?.z;
}

function sameDevice(a: WitMotionDevice | null, b: WitMotionDevice | null) {
  return (
    a?.id === b?.id &&
    a?.name === b?.name &&
    a?.localName === b?.localName &&
    a?.rssi === b?.rssi &&
    a?.lastSeenAt === b?.lastSeenAt
  );
}

function sameLink(a: WitMotionLink | null, b: WitMotionLink | null) {
  return (
    a?.attemptId === b?.attemptId &&
    a?.phase === b?.phase &&
    a?.end?.reason === b?.end?.reason &&
    a?.end?.code === b?.end?.code
  );
}

function sameLiveData(a: WitMotionState['liveData'], b: WitMotionState['liveData']) {
  return (
    sameVector(a.accel, b.accel) &&
    sameVector(a.gyro, b.gyro) &&
    sameVector(a.angle, b.angle) &&
    sameVector(a.magnetic, b.magnetic) &&
    a.batteryVoltage === b.batteryVoltage &&
    a.batteryPercent === b.batteryPercent &&
    a.updatedAt === b.updatedAt
  );
}

function sameState(a: WitMotionState, b: WitMotionState) {
  if (
    a.status !== b.status ||
    a.bleState !== b.bleState ||
    a.isScanning !== b.isScanning ||
    a.isConnected !== b.isConnected ||
    a.packetCount !== b.packetCount ||
    a.error !== b.error ||
    a.scanError?.code !== b.scanError?.code ||
    !sameLink(a.link, b.link) ||
    !sameDevice(a.connectedDevice, b.connectedDevice) ||
    a.discoveredDevices.length !== b.discoveredDevices.length ||
    !sameLiveData(a.liveData, b.liveData)
  ) {
    return false;
  }

  for (let i = 0; i < a.discoveredDevices.length; i += 1) {
    if (!sameDevice(a.discoveredDevices[i] ?? null, b.discoveredDevices[i] ?? null)) {
      return false;
    }
  }

  return true;
}

class WitMotionClient implements WitMotionActionApi {
  private listeners = new Set<() => void>();
  private batchCallbacks = new Set<(batch: WitMotionDataBatch) => void>();
  private linkCallbacks = new Set<(link: WitMotionLink) => void>();
  private state: WitMotionState = cloneState(DEFAULT_STATE);

  private replaceState(nextState: WitMotionState) {
    const normalized = cloneState(nextState);

    if (sameState(this.state, normalized)) {
      return;
    }

    this.state = normalized;
    this.emit();
  }

  private native: WitMotionBleModule | null | undefined = undefined;

  private wake(): WitMotionBleModule | null {
    if (this.native !== undefined) {
      return this.native;
    }

    const nativeModule =
      Platform.OS === 'web'
        ? null
        : requireOptionalNativeModule<WitMotionBleModule>('WitMotionBle');
    this.native = nativeModule;

    if (nativeModule) {
      nativeModule.addListener('onStateChanged', (nextState: WitMotionState) => {
        this.replaceState({
          ...DEFAULT_STATE,
          ...nextState,
          connectedDevice: nextState.connectedDevice ? { ...nextState.connectedDevice } : null,
          discoveredDevices: nextState.discoveredDevices?.map((device) => ({ ...device })) ?? [],
        });
      });

      nativeModule.addListener('onLinkChanged', (link: WitMotionLink) => {
        for (const cb of this.linkCallbacks) {
          cb(link);
        }
      });

      nativeModule.addListener('onDataBatch', (batch: WitMotionDataBatch) => {
        for (const cb of this.batchCallbacks) {
          cb(batch);
        }

        this.replaceState({
          ...this.state,
          liveData: {
            ...batch.liveData,
            accel: batch.liveData.accel ? { ...batch.liveData.accel } : null,
            gyro: batch.liveData.gyro ? { ...batch.liveData.gyro } : null,
            angle: batch.liveData.angle ? { ...batch.liveData.angle } : null,
            magnetic: batch.liveData.magnetic ? { ...batch.liveData.magnetic } : null,
          },
          packetCount: batch.packetCountTotal,
          error: null,
        });
      });
    }

    void nativeModule?.getState().then((nextState) => {
      this.replaceState({
        ...DEFAULT_STATE,
        ...nextState,
        connectedDevice: nextState.connectedDevice ? { ...nextState.connectedDevice } : null,
        discoveredDevices: nextState.discoveredDevices?.map((device) => ({ ...device })) ?? [],
      });
    });

    return nativeModule;
  }

  isAwake = (): boolean => this.native !== undefined;

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private setState(next: Partial<WitMotionState>) {
    const normalized = cloneState({
      ...this.state,
      ...next,
      connectedDevice: next.connectedDevice
        ? { ...next.connectedDevice }
        : (next.connectedDevice ?? null),
      discoveredDevices:
        next.discoveredDevices?.map((device) => ({ ...device })) ?? this.state.discoveredDevices,
    });

    if (sameState(this.state, normalized)) {
      return;
    }

    this.state = normalized;
    this.emit();
  }

  onBatch = (callback: (batch: WitMotionDataBatch) => void): (() => void) => {
    this.wake();
    this.batchCallbacks.add(callback);
    return () => {
      this.batchCallbacks.delete(callback);
    };
  };

  onLink = (callback: (link: WitMotionLink) => void): (() => void) => {
    this.wake();
    this.linkCallbacks.add(callback);
    return () => {
      this.linkCallbacks.delete(callback);
    };
  };

  watchAdapter = (): WitMotionAdapterState => this.wake()?.watchAdapter?.() ?? 'unsupported';

  readNativeState = async (): Promise<WitMotionState | null> => {
    const nativeModule = this.native;
    if (!nativeModule) {
      return null;
    }

    return { ...DEFAULT_STATE, ...(await nativeModule.getState()) };
  };

  requestEnableBluetooth = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') {
      return false;
    }

    return (await this.wake()?.requestEnableBluetooth?.()) ?? false;
  };

  authorization = (): WitMotionAuthorization | null => {
    if (Platform.OS !== 'ios') {
      return null;
    }

    return this.wake()?.authorization?.() ?? null;
  };

  requestAuthorization = async (): Promise<WitMotionAuthorization | null> => {
    if (Platform.OS !== 'ios') {
      return null;
    }

    return (await this.wake()?.requestAuthorization?.()) ?? null;
  };

  subscribe = (listener: () => void) => {
    this.wake();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.state;

  requestPermissions = async () => {
    const nativeModule = this.wake();
    if (Platform.OS === 'web') {
      return true;
    }

    if (Platform.OS === 'android') {
      const { PermissionsAndroid } = await import('react-native');
      const permissions: string[] = [];
      const androidVersion = Number(Platform.Version);

      if (androidVersion >= 31) {
        permissions.push(
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
        );
      } else {
        permissions.push(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
      }

      const result = (await PermissionsAndroid.requestMultiple(permissions as any)) as Record<
        string,
        string
      >;
      return permissions.every(
        (permission) => result[permission] === PermissionsAndroid.RESULTS.GRANTED
      );
    }

    if (nativeModule) {
      return nativeModule.requestPermissions();
    }

    return false;
  };

  startScan = async (options: WitMotionScanOptions = {}) => {
    const nativeModule = this.wake();
    if (nativeModule) {
      return nativeModule.startScan(options);
    }

    this.setState({ status: 'error', error: 'Wit Motion BLE is not available on web' });
    return false;
  };

  stopScan = () => {
    this.native?.stopScan();
  };

  connect = async (
    deviceOrId: string | WitMotionDevice,
    options: WitMotionConnectOptions = {}
  ) => {
    const nativeModule = this.wake();
    const deviceId = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId.id;
    const connected = nativeModule ? await nativeModule.connect(deviceId, options) : null;

    if (connected) {
      return connected;
    }

    const fallback =
      typeof deviceOrId === 'string' ? { id: deviceOrId, name: deviceOrId } : deviceOrId;
    this.setState({
      status: 'connected',
      isConnected: true,
      connectedDevice: fallback,
    });
    return fallback;
  };

  disconnect = async () => {
    const nativeModule = this.native;
    if (nativeModule) {
      const result = nativeModule.disconnect();
      this.setState({
        status: 'idle',
        isConnected: false,
        connectedDevice: null,
        liveData: createEmptyLiveData(),
        packetCount: 0,
        error: null,
        link: null,
      });
      return result;
    }

    this.setState({
      status: 'idle',
      isConnected: false,
      connectedDevice: null,
      liveData: createEmptyLiveData(),
      packetCount: 0,
    });
    return true;
  };

  reset = async () => {
    const nativeModule = this.wake();
    await nativeModule?.reset();
  };

  setOutputRate = async (value: 1 | 5 | 10 | 50 | 100 | 200) => {
    const nativeModule = this.wake();
    await nativeModule?.setOutputRate(value);
  };

  setBandwidth = async (value: 5 | 10 | 20 | 42 | 98 | 188) => {
    const nativeModule = this.wake();
    await nativeModule?.setBandwidth(value);
  };

  setAngleZero = async () => {
    const nativeModule = this.wake();
    await nativeModule?.setAngleZero();
  };

  startMagCalibration = async () => {
    const nativeModule = this.wake();
    await nativeModule?.startMagCalibration();
  };

  stopMagCalibration = async () => {
    const nativeModule = this.wake();
    await nativeModule?.stopMagCalibration();
  };

  requestMagneticField = async () => {
    const nativeModule = this.wake();
    await nativeModule?.requestMagneticField();
  };

  requestBattery = async () => {
    const nativeModule = this.wake();
    await nativeModule?.requestBattery();
  };

  sendRawCommand = async (bytes: number[], persist = false) => {
    const nativeModule = this.wake();
    await nativeModule?.sendRawCommand(bytes, persist);
  };
}

export const witMotionClient = new WitMotionClient();
export type { WitMotionActionApi, WitMotionHookResult } from './types';
