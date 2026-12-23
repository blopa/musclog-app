import type { ShareFoodDraft } from '@/utils/share/shareReviewFoods';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';
import {
  editMealShare,
  type MealShareChange,
  reviewMealFromShare,
} from '@/utils/share/mealShareReview';
import {
  type MealShareEnvelope,
  parseShareEnvelope,
  type ShareRow,
} from '@/utils/share/shareEnvelope';
import { planShareImport } from '@/utils/share/shareImportPlan';
import { MEAL_SHARE_SPEC } from '@/utils/share/shareKinds';

const MEAL_ID = 'meal-1';
const OATS: MealPlanNutritionPer100g = { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 };
const EGG: MealPlanNutritionPer100g = { calories: 150, protein: 13, carbs: 1, fat: 11, fiber: 0 };
const BAR_PER_SERVING = { calories: 200, protein: 20, carbs: 22, fat: 6, fiber: 3 };

function mealEnvelope(): MealShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'meal',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'meals',
    rootId: MEAL_ID,
    records: {
      meals: [
        { id: MEAL_ID, name: 'Lunch', nutrition_basis: 'per_recipe', is_archived: false },
        { id: 'meal-inner', name: 'Rice', nutrition_basis: 'per_recipe', is_archived: false },
      ],
      foods: [
        {
          id: 'food-oats',
          name: 'Oats',
          nutrition_basis: 'per_100g',
          ...OATS,
          micros_json: '{"iron":2}',
          barcode: '5000000000011',
          external_id: 'ext-oats',
        },
        { id: 'food-egg', name: 'Egg', nutrition_basis: 'per_100g', ...EGG },
        { id: 'food-bar', name: 'Protein bar', nutrition_basis: 'per_serving', ...BAR_PER_SERVING },
        { id: 'food-rice', name: 'Rice', nutrition_basis: 'per_100g', ...OATS },
      ],
      food_portions: [
        {
          id: 'port-egg',
          name: 'Egg',
          gram_weight: 50,
          owner_type: 'food',
          owner_id: 'food-egg',
          source: 'custom',
          kind: 'count',
          scope: 'food',
        },
        {
          id: 'port-oats-cup',
          name: 'Cup',
          gram_weight: 80,
          owner_type: 'food',
          owner_id: 'food-oats',
          source: 'custom',
          kind: 'volume',
          scope: 'food',
        },
      ],
      food_food_portions: [
        { id: 'ffp-egg', food_id: 'food-egg', food_portion_id: 'port-egg', is_default: true },
        {
          id: 'ffp-oats',
          food_id: 'food-oats',
          food_portion_id: 'port-oats-cup',
          is_default: false,
        },
      ],
      meal_foods: [
        { id: 'mf-grams', meal_id: MEAL_ID, food_id: 'food-oats', amount: 150 },
        {
          id: 'mf-portion',
          meal_id: MEAL_ID,
          food_id: 'food-egg',
          amount: 2,
          portion_id: 'port-egg',
        },
        { id: 'mf-serving', meal_id: MEAL_ID, food_id: 'food-bar', amount: 2 },
        { id: 'mf-inner', meal_id: 'meal-inner', food_id: 'food-rice', amount: 100 },
      ],
      meal_subrecipes: [
        { id: 'sub-1', meal_id: MEAL_ID, subrecipe_meal_id: 'meal-inner', amount_g: 200 },
      ],
    },
    summary: {
      name: 'Lunch',
      nutritionBasis: 'per_recipe',
      hasImage: false,
      totals: { calories: 1380, protein: 72.5, carbs: 145.5, fat: 33.5, fiber: 21 },
      ingredients: [
        { name: 'Oats', amount: 150, unit: 'g', calories: 570 },
        { name: 'Egg', amount: 2, unit: 'portion', portionName: 'Egg', calories: 150 },
        { name: 'Protein bar', amount: 2, unit: 'serving', calories: 400 },
        { name: 'Rice', amount: 200, unit: 'g', calories: 260 },
      ],
    },
  };
}

function oatsDraft(overrides: Partial<ShareFoodDraft> = {}): ShareFoodDraft {
  return {
    name: 'Oats',
    grams: 150,
    nutritionPer100g: OATS,
    food: { kind: 'received' },
    ...overrides,
  };
}

