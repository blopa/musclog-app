import { copiedAmounts, copyPortionRows } from '@/components/nutrition/copyPortions';
import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';

function entry(id: string, gramWeight: number, log: Record<string, unknown> = {}) {
  return {
    log: { id, type: 'lunch', amount: gramWeight, ...log },
    gramWeight,
    displayName: id,
  } as unknown as ResolvedLogEntry;
}

const saved = new Set(['saved']);
const meal = [
  entry('a', 100, { groupId: 'saved', loggedMealName: 'Bowl' }),
  entry('b', 300, { groupId: 'saved', loggedMealName: 'Bowl' }),
];

describe('copyPortionRows', () => {
  it('lists the foods of a temporary group one by one', () => {
    const rows = copyPortionRows(
      [entry('a', 100, { groupId: 'temp' }), entry('b', 50, { groupId: 'temp' })],
      saved
    );

    expect(rows.map((row) => [row.key, row.kind, row.base?.amount])).toEqual([
      ['a', 'food', 100],
      ['b', 'food', 50],
    ]);
  });

  it('keeps a saved meal and a prepared batch as one unit each', () => {
    const batch = entry('c', 80, { groupId: 'meal-prep:11111111-1111-4111-8111-111111111111' });
    const rows = copyPortionRows([...meal, batch], saved);

    expect(rows.map((row) => [row.name, row.kind, row.base?.amount])).toEqual([
      ['Bowl', 'savedMeal', 400],
      ['c', 'batch', 80],
    ]);
  });
});

describe('copiedAmounts', () => {
  it('leaves unchanged portions out', () => {
    const rows = copyPortionRows([entry('a', 100)], saved);

    expect(copiedAmounts(rows, new Map()).size).toBe(0);
    expect(copiedAmounts(rows, new Map([['a', { amount: 100 }]])).size).toBe(0);
  });

  it('scales every food of a saved meal by the change to its total', () => {
    const rows = copyPortionRows(meal, saved);
    const amounts = copiedAmounts(rows, new Map([[rows[0].key, { amount: 200 }]]));

    expect(amounts.get('a')?.amount).toBe(50);
    expect(amounts.get('b')?.amount).toBe(150);
  });

  it('keeps a serving portion and counts it in proportion to the grams', () => {
    const rows = copyPortionRows([entry('a', 60, { amount: 2, portionId: 'slice' })], saved);

    expect(copiedAmounts(rows, new Map([['a', { amount: 90 }]])).get('a')).toEqual({
      amount: 3,
      portionId: 'slice',
      enteredUnit: undefined,
      enteredAmount: undefined,
    });
  });

  it('stores the typed volume, and drops it when switched to weight', () => {
    const rows = copyPortionRows(
      [entry('a', 200, { enteredUnit: 'ml', enteredAmount: 200 })],
      saved
    );
    const typed = { amount: 300, enteredUnit: 'ml' as const, enteredAmount: 300 };

    expect(copiedAmounts(rows, new Map([['a', typed]])).get('a')).toMatchObject(typed);
    expect(copiedAmounts(rows, new Map([['a', { amount: 150 }]])).get('a')).toMatchObject({
      amount: 150,
      enteredUnit: undefined,
    });
  });

  it('edits a per-serving food in servings', () => {
    const rows = copyPortionRows(
      [entry('a', 0, { amount: 1, snapshotBasis: 'per_serving' })],
      saved
    );

    expect(rows[0].basis).toBe('per_serving');
    expect(copiedAmounts(rows, new Map([['a', { amount: 1.5 }]])).get('a')?.amount).toBe(1.5);
  });
});
