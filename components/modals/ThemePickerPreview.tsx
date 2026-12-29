import { Dumbbell } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { ProgressBar } from 'platework/src/components/ProgressBar';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import type { ThemeId } from '@/constants/settings';
import { ThemeScope } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/useTheme';

const SAMPLE_PROGRESS = 62;

function SampleHome() {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();

  return (
    <View
      testID="theme-picker-sample"
      className="gap-3 overflow-hidden border border-border-light bg-bg-primary p-4"
      style={{ borderRadius: theme.borderRadius.card }}
    >
      <MemphisBackground />
      <Text className="text-2xl font-bold text-text-primary" style={displayFont}>
        {t('settings.theme.picker.sampleToday')}
      </Text>
      <GenericCard variant="raised">
        <View className="gap-2 p-3">
          <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
            <Text className="text-sm font-semibold text-text-primary">
              {t('settings.theme.picker.sampleNutrition')}
            </Text>
            <Text className="text-xs text-text-secondary">
              {t('settings.theme.picker.sampleProgress')}
            </Text>
          </View>
          <Text className="text-lg font-bold text-text-primary" style={displayFont}>
            {t('settings.theme.picker.sampleEnergy')}
          </Text>
          <ProgressBar percent={SAMPLE_PROGRESS} size="sm" />
        </View>
      </GenericCard>
      <Button
        label={t('settings.theme.picker.sampleWorkout')}
        icon={Dumbbell}
        variant="accent"
        size="sm"
        width="full"
      />
    </View>
  );
}

type ThemePickerPreviewProps = {
  themeId: ThemeId;
  isPlated: boolean;
  hasBackground: boolean;
};

export function ThemePickerPreview({ themeId, isPlated, hasBackground }: ThemePickerPreviewProps) {
  const sample = (
    <ThemeScope themeId={themeId} isPlated={isPlated} hasBackground={hasBackground} fill={false}>
      <SampleHome />
    </ThemeScope>
  );

  // Keep the real sample button out of the tab order without rendering it disabled.
  if (Platform.OS === 'web') {
    return <div inert>{sample}</div>;
  }

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {sample}
    </View>
  );
}
