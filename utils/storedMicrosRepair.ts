import type { MicrosData } from '@/database/models/Food';
import { microCeilingGrams } from '@/utils/microCeilings';
import { type MicronutrientKey, microToGrams } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

const { perServingFactor, legacyZeroMinKeys } = nutritionRules.storedMicros;

const UNUSED_IN_1X: ReadonlySet<string> = new Set([
  'zinc',
  'vitaminK',
  'vitaminC',
  'vitaminB12',
  'vitaminA',
  'vitaminE',
  'thiamin',
  'selenium',
  'vitaminB6',
  'pantothenicAcid',
  'niacin',
  'calcium',
  'iodine',
  'molybdenum',
  'vitaminD',
  'manganese',
  'magnesium',
  'folicAcid',
  'copper',
  'iron',
  'chromium',
  'caffeine',
  'cholesterol',
  'phosphorus',
  'chloride',
  'folate',
  'biotin',
  'sodium',
  'riboflavin',
  'potassium',
]);

export type StoredMicrosOwner = { typedByHand: boolean; isPerServing: boolean };

function dropUpgradeZeros(micros: Map<string, number>): boolean {
  const legacy = [...UNUSED_IN_1X].map((key) => micros.get(key));
  if (
    legacy.some((grams) => grams === undefined) ||
    legacy.filter((grams) => grams === 0).length < legacyZeroMinKeys
  ) {
    return false;
  }

  for (const key of UNUSED_IN_1X) {
    if (micros.get(key) === 0) {
      micros.delete(key);
    }
  }

  return true;
}

function mergeDuplicateMonoFat(micros: Map<string, number>): boolean {
  const monoFat = micros.get('monoFat');
  if (monoFat === undefined) {
    return false;
  }

  micros.delete('monoFat');
  if (!micros.has('monounsaturatedFat')) {
    micros.set('monounsaturatedFat', monoFat);
  }

  return true;
}

function fixImpossibleValues(micros: Map<string, number>, owner: StoredMicrosOwner): boolean {
  const allowance = owner.isPerServing ? perServingFactor : 1;
  let changed = false;

  for (const [key, grams] of micros) {
    const ceiling = microCeilingGrams(key);
    if (ceiling === undefined || grams <= ceiling * allowance) {
      continue;
    }

    const typed = owner.typedByHand ? microToGrams(key as MicronutrientKey, grams) : undefined;
    if (typed !== undefined && typed <= ceiling * allowance) {
      micros.set(key, typed);
    } else {
      micros.delete(key);
    }

    changed = true;
  }

  return changed;
}

export function repairStoredMicros(
  stored: MicrosData,
  owner: StoredMicrosOwner
): MicrosData | undefined {
  const micros = new Map(
    Object.entries(stored).filter((entry): entry is [string, number] => entry[1] !== undefined)
  );

  const droppedZeros = owner.typedByHand && dropUpgradeZeros(micros);
  const mergedFat = mergeDuplicateMonoFat(micros);
  const fixedValues = fixImpossibleValues(micros, owner);

  return droppedZeros || mergedFat || fixedValues ? Object.fromEntries(micros) : undefined;
}
