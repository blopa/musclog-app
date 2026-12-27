import { type EnergyUnit, Units } from '@/constants/settings';
import type { MicrosData } from '@/database/models/Food';
import { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import i18n from '@/lang/lang';
import { components } from '@/types/usda-types';

import { totalCarbsForFoodSource } from './carbsConvention';
import { CNF_MACRO_FIELDS, CNF_NUTRIENT_COLUMNS } from './cnf/cnfNutrients';
import { formatEnergyWithUnitLabel } from './energyLabel';
import { per100gDisplayAmount } from './foodDescriptionAmount';
import { resolveRoundedPer100gCaloriesForDisplay } from './inferCaloriesFromMacros';
import { DIVISOR_BY_UNIT, statedNonNegativeNumber, VITAMIN_D_IU_PER_GRAM } from './nutrientUnits';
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

const FDC_CODES_BY_CNF_CODE: Readonly<Record<number, readonly string[]>> = {
  269: ['2000', 'sugars'],
  221: ['1018'],
  606: ['1258'],
  645: ['1292'],
  646: ['1293'],
  605: ['1257'],
  601: ['1253'],
  307: ['1093'],
  306: ['1092'],
  301: ['1087'],
  303: ['1089'],
  304: ['1090'],
  305: ['1091'],
  309: ['1095'],
  312: ['1098'],
  315: ['1101'],
  317: ['1103'],
  320: ['1106'],
  328: ['1114'],
  323: ['1109'],
  430: ['1185'],
  401: ['1162'],
  404: ['1165'],
  405: ['1166'],
  406: ['1167'],
  410: ['1170'],
  415: ['1175'],
  416: ['1176'],
  418: ['1178'],
  431: ['1186'],
  432: ['1187', '1177', '417'],
  262: ['1057'],
};

const VITAMIN_D_IU_NUMBERS = ['1110', '324'] as const;

const MACRO_FIELDS: ReadonlySet<string> = new Set(CNF_MACRO_FIELDS);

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
  for (const { code, field, unit } of CNF_NUTRIENT_COLUMNS) {
    if (MACRO_FIELDS.has(field)) {
      continue;
    }

    const codes = [...(FDC_CODES_BY_CNF_CODE[code] ?? []), String(code)];
    const amount = read(codes, unit);
    if (amount !== undefined) {
      micros[field] = amount;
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
