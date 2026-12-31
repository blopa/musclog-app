jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import type { MicrosData } from '@/utils/microsData';
import { FoodMicrosRepair } from '@/database/services/FoodMicrosRepair';

const CREATED_AT = 1_700_000_000_000;

const seedRow = (name: string) => usdaFoundationFoods.find((row) => row.name === name)!;

const createFood = (
  source: string | undefined,
  micros: MicrosData | undefined,
  extra: {
    externalId?: string;
    updatedAt?: number;
    deletedAt?: number;
    isAiGenerated?: boolean;
  } = {}
) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = 'Food';
      record.calories = 10;
      record.protein = 0;
      record.carbs = 0;
      record.fat = 0;
      record.fiber = 0;
      record.source = source as Food['source'];
      record.isAiGenerated = extra.isAiGenerated ?? false;
      record.externalId = extra.externalId;
      record.micros = micros;
      record.createdAt = CREATED_AT;
      record.updatedAt = extra.updatedAt ?? CREATED_AT;
      record.deletedAt = extra.deletedAt;
    })
  );

const reload = (id: string) => database.get<Food>('foods').find(id);

const microsOf = async (id: string) =>
  JSON.parse(JSON.stringify((await reload(id)).micros ?? {})) as MicrosData;

describe('FoodMicrosRepair', () => {
  it.each(['ai', 'openfood', 'usda', 'musclog'])(
    'removes unstated zeros from a %s food and keeps the rest',
    async (source) => {
      const food = await createFood(source, {
        sugar: 0,
        saturatedFat: 0,
        sodium: 0,
        transFat: 0,
        vitaminC: 0.02,
      });

      await FoodMicrosRepair.run();

      expect(await microsOf(food.id)).toEqual({ transFat: 0, vitaminC: 0.02 });
    }
  );

  it('removes the false zeros from an AI estimate without a source', async () => {
    const food = await createFood(
      undefined,
      { sugar: 0, sodium: 0, vitaminC: 0.02 },
      { isAiGenerated: true }
    );

    await FoodMicrosRepair.run();

    expect(await microsOf(food.id)).toEqual({ vitaminC: 0.02 });
  });

  it('leaves AI-generated CNF and foundation foods to their own rules', async () => {
    const zeros = { sugar: 0, sodium: 0 };
    const foods = await Promise.all(
      ['cnf', 'foundation'].map((source) => createFood(source, zeros, { isAiGenerated: true }))
    );

    await FoodMicrosRepair.run();

    for (const food of foods) {
      expect(await microsOf(food.id)).toEqual(zeros);
    }
  });

  it('keeps non-zero sugar, saturated fat and sodium', async () => {
    const food = await createFood('openfood', { sugar: 1, saturatedFat: 2, sodium: 0.3 });

    await FoodMicrosRepair.run();

    expect(await microsOf(food.id)).toEqual({ sugar: 1, saturatedFat: 2, sodium: 0.3 });
  });

  it('converts the raw USDA values of a foundation food to grams', async () => {
    const chia = seedRow('Chia Seeds');
    const milk = seedRow('Milk');
    const kiwi = seedRow('Kiwifruit');
    const chiaFood = await createFood(
      'foundation',
      { magnesium: 400, sugar: 0 },
      { externalId: chia.external_id }
    );
    const milkFood = await createFood(
      'foundation',
      { vitaminC: 1, vitaminD: 42, sodium: 0.05 },
      { externalId: milk.external_id }
    );
    const kiwiFood = await createFood(
      'foundation',
      { vitaminC: 97.3 },
      { externalId: kiwi.external_id }
    );

    await FoodMicrosRepair.run();

    const chiaMicros = await microsOf(chiaFood.id);
    expect(chiaMicros.magnesium).toBeCloseTo(0.4, 10);
    expect(chiaMicros).not.toHaveProperty('sugar');
    const milkMicros = await microsOf(milkFood.id);
    expect(milkMicros.vitaminC).toBeCloseTo(0.001, 10);
    expect(milkMicros.vitaminD).toBeCloseTo(0.00000105, 14);
    expect(milkMicros.sodium).toBe(0.05);
    expect((await microsOf(kiwiFood.id)).vitaminC).toBeCloseTo(0.0973, 10);
  });

  it('keeps a value the person edited', async () => {
    const food = await createFood(
      'foundation',
      { vitaminC: 0.09 },
      { externalId: seedRow('Kiwifruit').external_id, updatedAt: CREATED_AT + 1 }
    );

    await FoodMicrosRepair.run();

    expect(await microsOf(food.id)).toEqual({ vitaminC: 0.09 });
    expect((await reload(food.id)).updatedAt).toBe(CREATED_AT + 1);
  });

  it('keeps an untouched row untouched and marks an edited one as updated', async () => {
    const externalId = seedRow('Kiwifruit').external_id;
    const untouched = await createFood('foundation', { vitaminC: 97.3 }, { externalId });
    const edited = await createFood(
      'foundation',
      { vitaminC: 97.3 },
      { externalId, updatedAt: CREATED_AT + 1 }
    );

    await FoodMicrosRepair.run();

    expect((await reload(untouched.id)).updatedAt).toBe(CREATED_AT);
    expect((await reload(edited.id)).updatedAt).toBeGreaterThan(CREATED_AT + 1);
  });

  it('never touches own, CNF, deleted, unknown or bare foods', async () => {
    const externalId = seedRow('Kiwifruit').external_id;
    const zeros = { sugar: 0, sodium: 0 };
    const kept = await Promise.all(
      ['user', 'custom', 'cnf'].map((source) => createFood(source, zeros, { externalId }))
    );
    const deleted = await createFood('ai', zeros, { deletedAt: Date.now() });
    const unknown = await createFood(
      'foundation',
      { vitaminC: 97.3, sugar: 0 },
      { externalId: 'common:pizza-margherita' }
    );
    const bare = await createFood('ai', undefined);

    await FoodMicrosRepair.run();

    for (const food of [...kept, deleted]) {
      expect(await microsOf(food.id)).toEqual(zeros);
    }

    expect(await microsOf(unknown.id)).toEqual({ vitaminC: 97.3, sugar: 0 });
    expect((await reload(bare.id)).updatedAt).toBe(CREATED_AT);
  });

  it('keeps an edit made while the repair was waiting to write', async () => {
    const food = await createFood('openfood', { sugar: 0, vitaminC: 0.02 });
    let repair: Promise<number> | undefined;

    await database.write(async () => {
      repair = FoodMicrosRepair.run();
      await new Promise((resolve) => setTimeout(resolve, 50));
      await food.update((record) => {
        record.micros = { sugar: 0, vitaminC: 0.5 };
      });
    });
    await repair;

    expect(await microsOf(food.id)).toEqual({ vitaminC: 0.5 });
  });

  it('changes nothing the second time and skips acquiring a write lock when 0 rows need repair', async () => {
    const food = await createFood(
      'foundation',
      { vitaminC: 97.3 },
      { externalId: seedRow('Kiwifruit').external_id }
    );

    await FoodMicrosRepair.run();
    const repaired = await microsOf(food.id);

    const writeSpy = jest.spyOn(database, 'write');
    try {
      expect(await FoodMicrosRepair.run()).toBe(0);
      expect(writeSpy).not.toHaveBeenCalled();
    } finally {
      writeSpy.mockRestore();
    }
    expect(await microsOf(food.id)).toEqual(repaired);
  });
});
