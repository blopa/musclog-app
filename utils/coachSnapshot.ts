import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';
export type SnapshotMacros = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type CoachSnapshotInput = {
  targets: SnapshotMacros | null;
  eatenToday: SnapshotMacros | null;
  loggedFoodToday: boolean;
  weightChange: { amount: number; unit: string; days: number } | null;
  workout: { name: string; completedToday: boolean; scheduled: boolean } | null;
  trainingWeek: { decision: 'repeat' | 'lighter'; untilDay: string } | null;
};

export const coachSnapshotHeading = (): string => prompts.snapshot.heading;

function whole(value: number): number {
  return Math.round(value);
}

function wholeMacros(macros: SnapshotMacros): SnapshotMacros {
  return {
    calories: whole(macros.calories),
    protein: whole(macros.protein),
    carbs: whole(macros.carbs),
    fat: whole(macros.fat),
    fiber: whole(macros.fiber),
  };
}

export function nutritionLine(
  input: Pick<CoachSnapshotInput, 'targets' | 'eatenToday' | 'loggedFoodToday'>
): string | null {
  const { targets, eatenToday, loggedFoodToday } = input;
  if (!eatenToday) {
    return null;
  }

  if (!loggedFoodToday) {
    return targets
      ? promptText(prompts.snapshot.nothingLoggedWithTargets, wholeMacros(targets))
      : prompts.snapshot.nothingLogged;
  }

  if (!targets) {
    return promptText(prompts.snapshot.eatenWithoutTargets, wholeMacros(eatenToday));
  }

  return promptText(prompts.snapshot.eatenAgainstTargets, {
    caloriesEaten: whole(eatenToday.calories),
    caloriesTarget: whole(targets.calories),
    proteinEaten: whole(eatenToday.protein),
    proteinTarget: whole(targets.protein),
    carbsEaten: whole(eatenToday.carbs),
    carbsTarget: whole(targets.carbs),
    fatEaten: whole(eatenToday.fat),
    fatTarget: whole(targets.fat),
    fiberEaten: whole(eatenToday.fiber),
    fiberTarget: whole(targets.fiber),
  });
}

export function weightLine(change: CoachSnapshotInput['weightChange']): string | null {
  if (!change) {
    return null;
  }

  const rounded = Math.round(Math.abs(change.amount) * 10) / 10;
  if (rounded === 0) {
    return promptText(prompts.snapshot.weightUnchanged, { days: change.days });
  }

  const direction = change.amount < 0 ? prompts.snapshot.weightDown : prompts.snapshot.weightUp;

  return promptText(direction, {
    amount: rounded,
    unit: promptUnit(change.unit),
    days: change.days,
  });
}

function workoutLine(workout: CoachSnapshotInput['workout']): string | null {
  if (!workout) {
    return null;
  }

  if (workout.completedToday) {
    return promptText(prompts.snapshot.workoutDone, { name: workout.name });
  }

  const line = workout.scheduled ? prompts.snapshot.workoutPlanned : prompts.snapshot.workoutNext;

  return promptText(line, { name: workout.name });
}

export function trainingWeekLine(week: CoachSnapshotInput['trainingWeek']): string | null {
  if (!week) {
    return null;
  }

  const line =
    week.decision === 'lighter' ? prompts.snapshot.lighterWeek : prompts.snapshot.repeatWeek;

  return promptText(line, { untilDay: week.untilDay });
}

export function formatCoachSnapshot(input: CoachSnapshotInput): string {
  const lines = [
    nutritionLine(input),
    weightLine(input.weightChange),
    workoutLine(input.workout),
    trainingWeekLine(input.trainingWeek),
  ].filter((line): line is string => line != null);

  return lines.length > 0 ? [coachSnapshotHeading(), ...lines].join('\n') : '';
}
