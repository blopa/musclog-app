import type { TFunction } from 'i18next';
import { parseStrictLocalizedNumber } from 'platework/src/utils/localizedDecimalInput';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { Units } from '@/constants/settings';
import { nutritionRules } from '@/utils/rules/nutrition';
import { cmToDisplay, displayToCm, displayToKg, kgToDisplay } from '@/utils/unitConversion';

export type BodyMeasure = 'weight' | 'height' | 'bodyFat';

const identity = (value: number) => value;

const BODY_MEASURES = {
  weight: {
    limits: nutritionRules.bodyLimits.weightKg,
    toMetric: displayToKg,
    toDisplay: kgToDisplay,
  },
  height: {
    limits: nutritionRules.bodyLimits.heightCm,
    toMetric: displayToCm,
    toDisplay: cmToDisplay,
  },
  bodyFat: {
    limits: nutritionRules.bodyLimits.bodyFatPercent,
    toMetric: identity,
    toDisplay: identity,
  },
} as const;

export function parseBodyText(text: string): number | null {
  return parseStrictLocalizedNumber(text.trim().replace(',', '.').replace(/\.$/, ''), '.');
}

export function isPlausibleBodyValue(measure: BodyMeasure, metricValue: number): boolean {
  const { min, max } = BODY_MEASURES[measure].limits;
  const value = roundToDecimalPlaces(metricValue, 1);

  return value >= min && value <= max;
}

export function isPlausibleBodyInput(measure: BodyMeasure, value: number, units: Units): boolean {
  return isPlausibleBodyValue(measure, BODY_MEASURES[measure].toMetric(value, units));
}

export function readBodyText(measure: BodyMeasure, text: string, units: Units): number | null {
  const typed = parseBodyText(text);

  return typed !== null && isPlausibleBodyInput(measure, typed, units)
    ? BODY_MEASURES[measure].toMetric(typed, units)
    : null;
}

export function isBodyTextWrong(
  measure: BodyMeasure,
  text: string,
  units: Units,
  { zeroIsUnset = false }: { zeroIsUnset?: boolean } = {}
): boolean {
  if (text.trim() === '' || (zeroIsUnset && parseBodyText(text) === 0)) {
    return false;
  }

  return readBodyText(measure, text, units) === null;
}

export function bodyDisplayRange(measure: BodyMeasure, units: Units): { min: number; max: number } {
  const { limits, toDisplay } = BODY_MEASURES[measure];

  return {
    min: Math.ceil(toDisplay(limits.min, units)),
    max: Math.floor(toDisplay(limits.max, units)),
  };
}

export function clampBodyDisplay(measure: BodyMeasure, value: number, units: Units): number {
  const { min, max } = bodyDisplayRange(measure, units);

  return Math.min(max, Math.max(min, value));
}

export function bodyRangeText(t: TFunction, measure: BodyMeasure, units: Units): string {
  const { min, max } = bodyDisplayRange(measure, units);

  const format = (value: number): string => {
    if (measure === 'weight') {
      return units === 'imperial'
        ? t('common.weightFormatLbs', { value })
        : t('common.weightFormatKg', { value });
    }

    if (measure === 'bodyFat') {
      return `${value}%`;
    }

    return units === 'imperial'
      ? t('common.heightFormatImperial', { feet: Math.floor(value / 12), inches: value % 12 })
      : t('common.heightFormatMetric', { value });
  };

  return t('common.bodyRange', { min: format(min), max: format(max) });
}
