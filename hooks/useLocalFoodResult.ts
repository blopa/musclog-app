import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type Food from '@/database/models/Food';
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
    (food: Food, servingSize: string | undefined): UnifiedFoodResult => ({
      id: food.id,
      name: food.name ?? '',
      description: t('food.descriptionFormat', {
        brand: food.brand || t(foodOriginLabelKey(food.source)),
        calories: formatEnergyWithUnit(
          resolveRoundedPer100gCaloriesForDisplay({
            calories: food.calories,
            protein: food.protein,
            carbs: food.carbs,
            fat: food.fat,
            fiber: food.fiber,
          })
        ),
        amount: per100gDisplayAmount(units),
        unit: t(getMassUnitI18nKey(units)),
      }),
      brand: food.brand,
      imageUrl: food.imageUrl || undefined,
      serving_size: servingSize,
      calories: food.calories,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      fiber: food.fiber,
      source: 'local',
      originSource: food.source,
      _raw: food,
    }),
    [t, units, formatEnergyWithUnit]
  );
}
