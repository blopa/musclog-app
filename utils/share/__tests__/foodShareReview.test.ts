import { editFoodShare, reviewFoodFromShare } from '@/utils/share/foodShareReview';
import type { FoodShareEnvelope, ShareRow } from '@/utils/share/shareEnvelope';
import { planShareImport } from '@/utils/share/shareImportPlan';
import { FOOD_SHARE_SPEC } from '@/utils/share/shareKinds';

const ROOT_ROW: ShareRow = {
  id: 'food-1',
  name: 'Oats',
  nutrition_basis: 'per_100g',
  calories: 380,
  protein: 13,
  carbs: 67,
  fat: 7,
  fiber: 10,
  barcode: '5000000000011',
  external_id: 'ext-oats',
  nutriscore: 'a',
  ecoscore: 'b',
  nova_group: 1,
  micros_json: '{"iron":2}',
};

const PORTION: ShareRow = {
  id: 'port-1',
  name: 'Cup',
  gram_weight: 80,
  owner_type: 'food',
  owner_id: 'food-1',
  source: 'custom',
  kind: 'volume',
  scope: 'food',
};

function foodEnvelope(): FoodShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'food',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'foods',
    rootId: 'food-1',
    records: {
      foods: [ROOT_ROW],
      food_portions: [PORTION],
      food_food_portions: [
        { id: 'ffp-1', food_id: 'food-1', food_portion_id: 'port-1', is_default: true },
      ],
    },
    summary: {
      name: 'Oats',
      brand: 'Brand',
      nutritionBasis: 'per_100g',
      nutrients: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
      hasImage: false,
      portions: [{ name: 'Cup', gramWeight: 80, isDefault: true }],
    },
    assets: { 'food:food-1': { mime: 'image/webp', width: 1, height: 1, base64: 'AAAA' } },
  };
}

function planCreates(envelope: FoodShareEnvelope, localIds: string[]) {
  let counter = 0;
  return planShareImport(FOOD_SHARE_SPEC, envelope.records, {
    nowMs: 1,
    rootId: envelope.rootId,
    generateId: () => {
      counter += 1;
      return `generated-${counter}`;
    },
    resolutions: { foods: Object.fromEntries(localIds.map((id) => [id, id])) },
  }).creates;
}

describe('reviewFoodFromShare', () => {
  it('reads the root food and its summary', () => {
    const review = reviewFoodFromShare(foodEnvelope());

    expect(review).toMatchObject({
      name: 'Oats',
      brand: 'Brand',
      basis: 'per_100g',
      micros: { iron: 2 },
      hasImage: false,
    });
    expect(review.portions).toEqual([{ name: 'Cup', gramWeight: 80, isDefault: true }]);
  });
});

describe('editFoodShare', () => {
  it('update changes the root food row and summary, drops identity columns, keeps rootId and does not mutate the input', () => {
    const source = foodEnvelope();
    const before = JSON.parse(JSON.stringify(source)) as FoodShareEnvelope;
    const { envelope, localFoodIds } = editFoodShare(source, {
      type: 'update',
      updates: { name: 'Rolled oats', calories: 390 },
    });
    const root = envelope.records.foods?.find((row) => row.id === 'food-1') as ShareRow;

    expect(root).toMatchObject({ name: 'Rolled oats', calories: 390, protein: 13 });
    for (const column of ['barcode', 'external_id', 'nutriscore', 'ecoscore', 'nova_group']) {
      expect(root).not.toHaveProperty(column);
    }
    expect(envelope.rootId).toBe('food-1');
    expect(envelope.summary).toMatchObject({
      name: 'Rolled oats',
      nutrients: { calories: 390, protein: 13, carbs: 67, fat: 7, fiber: 10 },
    });
    expect(localFoodIds).toEqual([]);
    expect(source).toEqual(before);
    expect(() => planCreates(envelope, [])).not.toThrow();
  });

  it('an empty update returns the same envelope object', () => {
    const source = foodEnvelope();

    expect(editFoodShare(source, { type: 'update', updates: {} }).envelope).toBe(source);
  });

  it('useOwn points the share at the own food, drops assets, portions and plans no creates', () => {
    const source = foodEnvelope();
    const { envelope, localFoodIds } = editFoodShare(source, {
      type: 'useOwn',
      food: {
        id: 'own-1',
        name: 'My oats',
        basis: 'per_100g',
        nutrients: { calories: 370, protein: 12, carbs: 66, fat: 6, fiber: 9 },
      },
    });

    expect(envelope.rootId).toBe('own-1');
    expect(localFoodIds).toEqual(['own-1']);
    expect(envelope).not.toHaveProperty('assets');
    expect(envelope.records.foods?.map((row) => row.id)).toEqual(['own-1']);
    expect(envelope.records.food_portions).toEqual([]);
    expect(envelope.records.food_food_portions).toEqual([]);
    expect(envelope.summary).toMatchObject({ name: 'My oats', portions: [] });
    expect(planCreates(envelope, localFoodIds)).toHaveLength(0);
  });
});
