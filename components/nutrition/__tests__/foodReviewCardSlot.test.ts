import { foodReviewCardSlot } from '@/components/nutrition/foodReviewCardSlot';
import type NutritionGoal from '@/database/models/NutritionGoal';

const trackedDay = {
  isScreenLoading: false,
  isReviewDue: false,
  nutritionGoal: {} as NutritionGoal,
  hasNoFood: false,
  isFastedDay: false,
};

describe('foodReviewCardSlot', () => {
  it.each([
    ['the goal is not read yet', { nutritionGoal: null }],
    ['a review is due', { isReviewDue: true }],
    ['the day is fasted', { isFastedDay: true }],
    ['the diary is empty', { hasNoFood: true }],
  ])('draws no card while the screen loads, even when %s', (_, state) => {
    expect(foodReviewCardSlot({ ...trackedDay, ...state, isScreenLoading: true })).toBeNull();
  });

  it('leaves the card out of a tracked day with a goal and no review due', () => {
    expect(foodReviewCardSlot(trackedDay)).toBeNull();
  });

  it.each([
    ['a review is due', { isReviewDue: true }],
    ['there is no nutrition goal', { nutritionGoal: null }],
  ])('draws it below the summary when %s', (_, state) => {
    expect(foodReviewCardSlot({ ...trackedDay, ...state })).toBe('belowSummary');
  });

  it.each([
    ['the diary is empty', { hasNoFood: true }],
    ['the day is fasted', { isFastedDay: true }],
  ])('draws it on top when %s', (_, state) => {
    expect(foodReviewCardSlot({ ...trackedDay, ...state })).toBe('top');
  });
});
