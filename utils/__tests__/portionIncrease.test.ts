import {
  isValidAddition,
  planPortionIncrease,
  portionIncreaseRatio,
  portionIncreaseSubject,
  quickAdditions,
  scaleTotals,
} from '@/utils/portionIncrease';

describe('portionIncreaseSubject', () => {
  it('counts a per-serving log in servings even with no gram weight', () => {
    expect(portionIncreaseSubject({ amount: 2, snapshotBasis: 'per_serving' }, 0)).toEqual({
      kind: 'servings',
      servings: 2,
    });
  });

  it('has no subject for a per-serving log of zero', () => {
    expect(portionIncreaseSubject({ amount: 0, snapshotBasis: 'per_serving' }, 0)).toBeNull();
  });

  it('is a volume only with a real unit, a positive volume and no portion', () => {
    const base = { amount: 258, snapshotBasis: 'per_100g' as const };

    expect(portionIncreaseSubject({ ...base, enteredUnit: 'ml', enteredAmount: 250 }, 258)).toEqual(
      { kind: 'volume', unit: 'ml', volume: 250, grams: 258 }
    );
    expect(
      portionIncreaseSubject({ ...base, enteredUnit: 'pinch', enteredAmount: 250 }, 258)
    ).toEqual({ kind: 'mass', grams: 258 });
    expect(portionIncreaseSubject({ ...base, enteredUnit: 'ml', enteredAmount: 0 }, 258)).toEqual({
      kind: 'mass',
      grams: 258,
    });
    expect(
      portionIncreaseSubject(
        { ...base, portionId: 'p1', enteredUnit: 'ml', enteredAmount: 250 },
        258
      )
    ).toEqual({ kind: 'mass', grams: 258 });
  });

  it('uses the passed gram weight for a per-100 g log counted in portions', () => {
    expect(
      portionIncreaseSubject({ amount: 2, portionId: 'p1', snapshotBasis: 'per_100g' }, 60)
    ).toEqual({ kind: 'mass', grams: 60 });
  });

  it('has no subject when a non-serving log has no usable gram weight', () => {
    expect(portionIncreaseSubject({ amount: 2, snapshotBasis: 'per_100g' }, 0)).toBeNull();
    expect(portionIncreaseSubject({ amount: 2, snapshotBasis: 'per_100g' }, NaN)).toBeNull();
  });
});

describe('isValidAddition', () => {
  it('accepts only positive finite numbers', () => {
    expect(isValidAddition(17)).toBe(true);
    expect(isValidAddition(0)).toBe(false);
    expect(isValidAddition(-5)).toBe(false);
    expect(isValidAddition(NaN)).toBe(false);
    expect(isValidAddition(Infinity)).toBe(false);
  });
});

describe('portionIncreaseRatio', () => {
  it('is the new quantity over the current one', () => {
    expect(portionIncreaseRatio({ kind: 'mass', grams: 60 }, 17)).toBeCloseTo(77 / 60);
  });

  it('is 1 for an invalid addition', () => {
    expect(portionIncreaseRatio({ kind: 'mass', grams: 60 }, 0)).toBe(1);
    expect(portionIncreaseRatio({ kind: 'mass', grams: 60 }, -3)).toBe(1);
  });
});

describe('scaleTotals', () => {
  it('multiplies every value and keeps the keys', () => {
    const totals = { calories: 100, protein: 10, fat: 2 };
    const scaled = scaleTotals(totals, 1.5);

    expect(scaled).toEqual({ calories: 150, protein: 15, fat: 3 });
    expect(totals.calories).toBe(100);
  });
});

describe('planPortionIncrease', () => {
  it('adds grams to a mass and clears the portion and the entered unit', () => {
    expect(planPortionIncrease({ amount: 2, portionId: 'p1' }, 60, 17)).toStrictEqual({
      amount: 77,
      portionId: undefined,
      enteredUnit: undefined,
      enteredAmount: undefined,
    });
  });

  it('adds volume, scales the grams by the same ratio and keeps the unit', () => {
    const columns = planPortionIncrease(
      { amount: 258, enteredUnit: 'ml', enteredAmount: 250 },
      258,
      100
    );

    expect(columns).toMatchObject({
      portionId: undefined,
      enteredUnit: 'ml',
      enteredAmount: 350,
    });
    expect(columns.amount).toBeCloseTo(361.2);
  });

  it('adds servings and leaves the other columns as they were', () => {
    expect(
      planPortionIncrease(
        {
          amount: 1,
          snapshotBasis: 'per_serving',
          portionId: 'p1',
          enteredUnit: 'slice',
          enteredAmount: 1,
        },
        0,
        0.5
      )
    ).toStrictEqual({ amount: 1.5, portionId: 'p1', enteredUnit: 'slice', enteredAmount: 1 });
  });

  it.each([0, -5, NaN, Infinity])('throws a RangeError for %p', (added) => {
    expect(() => planPortionIncrease({ amount: 60 }, 60, added)).toThrow(RangeError);
  });

  it('throws when the log has no weight to add to', () => {
    expect(() => planPortionIncrease({ amount: 60 }, 0, 10)).toThrow(
      'Cannot increase the portion of this nutrition log'
    );
  });
});

describe('quickAdditions', () => {
  it('offers half and the same of the current quantity, in order', () => {
    expect(quickAdditions({ kind: 'mass', grams: 60 })).toEqual([
      { id: 'half', amount: 30 },
      { id: 'same', amount: 60 },
    ]);
    expect(quickAdditions({ kind: 'volume', unit: 'ml', volume: 250, grams: 258 })).toEqual([
      { id: 'half', amount: 125 },
      { id: 'same', amount: 250 },
    ]);
    expect(quickAdditions({ kind: 'servings', servings: 2 })).toEqual([
      { id: 'half', amount: 1 },
      { id: 'same', amount: 2 },
    ]);
  });
});
