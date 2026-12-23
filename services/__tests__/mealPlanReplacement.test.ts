import type Food from '@/database/models/Food';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  applyMealPlanReplacement,
  type MealPlanDraft,
  mealPlanIngredientFromPickedFood,
  mealPlanNeedsNutritionReview,
} from '@/services/mealPlanReplacement';
import type {
  ResolvedMealPlan,
  ResolvedMealPlanIngredient,
} from '@/services/mealPlanIngredientResolution';

const nutrition = { calories: 88, protein: 2, carbs: 20, fat: 1, fiber: 2 };

const ingredient = (
  overrides: Partial<ResolvedMealPlanIngredient> = {}
): ResolvedMealPlanIngredient =>
  ({
    name: 'Oats',
    grams: 260,
    source: 'ai',
    externalId: null,
    nutritionPer100g: nutrition,
    nutritionStatus: 'ai-estimate',
    ...overrides,
  }) as ResolvedMealPlanIngredient;

const storedFood = (overrides: Record<string, unknown> = {}): Food =>
  ({
    id: 'food-oats',
    name: 'Rolled oats',
    deletedAt: null,
    resolvedNutritionBasis: 'per_100g',
    ...nutrition,
    ...overrides,
  }) as unknown as Food;

const localPick = (food: Food, source: 'local' | 'foundation' = 'local'): UnifiedFoodResult => ({
  id: food.id,
  name: food.name,
  description: '',
  source,
  _raw: food,
});

const offProduct = {
  product_name: 'Sweet corn',
  code: '3017620425035',
  nutriments: {
    'energy-kcal_100g': 88,
    proteins_100g: 2,
    carbohydrates_100g: 20,
    fat_100g: 1,
    fiber_100g: 2,
  },
};

const offPick = (overrides: Partial<UnifiedFoodResult> = {}): UnifiedFoodResult => ({
  id: '3017620425035',
  name: 'Sweet corn',
  description: '',
  source: 'openfood',
  _raw: offProduct as unknown as UnifiedFoodResult['_raw'],
  ...overrides,
});

const usdaFood = {
  fdcId: 171077,
  description: 'Rice',
  foodNutrients: [
    { nutrientNumber: '1008', value: 88 },
    { nutrientNumber: '1003', value: 2 },
    { nutrientNumber: '1005', value: 20 },
    { nutrientNumber: '1004', value: 1 },
    { nutrientNumber: '1079', value: 2 },
  ],
};

const usdaPick = (overrides: Partial<UnifiedFoodResult> = {}): UnifiedFoodResult => ({
  id: '171077',
  name: 'Rice',
  description: '',
  source: 'usda',
  _raw: usdaFood as unknown as UnifiedFoodResult['_raw'],
  ...overrides,
});

const plan = (...recipes: { id: string; ingredients: ResolvedMealPlanIngredient[] }[]) =>
  ({
    schema: 'musclog-meal-plan',
    version: 1,
    name: 'Week',
    recipes: recipes.map((recipe) => ({ name: recipe.id, servings: 1, ...recipe })),
    meals: [],
  }) as unknown as ResolvedMealPlan;

