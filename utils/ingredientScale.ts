const SCALED_KEYS = [
  'referenceGrams',
  'calories',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'sugar',
  'saturatedFat',
  'sodium',
  'alcohol',
  'potassium',
  'magnesium',
  'zinc',
] as const;

type ScaledKey = (typeof SCALED_KEYS)[number];

export type ScalableIngredient = {
  amount: number;
  referenceGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
} & Partial<
  Record<
    Exclude<ScaledKey, 'referenceGrams' | 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber'>,
    number
  >
>;

export function rescaleIngredient<T extends ScalableIngredient>(item: T, nextAmount: number): T {
  if (!Number.isFinite(nextAmount) || nextAmount <= 0 || !(item.amount > 0)) {
    return { ...item, amount: nextAmount };
  }

  const ratio = nextAmount / item.amount;
  const scaled: Record<string, number> = {};
  for (const key of SCALED_KEYS) {
    const current = item[key];
    if (typeof current === 'number') {
      scaled[key] = current * ratio;
    }
  }

  return { ...item, ...scaled, amount: nextAmount };
}
