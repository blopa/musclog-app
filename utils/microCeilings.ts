import type { MicrosData } from '@/database/models/Food';
import { type MicronutrientKey, microToGrams } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

const CEILING_PER_100G: Readonly<Record<string, number>> =
  nutritionRules.storedMicros.ceilingPer100g;

export function microCeilingGrams(key: string): number | undefined {
  return Object.hasOwn(CEILING_PER_100G, key)
    ? microToGrams(key as MicronutrientKey, CEILING_PER_100G[key])
    : undefined;
}

export function dropImpossibleMicros(micros: MicrosData): MicrosData {
  return Object.fromEntries(
    Object.entries(micros).filter(
      ([key, grams]) =>
        grams === undefined || grams <= (microCeilingGrams(key) ?? Number.POSITIVE_INFINITY)
    )
  );
}
