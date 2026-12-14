import { SearchX } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { DEVICE_ERROR_COPY } from '@/components/devices/deviceCopy';
import { SetupMessage } from '@/components/devices/SetupMessage';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useTheme } from '@/hooks/useTheme';
import { ANDROID_NEARBY_DEVICES_API } from '@/utils/devices/bluetoothReadiness';
import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';
import type { DiscoveredDevice, RankedDiscovery } from '@/utils/devices/discovery';

function troubleshootingKeys(): string[] {
  const keys = ['devices.setup.tipPower', 'devices.setup.tipNear', 'devices.setup.tipOtherApp'];
  if (Platform.OS === 'android' && Number(Platform.Version) < ANDROID_NEARBY_DEVICES_API) {
    keys.push('devices.setup.tipLocation');
  }

  return keys;
}

export function TroubleshootingTips() {
  const { t } = useTranslation();

  return (
    <View className="gap-2">
      {troubleshootingKeys().map((key) => (
        <View key={key} className="flex-row gap-2">
          <Text className="text-sm text-text-secondary">•</Text>
          <Text className="min-w-0 flex-1 text-sm text-text-secondary">{t(key)}</Text>
        </View>
      ))}
    </View>
  );
}

type SetupResultsProps = {
  ranked: RankedDiscovery;
  alreadyAddedNames: string[];
  ended: boolean;
  error: DeviceErrorCode | null;
  showTips: boolean;
  throttled: boolean;
  onPick: (device: DiscoveredDevice) => void;
  onSearchAgain: () => void;
};

export function SetupResults({
  ranked,
  alreadyAddedNames,
  ended,
  error,
  showTips,
  throttled,
  onPick,
  onSearchAgain,
}: SetupResultsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { available, nearestId } = ranked;
  const nothingFound = ended && available.length === 0;
  const throttledNotice = throttled ? (
    <Text accessibilityLiveRegion="polite" className="text-sm text-text-secondary">
      {t('devices.setup.scanThrottled')}
    </Text>
  ) : null;
  const alreadyAdded =
    alreadyAddedNames.length > 0 ? (
      <Text className="text-sm text-text-secondary">
        {t('devices.setup.alreadyAdded', { names: alreadyAddedNames.join(', ') })}
      </Text>
    ) : null;

  if (nothingFound) {
    return (
      <SetupMessage
        icon={SearchX}
        title={t('devices.setup.noneTitle')}
        body={error ? t(DEVICE_ERROR_COPY[error].bodyKey) : undefined}
      >
        <TroubleshootingTips />
        {alreadyAdded}
        {throttledNotice}
        <Button label={t('devices.setup.searchAgain')} width="full" onPress={onSearchAgain} />
      </SetupMessage>
    );
  }

  return (
    <View className="gap-4">
      {ended ? null : (
        <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3">
          <ThemedActivityIndicator color={theme.colors.accent.primary} />
          <Text className="min-w-0 flex-1 text-lg font-semibold text-text-primary">
            {t('devices.setup.searching')}
          </Text>
        </View>
      )}
      {available.map((device) => (
        <SkinBox
          key={device.id}
          className={`flex-row flex-wrap items-center gap-3 rounded-card border bg-bg-tint p-4 ${
            device.id === nearestId || available.length === 1
              ? 'border-accent-primary'
              : 'border-border-light'
          }`}
        >
          <View className="min-w-0 grow basis-[140px]">
            <Text className="text-base font-semibold text-text-primary">
              {t('devices.sensorName')}
            </Text>
            <Text className="text-sm text-text-secondary">
              {device.id === nearestId && available.length > 1
                ? t('common.joinDot', {
                    first: device.advertisedName,
                    second: t('devices.setup.nearest'),
                  })
                : device.advertisedName}
            </Text>
          </View>
          <Button
            label={t('devices.setup.connect')}
            variant={device.id === nearestId || available.length === 1 ? 'accent' : 'secondary'}
            onPress={() => onPick(device)}
            accessibilityLabel={`${t('devices.setup.connect')} ${device.advertisedName}`}
            testID={`device-setup-connect-${device.advertisedName}`}
          />
        </SkinBox>
      ))}
      {alreadyAdded}
      {showTips && available.length === 0 ? <TroubleshootingTips /> : null}
      {throttledNotice}
      {ended ? (
        <TextButton label={t('devices.setup.searchAgain')} align="center" onPress={onSearchAgain} />
      ) : null}
    </View>
  );
}
