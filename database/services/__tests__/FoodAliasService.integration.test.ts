jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import Food from '@/database/models/Food';
import type FoodAlias from '@/database/models/FoodAlias';
import { FoodAliasService } from '@/database/services/FoodAliasService';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';

const food = (name: string, nutritionBasis?: 'per_serving') =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = 130;
      record.protein = 3;
      record.carbs = 28;
      record.fat = 0.3;
      record.fiber = 0;
      if (nutritionBasis) {
        record.nutritionBasis = nutritionBasis;
      }
    })
  );

describe('FoodAliasService', () => {
  it('finds a remembered name regardless of case, accents and extra spaces', async () => {
    const creme = await food('Crème fraîche');

    await FoodAliasService.remember([{ name: '  Crème   Fraîche ', foodId: creme.id }]);

    await expect(FoodAliasService.findFoodIds(['creme fraiche'])).resolves.toEqual(
      new Map([['creme fraiche', creme.id]])
    );
  });

  it('matches exact names only, not word sets or stems', async () => {
    const rice = await food('Rice');
    await FoodAliasService.remember([{ name: 'rice', foodId: rice.id }]);

    await expect(FoodAliasService.findFoodIds(['fried rice', 'rices'])).resolves.toEqual(new Map());
  });

  it('keeps one live row per name and the newest pick wins', async () => {
    const first = await food('Rice A');
    const second = await food('Rice B');

    await FoodAliasService.remember([{ name: 'rice', foodId: first.id }]);
    await FoodAliasService.remember([{ name: 'Rice', foodId: second.id }]);

    await expect(FoodAliasService.findFoodIds(['rice'])).resolves.toEqual(
      new Map([['rice', second.id]])
    );
    const live = await database
      .get('food_aliases')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();
    expect(live).toHaveLength(1);
  });

  it('keeps only the last pick when one call names the same food twice', async () => {
    const first = await food('Oats A');
    const second = await food('Oats B');

    await FoodAliasService.remember([
      { name: 'oats', foodId: first.id },
      { name: 'oats', foodId: second.id },
    ]);

    await expect(FoodAliasService.findFoodIds(['oats'])).resolves.toEqual(
      new Map([['oats', second.id]])
    );
    const live = await database
      .get('food_aliases')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();
    expect(live).toHaveLength(1);
  });

  it('stores nothing for a name with nothing to key on', async () => {
    const rice = await food('Rice C');

    await FoodAliasService.remember([{ name: '   ', foodId: rice.id }]);

    const rows = await database.get('food_aliases').query().fetch();
    expect(rows).toHaveLength(0);
  });

  it('does not return a remembered food that was deleted', async () => {
    const rice = await food('Rice D');
    await FoodAliasService.remember([{ name: 'rice d', foodId: rice.id }]);

    await rice.markAsDeleted();

    await expect(FoodAliasService.findFoodIds(['rice d'])).resolves.toEqual(new Map());
  });

  it('does not return a remembered food that is counted per serving', async () => {
    const bar = await food('Protein bar', 'per_serving');
    await FoodAliasService.remember([{ name: 'protein bar', foodId: bar.id }]);

    await expect(FoodAliasService.findFoodIds(['protein bar'])).resolves.toEqual(new Map());
  });

  it('forgets the picks of a food when the food is deleted, and only those', async () => {
    const gone = await food('Rice G');
    const kept = await food('Rice H');
    await FoodAliasService.remember([
      { name: 'arroz', foodId: gone.id },
      { name: 'rice g', foodId: gone.id },
      { name: 'arroz integral', foodId: kept.id },
    ]);

    await FoodService.deleteFood(gone.id);

    const live = await database
      .get<FoodAlias>('food_aliases')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();
    expect(live.map(({ alias, foodId }) => [alias, foodId])).toEqual([['arroz integral', kept.id]]);
    await expect(FoodAliasService.findFoodIds(['arroz', 'arroz integral'])).resolves.toEqual(
      new Map([['arroz integral', kept.id]])
    );
  });

  it('carries remembered names through a backup round trip', async () => {
    const rice = await food('Rice E');
    await FoodAliasService.remember([{ name: 'brown rice', foodId: rice.id }]);
    const dump = await dumpDatabase();

    await database.write(() => database.unsafeResetDatabase());
    await restoreDatabase(dump);

    await expect(FoodAliasService.findFoodIds(['brown rice'])).resolves.toEqual(
      new Map([['brown rice', rice.id]])
    );
  });

  describe('saved meal picks', () => {
    const savedMeal = async (name: string) => {
      const rice = await food(`${name} rice`);

      return MealService.createMealFromFoods(name, [{ foodId: rice.id, amount: 100 }]);
    };

    const liveAliases = () =>
      database
        .get<FoodAlias>('food_aliases')
        .query(Q.where('deleted_at', Q.eq(null)))
        .fetch();

    it('returns a remembered meal as a meal pick, and leaves it out of the food ids', async () => {
      const pizza = await savedMeal('Pizza night');

      await FoodAliasService.remember([{ name: 'pizza', mealId: pizza.id }]);

      await expect(FoodAliasService.findPicks(['pizza'])).resolves.toEqual(
        new Map([['pizza', { kind: 'meal', id: pizza.id }]])
      );
      await expect(FoodAliasService.findFoodIds(['pizza'])).resolves.toEqual(new Map());
    });

    it('replaces a meal pick with a later food pick for the same name, keeping one live row', async () => {
      const pizza = await savedMeal('Pizza week');
      const slice = await food('Pizza slice');

      await FoodAliasService.remember([{ name: 'pizza', mealId: pizza.id }]);
      await FoodAliasService.remember([{ name: 'Pizza', foodId: slice.id }]);

      await expect(FoodAliasService.findPicks(['pizza'])).resolves.toEqual(
        new Map([['pizza', { kind: 'food', id: slice.id }]])
      );
      expect(await liveAliases()).toHaveLength(1);
    });

    it('forgets the picks of a meal when the meal is deleted', async () => {
      const pizza = await savedMeal('Pizza gone');
      await FoodAliasService.remember([{ name: 'pizza gone', mealId: pizza.id }]);

      await MealService.deleteMeal(pizza.id);

      await expect(FoodAliasService.findPicks(['pizza gone'])).resolves.toEqual(new Map());
      expect(await liveAliases()).toHaveLength(0);
    });

    it('does not return the pick of an archived meal', async () => {
      const pizza = await savedMeal('Pizza archived');
      await FoodAliasService.remember([{ name: 'pizza archived', mealId: pizza.id }]);
      await pizza.archive();

      await expect(FoodAliasService.findPicks(['pizza archived'])).resolves.toEqual(new Map());
    });

    it('carries a remembered meal pick through a backup round trip', async () => {
      const pizza = await savedMeal('Pizza backup');
      await FoodAliasService.remember([{ name: 'pizza backup', mealId: pizza.id }]);
      const dump = await dumpDatabase();

      await database.write(() => database.unsafeResetDatabase());
      await restoreDatabase(dump);

      await expect(FoodAliasService.findPicks(['pizza backup'])).resolves.toEqual(
        new Map([['pizza backup', { kind: 'meal', id: pizza.id }]])
      );
    });
  });

  it('restores an older backup that has no food alias table', async () => {
    const rice = await food('Rice F');
    await FoodAliasService.remember([{ name: 'white rice', foodId: rice.id }]);
    const dump = JSON.parse(await dumpDatabase());
    delete dump.food_aliases;
    dump._exportVersion = 38;

    await database.write(() => database.unsafeResetDatabase());
    await expect(restoreDatabase(JSON.stringify(dump))).resolves.toBeUndefined();

    const restored = await database.get<Food>('foods').query(Q.where('name', 'Rice F')).fetch();
    expect(restored).toHaveLength(1);
    await expect(FoodAliasService.findFoodIds(['white rice'])).resolves.toEqual(new Map());
  });
});
