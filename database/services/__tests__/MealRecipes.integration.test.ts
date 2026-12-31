jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import Food from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import MealFood from '@/database/models/MealFood';
import MealSubrecipe from '@/database/models/MealSubrecipe';
import {
  MealService,
  RecipeNestingError,
  type SaveMealFields,
} from '@/database/services/MealService';
import { resolveMeals, withMealTotals } from '@/database/services/mealResolution';

const askToContinue = jest.fn(async () => false);

const food = (name: string, calories: number, protein = 0, carbs = 0, fat = 0) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = calories;
      record.protein = protein;
      record.carbs = carbs;
      record.fat = fat;
      record.fiber = 0;
    })
  );

const fields = (name: string, extra: Partial<SaveMealFields> = {}): SaveMealFields => ({
  name,
  description: '',
  nutritionBasis: 'per_recipe',
  recipeServingsCount: 1,
  ...extra,
});

async function totalsOf(meal: Meal) {
  return (await resolveMeals([meal.id])).get(meal.id)!.totalNutrients;
}

const live = Q.where('deleted_at', Q.eq(null));

describe('recipes: editable amounts, volume, nesting', () => {
  it('keeps the same row when an amount is edited and stores what was typed', async () => {
    const tomatoes = await food('Diced tomatoes', 20);
    const meal = await MealService.saveMeal(null, fields('Lasagna'), [
      { kind: 'food', foodId: tomatoes.id, amount: 400 },
    ]);
    const [row] = await meal.mealFoods.fetch();

    await MealService.saveMeal(meal.id, fields('Lasagna'), [
      {
        kind: 'food',
        mealFoodId: row.id,
        foodId: tomatoes.id,
        amount: 800,
        enteredUnit: 'ml',
        enteredAmount: 800,
      },
    ]);

    const rows = await meal.mealFoods.fetch();
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(row.id);
    expect(rows[0].amount).toBe(800);
    expect(rows[0].enteredUnit).toBe('ml');
    expect(rows[0].enteredAmount).toBe(800);
    expect((await totalsOf(meal)).calories).toBeCloseTo(160);
  });

  it('applies adds, edits and removals in one batch', async () => {
    const a = await food('A', 100);
    const b = await food('B', 200);
    const c = await food('C', 300);
    const meal = await MealService.saveMeal(null, fields('Mixed'), [
      { kind: 'food', foodId: a.id, amount: 100 },
      { kind: 'food', foodId: b.id, amount: 100 },
    ]);
    const [rowA] = (await meal.mealFoods.fetch()).filter((row) => row.foodId === a.id);

    const batch = jest.spyOn(database, 'batch');
    await MealService.saveMeal(meal.id, fields('Mixed'), [
      { kind: 'food', mealFoodId: rowA.id, foodId: a.id, amount: 50 },
      { kind: 'food', foodId: c.id, amount: 100 },
    ]);
    const batchCalls = batch.mock.calls.length;
    batch.mockRestore();

    expect(batchCalls).toBe(1);
    const liveRows = await meal.mealFoods.extend(live).fetch();
    expect(liveRows.map((row) => [row.foodId, row.amount]).sort()).toEqual(
      [
        [a.id, 50],
        [c.id, 100],
      ].sort()
    );
    expect((await totalsOf(meal)).calories).toBeCloseTo(50 + 300);
  });

  it('refuses a save with no ingredients or a bad amount without touching the meal', async () => {
    const a = await food('A2', 100);
    const meal = await MealService.saveMeal(null, fields('Safe'), [
      { kind: 'food', foodId: a.id, amount: 100 },
    ]);

    await expect(MealService.saveMeal(meal.id, fields('Safe'), [])).rejects.toThrow();
    await expect(
      MealService.saveMeal(meal.id, fields('Safe 2'), [
        { kind: 'food', foodId: a.id, amount: Number.NaN },
      ])
    ).rejects.toThrow();

    const reloaded = await database.get<Meal>('meals').find(meal.id);
    expect(reloaded.name).toBe('Safe');
    expect(await reloaded.mealFoods.extend(live).fetchCount()).toBe(1);
  });

  it('saves a confirmed density on the food in the same write', async () => {
    const oil = await food('Olive oil', 884);

    await MealService.saveMeal(
      null,
      fields('Dressing'),
      [{ kind: 'food', foodId: oil.id, amount: 14, enteredUnit: 'tbsp', enteredAmount: 1 }],
      [{ foodId: oil.id, gramsPerMl: 0.92 }]
    );

    const reloaded = await database.get<Food>('foods').find(oil.id);
    expect(reloaded.gramsPerMl).toBe(0.92);
    await expect(
      MealService.saveMeal(
        null,
        fields('Bad density'),
        [{ kind: 'food', foodId: oil.id, amount: 14 }],
        [{ foodId: oil.id, gramsPerMl: 40 }]
      )
    ).rejects.toThrow();
  });

  it('uses a recipe inside another recipe as a live link', async () => {
    const tomato = await food('Tomato', 20);
    const oil = await food('Oil', 900);
    const beans = await food('Beans', 100);
    const sauce = await MealService.saveMeal(null, fields('Spaghetti sauce'), [
      { kind: 'food', foodId: tomato.id, amount: 1000 },
      { kind: 'food', foodId: oil.id, amount: 100 },
    ]);
    const sauceTotals = await totalsOf(sauce);
    expect(sauceTotals.calories).toBeCloseTo(200 + 900);

    const chili = await MealService.saveMeal(null, fields('Chili'), [
      { kind: 'food', foodId: beans.id, amount: 400 },
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 550 },
    ]);

    const expected = 400 + (sauceTotals.calories * 550) / 1100;
    expect((await totalsOf(chili)).calories).toBeCloseTo(expected);

    const resolved = await MealService.resolveMeal(chili.id);
    expect(resolved?.issues).toEqual([]);
    expect(resolved?.rawGrams).toBeCloseTo(950);
    const flatCalories = (resolved?.lines ?? []).reduce((sum, line) => {
      const per100 = { [tomato.id]: 20, [oil.id]: 900, [beans.id]: 100 }[line.foodId] ?? 0;
      return sum + (per100 * line.amount) / 100;
    }, 0);
    expect(flatCalories).toBeCloseTo(expected);

    const [sauceRow] = await sauce.mealFoods.extend(Q.where('food_id', oil.id)).fetch();
    await MealService.saveMeal(sauce.id, fields('Spaghetti sauce'), [
      { kind: 'food', foodId: tomato.id, amount: 1000 },
      { kind: 'food', mealFoodId: sauceRow.id, foodId: oil.id, amount: 200 },
    ]);
    const editedSauce = await totalsOf(sauce);
    expect(editedSauce.calories).toBeCloseTo(200 + 1800);
    const chiliAfter = await totalsOf(chili);
    expect(chiliAfter.calories).toBeCloseTo(400 + (editedSauce.calories * 550) / 1200);
  });

  it('refuses a recipe inside itself and a loop through another recipe', async () => {
    const a = await food('A3', 100);
    const sauce = await MealService.saveMeal(null, fields('Sauce 2'), [
      { kind: 'food', foodId: a.id, amount: 100 },
    ]);
    const chili = await MealService.saveMeal(null, fields('Chili 2'), [
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 50 },
    ]);

    const loop = MealService.saveMeal(sauce.id, fields('Sauce 2'), [
      { kind: 'subrecipe', subrecipeMealId: chili.id, amountGrams: 50 },
    ]);
    await expect(loop).rejects.toBeInstanceOf(RecipeNestingError);
    await expect(loop).rejects.toMatchObject({ reason: 'cycle' });
    await expect(
      MealService.saveMeal(sauce.id, fields('Sauce 2'), [
        { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 50 },
      ])
    ).rejects.toMatchObject({ reason: 'cycle' });

    const candidates = await MealService.getSubrecipeCandidates(sauce.id);
    expect(candidates.map((meal) => meal.id)).not.toContain(chili.id);
    expect(candidates.map((meal) => meal.id)).not.toContain(sauce.id);
  });

  it('pairs each meal with its totals, and zeroes for one that no longer resolves', async () => {
    const oats = await food('Oats', 400);
    const meal = await MealService.saveMeal(null, fields('Porridge'), [
      { kind: 'food', foodId: oats.id, amount: 50 },
    ]);

    const paired = await withMealTotals([meal, { id: 'missing' }]);

    expect(paired.map((entry) => entry.totals.calories)).toEqual([200, 0]);
    expect(paired[0].meal).toBe(meal);
  });

  it('keeps counting a recipe that was deleted from My Meals', async () => {
    const a = await food('A4', 100);
    const sauce = await MealService.saveMeal(null, fields('Sauce 3'), [
      { kind: 'food', foodId: a.id, amount: 100 },
    ]);
    const chili = await MealService.saveMeal(null, fields('Chili 3'), [
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 100 },
    ]);
    const before = await totalsOf(chili);

    await expect(MealService.getRecipesUsing(sauce.id)).resolves.toHaveLength(1);
    await MealService.deleteMeal(sauce.id);

    expect((await totalsOf(chili)).calories).toBeCloseTo(before.calories);
    const resolved = await MealService.resolveMeal(chili.id);
    expect(resolved?.lines.map((line) => line.foodId)).toEqual([a.id]);
    expect(resolved?.issues).toEqual([]);
  });

  it('copies nested recipes and entered units when a recipe is duplicated', async () => {
    const a = await food('A5', 100);
    const sauce = await MealService.saveMeal(null, fields('Sauce 4'), [
      { kind: 'food', foodId: a.id, amount: 100 },
    ]);
    const chili = await MealService.saveMeal(null, fields('Chili 4'), [
      { kind: 'food', foodId: a.id, amount: 30, enteredUnit: 'tbsp', enteredAmount: 2 },
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 60 },
    ]);

    const copy = await MealService.duplicateMeal(chili.id, 'Chili copy');

    const rows = await copy.mealFoods.extend(live).fetch();
    expect(rows[0].enteredUnit).toBe('tbsp');
    const subs = await copy.subrecipes.extend(live).fetch();
    expect(subs.map((row) => [row.subrecipeMealId, row.amountG])).toEqual([[sauce.id, 60]]);
  });

  it('carries nested recipes, densities and entered units through a backup round trip', async () => {
    const oil = await food('Oil 6', 900);
    await database.write(() =>
      oil.update((record) => {
        record.gramsPerMl = 0.91;
      })
    );
    const sauce = await MealService.saveMeal(null, fields('Sauce 6'), [
      { kind: 'food', foodId: oil.id, amount: 14, enteredUnit: 'tbsp', enteredAmount: 1 },
    ]);
    const chili = await MealService.saveMeal(null, fields('Chili 6'), [
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 7 },
    ]);
    const dump = await dumpDatabase();

    await database.write(() => database.unsafeResetDatabase());
    await restoreDatabase(dump, { askToContinue });

    const restoredOil = await database.get<Food>('foods').find(oil.id);
    expect(restoredOil.gramsPerMl).toBe(0.91);
    const rows = await database.get<MealFood>('meal_foods').query(live).fetch();
    expect(rows.find((row) => row.enteredUnit === 'tbsp')?.enteredAmount).toBe(1);
    const subs = await database.get<MealSubrecipe>('meal_subrecipes').query(live).fetch();
    expect(subs.map((row) => [row.mealId, row.subrecipeMealId, row.amountG])).toEqual([
      [chili.id, sauce.id, 7],
    ]);
    const restoredChili = await database.get<Meal>('meals').find(chili.id);
    expect((await totalsOf(restoredChili)).calories).toBeCloseTo((900 * 14) / 100 / 2, 3);
  });

  it('rejects creating a new recipe that exceeds MAX_RECIPE_DEPTH', async () => {
    const base = await food('Base', 100);
    let current = await MealService.saveMeal(null, fields('Level 0'), [
      { kind: 'food', foodId: base.id, amount: 100 },
    ]);

    for (let depth = 1; depth <= 5; depth++) {
      current = await MealService.saveMeal(null, fields(`Level ${depth}`), [
        { kind: 'subrecipe', subrecipeMealId: current.id, amountGrams: 100 },
      ]);
    }

    const tooDeep = MealService.saveMeal(null, fields('Level 6'), [
      { kind: 'subrecipe', subrecipeMealId: current.id, amountGrams: 100 },
    ]);

    await expect(tooDeep).rejects.toBeInstanceOf(RecipeNestingError);
    await expect(tooDeep).rejects.toMatchObject({ reason: 'depth' });
  });
});
