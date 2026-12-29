import type { Gender } from '@/database/models/User';
import { MICRO_DISPLAY_UNIT, microToGrams } from '@/utils/nutrientUnits';
import { type DietQualityRules, nutritionRules } from '@/utils/rules/nutrition';

import type { CoreMicroKey } from './types';

export const CORE_MICRO_KEYS: readonly CoreMicroKey[] = [
  'potassium',
  'calcium',
  'iron',
  'magnesium',
  'zinc',
  'vitaminA',
  'vitaminC',
  'vitaminD',
  'vitaminE',
  'vitaminK',
  'vitaminB12',
  'folate',
];

export type ResolvedMicroTarget = {
  unit: 'mg' | 'mcg';
  targetDisplay: number;
  targetGrams: number;
};

type AgeBracketKey = keyof DietQualityRules['microTargets'];

function selectAgeBracket(ageYears: number | null): AgeBracketKey {
  if (ageYears === null || !Number.isFinite(ageYears)) {
    return 'age19To30';
  }

  if (ageYears < 19) {
    return 'age16To18';
  }

  if (ageYears <= 30) {
    return 'age19To30';
  }

  if (ageYears <= 50) {
    return 'age31To50';
  }

  if (ageYears <= 70) {
    return 'age51To70';
  }

  return 'age71Plus';
}

// NIH Office of Dietary Supplements reference values: https://ods.od.nih.gov/
export function resolveMicroTargets(
  gender: Gender,
  ageYears: number | null,
  rules: DietQualityRules = nutritionRules.dietQuality
): Record<CoreMicroKey, ResolvedMicroTarget> {
  const bracket = rules.microTargets[selectAgeBracket(ageYears)];
  const result = {} as Record<CoreMicroKey, ResolvedMicroTarget>;

  for (const key of CORE_MICRO_KEYS) {
    let targetDisplay: number;

    if (gender === 'male') {
      targetDisplay = bracket.male[key];
    } else if (gender === 'female') {
      targetDisplay = bracket.female[key];
    } else {
      targetDisplay = (bracket.male[key] + bracket.female[key]) / 2;
    }

    result[key] = {
      unit: MICRO_DISPLAY_UNIT[key],
      targetDisplay,
      targetGrams: microToGrams(key, targetDisplay),
    };
  }

  return result;
}
