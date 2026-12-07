jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import { FoodDensityBackfill } from '@/database/services/FoodDensityBackfill';
import { FOUNDATION_FOOD_DENSITY_IDS, foundationFoodDensity } from '@/utils/foodDensity';

const createFood = (
  name: string,
  extra: { source?: string; externalId?: string; gramsPerMl?: number; deletedAt?: number }
) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = 10;
      record.protein = 0;
      record.carbs = 0;
      record.fat = 0;
      record.fiber = 0;
      record.source = extra.source as Food['source'];
      record.externalId = extra.externalId;
      record.gramsPerMl = extra.gramsPerMl;
      record.deletedAt = extra.deletedAt;
    })
  );

const reload = (id: string) => database.get<Food>('foods').find(id);

describe('FoodDensityBackfill', () => {
  const [knownId, otherKnownId] = FOUNDATION_FOOD_DENSITY_IDS;

  it('fills the density of a foundation food that has none', async () => {
    const food = await createFood('Milk', { source: 'foundation', externalId: knownId });

    const updated = await FoodDensityBackfill.run();

    expect(updated).toBeGreaterThanOrEqual(1);
    expect((await reload(food.id)).gramsPerMl).toBe(foundationFoodDensity(knownId));
  });

  it('never overwrites a density the person set', async () => {
    const food = await createFood('Milk', {
      source: 'foundation',
      externalId: otherKnownId,
      gramsPerMl: 0.42,
    });

    await FoodDensityBackfill.run();

    expect((await reload(food.id)).gramsPerMl).toBe(0.42);
  });

  it('leaves other sources, unknown ids and deleted foods alone', async () => {
    const custom = await createFood('My milk', { source: 'user', externalId: knownId });
    const unknown = await createFood('Mystery', { source: 'foundation', externalId: 'nope' });
    const deleted = await createFood('Old milk', {
      source: 'foundation',
      externalId: knownId,
      deletedAt: Date.now(),
    });

    await FoodDensityBackfill.run();

    expect((await reload(custom.id)).gramsPerMl ?? null).toBeNull();
    expect((await reload(unknown.id)).gramsPerMl ?? null).toBeNull();
    expect((await reload(deleted.id)).gramsPerMl ?? null).toBeNull();
  });

  it('is a no-op the second time', async () => {
    await createFood('Milk again', { source: 'foundation', externalId: knownId });

    await FoodDensityBackfill.run();
    const second = await FoodDensityBackfill.run();

    expect(second).toBe(0);
    const stillMissing = await database
      .get<Food>('foods')
      .query(
        Q.where('source', 'foundation'),
        Q.where('external_id', knownId),
        Q.where('grams_per_ml', null)
      )
      .fetchCount();
    expect(stillMissing).toBe(0);
  });
});
