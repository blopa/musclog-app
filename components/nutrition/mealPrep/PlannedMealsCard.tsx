import { ChevronRight, CookingPot } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { TODAY, usePrepFormat } from './mealPrepUi';

type PlannedMealsCardProps = {
  date: string;
  count: number;
  onPress: () => void;
};

export function PlannedMealsCard({ date, count, onPress }: PlannedMealsCardProps) {
  const { t, num } = usePrepFormat();
  const theme = useTheme();
  const title = date === TODAY() ? t('meals.prep.plannedToday') : t('meals.prep.plannedForDay');
  const subtitle = t('meals.prep.plannedCardSubtitle', { count, amount: num(count) });

  return (
    <SkinPressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3 rounded-card border border-border-light bg-bg-card px-3 py-2 active:opacity-70"
      platedClassName="min-h-14 flex-row items-center gap-3 px-3 py-2"
      testID="planned-meals-card"
    >
      <Sticker
        size={theme.size['8']}
        tone="primary"
        flatClassName="h-9 w-9 items-center justify-center rounded-control bg-accent-primary"
        flatInk={theme.colors.text.onAccent}
      >
        {(ink) => <CookingPot size={theme.iconSize.sm} color={ink} />}
      </Sticker>
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-semibold text-text-primary">{title}</Text>
        <Text className="text-xs text-text-secondary">{subtitle}</Text>
      </View>
      <ChevronIndicator
        icon={ChevronRight}
        size={theme.iconSize.md}
        color={theme.colors.text.tertiary}
      />
    </SkinPressable>
  );
}
