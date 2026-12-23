import type { QuickSize } from '@/utils/foodAmountEntry';
import { mealGramsQuickSizes } from '@/utils/foodAmountEntry';

export const COMMON_GRAM_WEIGHTS = [25, 50, 100, 200] as const;

export type QuickSizeInput = {
  isServing: boolean;
  quickSizes?: QuickSize[];
  referenceMealGrams?: number;
  shouldLoadPortions: boolean;
  databaseQuickSizes: QuickSize[];
  productServingQuickSize: QuickSize | null;
  productMeasureQuickSizes: QuickSize[];
  commonPortionQuickSizes: QuickSize[];
};

export function isFarEnough(candidateGrams: number, existingGrams: number[]): boolean {
  return existingGrams.every((g) => {
    const diff = Math.abs(candidateGrams - g);

    return diff / Math.max(candidateGrams, g) >= 0.2;
  });
}

function uniqueByValue(items: QuickSize[]): QuickSize[] {
  return items.filter(
    (item, index, list) => list.findIndex((other) => other.value === item.value) === index
  );
}

function nearestDistance(value: number, targets: number[]): number {
  return targets.reduce((best, target) => Math.min(best, Math.abs(value - target)), Infinity);
}

function pickFarEnoughSupplements(
  commonPortionQuickSizes: QuickSize[],
  existingGrams: number[]
): QuickSize[] {
  const ordered = [...commonPortionQuickSizes].sort(
    (a, b) => nearestDistance(a.value, existingGrams) - nearestDistance(b.value, existingGrams)
  );
  const picked: QuickSize[] = [];
  const combined = [...existingGrams];

  for (const candidate of ordered) {
    if (picked.length >= 2) {
      break;
    }

    if (!combined.includes(candidate.value) && isFarEnough(candidate.value, combined)) {
      picked.push(candidate);
      combined.push(candidate.value);
    }
  }

  return picked;
}

function selectSupplement(
  apiPortions: QuickSize[],
  existingGrams: number[],
  commonPortionQuickSizes: QuickSize[]
): QuickSize[] {
  if (apiPortions.length === 0) {
    return commonPortionQuickSizes;
  }

  if (apiPortions.length <= 2) {
    return pickFarEnoughSupplements(commonPortionQuickSizes, existingGrams);
  }

  if (apiPortions.length === 3 && !apiPortions.some((item) => item.value === 100)) {
    const entry = commonPortionQuickSizes.find((item) => item.value === 100);

    return entry ? [entry] : [];
  }

  return [];
}

export function selectQuickSizes(input: QuickSizeInput): QuickSize[] {
  const {
    isServing,
    quickSizes,
    referenceMealGrams,
    shouldLoadPortions,
    databaseQuickSizes,
    productServingQuickSize,
    productMeasureQuickSizes,
    commonPortionQuickSizes,
  } = input;

  if (isServing) {
    return [];
  }

  if (quickSizes !== undefined) {
    return quickSizes;
  }

  if (referenceMealGrams !== undefined) {
    return mealGramsQuickSizes(referenceMealGrams);
  }

  if (!shouldLoadPortions) {
    return [];
  }

  const apiPortions = uniqueByValue([
    ...(productServingQuickSize ? [productServingQuickSize] : []),
    ...productMeasureQuickSizes,
  ]);
  const existingGrams = uniqueByValue([...databaseQuickSizes, ...apiPortions]).map(
    (item) => item.value
  );
  const supplement = selectSupplement(apiPortions, existingGrams, commonPortionQuickSizes);

  return uniqueByValue([...databaseQuickSizes, ...apiPortions, ...supplement]);
}
