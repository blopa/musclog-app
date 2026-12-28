import type { MicrosData } from '@/database/models/Food';
import { type MicronutrientKey, microToGrams } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

const CEILING_PER_100G: Readonly<Record<string, number>> = nutritionRules.microCeilingPer100g;

export function microCeilingGrams(
  key: string,
  tighterPer100g: Readonly<Record<string, number>> = {}
): number | undefined {
  const table = Object.hasOwn(tighterPer100g, key) ? tighterPer100g : CEILING_PER_100G;

  return Object.hasOwn(table, key) ? microToGrams(key as MicronutrientKey, table[key]) : undefined;
}

export function dropImpossibleMicros(micros: MicrosData): MicrosData {
  return Object.fromEntries(
    Object.entries(micros).filter(
      ([key, grams]) =>
        grams === undefined || grams <= (microCeilingGrams(key) ?? Number.POSITIVE_INFINITY)
    )
  );
}
