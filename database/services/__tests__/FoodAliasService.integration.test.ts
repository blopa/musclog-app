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
import { nutritionRules } from '@/utils/rules/nutrition';

const askToContinue = jest.fn(async () => false);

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
    await restoreDatabase(dump, { askToContinue });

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
      await restoreDatabase(dump, { askToContinue });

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
    await expect(restoreDatabase(JSON.stringify(dump), { askToContinue })).resolves.toBe(true);

    const restored = await database.get<Food>('foods').query(Q.where('name', 'Rice F')).fetch();
    expect(restored).toHaveLength(1);
    await expect(FoodAliasService.findFoodIds(['white rice'])).resolves.toEqual(new Map());
  });
});

describe('FoodAliasService names and targets', () => {
  const liveAliases = () =>
    database
      .get<FoodAlias>('food_aliases')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();

  const savedMeal = async (name: string) => {
    const rice = await food(`${name} base`);

    return MealService.createMealFromFoods(name, [{ foodId: rice.id, amount: 100 }]);
  };

  const { maxPerTarget, maxNameLength } = nutritionRules.foodAliases;

  it('stores the typed name, trimmed with inner spaces collapsed, beside the key', async () => {
    const creme = await food('Crème fraîche typed');

    await FoodAliasService.remember([{ name: '  Crème    fraîche  ', foodId: creme.id }]);

    const [row] = await liveAliases();
    expect(row.alias).toBe('creme fraiche');
    expect(row.displayName).toBe('Crème fraîche');
  });

  it('overwrites the typed name when the same key is remembered again', async () => {
    const creme = await food('Crème again');
    await FoodAliasService.remember([{ name: 'crème fraîche', foodId: creme.id }]);

    await FoodAliasService.remember([{ name: 'CREME FRAICHE', foodId: creme.id }]);

    const rows = await liveAliases();
    expect(rows).toHaveLength(1);
    expect(rows[0].displayName).toBe('CREME FRAICHE');
  });

  it('lists a food target in creation order with the typed wording', async () => {
    const rice = await food('List food');
    const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
    try {
      await FoodAliasService.remember([{ name: 'Crème fraîche', foodId: rice.id }]);
      await FoodAliasService.add({ foodId: rice.id }, 'Arroz');
    } finally {
      now.mockRestore();
    }

    const { entries, ignoredReason } = await FoodAliasService.listFor({ foodId: rice.id });

    expect(entries.map(({ key, name }) => [key, name])).toEqual([
      ['creme fraiche', 'Crème fraîche'],
      ['arroz', 'Arroz'],
    ]);
    expect(ignoredReason).toBeNull();
  });

  it('shows the key with its first letter capitalized when no typed name was stored', async () => {
    const rice = await food('No display');
    await database.write(() =>
      database.get<FoodAlias>('food_aliases').create((record) => {
        record.alias = 'arroz integral';
        record.foodId = rice.id;
        record.mealId = undefined;
        record.createdAt = Date.now();
        record.updatedAt = Date.now();
      })
    );

    const { entries } = await FoodAliasService.listFor({ foodId: rice.id });

    expect(entries).toEqual([
      expect.objectContaining({ key: 'arroz integral', name: 'Arroz integral' }),
    ]);
  });

  it('keeps food and meal picks apart in listFor', async () => {
    const rice = await food('Split food');
    const pizza = await savedMeal('Split meal');
    await FoodAliasService.add({ foodId: rice.id }, 'arroz');
    await FoodAliasService.add({ mealId: pizza.id }, 'pizza');

    await expect(FoodAliasService.listFor({ foodId: rice.id })).resolves.toEqual(
      expect.objectContaining({ entries: [expect.objectContaining({ key: 'arroz' })] })
    );
    await expect(FoodAliasService.listFor({ mealId: pizza.id })).resolves.toEqual(
      expect.objectContaining({ entries: [expect.objectContaining({ key: 'pizza' })] })
    );
  });

  it('lists nothing for a deleted food or a deleted meal', async () => {
    const rice = await food('Deleted list food');
    const pizza = await savedMeal('Deleted list meal');
    await FoodAliasService.add({ foodId: rice.id }, 'arroz');
    await FoodAliasService.add({ mealId: pizza.id }, 'pizza');

    await FoodService.deleteFood(rice.id);
    await MealService.deleteMeal(pizza.id);

    await expect(FoodAliasService.listFor({ foodId: rice.id })).resolves.toEqual(
      expect.objectContaining({ entries: [] })
    );
    await expect(FoodAliasService.listFor({ mealId: pizza.id })).resolves.toEqual(
      expect.objectContaining({ entries: [] })
    );
  });

  it('reports a per-serving food as ignored, and still lists its names', async () => {
    const bar = await food('Bar list', 'per_serving');
    await FoodAliasService.add({ foodId: bar.id }, 'barrita');

    const { entries, ignoredReason } = await FoodAliasService.listFor({ foodId: bar.id });

    expect(ignoredReason).toBe('perServing');
    expect(entries.map(({ key }) => key)).toEqual(['barrita']);
  });

  it('reports an archived meal as ignored, and still lists its names', async () => {
    const pizza = await savedMeal('Archived list');
    await FoodAliasService.add({ mealId: pizza.id }, 'pizza vieja');
    await MealService.archiveMeal(pizza.id);

    const { entries, ignoredReason } = await FoodAliasService.listFor({ mealId: pizza.id });

    expect(ignoredReason).toBe('archivedMeal');
    expect(entries.map(({ key }) => key)).toEqual(['pizza vieja']);
  });

  it('adds a name, returns the entry and finds it again', async () => {
    const rice = await food('Add food');

    const result = await FoodAliasService.add({ foodId: rice.id }, '  Arroz   blanco ');

    expect(result).toEqual({
      ok: true,
      entry: expect.objectContaining({ key: 'arroz blanco', name: 'Arroz blanco' }),
    });
    await expect(FoodAliasService.findFoodIds(['arroz blanco'])).resolves.toEqual(
      new Map([['arroz blanco', rice.id]])
    );
  });

  it('refuses a blank name and writes nothing', async () => {
    const rice = await food('Blank add');

    await expect(FoodAliasService.add({ foodId: rice.id }, '   ')).resolves.toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(await liveAliases()).toHaveLength(0);
  });

  it('refuses a name longer than the rule allows', async () => {
    const rice = await food('Long add');

    await expect(
      FoodAliasService.add({ foodId: rice.id }, 'x'.repeat(maxNameLength + 1))
    ).resolves.toEqual({ ok: false, reason: 'tooLong' });
    expect(await liveAliases()).toHaveLength(0);
  });

  it('refuses the same name again for the same target in other case, accents or spacing', async () => {
    const rice = await food('Dup add');
    await FoodAliasService.add({ foodId: rice.id }, 'Crème fraîche');

    await expect(FoodAliasService.add({ foodId: rice.id }, 'creme   FRAICHE')).resolves.toEqual({
      ok: false,
      reason: 'duplicate',
    });
    expect(await liveAliases()).toHaveLength(1);
  });

  it('fits exactly maxPerTarget names and refuses the next one as a limit', async () => {
    const rice = await food('Limit food');
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    const names = Array.from({ length: maxPerTarget }, (_, i) => `item${letters[i]}`);

    for (const name of names) {
      await expect(FoodAliasService.add({ foodId: rice.id }, name)).resolves.toEqual(
        expect.objectContaining({ ok: true })
      );
    }

    await expect(FoodAliasService.add({ foodId: rice.id }, 'itemextra')).resolves.toEqual({
      ok: false,
      reason: 'limit',
    });
    expect(await liveAliases()).toHaveLength(maxPerTarget);
  });

  it('refuses a name another food uses as taken, and writes nothing', async () => {
    const first = await food('Owner food');
    const second = await food('Other food');
    await FoodAliasService.add({ foodId: first.id }, 'arroz');

    await expect(FoodAliasService.add({ foodId: second.id }, 'Arroz')).resolves.toEqual({
      ok: false,
      reason: 'taken',
      current: { kind: 'food', name: 'Owner food' },
    });
    expect(await liveAliases()).toHaveLength(1);
    await expect(FoodAliasService.findFoodIds(['arroz'])).resolves.toEqual(
      new Map([['arroz', first.id]])
    );
  });

  it('reports a name a meal uses as taken by the meal', async () => {
    const pizza = await savedMeal('Taken meal');
    const rice = await food('Taken by meal food');
    await FoodAliasService.add({ mealId: pizza.id }, 'pizza');

    await expect(FoodAliasService.add({ foodId: rice.id }, 'pizza')).resolves.toEqual({
      ok: false,
      reason: 'taken',
      current: { kind: 'meal', name: 'Taken meal' },
    });
  });

  it('repoints the same live row when replacing a taken name, in both directions', async () => {
    const rice = await food('Replace food');
    const pizza = await savedMeal('Replace meal');
    await FoodAliasService.add({ foodId: rice.id }, 'arroz');

    await expect(
      FoodAliasService.add({ mealId: pizza.id }, 'Arroz', { replace: true })
    ).resolves.toEqual(expect.objectContaining({ ok: true }));

    await expect(FoodAliasService.listFor({ foodId: rice.id })).resolves.toEqual(
      expect.objectContaining({ entries: [] })
    );
    await expect(FoodAliasService.listFor({ mealId: pizza.id })).resolves.toEqual(
      expect.objectContaining({ entries: [expect.objectContaining({ key: 'arroz' })] })
    );
    let rows = await liveAliases();
    expect(rows).toHaveLength(1);
    expect(rows[0].foodId).toBe('');
    await expect(FoodAliasService.findPicks(['arroz'])).resolves.toEqual(
      new Map([['arroz', { kind: 'meal', id: pizza.id }]])
    );

    await expect(
      FoodAliasService.add({ foodId: rice.id }, 'arroz', { replace: true })
    ).resolves.toEqual(expect.objectContaining({ ok: true }));
    rows = await liveAliases();
    expect(rows).toHaveLength(1);
    await expect(FoodAliasService.findFoodIds(['arroz'])).resolves.toEqual(
      new Map([['arroz', rice.id]])
    );
  });

  it('checks the limit before a taken name', async () => {
    const owner = await food('Limit owner');
    const full = await food('Limit full');
    await FoodAliasService.add({ foodId: owner.id }, 'arroz');
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    for (let i = 0; i < maxPerTarget; i++) {
      await FoodAliasService.add({ foodId: full.id }, `item${letters[i]}`);
    }

    await expect(FoodAliasService.add({ foodId: full.id }, 'arroz')).resolves.toEqual({
      ok: false,
      reason: 'limit',
    });
  });

  it('refuses to add to a deleted food or a deleted meal', async () => {
    const rice = await food('Gone add food');
    const pizza = await savedMeal('Gone add meal');
    await FoodService.deleteFood(rice.id);
    await MealService.deleteMeal(pizza.id);

    await expect(FoodAliasService.add({ foodId: rice.id }, 'arroz')).resolves.toEqual({
      ok: false,
      reason: 'notFound',
    });
    await expect(FoodAliasService.add({ mealId: pizza.id }, 'pizza')).resolves.toEqual({
      ok: false,
      reason: 'notFound',
    });
  });

  it('adds to an archived meal', async () => {
    const pizza = await savedMeal('Archived add');
    await MealService.archiveMeal(pizza.id);

    await expect(FoodAliasService.add({ mealId: pizza.id }, 'pizza')).resolves.toEqual(
      expect.objectContaining({ ok: true })
    );
  });

  it('soft-deletes one pick and leaves the others', async () => {
    const rice = await food('Remove food');
    const kept = await FoodAliasService.add({ foodId: rice.id }, 'arroz');
    const removed = await FoodAliasService.add({ foodId: rice.id }, 'arroz blanco');
    if (!kept.ok || !removed.ok) {
      throw new Error('setup add failed');
    }

    await FoodAliasService.remove(removed.entry.id);

    const rows = await database.get<FoodAlias>('food_aliases').query().fetch();
    const gone = rows.find((row) => row.id === removed.entry.id);
    expect(gone?.deletedAt).toBeTruthy();
    expect((await liveAliases()).map((row) => row.alias)).toEqual(['arroz']);
    await expect(FoodAliasService.findFoodIds(['arroz blanco'])).resolves.toEqual(new Map());
    await expect(FoodAliasService.findFoodIds(['arroz'])).resolves.toEqual(
      new Map([['arroz', rice.id]])
    );
  });

  it('resolves without throwing when a pick is removed twice or an unknown id is removed', async () => {
    const rice = await food('Twice remove');
    const added = await FoodAliasService.add({ foodId: rice.id }, 'arroz');
    if (!added.ok) {
      throw new Error('setup add failed');
    }

    await FoodAliasService.remove(added.entry.id);
    await expect(FoodAliasService.remove(added.entry.id)).resolves.toBeUndefined();
    await expect(FoodAliasService.remove('no-such-id')).resolves.toBeUndefined();
  });

  it('keeps the typed name through a backup round trip', async () => {
    const rice = await food('Backup display');
    await FoodAliasService.remember([{ name: 'Crème fraîche', foodId: rice.id }]);
    const dump = await dumpDatabase();

    await database.write(() => database.unsafeResetDatabase());
    await restoreDatabase(dump, { askToContinue });

    await expect(FoodAliasService.listFor({ foodId: rice.id })).resolves.toEqual(
      expect.objectContaining({
        entries: [expect.objectContaining({ key: 'creme fraiche', name: 'Crème fraîche' })],
      })
    );
  });

  it('restores a backup whose food alias rows lack display_name to the capitalized key', async () => {
    const rice = await food('Backup no display');
    await FoodAliasService.remember([{ name: 'Crème fraîche', foodId: rice.id }]);
    const dump = JSON.parse(await dumpDatabase());
    dump.food_aliases = dump.food_aliases.map((row: Record<string, unknown>) => {
      const { display_name: _omitted, ...rest } = row;

      return rest;
    });

    await database.write(() => database.unsafeResetDatabase());
    await restoreDatabase(JSON.stringify(dump), { askToContinue });

    await expect(FoodAliasService.listFor({ foodId: rice.id })).resolves.toEqual(
      expect.objectContaining({
        entries: [expect.objectContaining({ key: 'creme fraiche', name: 'Creme fraiche' })],
      })
    );
  });
});
