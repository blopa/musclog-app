import type { TFunction } from 'i18next';

import type { AccessCopyVariant } from '@/utils/devices/bluetoothReadiness';
import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';
import type { DeviceStatus } from '@/utils/devices/linkMachine';

export type DeviceStatusKind = DeviceStatus | 'recording';

export const DEVICE_STATUS_KEYS: Record<DeviceStatusKind, string> = {
  notConnected: 'devices.status.notConnected',
  connecting: 'devices.status.connecting',
  preparing: 'devices.status.preparing',
  ready: 'devices.status.ready',
  reconnecting: 'devices.status.reconnecting',
  notFound: 'devices.status.notFound',
  couldNotConnect: 'devices.status.couldNotConnect',
  unsupported: 'devices.status.unsupported',
  off: 'devices.status.off',
  bluetoothOff: 'devices.status.bluetoothOff',
  needsAccess: 'devices.status.needsAccess',
  recording: 'devices.status.recording',
};

type Message = { titleKey: string; bodyKey: string };

export const ACCESS_COPY: Record<AccessCopyVariant, Message> = {
  nearbyDevices: {
    titleKey: 'devices.access.nearbyDevicesTitle',
    bodyKey: 'devices.access.nearbyDevicesBody',
  },
  location: { titleKey: 'devices.access.locationTitle', bodyKey: 'devices.access.locationBody' },
  iosBluetooth: { titleKey: 'devices.access.iosTitle', bodyKey: 'devices.access.iosBody' },
};

export const ACCESS_BLOCKED_COPY: Message = {
  titleKey: 'devices.access.blockedTitle',
  bodyKey: 'devices.access.blockedBody',
};

const COULD_NOT_CONNECT: Message = {
  titleKey: 'devices.setup.failedTitle',
  bodyKey: 'devices.setup.failedBody',
};

const NOT_SUPPORTED: Message = {
  titleKey: 'devices.setup.unsupportedTitle',
  bodyKey: 'devices.setup.unsupportedBody',
};

export const DEVICE_ERROR_COPY: Record<DeviceErrorCode, Message> = {
  accessBlocked: ACCESS_BLOCKED_COPY,
  accessDenied: ACCESS_BLOCKED_COPY,
  bluetoothOff: {
    titleKey: 'devices.bluetoothOff.title',
    bodyKey: 'devices.bluetoothOff.bodySetup',
  },
  connectFailed: COULD_NOT_CONNECT,
  connectTimeout: COULD_NOT_CONNECT,
  deviceNotFound: COULD_NOT_CONNECT,
  linkLost: COULD_NOT_CONNECT,
  notifyFailed: COULD_NOT_CONNECT,
  scanFailed: { titleKey: 'devices.setup.noneTitle', bodyKey: 'devices.setup.scanFailed' },
  scanThrottled: { titleKey: 'devices.setup.noneTitle', bodyKey: 'devices.setup.scanThrottled' },
  serviceNotFound: NOT_SUPPORTED,
  turnedOff: COULD_NOT_CONNECT,
  unsupported: { titleKey: 'devices.status.unsupported', bodyKey: 'devices.unsupported' },
};

export function sensorTitle(device: { nickname?: string | null }, t: TFunction): string {
  return device.nickname || t('devices.sensorName');
}
