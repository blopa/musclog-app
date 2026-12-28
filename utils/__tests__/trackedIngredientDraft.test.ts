import { storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import {
  basisFromTracked,
  draftFromTracked,
  isPickedLink,
  trackedFromDraft,
} from '@/utils/trackedIngredientDraft';

const rice: TrackMealIngredient = {
  name: 'Rice',
  grams: 92,
  kcal: 120,
  protein: 2.5,
  carbs: 26,
  fat: 0.3,
  fiber: 0.4,
  foodId: 'f1',
};

const estimate: TrackMealIngredient = {
  name: 'Lentil stew',
  grams: 100,
  kcal: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  fiber: 2,
};

describe('basisFromTracked', () => {
  it('scales a linked row to grams per 100 g and keeps its carbs as total', () => {
    const basis = basisFromTracked(rice);

    expect(basis.calories).toBeCloseTo((120 / 92) * 100, 9);
    expect(basis.protein).toBeCloseTo((2.5 / 92) * 100, 9);
    expect(basis.carbs).toBeCloseTo((26 / 92) * 100, 9);
    expect(basis.fiber).toBeCloseTo((0.4 / 92) * 100, 9);
  });

  it('treats an unlinked estimate as net carbs, so total carbs are carbs plus fiber', () => {
    expect(basisFromTracked(estimate).carbs).toBeCloseTo(22, 9);
  });

  it('counts a missing fiber as zero', () => {
    const { fiber: _fiber, ...noFiber } = estimate;

    expect(basisFromTracked(noFiber).fiber).toBe(0);
    expect(basisFromTracked(noFiber).carbs).toBeCloseTo(20, 9);
  });

  it('gives all zeros for a row of zero grams', () => {
    expect(basisFromTracked({ ...estimate, grams: 0 })).toEqual({
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
    });
  });
});

describe('draftFromTracked', () => {
  it('carries the name, grams, source label and origin of the row', () => {
    const draft = draftFromTracked(rice, 'Jasmine rice', 'From your food database');

    expect(draft).toEqual({
      name: 'Jasmine rice',
      grams: 92,
      nutritionPer100g: basisFromTracked(rice),
      origin: { foodId: 'f1', mealId: undefined },
      sourceLabel: 'From your food database',
    });
  });

  it('carries enteredUnit, enteredAmount and gramsPerMl when present', () => {
    const milk: TrackMealIngredient = {
      ...rice,
      name: 'Milk',
      grams: 250,
      volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 1.03 },
    };

    const draft = draftFromTracked(milk, 'Milk', 'From your food database');

    expect(draft.volume?.enteredUnit).toBe('cup');
    expect(draft.volume?.enteredAmount).toBe(1);
    expect(draft.volume?.gramsPerMl).toBe(1.03);
  });
});

