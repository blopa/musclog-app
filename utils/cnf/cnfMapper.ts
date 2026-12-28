import { type EnergyUnit, Units } from '@/constants/settings';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import i18n from '@/lang/lang';
import { totalCarbsForFoodSource } from '@/utils/carbsConvention';
import { formatEnergyWithUnitLabel } from '@/utils/energyLabel';
import { per100gDisplayAmount } from '@/utils/foodDescriptionAmount';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import { getMassUnitI18nKey } from '@/utils/units';

import { cnfExternalId, type CnfProduct } from './cnfTypes';

export function mapCnfProductToUnified(
  product: CnfProduct,
  units: Units = 'metric',
  energyUnit: EnergyUnit = 'kcal'
): UnifiedFoodResult {
  const { calories: rawCalories, protein, carbs, fat, fiber } = product.nutrition;
  const calories = resolveRoundedPer100gCaloriesForDisplay({
    calories: rawCalories,
    protein,
    carbs,
    fat,
    fiber,
  });
  const label = product.groupName || i18n.t('food.generic');
  const amount = per100gDisplayAmount(units);

  return {
    id: cnfExternalId(product.foodCode),
    name: product.name,
    description:
      calories > 0
        ? i18n.t('food.descriptionFormat', {
            brand: label,
            calories: formatEnergyWithUnitLabel(calories, energyUnit),
            amount,
            unit: i18n.t(getMassUnitI18nKey(units)),
          })
        : i18n.t('common.joinBullet', { first: label, second: i18n.t('food.notAvailable') }),
    serving_size: '100g',
    calories: calories > 0 ? calories : undefined,
    protein: protein !== undefined ? Math.max(0, protein) : undefined,
    carbs:
      carbs !== undefined
        ? totalCarbsForFoodSource('cnf', { carbs, fiber: fiber ?? 0 })
        : undefined,
    fat: fat !== undefined ? Math.max(0, fat) : undefined,
    fiber: fiber !== undefined ? Math.max(0, fiber) : undefined,
    category: product.groupName?.trim() || undefined,
    source: 'cnf',
    _raw: product,
  };
}
