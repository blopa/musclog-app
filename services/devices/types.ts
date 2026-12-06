import type {
  WitMotionAdapterState,
  WitMotionDataBatch,
  WitMotionLink,
  WitMotionLinkPhase,
} from '@/modules/witmotion-ble/src/types';
import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';
import type { DiscoveredDevice } from '@/utils/devices/discovery';

export type DiscoveryOptions = {
  timeoutMs: number;
  onUpdate: (devices: DiscoveredDevice[]) => void;
  onError: (code: DeviceErrorCode) => void;
};

export interface SensorTransport {
  readAccess(): Promise<BluetoothAccess>;
  requestAccess(): Promise<BluetoothAccess>;
  requestEnableAdapter?: () => Promise<boolean>;
  readAdapter(): WitMotionAdapterState;
  subscribeAdapter(callback: (state: WitMotionAdapterState) => void): () => void;
  startDiscovery(options: DiscoveryOptions): () => void;
  connect(deviceId: string, options: { attemptId: string; rearm: boolean }): void;
  disconnect(): void;
  subscribeLink(callback: (link: WitMotionLink) => void): () => void;
  subscribeData(callback: (batch: WitMotionDataBatch) => void): () => void;
  snapshot(): Promise<{ attemptId: string | null; phase: WitMotionLinkPhase | null }>;
}
