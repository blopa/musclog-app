import convert from 'convert';

import type { Units } from '@/constants/settings';
import type { UserMetricType } from '@/database/models';

const WEIGHT_METRIC_TYPES: ReadonlySet<UserMetricType> = new Set([
  'weight',
  'muscle_mass',
  'lean_body_mass',
]);

const LENGTH_METRIC_TYPES: ReadonlySet<UserMetricType> = new Set([
  'height',
  'chest',
  'waist',
  'hips',
  'arms',
  'thighs',
  'calves',
  'neck',
  'shoulders',
]);

export function isWeightMetricType(type: string): boolean {
  return WEIGHT_METRIC_TYPES.has(type as UserMetricType);
}

export function isLengthMetricType(type: string): boolean {
  return LENGTH_METRIC_TYPES.has(type as UserMetricType);
}

export function metricValueToDisplay(value: number, type: string, units: Units): number {
  if (isWeightMetricType(type)) {
    return kgToDisplay(value, units);
  }

  if (isLengthMetricType(type)) {
    return cmToDisplay(value, units);
  }

  return value;
}

export function displayValueToMetric(value: number, type: string, units: Units): number {
  if (isWeightMetricType(type)) {
    return displayToKg(value, units);
  }

  if (isLengthMetricType(type)) {
    return displayToCm(value, units);
  }

  return value;
}

export function metricDisplayUnit(
  type: string,
  units: Units,
  storedUnit?: string
): string | undefined {
  if (isWeightMetricType(type)) {
    return units === 'imperial' ? 'lbs' : 'kg';
  }

  if (isLengthMetricType(type)) {
    return units === 'imperial' ? 'in' : 'cm';
  }

  return storedUnit;
}

const METERS_PER_KILOMETER = 1000;
const METERS_PER_MILE = 1609.344;

export function getDistanceUnitLabel(units: Units): 'km' | 'mi' {
  return units === 'imperial' ? 'mi' : 'km';
}

export function metersToDisplayDistance(meters: number, units: Units): number {
  return meters / (units === 'imperial' ? METERS_PER_MILE : METERS_PER_KILOMETER);
}

export function displayDistanceToMeters(value: number, units: Units): number {
  return value * (units === 'imperial' ? METERS_PER_MILE : METERS_PER_KILOMETER);
}

export function paceSecondsPerDisplayUnit(
  distanceM: number,
  durationS: number,
  units: Units
): number | null {
  if (
    !Number.isFinite(distanceM) ||
    !Number.isFinite(durationS) ||
    distanceM <= 0 ||
    durationS <= 0
  ) {
    return null;
  }

  return durationS / metersToDisplayDistance(distanceM, units);
}

export type WeightUnitOverride = 'kg' | 'lbs';

export function isWeightUnitOverride(value: unknown): value is WeightUnitOverride {
  return value === 'kg' || value === 'lbs';
}

export function resolveWeightUnits({
  account,
  gym,
  exercise,
}: {
  account: Units;
  gym?: unknown;
  exercise?: unknown;
}): Units {
  let pinned: WeightUnitOverride | null = null;
  if (isWeightUnitOverride(exercise)) {
    pinned = exercise;
  } else if (isWeightUnitOverride(gym)) {
    pinned = gym;
  }

  if (pinned === null) {
    return account;
  }

  return pinned === 'lbs' ? 'imperial' : 'metric';
}

export function weightUnitOverrideFor(units: Units): WeightUnitOverride {
  return units === 'imperial' ? 'lbs' : 'kg';
}

export function kgToDisplay(kg: number, units: Units): number {
  if (units === 'imperial') {
    return convert(kg, 'kg').to('lb') as number;
  }

  return kg;
}

export function roundWeightForUnits(kg: number, units: Units): number {
  if (units === 'imperial') {
    return displayToKg(Math.round(kgToDisplay(kg, units)), units);
  }

  return Math.round(kg);
}

export function displayToKg(value: number, units: Units): number {
  if (units === 'imperial') {
    return convert(value, 'lb').to('kg') as number;
  }

  return value;
}

export function cmToDisplay(cm: number, units: Units): number {
  if (units === 'imperial') {
    return convert(cm, 'cm').to('in') as number;
  }

  return cm;
}

export function displayToCm(value: number, units: Units): number {
  if (units === 'imperial') {
    return convert(value, 'in').to('cm') as number;
  }

  return value;
}

export function gramsToDisplay(g: number, units: Units): number {
  if (units === 'imperial') {
    return convert(g, 'g').to('oz') as number;
  }

  return g;
}

export function displayToGrams(value: number, units: Units): number {
  if (units === 'imperial') {
    return convert(value, 'oz').to('g') as number;
  }

  return value;
}

export function getMassUnitLabel(units: Units): 'g' | 'oz' {
  return units === 'imperial' ? 'oz' : 'g';
}

export function storedWeightToKg(value: number, storedUnit?: string | null): number {
  if (storedUnit === 'lbs') {
    return convert(value, 'lb').to('kg') as number;
  }

  return value;
}

export function storedHeightToCm(value: number, storedUnit?: string | null): number {
  if (storedUnit === 'in') {
    return convert(value, 'in').to('cm') as number;
  }

  return value;
}

export function prepareMetricDataToSave<T extends Record<string, unknown>>(
  data: T,
  fields: { key: keyof T; type: 'weight' | 'length' | 'mass' }[],
  units: Units
): T {
  const result = { ...data };
  const mutableResult = result as Record<keyof T, unknown>;
  for (const { key, type } of fields) {
    const value = result[key];
    if (typeof value === 'number') {
      switch (type) {
        case 'weight':
          mutableResult[key] = displayToKg(value, units);
          break;
        case 'length':
          mutableResult[key] = displayToCm(value, units);
          break;
        case 'mass':
          mutableResult[key] = displayToGrams(value, units);
          break;
      }
    }
  }

  return result;
}

export function prepareMetricDataToDisplay<T extends Record<string, unknown>>(
  data: T,
  fields: { key: keyof T; type: 'weight' | 'length' | 'mass' }[],
  units: Units
): T {
  const result = { ...data };
  const mutableResult = result as Record<keyof T, unknown>;
  for (const { key, type } of fields) {
    const value = result[key];
    if (typeof value === 'number') {
      switch (type) {
        case 'weight':
          mutableResult[key] = kgToDisplay(value, units);
          break;
        case 'length':
          mutableResult[key] = cmToDisplay(value, units);
          break;
        case 'mass':
          mutableResult[key] = gramsToDisplay(value, units);
          break;
      }
    }
  }

  return result;
}

export function celsiusToDisplay(celsius: number, units: Units): number {
  return units === 'imperial' ? Math.round(((celsius * 9) / 5) * 100 + 3200) / 100 : celsius;
}

export function displayToCelsius(value: number, units: Units): number {
  return units === 'imperial' ? Math.round((((value - 32) * 5) / 9) * 100) / 100 : value;
}

export function getTemperatureUnitLabel(units: Units): '°C' | '°F' {
  return units === 'imperial' ? '°F' : '°C';
}
