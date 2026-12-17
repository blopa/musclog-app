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
import { FoodAliasService } from '@/database/services/FoodAliasService';
import { MealService } from '@/database/services/MealService';
import { candidateNames } from '@/utils/mealItems';

import {
  favoriteCandidates,
  findSavedMatches,
  loadSavedLibrary,
  partialCandidates,
  savedRow,
} from '../savedItemMatch';

const makeFood = (name: string, isFavorite = false) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = 250;
      record.protein = 8;
      record.carbs = 40;
      record.fat = 6;
      record.fiber = 2;
      record.source = 'custom';
      record.isFavorite = isFavorite;
    })
  );

const makeMeal = (name: string, foodId: string, isFavorite = false) =>
  MealService.createMealFromFoods(name, [{ foodId, amount: 300 }], undefined, false, undefined, {
    isFavorite,
  });

const names = (items: string[]) => items.map((name) => ({ name }));

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('savedItemMatch', () => {
  it('loads no library when there is no meal and no own food', async () => {
    expect(await loadSavedLibrary()).toBeNull();
  });

  it('matches a saved meal and a food by exact name, the meal winning a shared name', async () => {
    const pizzaFood = await makeFood('Pizza');
    const oats = await makeFood('Oats');
    await makeMeal('Pizza', pizzaFood.id);

    const library = await loadSavedLibrary();
    expect(library).not.toBeNull();

    const [meal] = await findSavedMatches(names(['pizza']), library!);
    expect(meal).toMatchObject({ kind: 'meal' });

    const [food] = await findSavedMatches(names(['oats']), library!);
    expect(food).toMatchObject({ kind: 'food', id: oats.id, favorite: false });
  });

  it('matches a plural said against a singular saved name and the reverse', async () => {
    const pancakeFood = await makeFood('Pancake mix');
    await makeMeal('Pancakes', pancakeFood.id);
    const tomato = await makeFood('Tomato');
    const berries = await makeFood('Berries');
    const egg = await makeFood('Egg');

    const library = await loadSavedLibrary();
    const found = await findSavedMatches(names(['pancake', 'tomatoes', 'berry', 'eggs']), library!);

    expect(found[0]).toMatchObject({ kind: 'meal' });
    expect(found[1]).toMatchObject({ kind: 'food', id: tomato.id });
    expect(found[2]).toMatchObject({ kind: 'food', id: berries.id });
    expect(found[3]).toMatchObject({ kind: 'food', id: egg.id });
  });

  it('does not match a partial name in findSavedMatches', async () => {
    const milk = await makeFood('Milk');
    await makeMeal('Rice pudding', milk.id);

    const library = await loadSavedLibrary();
    const [match] = await findSavedMatches(names(['rice']), library!);

    expect(match).toBeUndefined();
  });

  it('lists a non-favorite saved meal and a favorite food as partial candidates', async () => {
    const pizzaRolls = await makeFood('Pizza rolls');
    const frozen = await makeFood('Frozen pizza', true);
    const homemade = await makeFood('Dough');
    await makeMeal('Homemade pizza', homemade.id);
    await makeFood('Pizza', false);
    await makeMeal('Pizza rolls meal', pizzaRolls.id);

    const library = await loadSavedLibrary();
    const candidates = partialCandidates(names(['pizza']), library!);
    const ids = candidates.map((candidate) => candidate.id);

    expect(
      candidates.find((candidate) => candidateNames(candidate).includes('Homemade pizza'))
    ).toBeDefined();
    expect(ids).toContain(frozen.id);
    expect(ids).not.toContain(pizzaRolls.id);
  });

  it('keeps favorite meals and favorite foods only as favorite candidates', async () => {
    const favFood = await makeFood('Yogurt', true);
    const plainFood = await makeFood('Apple');
    await makeMeal('Favorite bowl', plainFood.id, true);
    await makeMeal('Plain bowl', plainFood.id, false);

    const library = await loadSavedLibrary();
    const candidates = favoriteCandidates(library!);

    expect(candidates.map((candidate) => candidate.id)).toContain(favFood.id);
    expect(candidates.map((candidate) => candidateNames(candidate)[0])).toContain('Favorite bowl');
    expect(candidates.map((candidate) => candidateNames(candidate)[0])).not.toContain('Plain bowl');
    expect(candidates.map((candidate) => candidate.id)).not.toContain(plainFood.id);
  });

  it('prefers a remembered pick over an exact name', async () => {
    await makeFood('Oats');
    const porridge = await makeFood('Porridge');
    await FoodAliasService.remember([{ name: 'oats', foodId: porridge.id }]);

    const library = await loadSavedLibrary();
    const [match] = await findSavedMatches(names(['oats']), library!);

    expect(match).toMatchObject({ kind: 'food', id: porridge.id });
  });

  it('uses the said grams for a food row and 100 g when none are said and never logged', async () => {
    const food = await makeFood('Lentils');

    const said = await savedRow({ kind: 'food', id: food.id }, 150);
    expect(said).toMatchObject({ foodId: food.id, grams: 150 });

    const unsaid = await savedRow({ kind: 'food', id: food.id }, undefined);
    expect(unsaid).toMatchObject({ foodId: food.id, grams: 100 });
  });

  it('gives a saved meal row its meal id and scales the nutrients with the grams', async () => {
    const food = await makeFood('Chicken');
    const meal = await makeMeal('Chicken plate', food.id);

    const small = await savedRow({ kind: 'meal', id: meal.id }, 150);
    const large = await savedRow({ kind: 'meal', id: meal.id }, 300);

    expect(small).toMatchObject({ mealId: meal.id, grams: 150 });
    expect(large).toMatchObject({ mealId: meal.id, grams: 300 });
    expect(large!.kcal).toBeGreaterThan(0);
    expect(small!.kcal).toBeCloseTo(large!.kcal / 2, 1);
  });
});
