import {
  planFoodLogEdits,
  type FoodLogEditFood,
  type FoodLogEditSnapshot,
} from '@/utils/foodLogEdits';

const food: FoodLogEditFood = {
  name: 'Oats',
  barcode: '1234567890',
  description: 'Rolled oats',
  calories: 120,
  protein: 12.345,
  carbs: 60,
  fat: 6,
  fiber: 8,
  micros: { sugar: 5, zinc: 2 },
};

const snapshot: FoodLogEditSnapshot = {
  loggedFoodName: 'Oats',
  loggedCalories: 100,
  loggedProtein: 10,
  loggedCarbs: 50,
  loggedFat: 5,
  loggedFiber: 6,
  loggedMicros: { sugar: 3, zinc: 1 },
};

describe('planFoodLogEdits', () => {
  it('returns an empty plan when every override matches the food', () => {
    const plan = planFoodLogEdits(
      {
        name: 'Oats',
        barcode: '1234567890',
        description: 'Rolled oats',
        calories: 120,
        protein: 12.345,
        carbs: 60,
        fat: 6,
        fiber: 8,
        micros: { sugar: 5, zinc: 2 },
      },
      food,
      snapshot
    );

    expect(plan).toEqual({ food: {}, snapshot: {} });
  });

  it('writes a new barcode to a live food without touching the snapshot', () => {
    const plan = planFoodLogEdits(
      { barcode: '4006381333931' },
      { ...food, barcode: null },
      snapshot
    );

    expect(plan.food).toEqual({ barcode: '4006381333931' });
    expect(plan.snapshot).toEqual({});
  });

  it('ignores a barcode override when there is no live food to write it to', () => {
    const plan = planFoodLogEdits({ barcode: '4006381333931' }, null, snapshot);

    expect(plan).toEqual({ food: {}, snapshot: {} });
  });

  it('treats a protein difference below 0.01 as unchanged', () => {
    const plan = planFoodLogEdits({ protein: 12.35 }, food, snapshot);

    expect(plan).toEqual({ food: {}, snapshot: {} });
  });

  it('writes a protein difference of 0.01 or more to both the food and the snapshot', () => {
    const plan = planFoodLogEdits({ protein: 12.36 }, food, snapshot);

    expect(plan.food).toEqual({ protein: 12.36 });
    expect(plan.snapshot).toEqual({ loggedProtein: 12.36 });
  });

  it('compares a macro against the food rather than the snapshot when a food is live', () => {
    const plan = planFoodLogEdits(
      { calories: 120 },
      { ...food, calories: 120 },
      {
        ...snapshot,
        loggedCalories: 100,
      }
    );

    expect(plan).toEqual({ food: {}, snapshot: {} });
  });

  it('compares against the snapshot alone when there is no live food', () => {
    const plan = planFoodLogEdits({ name: 'Porridge', calories: 130 }, null, snapshot);

    expect(plan.snapshot).toEqual({ loggedFoodName: 'Porridge', loggedCalories: 130 });
    expect(plan.food).toEqual({});
  });

  it('ignores an empty-string name override', () => {
    const plan = planFoodLogEdits({ name: '' }, food, snapshot);

    expect(plan).toEqual({ food: {}, snapshot: {} });
  });

  it('writes only the changed micro and merges it into each side’s own micros', () => {
    const plan = planFoodLogEdits({ micros: { sugar: 7, zinc: 2 } }, food, snapshot);

    expect(plan.food.micros).toEqual({ sugar: 7, zinc: 2 });
    expect(plan.snapshot.loggedMicros).toEqual({ sugar: 7, zinc: 1 });
  });

  it('ignores undefined override fields', () => {
    const plan = planFoodLogEdits(
      { name: undefined, barcode: undefined, calories: undefined, micros: undefined },
      food,
      snapshot
    );

    expect(plan).toEqual({ food: {}, snapshot: {} });
  });

  it('writes changed brand, imageUrl, and isFavorite to the food without touching the snapshot', () => {
    const plan = planFoodLogEdits(
      { brand: 'Acme', imageUrl: 'file://foods/oats.jpg', isFavorite: true },
      { ...food, brand: null, imageUrl: null, isFavorite: false },
      snapshot
    );

    expect(plan.food).toEqual({
      brand: 'Acme',
      imageUrl: 'file://foods/oats.jpg',
      isFavorite: true,
    });
    expect(plan.snapshot).toEqual({});
  });

  it('clears optional text fields to undefined when overridden with null, and skips already-empty fields', () => {
    const plan = planFoodLogEdits(
      { brand: null, barcode: null, description: null, imageUrl: null },
      { ...food, brand: 'OldBrand', imageUrl: null },
      snapshot
    );

    expect(plan.food).toEqual({
      brand: undefined,
      barcode: undefined,
      description: undefined,
    });
    expect('imageUrl' in plan.food).toBe(false);
    expect(plan.snapshot).toEqual({});
  });

  it('ignores brand, imageUrl, and isFavorite when there is no live food', () => {
    const plan = planFoodLogEdits(
      { brand: 'Acme', imageUrl: 'file://foods/oats.jpg', isFavorite: true },
      null,
      snapshot
    );

    expect(plan).toEqual({ food: {}, snapshot: {} });
  });

  it('keeps a vitamin edit too small to be a whole hundredth of a gram', () => {
    const plan = planFoodLogEdits({ micros: { vitaminC: 0.035, sodium: 0.085 } }, food, snapshot);

    expect(plan.food.micros).toEqual({ sugar: 5, zinc: 2, vitaminC: 0.035, sodium: 0.085 });
  });
});
