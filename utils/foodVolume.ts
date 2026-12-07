export const VOLUME_UNIT_IDS = ['ml', 'l', 'tsp', 'tbsp', 'cup', 'fl_oz'] as const;

export type VolumeUnit = (typeof VOLUME_UNIT_IDS)[number];

export type VolumeUnitSystem = 'metric' | 'imperial';

export type VolumeEntry = {
  enteredUnit?: VolumeUnit;
  enteredAmount?: number;
  gramsPerMl?: number;
};

export const VOLUME_UNITS: Record<VolumeUnitSystem, readonly VolumeUnit[]> = {
  metric: ['ml', 'l', 'tsp', 'tbsp', 'cup'],
  imperial: ['ml', 'tsp', 'tbsp', 'cup', 'fl_oz'],
};

export const ML_PER_UNIT: Record<VolumeUnitSystem, Record<VolumeUnit, number>> = {
  metric: { ml: 1, l: 1000, tsp: 5, tbsp: 15, cup: 250, fl_oz: 29.5735 },
  imperial: { ml: 1, l: 1000, tsp: 4.92892, tbsp: 14.7868, cup: 236.588, fl_oz: 29.5735 },
};

export const MIN_GRAMS_PER_ML = 0.05;
export const MAX_GRAMS_PER_ML = 3;
export const WATER_GRAMS_PER_ML = 1;

export function isPlausibleGramsPerMl(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= MIN_GRAMS_PER_ML &&
    value <= MAX_GRAMS_PER_ML
  );
}

export function isVolumeUnit(value: unknown): value is VolumeUnit {
  return typeof value === 'string' && (VOLUME_UNIT_IDS as readonly string[]).includes(value);
}

export function parseVolumeUnit(value: string | null | undefined): VolumeUnit | undefined {
  return isVolumeUnit(value) ? value : undefined;
}

function isNonNegativeFinite(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function unitMl(unit: VolumeUnit, system: VolumeUnitSystem): number {
  return ML_PER_UNIT[system]?.[unit] ?? 0;
}

export function volumeToMl(amount: number, unit: VolumeUnit, system: VolumeUnitSystem): number {
  if (!isNonNegativeFinite(amount)) {
    return 0;
  }

  return amount * unitMl(unit, system);
}

export function volumeToGrams(
  amount: number,
  unit: VolumeUnit,
  system: VolumeUnitSystem,
  gramsPerMl: number
): number {
  if (!isNonNegativeFinite(gramsPerMl)) {
    return 0;
  }

  return volumeToMl(amount, unit, system) * gramsPerMl;
}

export function gramsToVolume(
  grams: number,
  unit: VolumeUnit,
  system: VolumeUnitSystem,
  gramsPerMl: number
): number {
  if (!isPositiveFinite(gramsPerMl) || !isNonNegativeFinite(grams)) {
    return 0;
  }

  const factor = unitMl(unit, system);
  if (factor <= 0) {
    return 0;
  }

  return grams / gramsPerMl / factor;
}

export function densityFromMeasure(
  grams: number,
  amount: number,
  unit: VolumeUnit,
  system: VolumeUnitSystem
): number | undefined {
  if (!isPositiveFinite(grams) || !isPositiveFinite(amount)) {
    return undefined;
  }

  const ml = volumeToMl(amount, unit, system);
  if (!isPositiveFinite(ml)) {
    return undefined;
  }

  const density = grams / ml;
  return isPlausibleGramsPerMl(density) ? density : undefined;
}

export function defaultVolumeAmount(unit: VolumeUnit): number {
  switch (unit) {
    case 'ml':
      return 100;
    case 'l':
      return 1;
    case 'tsp':
      return 1;
    case 'tbsp':
      return 1;
    case 'cup':
      return 1;
    case 'fl_oz':
      return 8;
  }
}
