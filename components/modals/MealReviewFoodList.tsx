import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import {
  type IngredientReviewItem,
  IngredientReviewList,
} from '@/components/nutrition/IngredientReviewList';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';

export type MealReviewFoodSource = 'savedMeal' | 'yours' | 'savedEstimate' | 'estimate';

export type MealReviewFood = {
  name: string;
  grams: number;
  kcal: number;
  source: MealReviewFoodSource | null;
};

type MealReviewFoodListProps = {
  foods: MealReviewFood[];
  onEdit: (index: number) => void;
  intuitiveMode: boolean;
  disabled: boolean;
  showTitle?: boolean;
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

export function useReviewItems() {
  const { t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const joinDetails = useReviewDetails();

  return (
    foods: readonly MealReviewFood[],
    onEdit: (index: number) => void,
    intuitiveMode: boolean,
    positions?: readonly number[]
  ): IngredientReviewItem[] =>
    foods.map((food, index) => {
      const details = joinDetails([
        ...(intuitiveMode ? [] : [formatEnergyWithUnit(food.kcal)]),
        ...(food.source ? [t(SOURCE_LABELS[food.source].labelKey)] : []),
      ]);

      return {
        key: `${food.name}-${index}`,
        name: food.name,
        amount: formatMass(food.grams),
        details: details ? (
          <Text className="text-xs tabular-nums text-text-secondary">{details}</Text>
        ) : undefined,
        changeTestID: `meal-review-edit-${positions?.[index] ?? index}`,
        onChange: () => onEdit(index),
      };
    });
}

export function MealReviewFoodList({
  foods,
  onEdit,
  intuitiveMode,
  disabled,
  showTitle = true,
}: MealReviewFoodListProps) {
  const { t } = useTranslation();
  const toItems = useReviewItems();

  return (
    <IngredientReviewCard title={showTitle ? t('food.quickTrackMeal.ingredients') : undefined}>
      <IngredientReviewList
        disabled={disabled}
        blurAmount={intuitiveMode}
        items={toItems(foods, onEdit, intuitiveMode)}
      />
    </IngredientReviewCard>
  );
}
