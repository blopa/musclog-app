import { AlignHorizontalJustifyStart, BrainCircuit, Dumbbell, Leaf } from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SETTING_ROWS } from '@/constants/settingRows';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';

export function ProgressSettingsSection() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { showDietBalance, showTrainingBalance, showWeightPrediction, chartTooltipPosition } =
    useSettings();

  return (
    <View>
      <Text className="mb-3 px-1 text-lg font-semibold text-text-primary">
        {t('settings.visualSettings.progressTitle')}
      </Text>
      <ToggleInput
        items={[
          {
            key: 'show-diet-balance',
            label: t(SETTING_ROWS.showDietBalance.titleKey),
            subtitle: t(SETTING_ROWS.showDietBalance.descriptionKey),
            icon: (
              <IconBadge
                icon={Leaf}
                color={theme.colors.accent.primary}
                backgroundColor={theme.colors.tint.primary20}
              />
            ),
            value: showDietBalance,
            onValueChange: (v: boolean) => void SettingsService.set(SETTINGS.showDietBalance, v),
          },
          {
            key: 'show-training-balance',
            label: t(SETTING_ROWS.showTrainingBalance.titleKey),
            subtitle: t(SETTING_ROWS.showTrainingBalance.descriptionKey),
            icon: (
              <IconBadge
                icon={Dumbbell}
                color={theme.colors.accent.primary}
                backgroundColor={theme.colors.tint.primary20}
              />
            ),
            value: showTrainingBalance,
            onValueChange: (v: boolean) =>
              void SettingsService.set(SETTINGS.showTrainingBalance, v),
          },
          {
            key: 'show-weight-prediction',
            label: t(SETTING_ROWS.showWeightPrediction.titleKey),
            subtitle: t(SETTING_ROWS.showWeightPrediction.descriptionKey),
            icon: (
              <IconBadge
                icon={BrainCircuit}
                color={theme.colors.status.info}
                backgroundColor={theme.colors.tint.info10}
                tone="cyan"
              />
            ),
            value: showWeightPrediction,
            onValueChange: (v: boolean) =>
              void SettingsService.set(SETTINGS.showWeightPrediction, v),
          },
          {
            key: 'chart-tooltip-left',
            label: t(SETTING_ROWS.chartTooltipPosition.titleKey),
            subtitle: t(SETTING_ROWS.chartTooltipPosition.descriptionKey),
            icon: (
              <IconBadge
                icon={AlignHorizontalJustifyStart}
                color={theme.colors.accent.primary}
                backgroundColor={theme.colors.tint.primary20}
              />
            ),
            value: chartTooltipPosition === 'left',
            onValueChange: (v: boolean) =>
              void SettingsService.set(SETTINGS.chartTooltipPosition, v ? 'left' : 'right'),
          },
        ]}
      />
    </View>
  );
}
