import type { DocumentRows, SyncRow } from '../../../../utils/cloud/documentRows';
import { dayAt } from '../calendarDay';
import type { EatenNutrients } from './diary';
import { figure, isLive } from '../rows';

export interface Targets extends EatenNutrients {
  isRecalculatedDaily: boolean;
}

const targetsOf = (row: SyncRow, isRecalculatedDaily: boolean): Targets => ({
  calories: figure(row, 'total_calories'),
  protein: figure(row, 'protein'),
  netCarbs: figure(row, 'carbs'),
  fat: figure(row, 'fats'),
  fiber: figure(row, 'fiber'),
  isRecalculatedDaily,
});

export function targetsOn(day: string, goals: DocumentRows, timeZone: string): Targets | null {
  const dayOf = (row: SyncRow, column: string) => dayAt(timeZone, Number(row[column]));
  const goal = (goals.nutrition_goals ?? [])
    .filter(
      (row) =>
        isLive(row) &&
        dayOf(row, 'created_at') <= day &&
        (row.effective_until == null || dayOf(row, 'effective_until') > day)
    )
    .sort((a, b) => Number(b.created_at) - Number(a.created_at))[0];

  if (!goal) {
    return null;
  }

  const period = (goals.nutrition_target_periods ?? [])
    .filter(
      (row) =>
        isLive(row) &&
        row.nutrition_goal_id === goal.id &&
        dayOf(row, 'effective_from') <= day &&
        (row.effective_until == null || dayOf(row, 'effective_until') > day)
    )
    .sort((a, b) => Number(b.effective_from) - Number(a.effective_from))[0];

  if (period) {
    return targetsOf(period, false);
  }

  return targetsOf(
    goal,
    goal.target_mode ? goal.target_mode === 'daily' : Boolean(goal.is_dynamic)
  );
}
