import {
  defaultVolumeAmount,
  densityFromMeasure,
  gramsToVolume,
  isPlausibleGramsPerMl,
  parseVolumeUnit,
  VOLUME_UNITS,
  type VolumeEntry,
  volumeToGrams,
  type VolumeUnit,
  type VolumeUnitSystem,
  WATER_GRAMS_PER_ML,
} from '@/utils/foodVolume';

export type NutritionBasis = 'per_100g' | 'per_serving';

export type AmountUnitChoice = 'mass' | VolumeUnit;

export type FoodAmountValue = VolumeEntry & { amount: number };

export type QuickSize = { label: string; value: number };

export function mealGramsQuickSizes(totalGrams: number): QuickSize[] {
  if (!(totalGrams > 0)) {
    return [];
  }

  return [
    { label: '½×', value: Math.round(totalGrams * 0.5) },
    { label: '1×', value: totalGrams },
    { label: '1½×', value: Math.round(totalGrams * 1.5) },
    { label: '2×', value: totalGrams * 2 },
  ];
}

export const VOLUME_UNIT_LABEL_KEYS = {
  ml: 'food.volume.units.ml',
  l: 'food.volume.units.l',
  tsp: 'food.volume.units.tsp',
  tbsp: 'food.volume.units.tbsp',
  cup: 'food.volume.units.cup',
  fl_oz: 'food.volume.units.fl_oz',
} as const satisfies Record<VolumeUnit, `food.volume.units.${VolumeUnit}`>;

export const VOLUME_STEP: Record<VolumeUnit, number> = {
  ml: 10,
  l: 0.25,
  tsp: 0.5,
  tbsp: 0.5,
  cup: 0.25,
  fl_oz: 1,
};

const VOLUME_FRACTION_DIGITS = 2;
const GRAMS_FRACTION_DIGITS = 2;

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;

  return Math.round(value * factor) / factor;
}

export function amountChoicesFor(
  basis: NutritionBasis,
  system: VolumeUnitSystem
): readonly AmountUnitChoice[] {
  return basis === 'per_100g' ? ['mass', ...VOLUME_UNITS[system]] : [];
}

export function densityInUse(
  foodGramsPerMl: number | null | undefined,
  draftGramsPerMl: number | undefined
): number {
  if (draftGramsPerMl !== undefined && isPlausibleGramsPerMl(draftGramsPerMl)) {
    return draftGramsPerMl;
  }

  return isPlausibleGramsPerMl(foodGramsPerMl) ? foodGramsPerMl : WATER_GRAMS_PER_ML;
}

export function densityNeedsSaving(
  foodGramsPerMl: number | null | undefined,
  inUse: number
): boolean {
  return !isPlausibleGramsPerMl(foodGramsPerMl) || foodGramsPerMl !== inUse;
}

export function gramsPerUnit(
  gramsPerMl: number,
  unit: VolumeUnit,
  system: VolumeUnitSystem
): number {
  return volumeToGrams(1, unit, system, gramsPerMl);
}

export function densityFromGramsPerUnit(
  grams: number,
  unit: VolumeUnit,
  system: VolumeUnitSystem
): number | undefined {
  return densityFromMeasure(grams, 1, unit, system);
}

export function volumeEntry(params: {
  amount: number;
  unit: VolumeUnit;
  system: VolumeUnitSystem;
  gramsPerMl: number;
  saveDensity: boolean;
}): FoodAmountValue {
  const amount = Number.isFinite(params.amount) && params.amount > 0 ? params.amount : 0;

  return {
    amount: roundTo(
      volumeToGrams(amount, params.unit, params.system, params.gramsPerMl),
      GRAMS_FRACTION_DIGITS
    ),
    enteredUnit: params.unit,
    enteredAmount: amount,
    ...(params.saveDensity ? { gramsPerMl: params.gramsPerMl } : {}),
  };
}

export function switchToVolume(params: {
  grams: number | undefined;
  unit: VolumeUnit;
  system: VolumeUnitSystem;
  gramsPerMl: number;
  saveDensity: boolean;
}): FoodAmountValue {
  const converted =
    params.grams === undefined
      ? 0
      : roundTo(
          gramsToVolume(params.grams, params.unit, params.system, params.gramsPerMl),
          VOLUME_FRACTION_DIGITS
        );

  return volumeEntry({
    amount: converted > 0 ? converted : defaultVolumeAmount(params.unit),
    unit: params.unit,
    system: params.system,
    gramsPerMl: params.gramsPerMl,
    saveDensity: params.saveDensity,
  });
}

export function sanitizeVolumeEntry(
  entry: VolumeEntry | null | undefined
): VolumeEntry | undefined {
  const enteredUnit = parseVolumeUnit(entry?.enteredUnit);
  const enteredAmount = entry?.enteredAmount;
  const hasAmount =
    typeof enteredAmount === 'number' && Number.isFinite(enteredAmount) && enteredAmount > 0;
  const gramsPerMl = isPlausibleGramsPerMl(entry?.gramsPerMl) ? entry?.gramsPerMl : undefined;

  const volume = {
    ...(enteredUnit && hasAmount ? { enteredUnit, enteredAmount } : {}),
    ...(gramsPerMl !== undefined ? { gramsPerMl } : {}),
  };

  return Object.keys(volume).length > 0 ? volume : undefined;
}
