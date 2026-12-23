import {
  editDayShare,
  type DayShareChange,
  reviewDayFromShare,
} from '@/utils/share/nutritionDayShareReview';
import type { NutritionDayShareEnvelope, ShareRow } from '@/utils/share/shareEnvelope';
import { planShareImport } from '@/utils/share/shareImportPlan';
import { NUTRITION_DAY_SHARE_SPEC } from '@/utils/share/shareKinds';

const FOOD_A: ShareRow = {
  id: 'food-a',
  name: 'Oats',
  nutrition_basis: 'per_100g',
  calories: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  fiber: 2,
  barcode: '5000000000011',
  external_id: 'ext-oats',
  nutriscore: 'a',
  ecoscore: 'b',
  nova_group: 1,
  micros_json: '{"iron":2}',
};

const FOOD_B: ShareRow = {
  id: 'food-b',
  name: 'Protein bar',
  nutrition_basis: 'per_serving',
  calories: 200,
  protein: 20,
  carbs: 22,
  fat: 6,
  fiber: 3,
};

const PORTION_A: ShareRow = {
  id: 'port-a',
  name: 'Cup',
  gram_weight: 80,
  owner_type: 'food',
  owner_id: 'food-a',
  source: 'custom',
  kind: 'volume',
  scope: 'food',
};

const PORTION_B: ShareRow = {
  id: 'port-b',
  name: 'Bar',
  gram_weight: 60,
  owner_type: 'food',
  owner_id: 'food-b',
  source: 'custom',
  kind: 'count',
  scope: 'food',
};

const FOOD_PORTION_A: ShareRow = {
  id: 'ffp-a',
  food_id: 'food-a',
  food_portion_id: 'port-a',
  is_default: true,
};
const FOOD_PORTION_B: ShareRow = {
  id: 'ffp-b',
  food_id: 'food-b',
  food_portion_id: 'port-b',
  is_default: false,
};

const DRAFT_NUTRIENTS = { calories: 200, protein: 10, carbs: 20, fat: 5, fiber: 2 };

function logRow(id: string, overrides: ShareRow = {}): ShareRow {
  return {
    id,
    food_id: 'food-a',
    type: 'breakfast',
    amount: 100,
    logged_food_name: 'Oats',
    logged_calories: 200,
    logged_protein: 10,
    logged_carbs: 20,
    logged_fat: 5,
    logged_fiber: 2,
    logged_micros_json: '{"iron":2}',
    logged_nutriscore: 'a',
    snapshot_basis: 'per_100g',
    group_id: null,
    logged_meal_name: null,
    date: 1,
    timezone: 'UTC',
    ...overrides,
  };
}

function dayEnvelope(logs: ShareRow[]): NutritionDayShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'nutritionDay',
    kindVersion: 1,
    createdAtMs: 1,
    records: {
      foods: [FOOD_A, FOOD_B],
      food_portions: [PORTION_A, PORTION_B],
      food_food_portions: [FOOD_PORTION_A, FOOD_PORTION_B],
      nutrition_logs: logs,
    },
    summary: {
      dayKey: '2026-12-20',
      totals: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
      entries: [],
    },
  };
}

function day(): NutritionDayShareEnvelope {
  return dayEnvelope([
    logRow('log-1'),
    logRow('log-2', {
      type: 'lunch',
      amount: 1,
      portion_id: 'port-a',
      logged_calories: 200,
    }),
    logRow('log-3', {
      food_id: 'food-b',
      type: 'snack',
      amount: 1,
      snapshot_basis: 'per_serving',
      logged_food_name: 'Protein bar',
      logged_nutriscore: undefined,
    }),
    logRow('log-4', {
      type: 'dinner',
      amount: 150,
      group_id: 'g1',
      logged_meal_name: 'Pasta bowl',
    }),
  ]);
}

