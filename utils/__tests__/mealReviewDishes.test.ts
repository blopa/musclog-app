import type { TrackMealIngredient } from '@/utils/coachAI';
import {
  groupDishes,
  planReplacement,
  withRowRemoved,
  withRowSet,
  withDishGrams,
  withoutDeletedMeals,
  withRowsReplaced,
  wholeDishAt,
} from '@/utils/mealReviewDishes';

const row = (
  name: string,
  item?: { index: number; name: string; said: boolean },
  grams = 100
): TrackMealIngredient => ({
  name,
  grams,
  kcal: 200,
  protein: 10,
  carbs: 20,
  fat: 5,
  ...(item ? { item } : {}),
});

const dish = (index: number, name = `Dish ${index}`) => ({ index, name, said: false });

describe('groupDishes', () => {
  it('groups rows by dish in the order each dish first appears', () => {
    const rows = [
      row('Rice', dish(2)),
      row('Bread', dish(1)),
      row('Rice sauce', dish(2)),
      row('Water'),
      row('Salt'),
    ];

    const dishes = groupDishes(rows);

    expect(dishes.map((entry) => entry.index)).toEqual([2, 1, undefined]);
    expect(dishes[0].positions).toEqual([0, 2]);
    expect(dishes[1].positions).toEqual([1]);
    expect(dishes[2].positions).toEqual([3, 4]);
  });

  it('keeps the tag of the dish on its group', () => {
    const tag = dish(3, 'Pasta');

    expect(groupDishes([row('Pasta', tag)])[0].tag).toEqual(tag);
  });
});

describe('wholeDishAt', () => {
  const rows = [row('Rice', dish(1)), row('Water'), row('Beans', dish(1))];

  it('returns the dish when the positions are exactly its rows', () => {
    expect(wholeDishAt(rows, [2, 0])?.index).toBe(1);
  });

  it('returns nothing when the positions cover only part of the dish', () => {
    expect(wholeDishAt(rows, [0])).toBeUndefined();
  });

  it('returns nothing when the positions name rows of the dish and another row', () => {
    expect(wholeDishAt(rows, [0, 1])).toBeUndefined();
  });
});

describe('withDishGrams', () => {
  const rows = [
    row('Rice', dish(1), 100),
    row('Beans', dish(1), 300),
    { ...row('Water'), kcal: 0 },
  ];

  it('scales every row of the dish by the same ratio and marks the dish as said', () => {
    const result = withDishGrams(rows, [0, 1], 200);

    expect(result[0]).toEqual({
      ...rows[0],
      grams: 50,
      kcal: 100,
      protein: 5,
      carbs: 10,
      fat: 2.5,
      item: { index: 1, name: 'Dish 1', said: true },
    });
    expect(result[1].grams).toBe(150);
    expect(result[1].kcal).toBe(100);
  });

  it('leaves the rows outside the dish untouched', () => {
    const result = withDishGrams(rows, [0, 1], 200);

    expect(result[2]).toBe(rows[2]);
  });

  it('scales fiber only when the row carries it', () => {
    const withFiber = [{ ...row('Oats', dish(1), 100), fiber: 4 }];

    expect(withDishGrams(withFiber, [0], 50)[0].fiber).toBe(2);
    expect(withDishGrams(rows, [0], 50)[0]).not.toHaveProperty('fiber');
  });

  it('ignores a target of zero or less', () => {
    expect(withDishGrams(rows, [0, 1], 0)).toEqual(rows);
    expect(withDishGrams(rows, [0, 1], -20)).toEqual(rows);
  });
});

describe('withRowsReplaced', () => {
  const rows = [row('A'), row('B', dish(1)), row('C', dish(1)), row('D')];
  const replacement = row('Combined', dish(1));

  it('collapses the dish positions into one replacement at the first position', () => {
    const result = withRowsReplaced(rows, new Set(), [1, 2], replacement);

    expect(result.ingredients).toEqual([rows[0], replacement, rows[3]]);
    expect(result.changedRows).toEqual([1]);
  });

  it('keeps earlier changed rows pointing at the same rows after the collapse', () => {
    const result = withRowsReplaced(rows, new Set([0, 3]), [1, 2], replacement);

    expect(result.ingredients).toEqual([rows[0], replacement, rows[3]]);
    expect(result.changedRows).toEqual([0, 1, 2]);
  });

  it('marks the replacement as changed when a changed row sits in the dish', () => {
    const result = withRowsReplaced(rows, new Set([2]), [1, 2], replacement);

    expect(result.changedRows).toEqual([1]);
  });
});

