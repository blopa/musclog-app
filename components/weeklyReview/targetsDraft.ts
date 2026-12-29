import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
} from 'platework/src/utils/localizedDecimalInput';

import type { EnergyUnit } from '@/constants/settings';
import type { NutritionTargets } from '@/database/services/NutritionTargetService';
import { goalCaloriesFromMacros } from '@/utils/carbsConvention';
import { displayToEnergyKcal, energyKcalAfterEdit, energyToDisplay } from '@/utils/energyUnit';

export const TARGET_FIELDS = ['totalCalories', 'protein', 'carbs', 'fats', 'fiber'] as const;
export type TargetField = (typeof TARGET_FIELDS)[number];
export type TargetsDraft = Record<TargetField, string>;

export const MACRO_CALORIE_MISMATCH_SHARE = 0.05;

const formatField = (value: number, locale: string) =>
  new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 1 }).format(value);

export function targetsDraftFrom(
  targets: NutritionTargets,
  locale: string,
  energyUnit: EnergyUnit = 'kcal'
): TargetsDraft {
  return Object.fromEntries(
    TARGET_FIELDS.map((field) => [
      field,
      field === 'totalCalories' && energyUnit !== 'kcal'
        ? formatField(Math.round(energyToDisplay(targets[field], energyUnit)), locale)
        : formatField(targets[field], locale),
    ])
  ) as TargetsDraft;
}

export type TargetsDraftReading = {
  targets: NutritionTargets | null;
  invalid: TargetField[];
  macroCalories: number | null;
  mismatch: boolean;
};

export function readTargetsDraft(
  draft: TargetsDraft,
  locale: string,
  energyUnit: EnergyUnit = 'kcal',
  initialCalories?: number
): TargetsDraftReading {
  const separator = getDecimalSeparator(locale);
  const values = Object.fromEntries(
    TARGET_FIELDS.map((field) => [field, parseStrictLocalizedNumber(draft[field], separator)])
  ) as Record<TargetField, number | null>;
  if (energyUnit !== 'kcal' && values.totalCalories != null && values.totalCalories > 0) {
    values.totalCalories =
      initialCalories != null
        ? energyKcalAfterEdit(initialCalories, values.totalCalories, energyUnit)
        : Math.round(displayToEnergyKcal(values.totalCalories, energyUnit));
  }

  const invalid = TARGET_FIELDS.filter(
    (field) => values[field] == null || (field === 'totalCalories' && values[field] <= 0)
  );
  const { protein, carbs, fats, fiber, totalCalories } = values;
  const macroCalories =
    protein != null && carbs != null && fats != null && fiber != null
      ? Math.round(goalCaloriesFromMacros({ protein, carbs, fats, fiber }))
      : null;
  const mismatch =
    macroCalories != null &&
    totalCalories != null &&
    totalCalories > 0 &&
    Math.abs(macroCalories - totalCalories) > totalCalories * MACRO_CALORIE_MISMATCH_SHARE;

  return {
    targets: invalid.length ? null : (values as NutritionTargets),
    invalid,
    macroCalories,
    mismatch,
  };
}
