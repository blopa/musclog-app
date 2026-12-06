import type { WitMotionAdapterState } from '@/modules/witmotion-ble/src/types';
import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';

export type ScaleAdapterState = WitMotionAdapterState;

export interface ScaleAdvertisement {
  address: string;
  name: string | null;
  localName: string | null;
  rssi: number | null;
  serviceUuids: string[];
  manufacturerData: { companyId: number; data: Uint8Array } | null;
  serviceData: { uuid: string; data: Uint8Array }[];
  rawScanRecord: Uint8Array | null;
  seenAt: number;
}

export interface GattSession {
  characteristics: string[];
  read(characteristic: string): Promise<Uint8Array>;
  write(characteristic: string, bytes: Uint8Array, withResponse: boolean): Promise<void>;
  subscribe(
    characteristic: string,
    onData: (bytes: Uint8Array) => void,
    onError?: (code: DeviceErrorCode) => void
  ): Promise<() => void>;
  onLost(callback: () => void): () => void;
  close(): Promise<void>;
}

export interface ScaleScanOptions {
  serviceUuids: string[] | null;
  onAdvertisement: (advertisement: ScaleAdvertisement) => void;
  onError: (code: DeviceErrorCode) => void;
}

export interface ScaleConnectOptions {
  timeoutMs: number;
  signal: AbortSignal;
}

export interface ScaleRadio {
  readAccess(): Promise<BluetoothAccess>;
  requestAccess(): Promise<BluetoothAccess>;
  readAdapter(): Promise<ScaleAdapterState>;
  subscribeAdapter(callback: (state: ScaleAdapterState) => void): () => void;
  scan(options: ScaleScanOptions): () => void;
  connect(address: string, options: ScaleConnectOptions): Promise<GattSession>;
}