function eggDraft(overrides: Partial<ShareFoodDraft> = {}): ShareFoodDraft {
  return {
    name: 'Egg',
    grams: 100,
    nutritionPer100g: EGG,
    food: { kind: 'received' },
    ...overrides,
  };
}

function apply(envelope: MealShareEnvelope, change: MealShareChange) {
  return editMealShare(envelope, change);
}

function update(envelope: MealShareEnvelope, rowId: string, draft: ShareFoodDraft) {
  return apply(envelope, { type: 'update', rowId, draft }).envelope;
}

function rowsOf(envelope: MealShareEnvelope, table: string): ShareRow[] {
  return envelope.records[table] ?? [];
}

function findRow(envelope: MealShareEnvelope, table: string, id: string): ShareRow | undefined {
  return rowsOf(envelope, table).find((row) => row.id === id);
}

function planFor(envelope: MealShareEnvelope) {
  let counter = 0;

  return planShareImport(MEAL_SHARE_SPEC, envelope.records, {
    nowMs: 1,
    rootId: envelope.rootId,
    resolutions: { foods: { 'local-food': 'local-food' } },
    generateId: () => {
      counter += 1;
      return `generated-${counter}`;
    },
  });
}

describe('reviewMealFromShare', () => {
  it('lists one row per root meal food and leaves out nested meal rows', () => {
    const review = reviewMealFromShare(mealEnvelope());

    expect(review.rows.map((row) => row.id)).toEqual([
      'mf-grams',
      'mf-portion',
      'mf-serving',
      'sub-1',
    ]);
    expect(review.name).toBe('Lunch');
    expect(review.totals.calories).toBe(1380);
  });

  it('describes a grams row with its per 100 g nutrition and parsed micros', () => {
    const row = reviewMealFromShare(mealEnvelope()).rows.find(
      (candidate) => candidate.id === 'mf-grams'
    );

    expect(row).toMatchObject({
      kind: 'food',
      name: 'Oats',
      unit: 'g',
      amount: 150,
      grams: 150,
      editable: true,
      calories: 570,
      nutritionPer100g: OATS,
      microsPer100g: { iron: 2 },
    });
    expect(row?.portionName).toBeUndefined();
  });

  it('describes a portion row with its portion name and grams from the portion weight', () => {
    const row = reviewMealFromShare(mealEnvelope()).rows.find(
      (candidate) => candidate.id === 'mf-portion'
    );

    expect(row).toMatchObject({
      unit: 'portion',
      portionName: 'Egg',
      amount: 2,
      grams: 100,
      calories: 150,
      editable: true,
    });
  });

  it('describes a per serving food as a non editable serving row without grams', () => {
    const row = reviewMealFromShare(mealEnvelope()).rows.find(
      (candidate) => candidate.id === 'mf-serving'
    );

    expect(row).toMatchObject({ unit: 'serving', amount: 2, calories: 400, editable: false });
    expect(row?.grams).toBeUndefined();
    expect(row?.nutritionPer100g).toBeUndefined();
  });

  it('describes a subrecipe as a non editable recipe row taking its calories from the summary tail', () => {
    const row = reviewMealFromShare(mealEnvelope()).rows.find(
      (candidate) => candidate.id === 'sub-1'
    );

    expect(row).toMatchObject({
      kind: 'recipe',
      name: 'Rice',
      unit: 'g',
      amount: 200,
      grams: 200,
      calories: 260,
      editable: false,
    });
  });
});