describe('trackedFromDraft', () => {
  it('restores every number of an unchanged linked row and keeps its foodId', () => {
    const draft = draftFromTracked(rice, 'Rice', 'Your food');
    const result = trackedFromDraft(draft, rice);

    expect(result.foodId).toBe('f1');
    expect(result.grams).toBe(92);
    expect(result.kcal).toBeCloseTo(120, 9);
    expect(result.protein).toBeCloseTo(2.5, 9);
    expect(result.carbs).toBeCloseTo(26, 9);
    expect(result.fat).toBeCloseTo(0.3, 9);
    expect(result.fiber).toBeCloseTo(0.4, 9);
  });

  it('restores the original net carbs and fiber of an unchanged estimate', () => {
    const draft = draftFromTracked(estimate, estimate.name, 'Estimate');
    const result = trackedFromDraft(draft, estimate);

    expect(result.carbs).toBeCloseTo(20, 9);
    expect(result.fiber).toBeCloseTo(2, 9);
    expect(result).not.toHaveProperty('foodId');
    expect(result).not.toHaveProperty('mealId');
  });

  it('scales kcal, protein, carbs, fat and fiber with the grams', () => {
    const draft = { ...draftFromTracked(rice, 'Rice', 'Your food'), grams: 46 };
    const result = trackedFromDraft(draft, rice);

    expect(result.grams).toBe(46);
    expect(result.kcal).toBeCloseTo(60, 9);
    expect(result.protein).toBeCloseTo(1.25, 9);
    expect(result.carbs).toBeCloseTo(13, 9);
    expect(result.fat).toBeCloseTo(0.15, 9);
    expect(result.fiber).toBeCloseTo(0.2, 9);
  });

  it('scales the net carbs of an estimate proportionally', () => {
    const draft = { ...draftFromTracked(estimate, estimate.name, 'Estimate'), grams: 50 };
    const result = trackedFromDraft(draft, estimate);

    expect(result.kcal).toBeCloseTo(100, 9);
    expect(result.carbs).toBeCloseTo(10, 9);
    expect(result.fiber).toBeCloseTo(1, 9);
  });

  it('keeps the original name when the draft still has an origin, even if the draft name differs', () => {
    const draft = { ...draftFromTracked(rice, 'Basmati', 'Your food') };
    expect(trackedFromDraft(draft, rice).name).toBe('Rice');
  });

  it('takes the draft name, drops the links and makes carbs net when the person edited by hand', () => {
    const draft = {
      ...draftFromTracked(rice, 'Homemade rice', 'Edited'),
      origin: null,
    };
    const result = trackedFromDraft(draft, rice);

    expect(result.name).toBe('Homemade rice');
    expect(result).not.toHaveProperty('foodId');
    expect(result).not.toHaveProperty('mealId');
    expect(result.carbs).toBeCloseTo(26 - 0.4, 9);
  });

  it('keeps the extra nutrients of an estimate through an edit and drops them for a stored food', () => {
    const micros = { sodium: 0.4, sugar: 2 };
    const row = { ...estimate, microsPer100g: micros };
    const draft = draftFromTracked(row, row.name, 'Estimate');

    expect(draft.microsPer100g).toEqual(micros);
    expect(trackedFromDraft({ ...draft, grams: 250 }, row).microsPer100g).toEqual(micros);
    expect(trackedFromDraft({ ...draft, origin: null }, row).microsPer100g).toEqual(micros);
    expect(trackedFromDraft({ ...draft, origin: { foodId: 'f1' } }, row)).not.toHaveProperty(
      'microsPer100g'
    );
  });

  it('keeps a mealId from the origin as mealId', () => {
    const meal: TrackMealIngredient = { ...estimate, mealId: 'm1' };
    const draft = draftFromTracked(meal, 'Bowl', 'Saved meal');
    const result = trackedFromDraft(draft, meal);

    expect(result.mealId).toBe('m1');
    expect(result).not.toHaveProperty('foodId');
  });

  it('marks the item as said when the grams changed', () => {
    const item = { index: 0, name: 'Rice', said: false };
    const original = { ...rice, item };
    const draft = { ...draftFromTracked(original, 'Rice', 'Your food'), grams: 50 };
    const result = trackedFromDraft(draft, original);

    expect(result.item).toEqual({ ...item, said: true });
  });

  it('leaves the item untouched when the grams did not change', () => {
    const item = { index: 0, name: 'Rice', said: false };
    const original = { ...rice, item };
    const result = trackedFromDraft(draftFromTracked(original, 'Rice', 'Your food'), original);

    expect(result.item).toBe(item);
  });

  it('adds no item when the original has none', () => {
    const draft = { ...draftFromTracked(rice, 'Rice', 'Your food'), grams: 50 };

    expect(trackedFromDraft(draft, rice)).not.toHaveProperty('item');
  });

  it('round-trips enteredUnit, enteredAmount and gramsPerMl and clears stale volume when removed from draft', () => {
    const milk: TrackMealIngredient = {
      ...rice,
      name: 'Milk',
      grams: 257.5,
      volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 1.03 },
    };
    const draft = draftFromTracked(milk, 'Milk', 'Your food');
    const kept = trackedFromDraft(draft, milk);

    expect(kept.volume?.enteredUnit).toBe('cup');
    expect(kept.volume?.enteredAmount).toBe(1);
    expect(kept.volume?.gramsPerMl).toBe(1.03);

    const switchedToGrams = {
      ...draft,
      volume: undefined,
    };
    const cleared = trackedFromDraft(switchedToGrams, milk);

    expect(cleared.volume).toBeUndefined();
  });
});

describe('isPickedLink', () => {
  it('is false when the draft has no origin', () => {
    const draft = { ...draftFromTracked(rice, 'Rice', 'Your food'), origin: null };

    expect(isPickedLink(draft, rice)).toBe(false);
  });

  it('is false when the origin names neither a food nor a meal', () => {
    const draft = draftFromTracked(estimate, estimate.name, 'Estimate');

    expect(isPickedLink(draft, estimate)).toBe(false);
  });

  it('is false when the origin ids equal the original ids', () => {
    const draft = draftFromTracked(rice, 'Rice', 'Your food');

    expect(isPickedLink(draft, rice)).toBe(false);
  });

  it('is true when the food id differs from the original', () => {
    const draft = { ...draftFromTracked(rice, 'Rice', 'Your food'), origin: { foodId: 'f2' } };

    expect(isPickedLink(draft, rice)).toBe(true);
  });

  it('is true when the origin names a meal the original did not have', () => {
    const draft = {
      ...draftFromTracked(estimate, estimate.name, 'Estimate'),
      origin: { mealId: 'm1' },
    };

    expect(isPickedLink(draft, estimate)).toBe(true);
  });
});

describe('a row from the bundled food table', () => {
  const tableRow: TrackMealIngredient = {
    ...estimate,
    microsPer100g: { iron: 0.001 },
    tableFoodCode: 1704,
  };
  const draft = draftFromTracked(tableRow, tableRow.name, 'Estimate');

  it('keeps its code and micros and scales the macros when only the grams change', () => {
    const result = trackedFromDraft({ ...draft, grams: 250 }, tableRow);

    expect(result.tableFoodCode).toBe(1704);
    expect(result.microsPer100g).toEqual(tableRow.microsPer100g);
    expect(result.kcal).toBeCloseTo(500, 9);
    expect(result.protein).toBeCloseTo(25, 9);
    expect(storedMealCarbs(result) / result.grams).toBeCloseTo(
      storedMealCarbs(tableRow) / tableRow.grams,
      9
    );
  });

  it.each([{ foodId: 'f1' }, { mealId: 'm1' }])('drops both once linked to %o', (origin) => {
    const result = trackedFromDraft({ ...draft, origin }, tableRow);

    expect(result).not.toHaveProperty('tableFoodCode');
    expect(result).not.toHaveProperty('microsPer100g');
  });

  it('drops the code once the micros are replaced', () => {
    const result = trackedFromDraft({ ...draft, microsPer100g: { iron: 0.001 } }, tableRow);

    expect(result).not.toHaveProperty('tableFoodCode');
    expect(result.microsPer100g).toEqual({ iron: 0.001 });
  });
});
