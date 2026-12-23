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

  const apiPortions: QuickSize[] = [];
  if (productServingQuickSize) {
    apiPortions.push(productServingQuickSize);
  }

  for (const measure of productMeasureQuickSizes) {
    if (!apiPortions.some((existing) => existing.value === measure.value)) {
      apiPortions.push(measure);
    }
  }

  const alreadyShown = uniqueByValue([...databaseQuickSizes, ...apiPortions]);

  const apiCount = apiPortions.length;
  let supplement: QuickSize[] = [];

  if (apiCount === 0) {
    supplement = commonPortionQuickSizes.filter(
      (candidate) => !alreadyShown.some((shown) => shown.value === candidate.value)
    );
  } else if (apiCount <= 2) {
    const existingGrams = alreadyShown.map((item) => item.value);
    const picked: QuickSize[] = [];
    while (picked.length < 2) {
      const combined = [...existingGrams, ...picked.map((item) => item.value)];
      const candidates = commonPortionQuickSizes.filter(
        (candidate) =>
          !alreadyShown.some((shown) => shown.value === candidate.value) &&
          !picked.some((item) => item.value === candidate.value) &&
          isFarEnough(candidate.value, combined)
      );
      if (candidates.length === 0) {
        break;
      }

      candidates.sort((a, b) => {
        const distA = Math.min(...existingGrams.map((g) => Math.abs(a.value - g)));
        const distB = Math.min(...existingGrams.map((g) => Math.abs(b.value - g)));

        return distA - distB;
      });
      picked.push(candidates[0]);
    }

    supplement = picked;
  } else if (apiCount === 3 && !apiPortions.some((item) => item.value === 100)) {
    const entry = commonPortionQuickSizes.find((item) => item.value === 100);
    if (entry && !alreadyShown.some((shown) => shown.value === 100)) {
      supplement = [entry];
    }
  }

  const result: QuickSize[] = uniqueByValue(databaseQuickSizes);
  for (const item of apiPortions) {
    if (!result.some((existing) => existing.value === item.value)) {
      result.push(item);
    }
  }

  for (const item of supplement) {
    if (!result.some((existing) => existing.value === item.value)) {
      result.push(item);
    }
  }

  return result;
}
