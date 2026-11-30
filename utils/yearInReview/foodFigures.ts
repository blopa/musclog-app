import type { Units } from '@/constants/settings';
import { kgToDisplay } from '@/utils/unitConversion';

/**
 * Protein in one cooked chicken breast. A product choice: roasted chicken breast is about 31 g of
 * protein per 100 g (USDA FoodData Central), and a medium cooked breast is around 130 g.
 */
export const PROTEIN_PER_CHICKEN_BREAST_G = 40;

export const PROTEIN_COMPARISONS = [
  { id: 'wheyBag', massKg: 0.8 },
  { id: 'cat', massKg: 4.5 },
  { id: 'bowlingBall', massKg: 7.3 },
  { id: 'barbell', massKg: 20 },
] as const;

export type ProteinComparisonId = (typeof PROTEIN_COMPARISONS)[number]['id'];

const MIN_COMPARISON_RATIO = 1.75;

export function proteinComparison(
  proteinG: number
): { id: ProteinComparisonId; count: number } | null {
  const massKg = proteinG / 1000;
  let pick: { id: ProteinComparisonId; count: number } | null = null;
  for (const object of PROTEIN_COMPARISONS) {
    const ratio = massKg / object.massKg;
    if (ratio >= MIN_COMPARISON_RATIO) {
      pick = { id: object.id, count: Math.round(ratio) };
    }
  }

  return pick;
}

export function chickenBreastsOf(proteinG: number): number {
  return Math.round(proteinG / PROTEIN_PER_CHICKEN_BREAST_G);
}

export function macroMassInUnits(grams: number, units: Units): number {
  return kgToDisplay(grams / 1000, units);
}

const WHOLE_NUMBER_FROM = 100;

export function massFractionDigits(display: number): 0 | 1 {
  return display >= WHOLE_NUMBER_FROM ? 0 : 1;
}