describe('editMealShare update', () => {
  it('keeps amount and portion when a received food keeps its grams', () => {
    const envelope = mealEnvelope();
    const result = apply(envelope, {
      type: 'update',
      rowId: 'mf-portion',
      draft: eggDraft(),
    });

    expect(findRow(result.envelope, 'meal_foods', 'mf-portion')).toMatchObject({
      amount: 2,
      portion_id: 'port-egg',
    });
    expect(result.envelope.summary.totals).toEqual(envelope.summary.totals);
    expect(result.localFoodIds).toEqual([]);
  });

  it('turns a portion row into grams and adjusts totals by the row delta when grams change', () => {
    const envelope = mealEnvelope();
    const before = JSON.parse(JSON.stringify(envelope)) as MealShareEnvelope;
    const result = update(envelope, 'mf-portion', eggDraft({ grams: 120 })).summary;

    expect(envelope).toEqual(before);

    const updated = update(envelope, 'mf-portion', eggDraft({ grams: 120 }));
    expect(findRow(updated, 'meal_foods', 'mf-portion')).toMatchObject({ amount: 120 });
    expect(findRow(updated, 'meal_foods', 'mf-portion')?.portion_id).toBeUndefined();

    const line = updated.summary.ingredients.find((ingredient) => ingredient.name === 'Egg');
    expect(line).toMatchObject({ unit: 'g', amount: 120, calories: 180 });
    expect(result.totals.calories).toBeCloseTo(1410);
    expect(result.totals.protein).toBeCloseTo(75.1);
    expect(result.totals.carbs).toBeCloseTo(145.7);
    expect(result.totals.fat).toBeCloseTo(35.7);
    expect(result.totals.fiber).toBeCloseTo(21);
  });
});

describe('editMealShare update volume', () => {
  it('writes the entered volume when one is given', () => {
    const updated = update(
      mealEnvelope(),
      'mf-grams',
      oatsDraft({ volume: { enteredUnit: 'cup', enteredAmount: 2 } })
    );

    expect(findRow(updated, 'meal_foods', 'mf-grams')).toMatchObject({
      entered_unit: 'cup',
      entered_amount: 2,
    });
  });

  it('clears a stored volume when the grams change without one', () => {
    const envelope = mealEnvelope();
    envelope.records.meal_foods = (envelope.records.meal_foods ?? []).map((row) =>
      row.id === 'mf-grams' ? { ...row, entered_unit: 'tbsp', entered_amount: 3 } : row
    );

    const updated = update(envelope, 'mf-grams', oatsDraft({ grams: 160 }));
    const row = findRow(updated, 'meal_foods', 'mf-grams');

    expect(row).toBeDefined();
    expect(row?.entered_unit).toBeUndefined();
    expect(row?.entered_amount).toBeUndefined();
  });

  it('keeps a stored volume when a received food keeps its grams and no volume is given', () => {
    const envelope = mealEnvelope();
    envelope.records.meal_foods = (envelope.records.meal_foods ?? []).map((row) =>
      row.id === 'mf-grams' ? { ...row, entered_unit: 'tbsp', entered_amount: 3 } : row
    );

    const updated = update(envelope, 'mf-grams', oatsDraft());

    expect(findRow(updated, 'meal_foods', 'mf-grams')).toMatchObject({
      entered_unit: 'tbsp',
      entered_amount: 3,
    });
  });
});

