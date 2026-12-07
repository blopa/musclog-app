import {
  CYCLE_LENGTH_DAYS,
  cycleConfigSchema,
  PERIOD_DURATION_DAYS,
  setupDaysFromText,
} from '@/utils/cycle/preferences';

describe('setupDaysFromText', () => {
  it.each([
    ['', 28],
    ['0', 15],
    ['2', 15],
    ['14', 15],
    ['28', 28],
    ['120', 120],
    ['121', 120],
    ['280', 120],
    ['abc', 28],
    ['-5', 15],
    ['2.8', 15],
  ])('reads %p as %p for the cycle length', (text, expected) => {
    expect(setupDaysFromText(text, CYCLE_LENGTH_DAYS, 28)).toBe(expected);
  });

  it.each([
    ['', 5],
    ['0', 1],
    ['31', 30],
    ['7', 7],
  ])('reads %p as %p for the period duration', (text, expected) => {
    expect(setupDaysFromText(text, PERIOD_DURATION_DAYS, 5)).toBe(expected);
  });

  it('always yields values the config schema accepts', () => {
    for (const text of ['', '0', '1', '9', '14', '15', '99', '121', '9999', 'x', '-1']) {
      expect(() =>
        cycleConfigSchema.parse({
          fallbackCycleLength: setupDaysFromText(text, CYCLE_LENGTH_DAYS, 28),
          fallbackPeriodDuration: setupDaysFromText(text, PERIOD_DURATION_DAYS, 5),
        })
      ).not.toThrow();
    }
  });
});