describe('mealPlanIngredientFromPickedFood', () => {
  it.each(['local', 'foundation'] as const)(
    'turns a per-100g %s food into an AI estimate keeping the amount',
    (source) => {
      const food = storedFood({ micros: { sugar: 1.5 } });
      const result = mealPlanIngredientFromPickedFood(ingredient(), localPick(food, source));
      expect(result).toEqual({
        ok: true,
        localFoodId: 'food-oats',
        ingredient: {
          name: 'Rolled oats',
          grams: 260,
          source: 'ai',
          externalId: null,
          nutritionStatus: 'ai-estimate',
          nutritionPer100g: nutrition,
          microsPer100g: { sugar: 1.5 },
        },
      });
    }
  );

  it('refuses a per-serving stored food', () => {
    expect(
      mealPlanIngredientFromPickedFood(
        ingredient(),
        localPick(storedFood({ resolvedNutritionBasis: 'per_serving' }))
      )
    ).toEqual({ ok: false, reason: 'perServing' });
  });

  it('refuses a deleted stored food', () => {
    expect(
      mealPlanIngredientFromPickedFood(
        ingredient(),
        localPick(storedFood({ deletedAt: new Date() }))
      )
    ).toEqual({ ok: false, reason: 'unsupported' });
  });

  it.each([
    ['calories above the schema limit', { calories: 5000 }],
    ['macros above the plausibility limit', { protein: 50, carbs: 50, fat: 10 }],
    ['fiber above total carbs', { fiber: 30, carbs: 20 }],
  ])('refuses a stored food with %s', (_, overrides) => {
    expect(
      mealPlanIngredientFromPickedFood(ingredient(), localPick(storedFood(overrides)))
    ).toEqual({ ok: false, reason: 'noNutrition' });
  });

  it('refuses a local pick without its stored row', () => {
    expect(
      mealPlanIngredientFromPickedFood(ingredient(), {
        id: 'food-oats',
        name: 'Rolled oats',
        description: '',
        source: 'local',
      })
    ).toEqual({ ok: false, reason: 'unsupported' });
  });

  it('builds a provider ingredient from an Open Food Facts product', () => {
    const result = mealPlanIngredientFromPickedFood(ingredient({ grams: 140 }), offPick());
    expect(result).toEqual({
      ok: true,
      ingredient: {
        name: 'Sweet corn',
        grams: 140,
        source: 'off',
        externalId: '3017620425035',
        nutritionStatus: 'provider',
        nutritionPer100g: nutrition,
        providerName: 'Sweet corn',
      },
    });
    expect(result).not.toHaveProperty('localFoodId');
  });

  it('builds a provider ingredient from a USDA food', () => {
    const result = mealPlanIngredientFromPickedFood(ingredient({ grams: 150 }), usdaPick());
    expect(result).toEqual({
      ok: true,
      ingredient: {
        name: 'Rice',
        grams: 150,
        source: 'usda',
        externalId: '171077',
        nutritionStatus: 'provider',
        nutritionPer100g: nutrition,
        providerName: 'Rice',
      },
    });
  });

  it.each(['abc', '123', '1'.repeat(25)])('refuses an Open Food Facts id %s', (id) => {
    expect(mealPlanIngredientFromPickedFood(ingredient(), offPick({ id }))).toEqual({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('refuses an Open Food Facts product without a raw record', () => {
    expect(mealPlanIngredientFromPickedFood(ingredient(), offPick({ _raw: undefined }))).toEqual({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('refuses an Open Food Facts product with implausible nutrition', () => {
    const raw = {
      product_name: 'Oil',
      code: '3017620425035',
      nutriments: { 'energy-kcal_100g': 5000 },
    };
    expect(
      mealPlanIngredientFromPickedFood(
        ingredient(),
        offPick({ _raw: raw as unknown as UnifiedFoodResult['_raw'] })
      )
    ).toEqual({ ok: false, reason: 'noNutrition' });
  });

  it.each(['0123', '12345678901'])('refuses a USDA id %s', (id) => {
    expect(mealPlanIngredientFromPickedFood(ingredient(), usdaPick({ id }))).toEqual({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('trims a picked name and cuts it to 120 characters', () => {
    const result = mealPlanIngredientFromPickedFood(
      ingredient(),
      offPick({ name: `  ${'a'.repeat(200)}  ` })
    );
    expect(result.ok && result.ingredient.name).toBe('a'.repeat(120));
  });

  it('falls back to the current name when the picked name is blank', () => {
    const result = mealPlanIngredientFromPickedFood(ingredient(), offPick({ name: '   ' }));
    expect(result.ok && result.ingredient.name).toBe('Oats');
  });

  it('refuses a CNF pick', () => {
    expect(
      mealPlanIngredientFromPickedFood(ingredient(), {
        id: 'cnf:1',
        name: 'Oats',
        description: '',
        source: 'cnf',
      })
    ).toEqual({ ok: false, reason: 'unsupported' });
  });
});

describe('applyMealPlanReplacement', () => {
  const oats = ingredient({ name: 'Oats' });
  const milk = ingredient({
    name: 'Milk',
    nutritionStatus: 'provider',
    source: 'off',
    externalId: '1234',
  });
  const rice = ingredient({ name: 'Rice' });
  const otherRecipeItem = ingredient({ name: 'Honey' });

  const makeDraft = (): MealPlanDraft => {
    const bowl = { id: 'bowl', ingredients: [oats, milk] };
    const side = { id: 'side', ingredients: [otherRecipeItem, rice] };
    return {
      plan: plan(bowl, side),
      localFoods: new Map<ResolvedMealPlanIngredient, string>([[oats, 'food-oats']]),
    };
  };

  it('replaces only the targeted ingredient and keeps every other object identity', () => {
    const draft = makeDraft();
    const replacement = { ok: true as const, ingredient: ingredient({ name: 'Quinoa' }) };
    const next = applyMealPlanReplacement(draft, { recipeId: 'bowl', index: 0 }, replacement);

    expect(next).not.toBe(draft);
    const [bowl, side] = next.plan.recipes;
    expect(bowl.ingredients[0]).toBe(replacement.ingredient);
    expect(bowl.ingredients[1]).toBe(milk);
    expect(side).toBe(draft.plan.recipes[1]);
    expect(side.ingredients[0]).toBe(otherRecipeItem);
    expect(side.ingredients[1]).toBe(rice);
  });

  it('drops the replaced local key and maps the new local food', () => {
    const draft = makeDraft();
    const replacement = {
      ok: true as const,
      ingredient: ingredient({ name: 'Rolled oats' }),
      localFoodId: 'food-quinoa',
    };
    const next = applyMealPlanReplacement(draft, { recipeId: 'bowl', index: 0 }, replacement);
    expect(next.localFoods.has(oats)).toBe(false);
    expect(next.localFoods.get(replacement.ingredient)).toBe('food-quinoa');
  });

  it('removes an earlier local pick when the replacement is online', () => {
    const draft = makeDraft();
    const online = {
      ok: true as const,
      ingredient: ingredient({ source: 'usda', externalId: '1', nutritionStatus: 'provider' }),
    };
    const next = applyMealPlanReplacement(draft, { recipeId: 'bowl', index: 0 }, online);
    expect(next.localFoods.size).toBe(0);
  });

  it.each([
    ['an unknown recipe', { recipeId: 'missing', index: 0 }],
    ['an index past the end', { recipeId: 'bowl', index: 9 }],
  ])('returns the same draft for %s', (_, target) => {
    const draft = makeDraft();
    expect(
      applyMealPlanReplacement(draft, target, {
        ok: true,
        ingredient: ingredient({ name: 'Quinoa' }),
      })
    ).toBe(draft);
  });

  it('does not mutate the input draft, its plan or its map', () => {
    const draft = makeDraft();
    const snapshotPlan = JSON.parse(JSON.stringify(draft.plan));
    const snapshotMap = new Map(draft.localFoods);
    applyMealPlanReplacement(
      draft,
      { recipeId: 'bowl', index: 0 },
      { ok: true, ingredient: ingredient({ name: 'Quinoa' }), localFoodId: 'food-quinoa' }
    );
    expect(JSON.parse(JSON.stringify(draft.plan))).toEqual(snapshotPlan);
    expect(draft.localFoods).toEqual(snapshotMap);
    expect(draft.localFoods.get(oats)).toBe('food-oats');
  });
});

describe('mealPlanNeedsNutritionReview', () => {
  it('is true when an unverified ingredient has no local food', () => {
    const oats = ingredient();
    expect(
      mealPlanNeedsNutritionReview({
        plan: plan({ id: 'bowl', ingredients: [oats] }),
        localFoods: new Map(),
      })
    ).toBe(true);
  });

  it('is false when every unverified ingredient is mapped to a local food', () => {
    const oats = ingredient();
    expect(
      mealPlanNeedsNutritionReview({
        plan: plan({ id: 'bowl', ingredients: [oats] }),
        localFoods: new Map([[oats, 'food-oats']]),
      })
    ).toBe(false);
  });

  it('is false when every ingredient is provider-verified', () => {
    const verified = ingredient({ nutritionStatus: 'provider', source: 'usda', externalId: '1' });
    expect(
      mealPlanNeedsNutritionReview({
        plan: plan({ id: 'bowl', ingredients: [verified] }),
        localFoods: new Map(),
      })
    ).toBe(false);
  });
});
