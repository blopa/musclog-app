import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { BluetoothNotice } from '@/components/devices/BluetoothNotice';
import { sensorTitle } from '@/components/devices/deviceCopy';
import { DeviceStatusLabel } from '@/components/devices/DeviceStatusLabel';
import type BleDevice from '@/database/models/BleDevice';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSensorLink } from '@/hooks/useSensorLink';
import { connectSensor } from '@/services/devices/sensorActions';
import { sensorLink } from '@/services/devices/sensorLink';
import { linkForDevice } from '@/utils/devices/linkMachine';
import { handleError } from '@/utils/handleError';

type SessionSensorPanelProps = {
  device: BleDevice;
  onClose: () => void;
  onManage: () => void;
};

export function SessionSensorPanel({ device, onClose, onManage }: SessionSensorPanelProps) {
  const { t } = useTranslation();
  const { formatNumber } = useFormatAppNumber();
  const link = useSensorLink();
  const { status, isConnectedOrTrying, blockedBy, batteryPercent, receiving } = linkForDevice(
    link,
    device.deviceId
  );

  const connect = () => {
    connectSensor('workout', device.deviceId).catch((error) =>
      handleError(error, 'devices.connect')
    );
  };

  return (
    <BottomPopUp visible onClose={onClose} title={sensorTitle(device, t)}>
      <View className="gap-4">
        {blockedBy ? <BluetoothNotice blockedBy={blockedBy} /> : null}
        <DeviceStatusLabel status={status} receiving={receiving} />
        {batteryPercent !== null ? (
          <Text className="text-sm text-text-secondary">
            {t('devices.battery', {
              percent: formatNumber(batteryPercent / 100, {
                style: 'percent',
                maximumFractionDigits: 0,
              }),
            })}
          </Text>
        ) : null}
        <Button
          label={
            isConnectedOrTrying ? t('devices.session.disconnect') : t('devices.session.connect')
          }
          variant={isConnectedOrTrying ? 'secondary' : 'accent'}
          width="full"
          onPress={isConnectedOrTrying ? sensorLink.disconnect : connect}
          testID="session-sensor-toggle"
        />
        <Button
          label={t('devices.session.manage')}
          variant="outline"
          width="full"
          onPress={onManage}
          testID="session-sensor-manage"
        />
      </View>
    </BottomPopUp>
  );
}
