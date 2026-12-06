import { useRouter } from 'expo-router';
import { Activity, Ban, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { BluetoothNotice } from '@/components/devices/BluetoothNotice';
import { DeviceRow } from '@/components/devices/DeviceRow';
import { SetupMessage } from '@/components/devices/SetupMessage';
import { MasterLayout } from '@/components/MasterLayout';
import { Button } from '@/components/theme/Button';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ListGroup } from '@/components/theme/ListGroup';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { DEVICE_ADD_ROUTE, deviceDetailRoute } from '@/constants/devicesRoute';
import { useBluetoothSupport } from '@/hooks/useBluetoothSupport';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSavedDevices } from '@/hooks/useSavedDevices';
import { useSensorLink } from '@/hooks/useSensorLink';
import { useTheme } from '@/hooks/useTheme';
import { deviceStatus } from '@/utils/devices/linkMachine';

export default function DevicesScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const supported = useBluetoothSupport();
  const { devices, isLoading } = useSavedDevices();
  const link = useSensorLink();
  const { bleGenerateChartPayload, sensorAutoConnect, handleChange } = useDebouncedSettings();

  const addDevice = () => router.push(DEVICE_ADD_ROUTE);
  const blockedBy =
    link.phase === 'blocked' &&
    devices.some((device) => device.deviceId === link.deviceId) &&
    link.blockedBy !== 'unsupported'
      ? link.blockedBy
      : null;

  const renderContent = () => {
    if (supported === null || isLoading) {
      return <ActivityIndicator color={theme.colors.accent.primary} />;
    }

    if (!supported) {
      return <SetupMessage icon={Ban} title={t('devices.unsupported')} />;
    }

    if (devices.length === 0) {
      return (
        <EmptyStateCard
          bare
          icon={Activity}
          title={t('devices.empty.title')}
          description={t('devices.empty.body')}
          buttonLabel={t('devices.add')}
          onButtonPress={addDevice}
        />
      );
    }

    return (
      <View className="gap-6">
        {blockedBy ? <BluetoothNotice blockedBy={blockedBy} /> : null}
        <ListGroup title={t('devices.yourDevices')}>
          {devices.map((device) => (
            <DeviceRow
              key={device.id}
              device={device}
              status={deviceStatus(link, device.deviceId)}
              showAdvertisedName={devices.length > 1}
              onPress={() => router.push(deviceDetailRoute(device.id))}
            />
          ))}
        </ListGroup>
        <Button
          label={t('devices.add')}
          icon={Plus}
          variant="secondary"
          width="full"
          onPress={addDevice}
        />
        <View>
          <SectionLabel className="mb-2 px-1">{t('devices.inWorkouts.title')}</SectionLabel>
          <View className="overflow-hidden rounded-card border border-border-light bg-bg-tint">
            <ToggleInput
              items={[
                {
                  key: 'sensor-auto-connect',
                  label: t('devices.inWorkouts.autoConnect'),
                  subtitle: t('devices.inWorkouts.autoConnectHint'),
                  value: sensorAutoConnect,
                  onValueChange: (value) => handleChange('sensorAutoConnect', value),
                },
                {
                  key: 'sensor-chart-data',
                  label: t('devices.inWorkouts.chartData'),
                  subtitle: t('devices.inWorkouts.chartDataHint'),
                  value: bleGenerateChartPayload,
                  onValueChange: (value) => handleChange('bleGenerateChartPayload', value),
                },
              ]}
            />
          </View>
        </View>
      </View>
    );
  };

  return (
    <MasterLayout showNavigationMenu={false}>
      <ScreenHeader title={t('devices.title')} />
      <ScrollView>
        <View className="p-4 pb-10">{renderContent()}</View>
      </ScrollView>
    </MasterLayout>
  );
}