describe('withoutDeletedMeals', () => {
  const row = { name: 'Bowl', grams: 100, kcal: 200, protein: 10, carbs: 30, fat: 5, fiber: 4 };

  it('turns a row of a deleted meal into an estimate with net carbs', () => {
    expect(withoutDeletedMeals([{ ...row, mealId: 'gone' }], new Set())).toEqual([
      { ...row, carbs: 26 },
    ]);
  });

  it('keeps rows of living meals and rows without a meal', () => {
    const rows = [{ ...row, mealId: 'kept' }, row];

    expect(withoutDeletedMeals(rows, new Set(['kept']))).toEqual(rows);
  });
});

describe('planReplacement', () => {
  it('takes the dish grams, and marks the item as said, when the portion was typed for the only dish', () => {
    const rows = [row('Rice', dish(0), 100), row('Sauce', dish(0), 50)];

    const plan = planReplacement(rows, [0, 1], 300);

    expect(plan.isOnlyDish).toBe(true);
    expect(plan.grams).toBe(300);
    expect(plan.keepsGrams).toBe(true);
    expect(plan.tag).toEqual({ index: 0, name: 'Dish 0', said: true });
    expect(plan.base).toEqual(
      expect.objectContaining({ name: 'Dish 0', grams: 300, kcal: 0, protein: 0 })
    );
  });

  it('ignores the typed portion when there are several dishes and keeps an estimated dish unsaid', () => {
    const rows = [row('Rice', dish(0), 100), row('Bread', dish(1), 40)];

    const plan = planReplacement(rows, [1], 999);

    expect(plan.isOnlyDish).toBe(false);
    expect(plan.grams).toBe(40);
    expect(plan.keepsGrams).toBe(false);
    expect(plan.tag).toEqual(dish(1));
    expect(plan.base).toEqual(expect.objectContaining({ name: 'Bread', grams: 40, kcal: 200 }));
  });

  it('keeps the grams of a dish the person named an amount for', () => {
    const rows = [row('Rice', { index: 0, name: 'Rice', said: true }, 80)];

    expect(planReplacement(rows, [0], undefined).keepsGrams).toBe(true);
  });
});

describe('withRowRemoved', () => {
  const rows = [row('A'), row('B'), row('C'), row('D')];

  it('removes the row at the position and keeps the others in order', () => {
    const result = withRowRemoved(rows, new Set(), 1);

    expect(result.ingredients).toEqual([rows[0], rows[2], rows[3]]);
    expect(result.changedRows).toEqual([]);
  });

  it('shifts changed indexes above the removed row down by one', () => {
    const result = withRowRemoved(rows, new Set([0, 2, 3]), 1);

    expect(result.changedRows).toEqual([0, 1, 2]);
  });

  it('drops the removed index from the changed rows and keeps lower ones', () => {
    expect(withRowRemoved(rows, new Set([1, 0]), 1).changedRows).toEqual([0]);
    expect(withRowRemoved(rows, new Set([2]), 2).changedRows).toEqual([]);
  });

  it('does not mutate the rows or the changed set', () => {
    const changed = new Set([2]);
    const snapshot = [...rows];

    withRowRemoved(rows, changed, 0);

    expect(rows).toEqual(snapshot);
    expect([...changed]).toEqual([2]);
  });
});

describe('withRowSet', () => {
  const rows = [row('A'), row('B'), row('C')];
  const replacement = row('B2');

  it('replaces only the row at the position', () => {
    const result = withRowSet(rows, new Set(), 1, replacement, false);

    expect(result.ingredients).toEqual([rows[0], replacement, rows[2]]);
  });

  it('adds the position to the changed rows when isChanged is true', () => {
    const result = withRowSet(rows, new Set([0]), 1, replacement, true);

    expect(result.changedRows).toEqual([0, 1]);
  });

  it('removes the position from the changed rows when isChanged is false and keeps the others', () => {
    const result = withRowSet(rows, new Set([0, 1]), 1, replacement, false);

    expect(result.changedRows).toEqual([0]);
  });

  it('does not mutate the rows or the changed set', () => {
    const changed = new Set([0, 1]);
    const snapshot = [...rows];

    withRowSet(rows, changed, 1, replacement, false);

    expect(rows).toEqual(snapshot);
    expect([...changed]).toEqual([0, 1]);
  });
});