describe('editMealShare update custom food', () => {
  it('creates a new food from the draft and points the meal food at it', () => {
    const updated = update(
      mealEnvelope(),
      'mf-grams',
      oatsDraft({
        name: 'Custom oats',
        nutritionPer100g: { calories: 400, protein: 14, carbs: 60, fat: 8, fiber: 9 },
        microsPer100g: { iron: 5 },
        food: { kind: 'custom' },
      })
    );

    const newId = findRow(updated, 'meal_foods', 'mf-grams')?.food_id;
    expect(typeof newId).toBe('string');
    expect(newId).not.toBe('food-oats');

    const food = findRow(updated, 'foods', String(newId));
    expect(food).toMatchObject({
      name: 'Custom oats',
      nutrition_basis: 'per_100g',
      calories: 400,
      protein: 14,
      carbs: 60,
      fat: 8,
      fiber: 9,
      micros_json: '{"iron":5}',
    });
    expect(food).not.toHaveProperty('barcode');
    expect(food).not.toHaveProperty('external_id');
  });

  it('sets nutrition_basis to per_100g on custom copies even if the original lacked nutrition_basis', () => {
    const envelope = mealEnvelope();
    envelope.records.foods = (envelope.records.foods ?? []).map((item) => {
      if (item.id !== 'food-oats') {
        return item;
      }

      const { nutrition_basis: _, ...withoutBasis } = item;
      return withoutBasis;
    });

    const updated = update(
      envelope,
      'mf-grams',
      oatsDraft({ name: 'Custom oats', food: { kind: 'custom' } })
    );
    const newId = findRow(updated, 'meal_foods', 'mf-grams')?.food_id;

    expect(findRow(updated, 'foods', String(newId))).toMatchObject({
      name: 'Custom oats',
      nutrition_basis: 'per_100g',
    });
  });

  it('removes the original food and its owned portions when nothing else references them', () => {
    const updated = update(mealEnvelope(), 'mf-grams', oatsDraft({ food: { kind: 'custom' } }));

    expect(findRow(updated, 'foods', 'food-oats')).toBeUndefined();
    expect(findRow(updated, 'food_food_portions', 'ffp-oats')).toBeUndefined();
    expect(findRow(updated, 'food_portions', 'port-oats-cup')).toBeUndefined();
  });

  it('keeps the original food when another meal food still references it', () => {
    const envelope = mealEnvelope();
    envelope.records.meal_foods = [
      ...(envelope.records.meal_foods ?? []),
      { id: 'mf-inner-oats', meal_id: 'meal-inner', food_id: 'food-oats', amount: 50 },
    ];
    const updated = update(envelope, 'mf-grams', oatsDraft({ food: { kind: 'custom' } }));

    expect(findRow(updated, 'foods', 'food-oats')).toBeDefined();
    expect(findRow(updated, 'food_food_portions', 'ffp-oats')).toBeDefined();
    expect(findRow(updated, 'food_portions', 'port-oats-cup')).toBeDefined();
  });
});

describe('editMealShare update local food', () => {
  it('adds one stub food, links the meal food to it and prunes the replaced food', () => {
    const updated = apply(mealEnvelope(), {
      type: 'update',
      rowId: 'mf-portion',
      draft: eggDraft({ name: 'Local egg', food: { kind: 'local', foodId: 'local-food' } }),
    });

    const envelope = updated.envelope;
    expect(findRow(envelope, 'meal_foods', 'mf-portion')).toMatchObject({ food_id: 'local-food' });
    expect(findRow(envelope, 'meal_foods', 'mf-portion')).not.toHaveProperty('portion_id');
    expect(findRow(envelope, 'foods', 'local-food')).toMatchObject({
      name: 'Local egg',
      nutrition_basis: 'per_100g',
      calories: 150,
    });
    expect(findRow(envelope, 'foods', 'food-egg')).toBeUndefined();
    expect(findRow(envelope, 'food_portions', 'port-egg')).toBeUndefined();
    expect(findRow(envelope, 'food_food_portions', 'ffp-egg')).toBeUndefined();
    expect(updated.localFoodIds).toEqual(['local-food']);
  });

  it('does not duplicate the stub food when a second row uses the same local food', () => {
    const first = apply(mealEnvelope(), {
      type: 'update',
      rowId: 'mf-portion',
      draft: eggDraft({ name: 'Local egg', food: { kind: 'local', foodId: 'local-food' } }),
    });
    const second = apply(first.envelope, {
      type: 'update',
      rowId: 'mf-grams',
      draft: oatsDraft({ name: 'Local egg', food: { kind: 'local', foodId: 'local-food' } }),
    });

    expect(
      rowsOf(second.envelope, 'foods').filter((food) => food.id === 'local-food')
    ).toHaveLength(1);
    expect(second.localFoodIds).toEqual(['local-food']);
  });
});

describe('editMealShare no-op changes', () => {
  it.each([
    ['a per serving row', { type: 'update', rowId: 'mf-serving', draft: oatsDraft() }],
    ['an unknown row id', { type: 'update', rowId: 'missing', draft: oatsDraft() }],
    ['a recipe row', { type: 'update', rowId: 'sub-1', draft: oatsDraft() }],
  ] as const)('returns the same envelope for %s', (_label, change) => {
    const envelope = mealEnvelope();
    const result = apply(envelope, change as MealShareChange);

    expect(result.envelope).toBe(envelope);
    expect(result.localFoodIds).toEqual([]);
  });
});