function updateChange(
  rowId: string,
  grams: number,
  food: { kind: 'received' } | { kind: 'custom' } | { kind: 'local'; foodId: string },
  extra: Record<string, unknown> = {}
): DayShareChange {
  return {
    type: 'update',
    rowId,
    draft: {
      name: 'Oats',
      grams,
      nutritionPer100g: DRAFT_NUTRIENTS,
      food,
      ...extra,
    },
  } as DayShareChange;
}

function planSucceeds(envelope: NutritionDayShareEnvelope, localFoodIds: string[]) {
  let counter = 0;
  const plan = planShareImport(NUTRITION_DAY_SHARE_SPEC, envelope.records, {
    nowMs: 1,
    generateId: () => {
      counter += 1;
      return `generated-${counter}`;
    },
    resolutions: { foods: Object.fromEntries(localFoodIds.map((id) => [id, id])) },
  });

  return plan;
}

describe('editDayShare', () => {
  it('changing only the grams of a received row drops its portion and keeps the logged snapshot', () => {
    const source = day();
    const { envelope, localFoodIds } = editDayShare(
      source,
      updateChange('log-1', 150, { kind: 'received' })
    );
    const log = envelope.records.nutrition_logs?.[0] as ShareRow;

    expect(log.amount).toBe(150);
    expect(log.portion_id).toBeUndefined();
    expect(log.entered_unit).toBeUndefined();
    expect(log.entered_amount).toBeUndefined();
    expect(log.food_id).toBe('food-a');
    expect(log.logged_calories).toBe(200);
    expect(log.logged_micros_json).toBe('{"iron":2}');
    expect(localFoodIds).toEqual([]);
    expect(envelope.summary.entries).toHaveLength(4);
    expect(envelope.summary.entries[0]).toMatchObject({ amount: 150, unit: 'g', calories: 300 });
    expect(envelope.summary.totals.calories).toBe(960);
    expect(() => planSucceeds(envelope, [])).not.toThrow();
  });

  it('keeps a portion entry portion_id and amount when a received draft leaves grams unchanged', () => {
    const source = day();
    const { envelope } = editDayShare(source, updateChange('log-2', 80, { kind: 'received' }));
    const log = envelope.records.nutrition_logs?.[1] as ShareRow;

    expect(log.portion_id).toBe('port-a');
    expect(log.amount).toBe(1);
    expect(envelope.summary.totals.calories).toBe(860);
    expect(() => planSucceeds(envelope, [])).not.toThrow();
  });

  it('a custom draft clones the food under a new id without identity columns and leaves the input untouched', () => {
    const source = day();
    const before = JSON.stringify(source);
    const { envelope, localFoodIds } = editDayShare(
      source,
      updateChange(
        'log-1',
        100,
        { kind: 'custom' },
        {
          name: 'My oats',
          nutritionPer100g: { calories: 250, protein: 11, carbs: 21, fat: 6, fiber: 3 },
          microsPer100g: { iron: 5 },
        }
      )
    );
    const log = envelope.records.nutrition_logs?.[0] as ShareRow;
    const copy = envelope.records.foods?.find((food) => food.id === log.food_id) as ShareRow;

    expect(log.food_id).not.toBe('food-a');
    expect(log.logged_food_name).toBe('My oats');
    expect(log.logged_calories).toBe(250);
    expect(log.snapshot_basis).toBe('per_100g');
    expect(log.logged_nutriscore).toBeUndefined();
    expect(copy).toMatchObject({ name: 'My oats', calories: 250, nutrition_basis: 'per_100g' });
    expect(copy.micros_json).toBe('{"iron":5}');
    for (const column of ['barcode', 'external_id', 'nutriscore', 'ecoscore', 'nova_group']) {
      expect(copy).not.toHaveProperty(column);
    }
    expect(localFoodIds).toEqual([]);
    expect(JSON.stringify(source)).toBe(before);
    expect(() => planSucceeds(envelope, [])).not.toThrow();
  });

  it('a local draft points the log at the local food and returns its id', () => {
    const source = day();
    const { envelope, localFoodIds } = editDayShare(
      source,
      updateChange(
        'log-1',
        100,
        { kind: 'local', foodId: 'local-food' },
        {
          name: 'Local oats',
          nutritionPer100g: { calories: 180, protein: 10, carbs: 20, fat: 5, fiber: 2 },
          microsPer100g: { zinc: 1 },
        }
      )
    );
    const log = envelope.records.nutrition_logs?.[0] as ShareRow;

    expect(log.food_id).toBe('local-food');
    expect(localFoodIds).toEqual(['local-food']);
    expect(log.logged_micros_json).toBe('{"zinc":1}');
    expect(log.logged_nutriscore).toBeUndefined();
    expect(envelope.records.foods).toContainEqual(
      expect.objectContaining({ id: 'local-food', name: 'Local oats', calories: 180 })
    );
    expect(() => planSucceeds(envelope, ['local-food'])).not.toThrow();
  });

  it('removing a row drops the log and prunes a food no other log uses with its portions', () => {
    const source = day();
    const { envelope, localFoodIds } = editDayShare(source, { type: 'remove', rowId: 'log-3' });

    expect(envelope.records.nutrition_logs?.map((log) => log.id)).toEqual([
      'log-1',
      'log-2',
      'log-4',
    ]);
    expect(envelope.records.foods?.map((food) => food.id)).toEqual(['food-a']);
    expect(envelope.records.food_portions?.map((portion) => portion.id)).toEqual(['port-a']);
    expect(envelope.records.food_food_portions?.map((link) => link.id)).toEqual(['ffp-a']);
    expect(localFoodIds).toEqual([]);
    expect(() => planSucceeds(envelope, [])).not.toThrow();
  });

  it('refuses to remove the only log of the day', () => {
    const source = dayEnvelope([logRow('log-1')]);
    const result = editDayShare(source, { type: 'remove', rowId: 'log-1' });

    expect(result.envelope).toBe(source);
    expect(result.localFoodIds).toEqual([]);
  });

  it('returns the same envelope for an unknown row or an edit of a per-serving row', () => {
    const source = day();

    expect(editDayShare(source, { type: 'remove', rowId: 'missing' }).envelope).toBe(source);
    expect(editDayShare(source, updateChange('log-3', 60, { kind: 'received' })).envelope).toBe(
      source
    );
  });
});

