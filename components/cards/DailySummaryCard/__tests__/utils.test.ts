import type { TFunction } from 'i18next';

import {
  calculateDailySummaryMetrics,
  calculateProgress,
  getGoalStatus,
  getMacroGoalStatus,
  getProgressBarColor,
  getStatusLabel,
  isNarrowLayout,
  type MacroDailyData,
  parseNutritionDisplay,
} from '@/components/cards/DailySummaryCard/utils';
import { LANGUAGE_MULTIPLIERS } from '@/lang/lang';
import type { Theme } from '@/theme';

const theme = {
  colors: {
    status: { brandBright: '#emerald', errorLight: '#red' },
    text: { alwaysWhite: '#always-white', primary: '#text' },
  },
} as unknown as Theme;

const t = ((key: string) => key) as unknown as TFunction;

const macro = (value: number, goal: number) => ({ value, goal });

const macros = (
  overrides: Partial<Record<keyof MacroDailyData, { value: number; goal: number }>> = {}
): MacroDailyData => ({
  protein: macro(0, 100),
  carbs: macro(0, 200),
  fats: macro(0, 60),
  fiber: macro(0, 30),
  ...overrides,
});

describe('calculateProgress', () => {
  it('shows 100 percent when goal and consumption are both zero', () => {
    expect(calculateProgress(0, 0)).toBe(100);
  });

  it('shows infinity when goal is zero and consumption is positive', () => {
    expect(calculateProgress(10, 0)).toBe(Number.POSITIVE_INFINITY);
  });

  it('treats a negative consumption against a zero goal as complete, not infinite', () => {
    expect(calculateProgress(-5, 0)).toBe(100);
  });

  it('returns the consumed share of the goal as a percentage', () => {
    expect(calculateProgress(50, 200)).toBe(25);
    expect(calculateProgress(200, 200)).toBe(100);
  });

  it('goes past 100 rather than clamping, so the bar can show an overshoot', () => {
    expect(calculateProgress(300, 200)).toBe(150);
  });
});

describe('getGoalStatus', () => {
  it('reports not-reached below the goal', () => {
    expect(getGoalStatus(99, 100)).toBe('not-reached');
  });

  it('reports reached only on an exact hit', () => {
    expect(getGoalStatus(100, 100)).toBe('reached');
  });

  it('reports exceeded above the goal', () => {
    expect(getGoalStatus(101, 100)).toBe('exceeded');
  });

  it('treats a zero goal with zero consumed as reached', () => {
    expect(getGoalStatus(0, 0)).toBe('reached');
  });
});

describe('getMacroGoalStatus', () => {
  it('matches getGoalStatus once a value exists', () => {
    expect(getMacroGoalStatus(99, 100)).toBe('not-reached');
    expect(getMacroGoalStatus(100, 100)).toBe('reached');
    expect(getMacroGoalStatus(101, 100)).toBe('exceeded');
  });

  it('treats a missing value as not-reached rather than as zero-vs-zero "reached"', () => {
    expect(getMacroGoalStatus(undefined, 0)).toBe('not-reached');
    expect(getMacroGoalStatus(undefined, 100)).toBe('not-reached');
  });
});

describe('getProgressBarColor', () => {
  it('greens a met goal and reds an exceeded one', () => {
    expect(getProgressBarColor('reached', theme)).toBe('#emerald');
    expect(getProgressBarColor('exceeded', theme)).toBe('#red');
  });

  it('uses theme-aware card ink while the goal is still open', () => {
    expect(getProgressBarColor('not-reached', theme)).toBe('#text');
  });
});

describe('getStatusLabel', () => {
  it('labels the two terminal states', () => {
    expect(getStatusLabel('reached', t)).toBe('dailySummaryCard.goalReached');
    expect(getStatusLabel('exceeded', t)).toBe('dailySummaryCard.goalExceeded');
  });

  it('stays silent while the goal is still open — no "0% done" noise', () => {
    expect(getStatusLabel('not-reached', t)).toBe('');
  });
});

