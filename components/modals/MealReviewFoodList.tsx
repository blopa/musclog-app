import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import {
  type IngredientReviewItem,
  IngredientReviewList,
} from '@/components/nutrition/IngredientReviewList';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import type { MealReviewFoodSource } from '@/hooks/useMealReviewFoods';

export type MealReviewFood = {
  name: string;
  grams: number;
  kcal: number;
  source: MealReviewFoodSource | null;
  tableName?: string;
};

type MealReviewFoodListProps = {
  foods: MealReviewFood[];
  onEdit: (index: number) => void;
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
  const intake = useIntakeMask();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const joinDetails = useReviewDetails();

  return (
    foods: readonly MealReviewFood[],
    onEdit: (index: number) => void,
    positions?: readonly number[]
  ): IngredientReviewItem[] =>
    foods.map((food, index) => {
      const sourceLabel =
        food.tableName ?? (food.source ? t(SOURCE_LABELS[food.source].labelKey) : undefined);
      const details = joinDetails([
        ...(intake.isHidden ? [] : [formatEnergyWithUnit(food.kcal)]),
        ...(sourceLabel ? [sourceLabel] : []),
      ]);

      return {
        key: `${food.name}-${index}`,
        name: food.name,
        amount: formatMass(food.grams),
        details: details ? (
          <Text
            className={
              food.tableName
                ? 'min-w-0 shrink grow basis-[160px] text-xs tabular-nums text-text-secondary'
                : 'text-xs tabular-nums text-text-secondary'
            }
          >
            {details}
          </Text>
        ) : undefined,
        changeTestID: `meal-review-edit-${positions?.[index] ?? index}`,
        onChange: () => onEdit(index),
      };
    });
}

export function MealReviewFoodList({
  foods,
  onEdit,
  disabled,
  showTitle = true,
}: MealReviewFoodListProps) {
  const { t } = useTranslation();
  const toItems = useReviewItems();

  return (
    <IngredientReviewCard title={showTitle ? t('food.quickTrackMeal.ingredients') : undefined}>
      <IngredientReviewList disabled={disabled} items={toItems(foods, onEdit)} />
    </IngredientReviewCard>
  );
}
