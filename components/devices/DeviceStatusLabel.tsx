import {
  Ban,
  BluetoothOff,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDot,
  Lock,
  type LucideIcon,
  Power,
  RefreshCw,
  SearchX,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { DEVICE_STATUS_KEYS, type DeviceStatusKind } from '@/components/devices/deviceCopy';
import { useStatusAnnouncement } from '@/hooks/useStatusAnnouncement';
import { useTheme } from '@/hooks/useTheme';

const STATUS_ICONS: Record<DeviceStatusKind, LucideIcon> = {
  notConnected: Circle,
  connecting: CircleDashed,
  preparing: CircleDashed,
  ready: CircleCheck,
  reconnecting: RefreshCw,
  notFound: SearchX,
  couldNotConnect: CircleAlert,
  unsupported: Ban,
  off: Power,
  bluetoothOff: BluetoothOff,
  needsAccess: Lock,
  recording: CircleDot,
};

const WARNINGS: ReadonlySet<DeviceStatusKind> = new Set([
  'couldNotConnect',
  'unsupported',
  'bluetoothOff',
  'needsAccess',
]);

export const ANNOUNCED_STATUSES: ReadonlySet<DeviceStatusKind> = new Set([
  'ready',
  'reconnecting',
  'notFound',
  'bluetoothOff',
]);

export function useDeviceStatusColor(status: DeviceStatusKind): string {
  const theme = useTheme();
  if (status === 'ready') {
    return theme.colors.status.success;
  }

  if (status === 'recording') {
    return theme.colors.status.error;
  }

  return WARNINGS.has(status) ? theme.colors.status.warning : theme.colors.text.secondary;
}

export function DeviceStatusIcon({ status, size }: { status: DeviceStatusKind; size?: number }) {
  const theme = useTheme();
  const color = useDeviceStatusColor(status);
  const Icon = STATUS_ICONS[status];

  return <Icon size={size ?? theme.iconSize.sm} color={color} />;
}

type DeviceStatusLabelProps = {
  status: DeviceStatusKind;
  receiving?: boolean;
};

export function DeviceStatusLabel({ status, receiving = false }: DeviceStatusLabelProps) {
  const { t } = useTranslation();
  const announced = ANNOUNCED_STATUSES.has(status);
  useStatusAnnouncement(announced ? t(DEVICE_STATUS_KEYS[status]) : null);

  const text =
    status === 'ready' && receiving
      ? t('common.joinDot', {
          first: t(DEVICE_STATUS_KEYS.ready),
          second: t('devices.status.receiving'),
        })
      : t(DEVICE_STATUS_KEYS[status]);

  return (
    <View className="flex-row items-center gap-2">
      <DeviceStatusIcon status={status} />
      <Text
        accessibilityLiveRegion={announced ? 'polite' : 'none'}
        className="min-w-0 flex-1 text-base font-semibold text-text-primary"
      >
        {text}
      </Text>
    </View>
  );
}
