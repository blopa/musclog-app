import type { Gender } from '@/database/models/User';
import {
  type DietQualityMicroTargetSet,
  type DietQualityRules,
  nutritionRules,
} from '@/utils/rules/nutrition';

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

export const MICRO_UNIT_META: Record<
  CoreMicroKey,
  { unit: 'mg' | 'mcg'; gramsPerUnit: number; ruleField: keyof DietQualityMicroTargetSet }
> = {
  potassium: { unit: 'mg', gramsPerUnit: 1e-3, ruleField: 'potassiumMg' },
  calcium: { unit: 'mg', gramsPerUnit: 1e-3, ruleField: 'calciumMg' },
  iron: { unit: 'mg', gramsPerUnit: 1e-3, ruleField: 'ironMg' },
  magnesium: { unit: 'mg', gramsPerUnit: 1e-3, ruleField: 'magnesiumMg' },
  zinc: { unit: 'mg', gramsPerUnit: 1e-3, ruleField: 'zincMg' },
  vitaminA: { unit: 'mcg', gramsPerUnit: 1e-6, ruleField: 'vitaminAMcg' },
  vitaminC: { unit: 'mg', gramsPerUnit: 1e-3, ruleField: 'vitaminCMg' },
  vitaminD: { unit: 'mcg', gramsPerUnit: 1e-6, ruleField: 'vitaminDMcg' },
  vitaminE: { unit: 'mg', gramsPerUnit: 1e-3, ruleField: 'vitaminEMg' },
  vitaminK: { unit: 'mcg', gramsPerUnit: 1e-6, ruleField: 'vitaminKMcg' },
  vitaminB12: { unit: 'mcg', gramsPerUnit: 1e-6, ruleField: 'vitaminB12Mcg' },
  folate: { unit: 'mcg', gramsPerUnit: 1e-6, ruleField: 'folateMcg' },
};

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

/**
 * Resolves daily micronutrient reference targets (NIH ODS age/sex brackets) in both display
 * units and grams. When `ageYears` is null, silently defaults to the 19-30 adult table;
 * `'other'` gender uses the arithmetic midpoint of male and female targets.
 */
export function resolveMicroTargets(
  gender: Gender,
  ageYears: number | null,
  rules: DietQualityRules = nutritionRules.dietQuality
): Record<CoreMicroKey, ResolvedMicroTarget> {
  const bracket = rules.microTargets[selectAgeBracket(ageYears)];
  const result = {} as Record<CoreMicroKey, ResolvedMicroTarget>;

  for (const key of CORE_MICRO_KEYS) {
    const meta = MICRO_UNIT_META[key];
    let targetDisplay: number;

    if (gender === 'male') {
      targetDisplay = bracket.male[meta.ruleField];
    } else if (gender === 'female') {
      targetDisplay = bracket.female[meta.ruleField];
    } else {
      targetDisplay = (bracket.male[meta.ruleField] + bracket.female[meta.ruleField]) / 2;
    }

    result[key] = {
      unit: meta.unit,
      targetDisplay,
      targetGrams: targetDisplay * meta.gramsPerUnit,
    };
  }

  return result;
}
