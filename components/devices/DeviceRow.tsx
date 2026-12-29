import { ListRow } from 'platework/src/components/ListRow';
import { useTranslation } from 'react-i18next';

import { DEVICE_STATUS_KEYS, sensorTitle } from '@/components/devices/deviceCopy';
import { DeviceStatusIcon } from '@/components/devices/DeviceStatusLabel';
import { useLastUsedLabel } from '@/components/devices/useLastUsedLabel';
import type BleDevice from '@/database/models/BleDevice';
import { useTheme } from '@/hooks/useTheme';
import type { DeviceStatus } from '@/utils/devices/linkMachine';

type DeviceRowProps = {
  device: BleDevice;
  status: DeviceStatus;
  showAdvertisedName: boolean;
  onPress: () => void;
};

export function DeviceRow({ device, status, showAdvertisedName, onPress }: DeviceRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lastUsed = useLastUsedLabel(device.lastConnectedAt);
  const subtitle = [
    t(DEVICE_STATUS_KEYS[status]),
    showAdvertisedName ? device.name : null,
    lastUsed,
  ]
    .filter((value): value is string => Boolean(value))
    .reduce((first, second) => (first ? t('common.joinDot', { first, second }) : second), '');

  return (
    <ListRow
      variant="grouped"
      leading={<DeviceStatusIcon status={status} size={theme.iconSize.md} />}
      title={sensorTitle(device, t)}
      subtitle={subtitle}
      onPress={onPress}
      testID={`device-row-${device.name}`}
    />
  );
}
