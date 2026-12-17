import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { TextButton } from '@/components/theme/TextButton';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useTheme } from '@/hooks/useTheme';

export type MealReviewFoodSource = 'savedMeal' | 'yours' | 'savedEstimate' | 'estimate';

export type MealReviewFood = {
  name: string;
  grams: number;
  kcal: number;
  source: MealReviewFoodSource | null;
};

type MealReviewFoodListProps = {
  foods: MealReviewFood[];
  onChange: (index: number) => void;
  intuitiveMode: boolean;
  disabled: boolean;
};

export const SOURCE_LABELS = {
  savedMeal: { labelKey: 'food.estimateReview.yourMeal' },
  yours: { labelKey: 'food.estimateReview.yourFood' },
  savedEstimate: { labelKey: 'food.estimateReview.savedEstimate' },
  estimate: { labelKey: 'food.estimateReview.estimate' },
} as const;

export function useReviewDetails() {
  const { t } = useTranslation();

  return (details: readonly string[]) =>
    details.reduce(
      (first, second) => (first ? t('common.joinDot', { first, second }) : second),
      ''
    );
}

type MealReviewFoodRowProps = {
  food: MealReviewFood;
  onChange: () => void;
  intuitiveMode: boolean;
  disabled: boolean;
};

export function MealReviewFoodRow({
  food,
  onChange,
  intuitiveMode,
  disabled,
}: MealReviewFoodRowProps) {
  const { t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const joinDetails = useReviewDetails();
  const details = [
    formatMass(food.grams),
    ...(intuitiveMode ? [] : [formatEnergyWithUnit(food.kcal)]),
    ...(food.source ? [t(SOURCE_LABELS[food.source].labelKey)] : []),
  ];

  return (
    <View className="flex-row flex-wrap items-center gap-x-3">
      <View className="min-w-0 grow basis-[160px]">
        <Text className="text-sm font-semibold text-text-primary">{food.name}</Text>
        <Text className="text-xs text-text-secondary">{joinDetails(details)}</Text>
      </View>
      <View className="ml-auto shrink-0">
        <TextButton
          label={t('food.estimateReview.change')}
          accessibilityLabel={t('food.estimateReview.changeFood', { name: food.name })}
          disabled={disabled}
          onPress={onChange}
        />
      </View>
    </View>
  );
}

export function MealReviewFoodList({
  foods,
  onChange,
  intuitiveMode,
  disabled,
}: MealReviewFoodListProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View>
      <Text className="mb-3 text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
        {t('food.quickTrackMeal.ingredients')}
      </Text>
      <View className="gap-2">
        {foods.map((food, index) => (
          <SkinBox
            nested
            key={`${food.name}-${index}`}
            className="rounded-control bg-bg-tint px-3 py-2"
          >
            <MealReviewFoodRow
              food={food}
              intuitiveMode={intuitiveMode}
              disabled={disabled}
              onChange={() => onChange(index)}
            />
          </SkinBox>
        ))}
      </View>
    </View>
  );
}