describe('isNarrowLayout', () => {
  it('uses the wide layout on a roomy screen', () => {
    expect(isNarrowLayout('en-US', 800)).toEqual([false, false, false, false]);
  });

  it('uses the narrow layout for every column on a very small screen', () => {
    expect(isNarrowLayout('en-US', 300)).toEqual([true, true, true, true]);
  });

  it('applies a lower "very narrow" bar to fats and fiber only', () => {
    expect(isNarrowLayout('en-US', 380)).toEqual([true, true, false, false]);
  });

  it('goes narrow sooner for languages with longer words', () => {
    expect(LANGUAGE_MULTIPLIERS['es-ES']).toBeGreaterThan(1);
    expect(isNarrowLayout('en-US', 500)[0]).toBe(false);
    expect(isNarrowLayout('es-ES', 500)[0]).toBe(true);
  });

  it('treats an unknown language as multiplier 1 instead of collapsing the threshold', () => {
    expect(isNarrowLayout('xx-XX', 500)).toEqual(isNarrowLayout('en-US', 500));
  });

  it('goes wider for a language with shorter words', () => {
    expect(LANGUAGE_MULTIPLIERS['ru-RU']).toBeLessThan(1);
    expect(isNarrowLayout('ru-RU', 430)[0]).toBe(false);
    expect(isNarrowLayout('en-US', 430)[0]).toBe(true);
  });

  it('relaxes the threshold when fewer macros share the row', () => {
    expect(isNarrowLayout('en-US', 300, undefined, undefined, 4)[0]).toBe(true);
    expect(isNarrowLayout('en-US', 300, undefined, undefined, 2)[0]).toBe(false);
    expect(isNarrowLayout('en-US', 300, undefined, undefined, 3)[0]).toBe(false);
  });

  it('short-labels every column when all four macros are shown', () => {
    expect(isNarrowLayout('en-US', 380, undefined, undefined, 4)).toEqual([true, true, true, true]);
  });

  it('tightens the threshold once a value reaches four digits', () => {
    const small = { protein: 100, carbs: 200, fats: 60, fiber: 30 };
    const large = { protein: 100, carbs: 2000, fats: 60, fiber: 30 };

    expect(isNarrowLayout('en-US', 430, small, small)[0]).toBe(true);
    expect(isNarrowLayout('en-US', 430, large, large)[0]).toBe(false);
  });

  it('tightens it further at five digits', () => {
    const fourDigit = { protein: 1000, carbs: 1000, fats: 1000, fiber: 1000 };
    const fiveDigit = { protein: 10000, carbs: 10000, fats: 10000, fiber: 10000 };

    expect(isNarrowLayout('en-US', 380, fourDigit, fourDigit)[0]).toBe(true);
    expect(isNarrowLayout('en-US', 380, fiveDigit, fiveDigit)[0]).toBe(false);
  });

  it('ignores the digit adjustment unless both consumed and goal values are supplied', () => {
    const large = { protein: 10000, carbs: 10000, fats: 10000, fiber: 10000 };

    expect(isNarrowLayout('en-US', 430, large, undefined)).toEqual(isNarrowLayout('en-US', 430));
    expect(isNarrowLayout('en-US', 430, undefined, large)).toEqual(isNarrowLayout('en-US', 430));
  });
});

describe('calculateDailySummaryMetrics', () => {
  const calories = { consumed: 1500, goal: 2000 };

  it('derives progress and status for calories and every macro', () => {
    const result = calculateDailySummaryMetrics(
      calories,
      macros({
        protein: macro(100, 100),
        carbs: macro(250, 200),
        fats: macro(30, 60),
        fiber: macro(0, 30),
      })
    );

    expect(result).toEqual({
      calorieProgress: 75,
      calorieStatus: 'not-reached',
      proteinProgress: 100,
      proteinStatus: 'reached',
      carbsProgress: 125,
      carbsStatus: 'exceeded',
      fatsProgress: 50,
      fatsStatus: 'not-reached',
      fiberProgress: 0,
      fiberStatus: 'not-reached',
    });
  });

  it('zeroes every macro when no macro goals exist, without touching the calorie ring', () => {
    const result = calculateDailySummaryMetrics(calories, undefined);

    expect(result.calorieProgress).toBe(75);
    expect(result.calorieStatus).toBe('not-reached');
    expect(result.proteinProgress).toBe(0);
    expect(result.carbsProgress).toBe(0);
    expect(result.fatsProgress).toBe(0);
    expect(result.fiberProgress).toBe(0);
    expect(result.proteinStatus).toBe('not-reached');
    expect(result.carbsStatus).toBe('not-reached');
    expect(result.fatsStatus).toBe('not-reached');
    expect(result.fiberStatus).toBe('not-reached');
  });

  it('propagates the zero-goal infinity so an unset calorie goal is visibly wrong', () => {
    const result = calculateDailySummaryMetrics({ consumed: 1500, goal: 0 }, undefined);

    expect(result.calorieProgress).toBe(Number.POSITIVE_INFINITY);
    expect(result.calorieStatus).toBe('exceeded');
  });
});

describe('parseNutritionDisplay', () => {
  it('shows every nutrient by default', () => {
    expect(parseNutritionDisplay()).toEqual({
      showCarbs: true,
      showProtein: true,
      showFats: true,
      showFiber: true,
      showAlcohol: true,
    });
  });

  it('hides every nutrient when all flags are off', () => {
    expect(parseNutritionDisplay('00000')).toEqual({
      showCarbs: false,
      showProtein: false,
      showFats: false,
      showFiber: false,
      showAlcohol: false,
    });
  });

  it('reads each character as its own nutrient flag', () => {
    expect(parseNutritionDisplay('10102')).toEqual({
      showCarbs: true,
      showProtein: false,
      showFats: true,
      showFiber: false,
      showAlcohol: true,
    });
  });
});
