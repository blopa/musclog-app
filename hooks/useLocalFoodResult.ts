import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type Food from '@/database/models/Food';
import type { RecentFood } from '@/database/services/NutritionService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useSettings } from '@/hooks/useSettings';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { per100gDisplayAmount } from '@/utils/foodDescriptionAmount';
import { foodOriginLabelKey } from '@/utils/foodOriginLabel';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import { getMassUnitI18nKey } from '@/utils/units';

export function useLocalFoodResult() {
  const { t } = useTranslation();
  const { units } = useSettings();
  const { formatEnergyWithUnit } = useEnergyUnit();

  return useCallback(
    (food: Food, servingSize: string | undefined): UnifiedFoodResult => {
      const displayCalories = resolveRoundedPer100gCaloriesForDisplay({
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
      });

      return {
        id: food.id,
        name: food.name ?? '',
        description: t('food.descriptionFormat', {
          brand: food.brand || t(foodOriginLabelKey(food.source)),
          calories: formatEnergyWithUnit(displayCalories),
          amount: per100gDisplayAmount(units),
          unit: t(getMassUnitI18nKey(units)),
        }),
        brand: food.brand,
        imageUrl: food.imageUrl || undefined,
        serving_size: servingSize,
        calories: displayCalories > 0 ? displayCalories : food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
        source: 'local',
        originSource: food.source,
        _raw: food,
      };
    },
    [t, units, formatEnergyWithUnit]
  );
}

export function useRecentFoodResults(
  entries: readonly RecentFood[],
  servingSize: string | undefined
): (UnifiedFoodResult & { lastGramWeight: number })[] {
  const localFoodResult = useLocalFoodResult();

  return useMemo(
    () =>
      entries.map((item) => ({
        ...localFoodResult(item.food, servingSize),
        lastGramWeight: item.lastGramWeight,
      })),
    [entries, localFoodResult, servingSize]
  );
}
