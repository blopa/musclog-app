import {
  foodLogBasis,
  foodLogFromDraft,
  mismatchedMacroCalories,
  portionNutrition,
} from '@/utils/ingredientDraft';

const nutrition = { calories: 100, protein: 10, carbs: 10, fat: 2, fiber: 4 };

it('roundtrips AI net carbs without counting fiber twice; preserves linked total carbs', () => {
  const draft = {
    name: 'Test',
    grams: 150,
    nutritionPer100g: nutrition,
    origin: null,
    sourceLabel: 'Estimate',
  };
  const food = foodLogFromDraft(draft);
  expect(food).toMatchObject({ kcal: 150, protein: 15, carbs: 9, fat: 3, fiber: 6 });
  expect(foodLogBasis(food)).toEqual(nutrition);
  const own = foodLogFromDraft({ ...draft, origin: { foodId: 'food' } });
  expect(own).toMatchObject({ foodId: 'food', carbs: 15, fiber: 6 });
  expect(foodLogBasis(own)).toEqual(nutrition);
});

it('keeps canonical nutrition per 100 g and scales all five fields', () => {
  expect(portionNutrition(nutrition, 250)).toEqual({
    calories: 250,
    protein: 25,
    carbs: 25,
    fat: 5,
    fiber: 10,
  });
});

it('uses the same fiber-aware 30% macro calorie warning, including zero energy', () => {
  expect(mismatchedMacroCalories(nutrition)).toBeUndefined();
  expect(mismatchedMacroCalories({ ...nutrition, calories: 10 })).toBe(90);
  expect(mismatchedMacroCalories({ ...nutrition, calories: 200 })).toBe(90);
  expect(mismatchedMacroCalories({ ...nutrition, calories: 0 })).toBe(90);
  expect(
    mismatchedMacroCalories({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 })
  ).toBeUndefined();
});

it('carries per-100g micronutrients unchanged when the portion changes', () => {
  const drafted = foodLogFromDraft({
    name: 'Oats',
    grams: 250,
    nutritionPer100g: { calories: 100, protein: 3, carbs: 20, fat: 1, fiber: 2 },
    microsPer100g: { sugar: 2.5, sodium: 0.1 },
    origin: null,
    sourceLabel: 'Estimate',
  });
  expect(drafted.microsPer100g).toEqual({ sugar: 2.5, sodium: 0.1 });
});
