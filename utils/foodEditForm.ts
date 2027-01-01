import { parseLocalizedDecimalString } from 'platework/src/utils/localizedDecimalInput';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { MicronutrientFormStrings } from '@/components/MicronutrientsExpandableSection';
import { MICRONUTRIENT_FORM_KEYS } from '@/constants/micronutrientFormKeys';
import type { EnergyUnit } from '@/constants/settings';
import type Food from '@/database/models/Food';
import {
  digestibleCarbs,
  manualEntryCarbsConvention,
  totalCarbsFromSource,
} from '@/utils/carbsConvention';
import { energyKcalAfterEdit, energyToDisplay } from '@/utils/energyUnit';
import type { MicrosData } from '@/utils/microsData';
import { microFromGrams, type MicronutrientKey, microToGrams } from '@/utils/nutrientUnits';

export const MICRO_FIELD_DECIMALS = 3;

export type FoodEditSource = Pick<
  Food,
  | 'name'
  | 'brand'
  | 'description'
  | 'barcode'
  | 'imageUrl'
  | 'isFavorite'
  | 'calories'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'fiber'
  | 'micros'
>;

export type FoodEditFields = {
  foodName: string;
  brand: string;
  description: string;
  barcode: string;
  imageUrl: string;
  isFavorite: boolean;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  micronutrients: MicronutrientFormStrings;
};

export type FoodEditOptions = {
  decimalSeparator: ',' | '.';
  energyUnit: EnergyUnit;
  includeFiberInCarbs: boolean;
};

export type FoodEditUpdates = {
  name?: string;
  brand?: string | null;
  description?: string | null;
  barcode?: string | null;
  imageUrl?: string | null;
  isFavorite?: boolean;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  micros?: MicrosData;
};

function toFieldString(value: number, decimalSeparator: ',' | '.', decimals = 2): string {
  return String(roundToDecimalPlaces(value, decimals)).replace('.', decimalSeparator);
}

function parseNonNegative(value: string, decimalSeparator: ',' | '.'): number {
  return Math.max(0, parseLocalizedDecimalString(value, decimalSeparator));
}

function microFieldString(
  key: MicronutrientKey,
  grams: unknown,
  decimalSeparator: ',' | '.'
): string {
  return typeof grams === 'number' && Number.isFinite(grams)
    ? toFieldString(microFromGrams(key, grams), decimalSeparator, MICRO_FIELD_DECIMALS)
    : '';
}

function displayEnergy(kcal: number, unit: EnergyUnit): number {
  const value = energyToDisplay(kcal, unit);
  return unit === 'kj' ? Math.round(value) : value;
}

type NutritionFieldValues = {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  micros?: Partial<Record<MicronutrientKey, number | undefined>>;
};

type NutritionFieldOptions = FoodEditOptions & { energyDecimals?: number };

type NutritionFieldStrings = Pick<
  FoodEditFields,
  'calories' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'micronutrients'
>;

function optionalFieldString(
  value: number | undefined,
  decimalSeparator: ',' | '.',
  decimals: number
): string {
  return value === undefined ? '' : toFieldString(value, decimalSeparator, decimals);
}

export function nutritionFieldStrings(
  values: NutritionFieldValues,
  options: NutritionFieldOptions
): NutritionFieldStrings {
  const { decimalSeparator, energyUnit, includeFiberInCarbs, energyDecimals = 2 } = options;
  const carbs =
    values.carbs === undefined || includeFiberInCarbs
      ? values.carbs
      : digestibleCarbs(values.carbs, values.fiber ?? 0);
  const micronutrients = Object.fromEntries(
    MICRONUTRIENT_FORM_KEYS.map((key) => [
      key,
      microFieldString(key, values.micros?.[key], decimalSeparator),
    ])
  ) as MicronutrientFormStrings;

  return {
    calories: optionalFieldString(
      values.calories === undefined ? undefined : displayEnergy(values.calories, energyUnit),
      decimalSeparator,
      energyDecimals
    ),
    protein: optionalFieldString(values.protein, decimalSeparator, 2),
    carbs: optionalFieldString(carbs, decimalSeparator, 2),
    fat: optionalFieldString(values.fat, decimalSeparator, 2),
    fiber: optionalFieldString(values.fiber, decimalSeparator, 2),
    micronutrients,
  };
}

export function foodEditFields(food: FoodEditSource, options: FoodEditOptions): FoodEditFields {
  return {
    foodName: food.name,
    brand: food.brand ?? '',
    description: food.description ?? '',
    barcode: food.barcode ?? '',
    imageUrl: food.imageUrl ?? '',
    isFavorite: food.isFavorite,
    ...nutritionFieldStrings(food, options),
  };
}

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function foodEditUpdates(
  food: FoodEditSource,
  initial: FoodEditFields,
  current: FoodEditFields,
  options: FoodEditOptions
): FoodEditUpdates {
  const { decimalSeparator, energyUnit, includeFiberInCarbs } = options;
  const changed = (key: Exclude<keyof FoodEditFields, 'micronutrients' | 'isFavorite'>) =>
    initial[key].trim() !== current[key].trim();
  const updates: FoodEditUpdates = {};

  if (changed('foodName')) {
    const name = current.foodName.trim();
    if (name !== '') {
      updates.name = name;
    }
  }

  if (changed('brand')) {
    updates.brand = trimmedOrNull(current.brand);
  }

  if (changed('description')) {
    updates.description = trimmedOrNull(current.description);
  }

  if (changed('barcode')) {
    updates.barcode = trimmedOrNull(current.barcode);
  }

  if (initial.imageUrl !== current.imageUrl) {
    updates.imageUrl = current.imageUrl.trim() === '' ? null : current.imageUrl;
  }

  if (initial.isFavorite !== current.isFavorite) {
    updates.isFavorite = current.isFavorite;
  }

  if (changed('calories')) {
    updates.calories = energyKcalAfterEdit(
      food.calories,
      parseNonNegative(current.calories, decimalSeparator),
      energyUnit
    );
  }

  if (changed('protein')) {
    updates.protein = parseNonNegative(current.protein, decimalSeparator);
  }

  if (changed('fat')) {
    updates.fat = parseNonNegative(current.fat, decimalSeparator);
  }

  const carbsChanged = changed('carbs');
  const fiberChanged = changed('fiber');
  if (carbsChanged || (!includeFiberInCarbs && fiberChanged)) {
    updates.carbs = totalCarbsFromSource(manualEntryCarbsConvention(includeFiberInCarbs), {
      carbs: parseNonNegative(current.carbs, decimalSeparator),
      fiber: fiberChanged ? parseNonNegative(current.fiber, decimalSeparator) : food.fiber,
    });
  }

  if (fiberChanged) {
    updates.fiber = parseNonNegative(current.fiber, decimalSeparator);
  }

  const changedMicroKeys = MICRONUTRIENT_FORM_KEYS.filter(
    (key) => initial.micronutrients[key].trim() !== current.micronutrients[key].trim()
  );
  if (changedMicroKeys.length > 0) {
    const micros: Record<string, number | undefined> = { ...food.micros };
    for (const key of changedMicroKeys) {
      const text = current.micronutrients[key].trim();
      if (text === '') {
        delete micros[key];
      } else {
        micros[key] = microToGrams(key, parseNonNegative(text, decimalSeparator));
      }
    }

    updates.micros = micros as MicrosData;
  }

  return updates;
}
