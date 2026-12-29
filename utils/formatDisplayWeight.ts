import { formatAppDecimal, formatAppInteger } from 'platework/src/utils/formatAppNumber';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { Units } from '@/constants/settings';

import { gramsToDisplay, kgToDisplay } from './unitConversion';

const WEIGHT_DISPLAY_ROUNDING_TOLERANCE = 0.00012;

export function displayWeightKgNumeric(storedKg: number, units: Units): number {
  const d = kgToDisplay(storedKg, units);
  return d % 1 === 0 ? d : roundToDecimalPlaces(d + WEIGHT_DISPLAY_ROUNDING_TOLERANCE, 1);
}

export function formatDisplayWeightKg(locale: string, units: Units, kg: number): string {
  const rounded = displayWeightKgNumeric(kg, units);
  return rounded % 1 === 0
    ? formatAppInteger(locale, Math.round(rounded))
    : formatAppDecimal(locale, rounded, 1);
}

export function formatDisplayPlateWeightKg(locale: string, units: Units, kg: number): string {
  const d = kgToDisplay(kg, units);
  return formatAppDecimal(
    locale,
    roundToDecimalPlaces(d + WEIGHT_DISPLAY_ROUNDING_TOLERANCE, 2),
    2
  );
}

export function formatDisplayGrams(locale: string, units: Units, gramWeight: number): string {
  const d = gramsToDisplay(gramWeight, units);
  return d % 1 === 0
    ? formatAppInteger(locale, Math.round(d))
    : formatAppDecimal(locale, roundToDecimalPlaces(d, 1), 1);
}
