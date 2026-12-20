jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
jest.mock('@/utils/file', () => ({ createThumbnail: jest.fn() }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import MealSubrecipe from '@/database/models/MealSubrecipe';
import { MealService, type SaveMealFields } from '@/database/services/MealService';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import { buildMealShareEnvelope } from '@/database/share/buildMealShare';
import { MAX_RECIPE_DEPTH } from '@/utils/recipeGraph';
import { MusclogShareError, parseShareEnvelope } from '@/utils/share/shareEnvelope';
import { MEAL_SHARE_BASE_VERSION, MEAL_SHARE_NESTED_VERSION } from '@/utils/share/shareKinds';
import { resolveMeals } from '@/database/services/mealResolution';

async function totalsOf(meal: Meal) {
  return (await resolveMeals([meal.id])).get(meal.id)!.totalNutrients;
}

const live = Q.where('deleted_at', Q.eq(null));

const fields = (name: string): SaveMealFields => ({
  name,
  description: '',
  nutritionBasis: 'per_recipe',
  recipeServingsCount: 1,
});

const food = (name: string, calories: number) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = calories;
      record.protein = 0;
      record.carbs = 0;
      record.fat = 0;
      record.fiber = 0;
    })
  );

describe('sharing recipes with nested recipes and volume amounts', () => {
  it('includes ingredients at the maximum permitted nesting depth in the text tree', async () => {
    const rice = await food('Deep rice', 130);
    let meal = await MealService.saveMeal(null, fields('Deepest recipe'), [
      { kind: 'food', foodId: rice.id, amount: 100 },
    ]);
    for (let depth = 0; depth < MAX_RECIPE_DEPTH; depth += 1) {
      meal = await MealService.saveMeal(null, fields(`Parent ${depth}`), [
        { kind: 'subrecipe', subrecipeMealId: meal.id, amountGrams: 100 },
      ]);
    }

    let tree = (await resolveMeals([meal.id])).get(meal.id)!.textLines;
    for (let depth = 0; depth < MAX_RECIPE_DEPTH; depth += 1) {
      expect(tree).toHaveLength(1);
      expect(tree[0].kind).toBe('subrecipe');
      if (tree[0].kind !== 'subrecipe') throw new Error('Expected a subrecipe');
      tree = tree[0].children;
    }
    expect(tree).toEqual([
      expect.objectContaining({ kind: 'food', name: 'Deep rice', grams: 100 }),
    ]);
  });

  it('writes the base version for a recipe with no nested recipe', async () => {
    const rice = await food('Rice share', 130);
    const meal = await MealService.saveMeal(null, fields('Plain share'), [
      { kind: 'food', foodId: rice.id, amount: 200 },
    ]);

    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });

    expect(envelope.kindVersion).toBe(MEAL_SHARE_BASE_VERSION);
    expect(envelope.records).not.toHaveProperty('meal_subrecipes');
  });

  it('carries the nested recipe, the density and the entered unit to a new copy', async () => {
    const oil = await food('Oil share', 900);
    await database.write(() =>
      oil.update((record) => {
        record.gramsPerMl = 0.91;
      })
    );
    const sauce = await MealService.saveMeal(null, fields('Sauce share'), [
      { kind: 'food', foodId: oil.id, amount: 14, enteredUnit: 'tbsp', enteredAmount: 1 },
    ]);
    const chili = await MealService.saveMeal(null, fields('Chili share'), [
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 7 },
    ]);
    const expected = await totalsOf(chili);

    const { envelope } = await buildMealShareEnvelope(chili.id, { includeImage: false });
    const parsed = parseShareEnvelope(JSON.stringify(envelope));

    expect(parsed.kindVersion).toBe(MEAL_SHARE_NESTED_VERSION);
    expect(parsed.records.meals.map((row) => row.id).sort()).toEqual([chili.id, sauce.id].sort());
    expect(parsed.records.meal_subrecipes).toHaveLength(1);
    expect(parsed.records.foods[0].grams_per_ml).toBe(0.91);
    expect(parsed.summary.ingredients[0]).toMatchObject({ amount: 7, name: 'Sauce share' });

    const mealsBefore = await database.get<Meal>('meals').query(live).fetchCount();
    const result = await importShareEnvelope({ envelope: parsed });
    const mealsAfter = await database.get<Meal>('meals').query(live).fetchCount();

    expect(mealsAfter - mealsBefore).toBe(2);
    expect(result.rootId).toBeDefined();
    const copy = await database.get<Meal>('meals').find(result.rootId as string);
    const [link] = await database
      .get<MealSubrecipe>('meal_subrecipes')
      .query(Q.where('meal_id', copy.id), live)
      .fetch();
    expect(link.subrecipeMealId).not.toBe(sauce.id);
    expect(link.amountG).toBe(7);
    const copiedNutrients = await totalsOf(copy);
    expect(copiedNutrients.calories).toBeCloseTo(expected.calories, 3);
    const [copiedRow] = await (
      await database.get<Meal>('meals').find(link.subrecipeMealId)
    ).mealFoods.fetch();
    expect(copiedRow.enteredUnit).toBe('tbsp');
    expect(copiedRow.enteredAmount).toBe(1);
  });

  it('refuses an envelope newer than this build understands', async () => {
    const rice = await food('Rice newer', 130);
    const meal = await MealService.saveMeal(null, fields('Newer share'), [
      { kind: 'food', foodId: rice.id, amount: 100 },
    ]);
    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });
    const tooNew = JSON.stringify({ ...envelope, kindVersion: MEAL_SHARE_NESTED_VERSION + 1 });

    let code: string | undefined;
    try {
      parseShareEnvelope(tooNew);
    } catch (error) {
      expect(error).toBeInstanceOf(MusclogShareError);
      code = (error as MusclogShareError).code;
    }

    expect(['unsupported-envelope', 'unsupported-kind', 'unsupported-kind-version']).toContain(
      code
    );
  });
});
