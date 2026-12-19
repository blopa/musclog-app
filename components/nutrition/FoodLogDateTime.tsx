import { Clock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinReadout } from '@/components/skin/SkinReadout';
import { useTheme } from '@/hooks/useTheme';

export function FoodLogDateTime({ dateTime }: { dateTime: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <SkinReadout
      padding={{
        paddingHorizontal: theme.spacing.padding.md,
        paddingVertical: theme.spacing.padding.sm,
      }}
      testID="food-log-date-time"
    >
      <View className="flex-row items-center gap-3">
        <Clock size={theme.iconSize.md} color={theme.colors.text.primary} />
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-sm text-text-secondary">{t('food.logDetails.dateAndTime')}</Text>
          <Text className="text-xl font-semibold text-text-primary">{dateTime}</Text>
        </View>
      </View>
    </SkinReadout>
  );
}
