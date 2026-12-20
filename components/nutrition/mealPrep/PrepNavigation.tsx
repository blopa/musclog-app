import { Box, CalendarDays, CookingPot, ShoppingBasket } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import type { PrepTab } from '@/components/nutrition/mealPrep/MealPrepForms';
import { usePrepFormat } from '@/components/nutrition/mealPrep/mealPrepUi';
import { useTheme } from '@/hooks/useTheme';

const TABS = [
  { id: 'plan', icon: CalendarDays, label: 'meals.prep.tabPlan' },
  { id: 'batches', icon: Box, label: 'meals.prep.tabBatches' },
  { id: 'cooks', icon: CookingPot, label: 'meals.prep.tabCooks' },
  { id: 'shopping', icon: ShoppingBasket, label: 'meals.prep.tabShopping' },
] as const;

export function PrepNavigation({
  value,
  onChange,
}: {
  value: PrepTab;
  onChange: (value: PrepTab) => void;
}) {
  const { t } = usePrepFormat();
  const theme = useTheme();

  return (
    <View className="flex-row" accessibilityRole="tablist">
      {TABS.map(({ id, icon: Icon, label }) => {
        const selected = id === value;
        const color = selected ? theme.colors.accent.primary : theme.colors.text.secondary;

        return (
          <Pressable
            key={id}
            className="min-h-[60px] min-w-0 flex-1 items-center justify-center gap-1 px-1"
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(id)}
          >
            <Icon size={theme.iconSize.md} color={color} />
            <Text className="w-full text-center text-xs font-medium" style={{ color }}>
              {t(label)}
            </Text>
            <View
              className="absolute bottom-0 h-0.5 w-8"
              style={{ backgroundColor: selected ? color : 'transparent' }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
