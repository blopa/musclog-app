import type Food from '@/database/models/Food';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import { subrecipeAmountGrams } from '@/utils/recipeGraph';

export type PickerSelection<T> = { selected: boolean; value: T };

export type PickerSelections<T> = Readonly<Record<string, PickerSelection<T>>>;

export function toggleSelection<T>(
  selections: PickerSelections<T>,
  id: string,
  initialValue: () => T
): PickerSelections<T> {
  const current = selections[id] ?? { selected: false, value: initialValue() };

  return { ...selections, [id]: { ...current, selected: !current.selected } };
}

export function setSelectionValue<T>(
  selections: PickerSelections<T>,
  id: string,
  value: T
): PickerSelections<T> {
  return { ...selections, [id]: { selected: selections[id]?.selected ?? true, value } };
}

export function ensureSelected<T>(
  selections: PickerSelections<T>,
  id: string,
  initialValue: () => T
): PickerSelections<T> {
  return {
    ...selections,
    [id]: { selected: true, value: selections[id]?.value ?? initialValue() },
  };
}

export function selectedValues<T>(selections: PickerSelections<T>): T[] {
  return Object.values(selections).flatMap((selection) =>
    selection.selected ? [selection.value] : []
  );
}

export function countSelected(selections: PickerSelections<unknown>): number {
  return Object.values(selections).filter((selection) => selection.selected).length;
}

export function startingFoodAmount(food: Pick<Food, 'resolvedNutritionBasis'>): FoodAmountValue {
  return { amount: food.resolvedNutritionBasis === 'per_serving' ? 1 : 100 };
}

export function startingRecipeGrams(
  recipe: {
    resolvedNutritionBasis: 'per_recipe' | 'per_serving' | 'per_gram';
    recipeServingsCount?: number;
  },
  referenceGrams: number
): number {
  if (recipe.resolvedNutritionBasis !== 'per_serving') {
    return referenceGrams;
  }

  return subrecipeAmountGrams({
    basis: 'per_serving',
    amount: 1,
    referenceGrams,
    recipeServingsCount: recipe.recipeServingsCount,
  });
}
