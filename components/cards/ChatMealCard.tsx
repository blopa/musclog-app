import { Check } from 'lucide-react-native';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

type MealRow = {
  mealType: MealType;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  wasTracked: boolean;
};

type ChatMealCardProps = {
  meals: MealRow[];
  onViewDetails: (mealIndex: number) => void;
};

export function ChatMealCard({ meals, onViewDetails }: ChatMealCardProps) {
  const theme = useTheme();
  const successInk = useSkinInk('success');
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const intake = useIntakeMask();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const totalCalories = formatRoundedDecimal(
    toDisplay(meals.reduce((s, m) => s + m.calories, 0)),
    2
  );

  const getMealLabel = useCallback(
    (mealType: MealType): string => {
      return t(`meals.tags.${mealType}`);
    },
    [t]
  );

  const getViewMealLabel = useCallback(
    (mealType: MealType): string => {
      return t(`meals.chatMealCard.view${mealType.charAt(0).toUpperCase() + mealType.slice(1)}`);
    },
    [t]
  );

  return (
    <SkinBox
      className="overflow-hidden rounded-card rounded-bl-tag"
      style={{
        backgroundColor: theme.colors.background.card,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.border.light,
        minWidth: theme.size['240'],
      }}
    >
      <View className="flex-row items-baseline justify-between px-4 pb-2 pt-4">
        <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
          {t('meals.chatMealCard.mealCount', { count: meals.length })}
        </Text>
        <View className="flex-row items-baseline gap-1">
          <Text
            className="text-2xl font-bold"
            style={[{ color: theme.colors.text.primary }, intake.blur(6)]}
          >
            {intake.mask(totalCalories, '000')}
          </Text>
          <Text className="text-sm font-medium" style={{ color: theme.colors.text.tertiary }}>
            {unitLabel}
          </Text>
        </View>
      </View>

      {meals.map((meal, index) => (
        <View key={index}>
          <View
            style={{ height: theme.borderWidth.thin, backgroundColor: theme.colors.border.light }}
          />

          <View className="px-4 py-3">
            <View className="mb-2 flex-row items-baseline justify-between">
              <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
                {getMealLabel(meal.mealType)}
              </Text>
              <Text
                className="text-sm font-semibold"
                style={[{ color: theme.colors.text.primary }, intake.blur(4)]}
              >
                {intake.mask(formatRoundedDecimal(toDisplay(meal.calories), 2), '0')} {unitLabel}
              </Text>
            </View>

            <SkinBox
              nested
              className="mb-3 flex-row items-center justify-between rounded-control p-2"
              style={{ backgroundColor: theme.colors.background.primary }}
            >
              <View className="flex-1 items-center">
                <Text
                  className="text-xs font-semibold"
                  style={{ color: theme.colors.text.tertiary }}
                >
                  {t('food.macros.proteinShort')}
                </Text>
                <Text
                  className="text-xs font-semibold"
                  style={[{ color: theme.colors.accent.primary }, intake.blur(4)]}
                >
                  {t('common.weightFormatG', {
                    value: intake.mask(formatRoundedDecimal(meal.protein, 2), 0),
                  })}
                </Text>
              </View>

              <View className="h-5 w-px" style={{ backgroundColor: theme.colors.border.light }} />

              <View className="flex-1 items-center">
                <Text
                  className="text-xs font-semibold"
                  style={{ color: theme.colors.text.tertiary }}
                >
                  {t('food.macros.carbsShort')}
                </Text>
                <Text
                  className="text-xs font-semibold"
                  style={[{ color: theme.colors.status.indigo }, intake.blur(4)]}
                >
                  {t('common.weightFormatG', {
                    value: intake.mask(formatRoundedDecimal(meal.carbs, 2), 0),
                  })}
                </Text>
              </View>

              <View className="h-5 w-px" style={{ backgroundColor: theme.colors.border.light }} />

              <View className="flex-1 items-center">
                <Text
                  className="text-xs font-semibold"
                  style={{ color: theme.colors.text.tertiary }}
                >
                  {t('food.macros.fatShort')}
                </Text>
                <Text
                  className="text-xs font-semibold"
                  style={[{ color: theme.colors.status.warning }, intake.blur(4)]}
                >
                  {t('common.weightFormatG', {
                    value: intake.mask(formatRoundedDecimal(meal.fats, 2), 0),
                  })}
                </Text>
              </View>
            </SkinBox>

            {meal.wasTracked ? (
              <SkinBox
                tone="success"
                nested
                className="flex-row items-center justify-center gap-1.5 rounded-control py-1.5"
                style={{
                  borderWidth: theme.borderWidth.thin,
                  borderColor: theme.colors.border.light,
                  opacity: 0.6,
                }}
              >
                <Check size={12} color={successInk ?? theme.colors.accent.primary} />
                <Text
                  className="text-xs font-semibold"
                  style={{ color: successInk ?? theme.colors.accent.primary }}
                >
                  {t('meals.chatMealCard.tracked')}
                </Text>
              </SkinBox>
            ) : (
              <Button
                label={getViewMealLabel(meal.mealType)}
                onPress={() => onViewDetails(index)}
                size="xs"
                variant="secondary"
                width="full"
                style={{
                  borderColor: `${theme.colors.accent.primary}33`,
                }}
              />
            )}
          </View>
        </View>
      ))}
    </SkinBox>
  );
}
