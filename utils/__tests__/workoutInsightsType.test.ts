import {
  DEFAULT_WORKOUT_INSIGHTS_TYPE,
  parseWorkoutInsightsType,
} from '@/utils/workoutInsightsType';

describe('parseWorkoutInsightsType', () => {
  it('passes every supported option through unchanged', () => {
    expect(parseWorkoutInsightsType('none')).toBe('none');
    expect(parseWorkoutInsightsType('algorithm')).toBe('algorithm');
    expect(parseWorkoutInsightsType('ai')).toBe('ai');
  });

  it('coerces missing values to the documented default', () => {
    expect(parseWorkoutInsightsType(undefined)).toBe(DEFAULT_WORKOUT_INSIGHTS_TYPE);
    expect(parseWorkoutInsightsType(null)).toBe(DEFAULT_WORKOUT_INSIGHTS_TYPE);
    expect(parseWorkoutInsightsType('')).toBe(DEFAULT_WORKOUT_INSIGHTS_TYPE);
  });

  it('coerces unknown stored strings to none rather than leaking them to callers', () => {
    expect(parseWorkoutInsightsType('gpt')).toBe('none');
    expect(parseWorkoutInsightsType('algorithmic')).toBe('none');
    expect(parseWorkoutInsightsType('0')).toBe('none');
  });

  it('is case-sensitive and does not trim, so only the canonical spelling survives', () => {
    expect(parseWorkoutInsightsType('AI')).toBe('none');
    expect(parseWorkoutInsightsType('Algorithm')).toBe('none');
    expect(parseWorkoutInsightsType(' ai')).toBe('none');
    expect(parseWorkoutInsightsType('ai ')).toBe('none');
  });
});
