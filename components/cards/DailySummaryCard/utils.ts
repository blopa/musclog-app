import { TFunction } from 'i18next';

import { LANGUAGE_MULTIPLIERS } from '@/lang/lang';
import type { Theme } from '@/theme';

export type MacroValue = {
  value: number;
  goal: number;
};

export type GoalStatus = 'not-reached' | 'reached' | 'exceeded';

export type MacroDailyData = {
  protein: MacroValue;
  carbs: MacroValue;
  fats: MacroValue;
  fiber: MacroValue;
};

export function toWholeMacros({ protein, carbs, fats, fiber }: MacroDailyData): MacroDailyData {
  const whole = ({ value, goal }: MacroValue) => ({
    value: Math.round(value),
    goal: Math.round(goal),
  });

  return { protein: whole(protein), carbs: whole(carbs), fats: whole(fats), fiber: whole(fiber) };
}

export function getGoalStatus(consumed: number, goal: number): GoalStatus {
  if (consumed < goal) {
    return 'not-reached';
  }

  if (consumed === goal) {
    return 'reached';
  }

  return 'exceeded';
}

export function getMacroGoalStatus(value: number | undefined, goal: number): GoalStatus {
  if (value === undefined) {
    return 'not-reached';
  }

  if (value < goal) {
    return 'not-reached';
  }

  if (value === goal) {
    return 'reached';
  }

  return 'exceeded';
}

export function getProgressBarColor(status: GoalStatus, theme: Theme): string {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (status) {
    case 'reached':
      return theme.colors.status.brandBright;
    case 'exceeded':
      return theme.colors.status.errorLight;
    default:
      return theme.colors.text.primary;
  }
}

export function getStatusLabel(status: GoalStatus, t: TFunction): string {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (status) {
    case 'reached':
      return t('dailySummaryCard.goalReached');
    case 'exceeded':
      return t('dailySummaryCard.goalExceeded');
    default:
      return '';
  }
}

export function calculateProgress(consumed: number, goal: number): number {
  if (goal === 0) {
    return consumed <= 0 ? 100 : Number.POSITIVE_INFINITY;
  }

  return (consumed / goal) * 100;
}

export function isNarrowLayout(
  language: string,
  windowWidth: number,
  consumeValues?: { protein?: number; carbs?: number; fats?: number; fiber?: number },
  goalValues?: { protein?: number; carbs?: number; fats?: number; fiber?: number },
  enabledMacrosCount?: number
): boolean[] {
  const baseThreshold = 450;

  const multiplier = LANGUAGE_MULTIPLIERS[language] || 1;
  let adjustedThreshold = baseThreshold * multiplier;

  if (enabledMacrosCount !== undefined) {
    if (enabledMacrosCount <= 2) {
      adjustedThreshold *= 0.6;
    } else if (enabledMacrosCount === 3) {
      adjustedThreshold *= 0.65;
    }
  }

  if (consumeValues && goalValues) {
    const maxDigitCount = Math.max(
      1,
      consumeValues.protein ? consumeValues.protein.toString().length : 0,
      goalValues.protein ? goalValues.protein.toString().length : 0,
      consumeValues.carbs ? consumeValues.carbs.toString().length : 0,
      goalValues.carbs ? goalValues.carbs.toString().length : 0,
      consumeValues.fats ? consumeValues.fats.toString().length : 0,
      goalValues.fats ? goalValues.fats.toString().length : 0,
      consumeValues.fiber ? consumeValues.fiber.toString().length : 0,
      goalValues.fiber ? goalValues.fiber.toString().length : 0
    );

    if (maxDigitCount >= 4) {
      adjustedThreshold *= 0.9;
    }

    if (maxDigitCount >= 5) {
      adjustedThreshold *= 0.8;
    }
  }

  const isNarrow = windowWidth < adjustedThreshold;
  const isVeryNarrow = windowWidth < adjustedThreshold * 0.8;

  if (enabledMacrosCount === 4) {
    return [isNarrow, isNarrow, isNarrow, isNarrow];
  }

  return [isNarrow, isNarrow, isVeryNarrow, isVeryNarrow];
}

export function calculateDailySummaryMetrics(
  calories: {
    consumed: number;
    goal: number;
  },
  macros: MacroDailyData | undefined
) {
  const calorieProgress = calculateProgress(calories.consumed, calories.goal);
  const calorieStatus = getGoalStatus(calories.consumed, calories.goal);

  const proteinProgress = macros ? calculateProgress(macros.protein.value, macros.protein.goal) : 0;
  const proteinStatus = macros
    ? getMacroGoalStatus(macros.protein.value, macros.protein.goal)
    : 'not-reached';

  const carbsProgress = macros ? calculateProgress(macros.carbs.value, macros.carbs.goal) : 0;
  const carbsStatus = macros
    ? getMacroGoalStatus(macros.carbs.value, macros.carbs.goal)
    : 'not-reached';

  const fatsProgress = macros ? calculateProgress(macros.fats.value, macros.fats.goal) : 0;
  const fatsStatus = macros
    ? getMacroGoalStatus(macros.fats.value, macros.fats.goal)
    : 'not-reached';

  const fiberProgress = macros ? calculateProgress(macros.fiber.value, macros.fiber.goal) : 0;
  const fiberStatus = macros
    ? getMacroGoalStatus(macros.fiber.value, macros.fiber.goal)
    : 'not-reached';

  return {
    calorieProgress,
    calorieStatus,
    proteinProgress,
    proteinStatus,
    carbsProgress,
    carbsStatus,
    fatsProgress,
    fatsStatus,
    fiberProgress,
    fiberStatus,
  };
}

export function parseNutritionDisplay(nutritionDisplay = '11111') {
  return {
    showCarbs: nutritionDisplay[0] !== '0',
    showProtein: nutritionDisplay[1] !== '0',
    showFats: nutritionDisplay[2] !== '0',
    showFiber: nutritionDisplay[3] !== '0',
    showAlcohol: nutritionDisplay[4] !== '0',
  };
}
