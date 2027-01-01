import { Heart } from 'lucide-react-native';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { HealthSyncPanel } from '@/components/settings/HealthSyncPanel';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';

import { FullScreenModal } from './FullScreenModal';

type HealthSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function HealthSettingsModal({ visible, onClose }: HealthSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const {
    connectHealthData: debouncedConnectHealthData,
    readHealthData: debouncedReadHealthData,
    writeHealthData: debouncedWriteHealthData,
    readHealthBodyMetrics,
    writeHealthBodyMetrics,
    readHealthNutrition,
    writeHealthNutrition,
    writeHealthWorkouts,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  useEffect(() => {
    if (!visible) {
      inBackground(flushAllPendingChanges(), 'HealthSettingsModal.flushAllPendingChanges');
    }
  }, [visible, flushAllPendingChanges]);

  const healthApp = t(
    Platform.OS === 'ios'
      ? 'settings.basicSettings.healthSync.appIos'
      : 'settings.basicSettings.healthSync.appAndroid'
  );
  const healthSyncText = (key: string) =>
    t(`settings.basicSettings.healthSync.${key}`, { app: healthApp });

  const healthSettingsItems = [
    {
      key: 'connect',
      label: t('settings.basicSettings.connectHealthData'),
      value: debouncedConnectHealthData,
      onValueChange: handleChange.bind(null, 'connectHealthData'),
    },
    ...(debouncedConnectHealthData
      ? [
          {
            key: 'read',
            label: t('settings.basicSettings.readHealthData'),
            value: debouncedReadHealthData,
            onValueChange: handleChange.bind(null, 'readHealthData'),
          },
          ...(debouncedReadHealthData
            ? [
                {
                  key: 'readBodyMetrics',
                  label: healthSyncText('readBodyMetrics'),
                  subtitle: healthSyncText('readBodyMetricsSubtitle'),
                  value: readHealthBodyMetrics,
                  onValueChange: handleChange.bind(null, 'readHealthBodyMetrics'),
                },
                {
                  key: 'readNutrition',
                  label: healthSyncText('readNutrition'),
                  subtitle: healthSyncText('readNutritionSubtitle'),
                  value: readHealthNutrition,
                  onValueChange: handleChange.bind(null, 'readHealthNutrition'),
                },
              ]
            : []),
          {
            key: 'write',
            label: t('settings.basicSettings.writeHealthData'),
            value: debouncedWriteHealthData,
            onValueChange: handleChange.bind(null, 'writeHealthData'),
          },
          ...(debouncedWriteHealthData
            ? [
                {
                  key: 'writeBodyMetrics',
                  label: healthSyncText('writeBodyMetrics'),
                  subtitle: healthSyncText('writeBodyMetricsSubtitle'),
                  value: writeHealthBodyMetrics,
                  onValueChange: handleChange.bind(null, 'writeHealthBodyMetrics'),
                },
                {
                  key: 'writeNutrition',
                  label: healthSyncText('writeNutrition'),
                  subtitle: healthSyncText('writeNutritionSubtitle'),
                  value: writeHealthNutrition,
                  onValueChange: handleChange.bind(null, 'writeHealthNutrition'),
                },
                {
                  key: 'writeWorkouts',
                  label: healthSyncText('writeWorkouts'),
                  subtitle: healthSyncText('writeWorkoutsSubtitle'),
                  value: writeHealthWorkouts,
                  onValueChange: handleChange.bind(null, 'writeHealthWorkouts'),
                },
              ]
            : []),
        ]
      : []),
  ];

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={healthApp}>
      <View className="px-4 py-6">
        <ToggleInput
          items={healthSettingsItems}
          header={
            <View
              className="border-b p-4"
              style={{
                borderBottomColor: theme.colors.border.light,
              }}
            >
              <View className="mb-2 flex-row items-center gap-3">
                <View
                  className="h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: theme.colors.background.alwaysWhite }}
                >
                  <Heart
                    size={theme.iconSize.xl}
                    color={theme.colors.status.error}
                    fill={theme.colors.status.error}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-base font-semibold text-text-primary">
                    {t('settings.basicSettings.healthData')}
                  </Text>
                  <Text className="text-xs text-text-secondary">
                    {t('settings.basicSettings.healthDataSubtitle')}
                  </Text>
                </View>
              </View>
            </View>
          }
        />

        {debouncedConnectHealthData && Platform.OS !== 'web' ? (
          <>
            <Text className="mt-3 px-5 text-sm" style={{ color: theme.colors.text.secondary }}>
              {healthSyncText('scopesHint')}
            </Text>
            <HealthSyncPanel />
          </>
        ) : null}

        <Text
          className="mt-3 px-8 text-center text-xs"
          style={{ color: theme.colors.text.tertiary }}
        >
          {t('settings.basicSettings.healthDataPrivacy')}
        </Text>
      </View>
    </FullScreenModal>
  );
}
