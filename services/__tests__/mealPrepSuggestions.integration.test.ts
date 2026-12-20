jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { MealService } from '@/database/services/MealService';

import { mealPrep } from '../mealPrep';
import { getMealPrepSuggestions, rankMealPrepSuggestions } from '../mealPrepSuggestions';

const nutrition = { calories: 300, protein: 20, carbs: 30, fat: 10, fiber: 4 };
const common = {
  kind: 'recipe' as const,
  recipeId: 'recipe-1',
  name: 'Chickpea bowl',
  ingredients: ['Chickpeas', 'Basmati rice'],
  nutrientsPerServing: nutrition,
};
const slot = { date: '2026-12-20', mealType: 'lunch' as const };

describe('meal prep suggestion ranking', () => {
  it('chooses practical portions for a budget and describes why', () => {
    const suggestions = rankMealPrepSuggestions([common], {
      budget: { calories: 450, protein: 30, carbs: 45, fat: 15, fiber: 6 },
    });
    expect(suggestions).toEqual([
      expect.objectContaining({
        servings: 1.5,
        nutrients: { calories: 450, protein: 30, carbs: 45, fat: 15, fiber: 6 },
        reasons: ['budget-fit'],
      }),
    ]);
  });

  it('ranks available prepared food first at similar fit and never exceeds its stock', () => {
    const prepared = { ...common, kind: 'batch' as const, batchId: 'batch-1', available: 0.6 };
    const [best, recipe] = rankMealPrepSuggestions([common, prepared]);
    expect(best).toMatchObject({
      kind: 'batch',
      batchId: 'batch-1',
      servings: 0.5,
      reasons: ['prepared'],
    });
    expect(recipe).toMatchObject({ kind: 'recipe', servings: 1 });
    expect(rankMealPrepSuggestions([{ ...prepared, available: 0.1 }])).toEqual([]);
  });

  it('checks ingredients case-insensitively and ignores punctuation and diacritics', () => {
    const other = { ...common, recipeId: 'recipe-2', ingredients: ['Crème fraîche'] };
    const result = rankMealPrepSuggestions([other, common], {
      preferredIngredients: [' CHICKPEA ', 'chickpea'],
      excludedIngredients: ['creme-fraiche'],
    });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      recipeId: common.recipeId,
      reasons: ['preferred-ingredient'],
    });
  });

  it('offers swaps in stable order without reusing the supplied keys', () => {
    const a = { ...common, recipeId: 'a' };
    const b = { ...common, recipeId: 'b' };
    const [first, second] = rankMealPrepSuggestions([b, a]);
    expect([first.key, second.key]).toEqual(['recipe:a', 'recipe:b']);
    expect(rankMealPrepSuggestions([b, a], { omitKeys: [first.key], limit: 1 })).toEqual([second]);
  });
});

async function createRecipe(name: string, ingredient: string, servings = 1) {
  const food = await database.write(() =>
    database.get<Food>('foods').create((entry) => {
      entry.name = ingredient;
      entry.calories = nutrition.calories;
      entry.protein = nutrition.protein;
      entry.carbs = nutrition.carbs;
      entry.fat = nutrition.fat;
      entry.fiber = nutrition.fiber;
    })
  );
  return MealService.saveMeal(
    null,
    { name, description: '', nutritionBasis: 'per_recipe', recipeServingsCount: servings },
    [{ kind: 'food', foodId: food.id, amount: 100 * servings }]
  );
}

describe('getMealPrepSuggestions', () => {
  it('uses only unassigned stock, includes the reserved serving when swapping that slot, and makes no writes', async () => {
    const recipe = await createRecipe('Chickpea bowl', 'Chickpeas', 2);
    const batch = await mealPrep.createBatch({
      recipeId: recipe.id,
      multiplier: 1,
      servings: 2,
      cookedOn: slot.date,
    });
    const replaced = await mealPrep.saveReservation({ ...slot, batchId: batch.id, servings: 1.75 });
    const stateBefore = await mealPrep.list();

    expect(await getMealPrepSuggestions(slot)).toEqual([
      expect.objectContaining({
        batchId: batch.id,
        servings: 0.25,
        nutrients: expect.objectContaining({ calories: 75 }),
      }),
      expect.objectContaining({ recipeId: recipe.id, servings: 1, nutrients: nutrition }),
    ]);
    const result = await getMealPrepSuggestions({ ...slot, replacingReservationId: replaced.id });
    expect(result[0]).toMatchObject({ batchId: batch.id, servings: 1, nutrients: nutrition });
    const differentDayResult = await getMealPrepSuggestions({
      ...slot,
      date: '2026-12-21',
      replacingReservationId: replaced.id,
    });
    expect(differentDayResult[0]).toMatchObject({ batchId: batch.id, servings: 0.25 });

    expect(await mealPrep.list()).toEqual(stateBefore);
    expect(await database.get<NutritionLog>('nutrition_logs').query().fetch()).toHaveLength(0);
  });

  it('honors archived recipes, stored favorites, matching diary recency, exclusions, and pause', async () => {
    const saved = await createRecipe('Lentil bowl', 'Lentils');
    await MealService.toggleMealFavorite(saved.id);
    const recent = await createRecipe('Corn bowl', 'Corn');
    const archived = await createRecipe('Tofu soup', 'Tofu');
    await MealService.archiveMeal(archived.id);
    await database.write(() =>
      database.get<NutritionLog>('nutrition_logs').create((log) => {
        log.loggedMealName = recent.name;
        log.date = Date.now() - 3_600_000;
        log.type = 'lunch';
      })
    );

    const suggestions = await getMealPrepSuggestions(slot);
    expect(suggestions).toEqual([
      expect.objectContaining({ recipeId: saved.id, reasons: ['favorite'] }),
      expect.objectContaining({ recipeId: recent.id, reasons: ['recent'] }),
    ]);
    const filtered = await getMealPrepSuggestions({ ...slot, excludedIngredients: ['lentil'] });
    expect(filtered).toEqual([suggestions[1]]);
    await mealPrep.setPlanningEnabled(false);
    expect(await getMealPrepSuggestions(slot)).toEqual([]);
  });

  it('uses only the chosen date and meal budget for sizing', async () => {
    await createRecipe('Corn bowl', 'Corn');
    await mealPrep.saveBudgets({ date: slot.date, shares: { lunch: 40 } });
    await mealPrep.saveBudgets({ date: '2026-12-21', shares: { dinner: 60 } });
    const target = { calories: 450, protein: 30, carbs: 45, fat: 15, fiber: 6 };
    const preview = jest.spyOn(mealPrep, 'previewBudgets').mockResolvedValue({
      date: slot.date,
      shares: { lunch: 40 },
      allocations: { lunch: target },
      targets: target,
      unallocated: null,
    });
    try {
      expect((await getMealPrepSuggestions(slot))[0]).toMatchObject({
        servings: 1.5,
        nutrients: target,
        reasons: ['budget-fit'],
      });
      expect(preview).toHaveBeenCalledTimes(1);
      expect(preview).toHaveBeenCalledWith({ date: slot.date, shares: { lunch: 40 } });
      expect((await getMealPrepSuggestions({ ...slot, date: '2026-12-21' }))[0]?.servings).toBe(1);
      expect(preview).toHaveBeenCalledTimes(1);
    } finally {
      preview.mockRestore();
    }
  });

  it('rejects invalid calendar slots rather than silently ranking another day', async () => {
    await expect(getMealPrepSuggestions({ ...slot, date: '2026-02-31' })).rejects.toThrow(
      'valid meal slot'
    );
  });
});
