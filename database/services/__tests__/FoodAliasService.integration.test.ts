jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
/* eslint-disable simple-import-sort/imports -- Install the shared database mocks before importing services. */
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import Food from '@/database/models/Food';
import type FoodAlias from '@/database/models/FoodAlias';
import { FoodAliasService } from '@/database/services/FoodAliasService';
import { FoodService } from '@/database/services/FoodService';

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
