import { Box, CalendarDays, CookingPot, ShoppingBasket } from 'lucide-react-native';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import { isPlated } from 'platework/src/theme/skin';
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

type PlatedPrepTabProps = {
  icon: (typeof TABS)[number]['icon'];
  label: string;
  selected: boolean;
  onPress: () => void;
};

function PlatedPrepTab({ icon: Icon, label, selected, onPress }: PlatedPrepTabProps) {
  const theme = useTheme();
  const { tones } = usePlatedSkin();
  const press = usePressTravel();
  const tone = selected ? 'primary' : 'dark';
  const { ink } = tones[tone];

  return (
    <Pressable
      className="min-w-0 flex-1"
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <SkinSurface
        tone={tone}
        plate="sm"
        outline="regular"
        tier="rect"
        radius={theme.borderRadius.control}
        press={press.progress}
        faceStyle={{
          alignItems: 'center',
          gap: theme.spacing.gap.xs,
          justifyContent: 'center',
          minHeight: theme.size['14'],
          padding: theme.spacing.padding.xs,
        }}
      >
        <Icon size={theme.iconSize.md} color={ink} />
        <Text
          className="w-full text-center text-xs font-semibold"
          numberOfLines={1}
          style={{ color: ink }}
        >
          {label}
        </Text>
      </SkinSurface>
    </Pressable>
  );
}

export function PrepNavigation({
  value,
  onChange,
}: {
  value: PrepTab;
  onChange: (value: PrepTab) => void;
}) {
  const { t } = usePrepFormat();
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return (
      <View className="flex-row gap-2" accessibilityRole="tablist">
        {TABS.map(({ id, icon, label }) => (
          <PlatedPrepTab
            key={id}
            icon={icon}
            label={t(label)}
            selected={id === value}
            onPress={() => onChange(id)}
          />
        ))}
      </View>
    );
  }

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
