import { BluetoothOff, Lock } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { useStatusAnnouncement } from '@/hooks/useStatusAnnouncement';
import { useTheme } from '@/hooks/useTheme';
import { canTurnOnBluetooth, turnOnBluetooth } from '@/services/devices/sensorActions';
import { handleError } from '@/utils/handleError';

type BluetoothNoticeProps = {
  blockedBy: 'poweredOff' | 'access';
};

export function BluetoothNotice({ blockedBy }: BluetoothNoticeProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const infoInk = useSkinInk('info');
  const isOff = blockedBy === 'poweredOff';
  const canTurnOn = canTurnOnBluetooth();
  const title = isOff ? t('devices.bluetoothOff.title') : t('devices.access.blockedTitle');
  let body = t('devices.access.blockedBody');
  if (isOff) {
    body = canTurnOn
      ? t('devices.bluetoothOff.body')
      : `${t('devices.bluetoothOff.body')} ${t('devices.bluetoothOff.iosHint')}`;
  }

  useStatusAnnouncement(title);
  const Icon = isOff ? BluetoothOff : Lock;
  const run = () => {
    const task = isOff ? turnOnBluetooth() : Linking.openSettings();
    task.catch((error) => handleError(error, 'devices.fixBluetooth'));
  };

  return (
    <SkinBox tone="info" className="gap-3 rounded-card border border-border-light bg-bg-tint p-4">
      <View className="flex-row gap-3">
        <Icon size={theme.iconSize.md} color={infoInk ?? theme.colors.status.warning} />
        <View accessibilityLiveRegion="polite" className="min-w-0 flex-1 gap-1">
          <Text className="text-base font-semibold text-text-primary">{title}</Text>
          <Text className="text-sm text-text-secondary">{body}</Text>
        </View>
      </View>
      {!isOff || canTurnOn ? (
        <Button
          label={isOff ? t('devices.bluetoothOff.turnOn') : t('devices.access.openSettings')}
          variant="secondary"
          width="full"
          onPress={run}
        />
      ) : null}
    </SkinBox>
  );
}
