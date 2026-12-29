import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function WorkoutSummaryHeader() {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();

  return (
    <View className="items-center gap-2">
      <Text
        style={[
          {
            color: theme.colors.text.primary,
            fontSize: theme.typography.fontSize['4xl'],
            fontWeight: theme.typography.fontWeight.bold,
            textAlign: 'center',
            paddingHorizontal: theme.spacing.padding.sm,
          },
          displayFont,
        ]}
      >
        {t('workoutSummary.youCrushedIt')}
      </Text>

      <Text className="text-center text-sm font-medium text-text-secondary">
        {t('workoutSummary.workoutSaved')}
      </Text>
    </View>
  );
}
