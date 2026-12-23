import {
  isDynamicNutritionGoalValid,
  normalizeNutritionGoalTargetWeight,
  goalBodyIndexes,
} from '@/utils/nutritionGoalHelpers';

describe('normalizeNutritionGoalTargetWeight', () => {
  it('keeps a positive target weight', () => {
    expect(normalizeNutritionGoalTargetWeight(82.5)).toBe(82.5);
  });

  it.each([
    ['zero', 0],
    ['a negative weight', -5],
    ['null', null],
    ['undefined', undefined],
  ])('normalizes %s to null', (_label, value) => {
    expect(normalizeNutritionGoalTargetWeight(value as number | null | undefined)).toBeNull();
  });

  it('normalizes a non-numeric value to null', () => {
    expect(normalizeNutritionGoalTargetWeight('80' as unknown as number)).toBeNull();
    expect(normalizeNutritionGoalTargetWeight(Number.NaN)).toBeNull();
  });
});

describe('isDynamicNutritionGoalValid', () => {
  it('treats a missing goal as valid (nothing to validate)', () => {
    expect(isDynamicNutritionGoalValid(null)).toBe(true);
    expect(isDynamicNutritionGoalValid(undefined)).toBe(true);
  });

  it('treats a non-dynamic goal as valid even with no target weight or date', () => {
    expect(isDynamicNutritionGoalValid({ isDynamic: false })).toBe(true);
    expect(isDynamicNutritionGoalValid({})).toBe(true);
    expect(
      isDynamicNutritionGoalValid({ isDynamic: null, targetWeight: 0, targetDate: null })
    ).toBe(true);
  });

  it('accepts a dynamic goal that has both a positive target weight and a target date', () => {
    expect(
      isDynamicNutritionGoalValid({ isDynamic: true, targetWeight: 80, targetDate: 1_700_000_000 })
    ).toBe(true);
  });

  it.each([
    ['no target date', { isDynamic: true, targetWeight: 80, targetDate: null }],
    ['no target weight', { isDynamic: true, targetWeight: null, targetDate: 1_700_000_000 }],
    ['a zero target weight', { isDynamic: true, targetWeight: 0, targetDate: 1_700_000_000 }],
    ['a negative target weight', { isDynamic: true, targetWeight: -1, targetDate: 1_700_000_000 }],
    ['neither', { isDynamic: true }],
  ])('rejects a dynamic goal with %s', (_label, goal) => {
    expect(isDynamicNutritionGoalValid(goal)).toBe(false);
  });

  it('accepts a dynamic goal whose target date is epoch 0', () => {
    expect(isDynamicNutritionGoalValid({ isDynamic: true, targetWeight: 80, targetDate: 0 })).toBe(
      true
    );
  });
});

describe('goalBodyIndexes', () => {
  const goal = { targetWeight: 70, targetBodyFat: 20, targetBmi: 18.6, targetFfmi: 14 };

  it('follows the current height instead of the one the goal was saved with', () => {
    const indexes = goalBodyIndexes(goal, 170);

    expect(indexes.bmi).toBeCloseTo(24.22, 1);
    expect(indexes.ffmi).toBeCloseTo(19.38, 0);
  });

  it('keeps the saved figures without a height, and adds none the goal never had', () => {
    expect(goalBodyIndexes(goal, null)).toEqual({ bmi: 18.6, ffmi: 14 });
    expect(goalBodyIndexes({ ...goal, targetBmi: null, targetFfmi: null }, 170)).toEqual({
      bmi: null,
      ffmi: null,
    });
  });
});
