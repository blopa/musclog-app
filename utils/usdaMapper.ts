import { type EnergyUnit, Units } from '@/constants/settings';
import type { MicrosData } from '@/database/models/Food';
import { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import i18n from '@/lang/lang';
import { components } from '@/types/usda-types';

import { totalCarbsForFoodSource } from './carbsConvention';
import { formatEnergyWithUnitLabel } from './energyLabel';
import { per100gDisplayAmount } from './foodDescriptionAmount';
import { VITAMIN_D_IU_PER_GRAM } from './gramUnits';
import { resolveRoundedPer100gCaloriesForDisplay } from './inferCaloriesFromMacros';
import { dropImpossibleMicros } from './microCeilings';
import { DIVISOR_BY_UNIT, statedNonNegativeNumber } from './nutrientUnits';
import { getMassUnitI18nKey } from './units';

export type USDAFood = components['schemas']['SearchResultFood'];
export type USDANutrient = {
  nutrientId?: number;
  nutrientNumber?: string | number;
  number?: string | number;
  nutrient?: { id?: number; number?: string | number; unitName?: string };
  unitName?: string;
  value?: number;
  amount?: number;
};
export type USDAFoodWithServingFields = USDAFood & {
  brandName?: string;
  servingSize?: number;
  servingSizeUnit?: string;
};

const UNIT_BY_USDA_NAME: Readonly<Record<string, string>> = {
  g: 'Gram',
  mg: 'Milligram',
  ug: 'Microgram',
  mcg: 'Microgram',
  µg: 'Microgram',
  μg: 'Microgram',
};

const VITAMIN_D_IU_NUMBERS = ['1110', '324'] as const;

type UsdaNutrientColumn = {
  field: keyof MicrosData;
  unit: string;
  numbers: readonly string[];
};

const USDA_NUTRIENT_COLUMNS: readonly UsdaNutrientColumn[] = [
  { field: 'sugar', unit: 'Gram', numbers: ['2000', 'sugars', '269'] },
  { field: 'alcohol', unit: 'Gram', numbers: ['1018', '221'] },
  { field: 'saturatedFat', unit: 'Gram', numbers: ['1258', '606'] },
  { field: 'monounsaturatedFat', unit: 'Gram', numbers: ['1292', '645'] },
  { field: 'polyFat', unit: 'Gram', numbers: ['1293', '646'] },
  { field: 'transFat', unit: 'Gram', numbers: ['1257', '605'] },
  { field: 'cholesterol', unit: 'Milligram', numbers: ['1253', '601'] },
  { field: 'sodium', unit: 'Milligram', numbers: ['1093', '307'] },
  { field: 'potassium', unit: 'Milligram', numbers: ['1092', '306'] },
  { field: 'calcium', unit: 'Milligram', numbers: ['1087', '301'] },
  { field: 'iron', unit: 'Milligram', numbers: ['1089', '303'] },
  { field: 'magnesium', unit: 'Milligram', numbers: ['1090', '304'] },
  { field: 'phosphorus', unit: 'Milligram', numbers: ['1091', '305'] },
  { field: 'zinc', unit: 'Milligram', numbers: ['1095', '309'] },
  { field: 'copper', unit: 'Milligram', numbers: ['1098', '312'] },
  { field: 'manganese', unit: 'Milligram', numbers: ['1101', '315'] },
  { field: 'selenium', unit: 'Microgram', numbers: ['1103', '317'] },
  { field: 'vitaminA', unit: 'Microgram', numbers: ['1106', '320'] },
  { field: 'vitaminD', unit: 'Microgram', numbers: ['1114', '328'] },
  { field: 'vitaminE', unit: 'Milligram', numbers: ['1109', '323'] },
  { field: 'vitaminK', unit: 'Microgram', numbers: ['1185', '430'] },
  { field: 'vitaminC', unit: 'Milligram', numbers: ['1162', '401'] },
  { field: 'thiamin', unit: 'Milligram', numbers: ['1165', '404'] },
  { field: 'riboflavin', unit: 'Milligram', numbers: ['1166', '405'] },
  { field: 'niacin', unit: 'Milligram', numbers: ['1167', '406'] },
  { field: 'pantothenicAcid', unit: 'Milligram', numbers: ['1170', '410'] },
  { field: 'vitaminB6', unit: 'Milligram', numbers: ['1175', '415'] },
  { field: 'biotin', unit: 'Microgram', numbers: ['1176', '416'] },
  { field: 'vitaminB12', unit: 'Microgram', numbers: ['1178', '418'] },
  { field: 'folicAcid', unit: 'Microgram', numbers: ['1186', '431'] },
  { field: 'caffeine', unit: 'Milligram', numbers: ['1057', '262'] },
];

function usdaNutrientNumber(nutrient: USDANutrient): string {
  const num =
    nutrient.nutrientNumber ??
    nutrient.number ??
    nutrient.nutrient?.number ??
    nutrient.nutrientId ??
    nutrient.nutrient?.id;
  return num != null ? String(num) : '';
}

export function usdaMicrosPer100g(nutrients: unknown): MicrosData {
  if (!Array.isArray(nutrients)) {
    return {};
  }

  const rows = new Map<string, USDANutrient>();
  for (const row of nutrients as USDANutrient[]) {
    const num = usdaNutrientNumber(row);
    if (num) {
      rows.set(num, row);
    }
  }

  const read = (codes: readonly string[], defaultUnit: string) => {
    for (const number of codes) {
      const row = rows.get(number);
      const amount = statedNonNegativeNumber(row?.value ?? row?.amount);
      if (amount === undefined) {
        continue;
      }

      const stated = row?.unitName ?? row?.nutrient?.unitName;
      const unit = stated ? UNIT_BY_USDA_NAME[stated.toLowerCase()] : defaultUnit;
      const divisor = unit ? DIVISOR_BY_UNIT[unit] : undefined;
      if (divisor) {
        return amount / divisor;
      }
    }

    return undefined;
  };

  const micros: MicrosData = {};
  for (const { field, unit, numbers } of USDA_NUTRIENT_COLUMNS) {
    const amount = read(numbers, unit);
    if (amount !== undefined) {
      micros[field] = amount;
    }
  }

  const totalFolate = read(['1177', '417'], 'Microgram');
  if (totalFolate !== undefined) {
    micros.folate = totalFolate;
  } else {
    const naturalFolate = read(['1187', '432'], 'Microgram');
    if (naturalFolate !== undefined) {
      micros.folate = naturalFolate + (micros.folicAcid ?? 0);
    }
  }

  if (micros.vitaminD === undefined) {
    for (const number of VITAMIN_D_IU_NUMBERS) {
      const vitaminDInIu = rows.get(number);
      const iu = statedNonNegativeNumber(vitaminDInIu?.value ?? vitaminDInIu?.amount);
      if (iu !== undefined) {
        micros.vitaminD = iu / VITAMIN_D_IU_PER_GRAM;
        break;
      }
    }
  }

  return dropImpossibleMicros(micros);
}

export function mapUSDANutritient(
  nutrients: USDANutrient[] | undefined,
  ...nutrientNumbers: string[]
): number | undefined {
  if (!nutrients || !Array.isArray(nutrients)) {
    return undefined;
  }

  for (const nutrientNumber of nutrientNumbers) {
    const nutrient = nutrients.find((row) => usdaNutrientNumber(row) === nutrientNumber);
    const value = nutrient?.value ?? nutrient?.amount;
    if (value != null) {
      return value;
    }
  }

  return undefined;
}

export function mapUSDAFoodToUnified(
  food: USDAFood,
  units: Units = 'metric',
  energyUnit: EnergyUnit = 'kcal'
): UnifiedFoodResult {
  const brandedFood = food as USDAFoodWithServingFields;
  const nutrients = food.foodNutrients as USDANutrient[] | undefined;

  const rawCalories = mapUSDANutritient(nutrients, '1008', '208');
  const protein = mapUSDANutritient(nutrients, '1003', '203');
  // USDA nutrient 1005 "Carbohydrate, by difference" already includes fiber (= canonical total).
  const carbs = mapUSDANutritient(nutrients, '1005', '205');
  const fat = mapUSDANutritient(nutrients, '1004', '204');
  const fiber = mapUSDANutritient(nutrients, '1079', '291');

  const roundedCalories = resolveRoundedPer100gCaloriesForDisplay({
    calories: rawCalories,
    protein,
    carbs,
    fat,
    fiber,
  });
  const calories = roundedCalories > 0 ? roundedCalories : undefined;

  // Brand can be brandOwner or brandName
  const brand = food.brandOwner || brandedFood.brandName;

  const servingSizeValue = brandedFood.servingSize;
  const servingSizeUnit = brandedFood.servingSizeUnit || 'g';
  const servingSize = servingSizeValue ? `${servingSizeValue}${servingSizeUnit}` : '100g';

  // USDA foodNutrients are always per 100g (or 100ml for liquids), regardless of servingSize.
  const isMilliliters = servingSizeUnit.toLowerCase() === 'ml';
  let descriptionAmount: string;
  let descriptionUnit: string;
  if (isMilliliters) {
    descriptionAmount = '100';
    descriptionUnit = 'ml';
  } else {
    descriptionAmount = per100gDisplayAmount(units);
    descriptionUnit = i18n.t(getMassUnitI18nKey(units));
  }

  const description =
    calories !== undefined
      ? i18n.t('food.descriptionFormat', {
          brand: brand || food.dataType || i18n.t('food.generic'),
          calories: formatEnergyWithUnitLabel(calories, energyUnit),
          amount: descriptionAmount,
          unit: descriptionUnit,
        })
      : i18n.t('common.joinBullet', {
          first: brand || food.dataType || i18n.t('food.generic'),
          second: i18n.t('food.notAvailable'),
        });

  return {
    id: String(food.fdcId),
    name: food.description,
    description,
    brand,
    serving_size: servingSize,
    calories: calories !== undefined ? Math.max(0, calories) : undefined,
    protein: protein !== undefined ? Math.max(0, protein) : undefined,
    carbs:
      carbs !== undefined
        ? totalCarbsForFoodSource('usda', { carbs, fiber: fiber ?? 0 })
        : undefined,
    fat: fat !== undefined ? Math.max(0, fat) : undefined,
    fiber: fiber !== undefined ? Math.max(0, fiber) : undefined,
    category: food.dataType?.trim() || undefined,
    source: 'usda',
    _raw: food,
  };
}
