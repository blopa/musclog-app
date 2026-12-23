import {
  countSelected,
  ensureSelected,
  selectedValues,
  setSelectionValue,
  startingFoodAmount,
  startingRecipeGrams,
  toggleSelection,
} from '@/components/nutrition/mealPicker/pickerSelection';

describe('picker selections', () => {
  it('starts unselected, keeps the starting value and flips on each toggle', () => {
    const first = toggleSelection({}, 'rice', () => 100);
    const second = toggleSelection(first, 'rice', () => 999);

    expect(first.rice).toEqual({ selected: true, value: 100 });
    expect(second.rice).toEqual({ selected: false, value: 100 });
  });

  it('keeps the selected flag when the value changes and selects an untouched entry', () => {
    const picked = toggleSelection({}, 'rice', () => 100);

    expect(setSelectionValue(picked, 'rice', 250).rice).toEqual({ selected: true, value: 250 });
    expect(setSelectionValue({}, 'oats', 40).oats).toEqual({ selected: true, value: 40 });
  });

  it('counts only selected entries', () => {
    const picked = toggleSelection(
      toggleSelection({}, 'a', () => 1),
      'b',
      () => 1
    );

    expect(countSelected(toggleSelection(picked, 'a', () => 1))).toBe(1);
  });

  it('selects an entry without losing a value it already has, and lists the selected values', () => {
    const picked = ensureSelected({}, 'rice', () => 100);
    const off = toggleSelection(setSelectionValue(picked, 'rice', 250), 'rice', () => 0);

    expect(selectedValues(off)).toEqual([]);
    expect(selectedValues(ensureSelected(off, 'rice', () => 100))).toEqual([250]);
  });

  it('starts a food at one serving or 100 grams', () => {
    expect(startingFoodAmount({ resolvedNutritionBasis: 'per_serving' })).toEqual({ amount: 1 });
    expect(startingFoodAmount({ resolvedNutritionBasis: 'per_100g' })).toEqual({ amount: 100 });
  });

  it('starts a recipe at one serving when it is counted in servings, else at the whole recipe', () => {
    expect(
      startingRecipeGrams({ resolvedNutritionBasis: 'per_serving', recipeServingsCount: 4 }, 2000)
    ).toBe(500);
    expect(startingRecipeGrams({ resolvedNutritionBasis: 'per_recipe' }, 2000)).toBe(2000);
    expect(startingRecipeGrams({ resolvedNutritionBasis: 'per_gram' }, 900)).toBe(900);
  });
});
