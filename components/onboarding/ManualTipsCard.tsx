import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { Lightbulb } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { InfoCard } from 'platework/src/components/InfoCard';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function ManualTipsCard() {
  const theme = useTheme();
  const { t } = useTranslation();

  if (isPlated(theme.skin)) {
    return (
      <View className="w-full" style={{ marginBottom: theme.spacing.margin.lg }}>
        <InfoCard
          variant="accent"
          icon={Lightbulb}
          expandable={false}
          label={t('nutritionGoals.results.manualTipsTitle')}
          message={t('nutritionGoals.results.manualTipsDescription')}
        />
      </View>
    );
  }

  return (
    <GenericCard
      variant="flat"
      containerStyle={{
        width: '100%',
        marginBottom: theme.spacing.margin.lg,
        borderWidth: 1,
        borderColor: theme.colors.accent.primary + '22',
        padding: theme.spacing.padding.md,
      }}
    >
      <View className="flex-row items-start gap-3">
        <View
          className="mt-0.5 rounded-full p-1.5"
          style={{ backgroundColor: theme.colors.tint.primary10 }}
        >
          <MaterialIcons name="lightbulb-outline" size={18} color={theme.colors.accent.primary} />
        </View>
        <View className="flex-1">
          <Text
            className="mb-1 text-sm font-semibold"
            style={{
              color: theme.colors.text.primary,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.bold,
            }}
          >
            {t('nutritionGoals.results.manualTipsTitle')}
          </Text>
          <Text
            className="text-xs leading-relaxed"
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.normal,
              lineHeight: 18,
            }}
          >
            {t('nutritionGoals.results.manualTipsDescription')}
          </Text>
        </View>
      </View>
    </GenericCard>
  );
}