describe('editMealShare remove', () => {
  it('removes the meal food, subtracts its nutrients and prunes the unreferenced food', () => {
    const result = apply(mealEnvelope(), { type: 'remove', rowId: 'mf-grams' });
    const envelope = result.envelope;

    expect(findRow(envelope, 'meal_foods', 'mf-grams')).toBeUndefined();
    expect(findRow(envelope, 'foods', 'food-oats')).toBeUndefined();
    expect(envelope.summary.totals).toEqual({
      calories: 810,
      protein: 53,
      carbs: 45,
      fat: 23,
      fiber: 6,
    });
    expect(envelope.summary.ingredients.map((line) => line.name)).toEqual([
      'Egg',
      'Protein bar',
      'Rice',
    ]);
    expect(result.localFoodIds).toEqual([]);
  });

  it('never drives totals below zero', () => {
    const envelope = mealEnvelope();
    envelope.summary.totals = { ...envelope.summary.totals, calories: 100 };

    const result = apply(envelope, { type: 'remove', rowId: 'mf-grams' });

    expect(result.envelope.summary.totals.calories).toBe(0);
  });

  it('keeps recipe rows when a food row is removed', () => {
    const envelope = apply(mealEnvelope(), { type: 'remove', rowId: 'mf-serving' }).envelope;

    expect(findRow(envelope, 'meal_subrecipes', 'sub-1')).toBeDefined();
    expect(envelope.summary.ingredients.at(-1)).toMatchObject({ name: 'Rice', calories: 260 });
  });

  it('returns the same envelope when removing the only remaining food row', () => {
    const envelope = mealEnvelope();
    envelope.records.meal_foods = [
      { id: 'mf-grams', meal_id: MEAL_ID, food_id: 'food-oats', amount: 150 },
    ];
    envelope.records.meal_subrecipes = [];

    const result = apply(envelope, { type: 'remove', rowId: 'mf-grams' });

    expect(result.envelope).toBe(envelope);
  });
});

describe('editMealShare rename', () => {
  it('trims the name and updates the root meal row and the summary', () => {
    const envelope = mealEnvelope();
    const result = apply(envelope, { type: 'rename', name: '  Lunch bowl  ' }).envelope;

    expect(findRow(result, 'meals', MEAL_ID)).toMatchObject({ name: 'Lunch bowl' });
    expect(result.summary.name).toBe('Lunch bowl');
  });

  it.each([
    ['a blank name', '   '],
    ['an unchanged name', 'Lunch'],
  ])('returns the same envelope for %s', (_label, name) => {
    const envelope = mealEnvelope();

    expect(apply(envelope, { type: 'rename', name }).envelope).toBe(envelope);
  });
});

describe('edited meal shares round trip through the share parser and import planner', () => {
  it('parses and plans an envelope after a portion is turned into grams', () => {
    const edited = update(mealEnvelope(), 'mf-portion', eggDraft({ grams: 120 }));

    expect(() => parseShareEnvelope(JSON.stringify(edited))).not.toThrow();
    expect(() =>
      planFor(parseShareEnvelope(JSON.stringify(edited)) as MealShareEnvelope)
    ).not.toThrow();
  });

  it('parses and plans an envelope with a local food, which reuses the stub food', () => {
    const edited = apply(mealEnvelope(), {
      type: 'update',
      rowId: 'mf-portion',
      draft: eggDraft({ name: 'Local egg', food: { kind: 'local', foodId: 'local-food' } }),
    }).envelope;

    const parsed = parseShareEnvelope(JSON.stringify(edited)) as MealShareEnvelope;
    const plan = planFor(parsed);

    const mealFoodCreate = plan.creates.find(
      (create) => create.table === 'meal_foods' && create.row.food_id === 'local-food'
    );
    expect(mealFoodCreate).toBeDefined();
    expect(
      plan.creates.some((create) => create.table === 'foods' && create.sourceId === 'local-food')
    ).toBe(false);
  });

  it('parses and plans an envelope after a row is removed', () => {
    const edited = apply(mealEnvelope(), { type: 'remove', rowId: 'mf-grams' }).envelope;

    expect(() =>
      planFor(parseShareEnvelope(JSON.stringify(edited)) as MealShareEnvelope)
    ).not.toThrow();
  });
});