describe('reviewDayFromShare', () => {
  it('reports totals, rows and the per-serving row as not editable', () => {
    const review = reviewDayFromShare(day());

    expect(review.dayKey).toBe('2026-12-20');
    expect(review.totals.calories).toBe(860);
    expect(review.rows).toHaveLength(4);
    expect(review.rows.find((row) => row.id === 'log-1')).toMatchObject({
      editable: true,
      grams: 100,
    });
    expect(review.rows.find((row) => row.id === 'log-3')).toMatchObject({
      editable: false,
      unit: 'serving',
    });
  });

  it('groups rows by meal type and then by group_id, titled with logged_meal_name', () => {
    const envelope = dayEnvelope([
      logRow('log-4', {
        type: 'dinner',
        group_id: 'g1',
        logged_meal_name: 'Pasta bowl',
        amount: 150,
      }),
      logRow('log-5', {
        type: 'dinner',
        group_id: 'g1',
        logged_meal_name: 'Pasta bowl',
        amount: 50,
      }),
      logRow('log-6', { type: 'dinner', amount: 60 }),
      logRow('log-7', { type: 'breakfast', amount: 30 }),
    ]);
    const blocks = reviewDayFromShare(envelope).blocks;

    expect(blocks.map((block) => block.mealType)).toEqual(['breakfast', 'dinner', 'dinner']);
    expect(blocks[1]).toMatchObject({ key: 'dinner:g1', mealName: 'Pasta bowl' });
    expect(blocks[1].rows.map((row) => row.id)).toEqual(['log-4', 'log-5']);
    expect(blocks[2]).toMatchObject({ key: 'dinner:' });
    expect(blocks[2].mealName).toBeUndefined();
    expect(blocks[2].rows.map((row) => row.id)).toEqual(['log-6']);
  });
});
