import { type EnergyUnit, Units } from '@/constants/settings';
import type { MicrosData } from '@/database/models/Food';
import { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import i18n from '@/lang/lang';
import { components } from '@/types/usda-types';

import { totalCarbsForFoodSource } from './carbsConvention';
import { CNF_MACRO_FIELDS, CNF_NUTRIENT_COLUMNS, DIVISOR_BY_UNIT } from './cnf/cnfNutrients';
import { formatEnergyWithUnitLabel } from './energyLabel';
import { per100gDisplayAmount } from './foodDescriptionAmount';
import { resolveRoundedPer100gCaloriesForDisplay } from './inferCaloriesFromMacros';
import { getMassUnitI18nKey } from './units';

export type USDAFood = components['schemas']['SearchResultFood'];
export type USDANutrient = {
  nutrientNumber?: string | number;
  number?: string | number;
  nutrient?: { number?: string | number; unitName?: string };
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

const VITAMIN_D_IU_NUMBER = '324';
const IU_PER_MICROGRAM_VITAMIN_D = 40;

const MACRO_FIELDS: ReadonlySet<string> = new Set(CNF_MACRO_FIELDS);

function usdaNutrientNumber(nutrient: USDANutrient): string {
  return String(nutrient.nutrientNumber || nutrient.number || nutrient.nutrient?.number);
}

export function usdaMicrosPer100g(nutrients: unknown): MicrosData {
  if (!Array.isArray(nutrients)) {
    return {};
  }

  const rows = new Map(
    (nutrients as USDANutrient[]).map((row) => [usdaNutrientNumber(row), row] as const)
  );
  const read = (number: string, defaultUnit: string) => {
    const row = rows.get(number);
    const amount = row?.value ?? row?.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
      return undefined;
    }

    const stated = row?.unitName ?? row?.nutrient?.unitName;
    const unit = stated ? UNIT_BY_USDA_NAME[stated.toLowerCase()] : defaultUnit;
    const divisor = unit ? DIVISOR_BY_UNIT[unit] : undefined;
    return divisor ? amount / divisor : undefined;
  };

  const micros: MicrosData = {};
  for (const { code, field, unit } of CNF_NUTRIENT_COLUMNS) {
    const amount = MACRO_FIELDS.has(field) ? undefined : read(String(code), unit);
    if (amount !== undefined) {
      micros[field] = amount;
    }
  }

  const vitaminDInIu = rows.get(VITAMIN_D_IU_NUMBER);
  const iu = vitaminDInIu?.value ?? vitaminDInIu?.amount;
  if (micros.vitaminD === undefined && typeof iu === 'number' && Number.isFinite(iu) && iu >= 0) {
    micros.vitaminD = iu / IU_PER_MICROGRAM_VITAMIN_D / DIVISOR_BY_UNIT.Microgram;
  }

  return micros;
}

export function mapUSDANutritient(
  nutrients: USDANutrient[] | undefined,
  nutrientNumber: string
): number | undefined {
  if (!nutrients || !Array.isArray(nutrients)) {
    return undefined;
  }

  const nutrient = nutrients.find((n) => {
    const num = n.nutrientNumber || n.number || n.nutrient?.number;
    return String(num) === nutrientNumber;
  });

  return nutrient ? (nutrient.value ?? nutrient.amount) : undefined;
}

export function mapUSDAFoodToUnified(
  food: USDAFood,
  units: Units = 'metric',
  energyUnit: EnergyUnit = 'kcal'
): UnifiedFoodResult {
  const brandedFood = food as USDAFoodWithServingFields;
  const nutrients = food.foodNutrients as USDANutrient[] | undefined;

  const rawCalories = mapUSDANutritient(nutrients, '1008') ?? mapUSDANutritient(nutrients, '208');
  const protein = mapUSDANutritient(nutrients, '1003') ?? mapUSDANutritient(nutrients, '203');
  // USDA nutrient 1005 "Carbohydrate, by difference" already includes fiber (= canonical total).
  const carbs = mapUSDANutritient(nutrients, '1005') ?? mapUSDANutritient(nutrients, '205');
  const fat = mapUSDANutritient(nutrients, '1004') ?? mapUSDANutritient(nutrients, '204');
  const fiber = mapUSDANutritient(nutrients, '1079') ?? mapUSDANutritient(nutrients, '291');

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
