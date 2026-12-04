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

export const COACH_SNAPSHOT_HEADING =
  'Right now, read from the app (today so far; use only these numbers, never invent others):';

function whole(value: number): number {
  return Math.round(value);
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
      ? `- Nutrition today: nothing logged yet. Targets: ${whole(targets.calories)} kcal, protein ${whole(targets.protein)} g, carbs ${whole(targets.carbs)} g, fat ${whole(targets.fat)} g, fiber ${whole(targets.fiber)} g.`
      : '- Nutrition today: nothing logged yet.';
  }

  if (!targets) {
    return `- Nutrition today: ${whole(eatenToday.calories)} kcal eaten so far (protein ${whole(eatenToday.protein)} g, carbs ${whole(eatenToday.carbs)} g, fat ${whole(eatenToday.fat)} g, fiber ${whole(eatenToday.fiber)} g).`;
  }

  const pair = (label: string, eaten: number, target: number, unit: string) =>
    `${label} ${whole(eaten)}/${whole(target)}${unit}`;

  return `- Nutrition today (eaten/target): ${[
    pair('calories', eatenToday.calories, targets.calories, ' kcal'),
    pair('protein', eatenToday.protein, targets.protein, ' g'),
    pair('carbs', eatenToday.carbs, targets.carbs, ' g'),
    pair('fat', eatenToday.fat, targets.fat, ' g'),
    pair('fiber', eatenToday.fiber, targets.fiber, ' g'),
  ].join(', ')}.`;
}

export function weightLine(change: CoachSnapshotInput['weightChange']): string | null {
  if (!change) {
    return null;
  }

  const rounded = Math.round(Math.abs(change.amount) * 10) / 10;
  if (rounded === 0) {
    return `- Weight: unchanged over the last ${change.days} days.`;
  }

  return `- Weight: ${change.amount < 0 ? 'down' : 'up'} ${rounded} ${change.unit} over the last ${change.days} days.`;
}

function workoutLine(workout: CoachSnapshotInput['workout']): string | null {
  if (!workout) {
    return null;
  }

  if (workout.completedToday) {
    return `- Workout today: "${workout.name}", already done.`;
  }

  return workout.scheduled
    ? `- Workout today: "${workout.name}" is planned, not done yet.`
    : `- Next workout in their plan: "${workout.name}".`;
}

export function trainingWeekLine(week: CoachSnapshotInput['trainingWeek']): string | null {
  if (!week) {
    return null;
  }

  return week.decision === 'lighter'
    ? `- Training week: they chose a lighter week in their Weekly Review (until ${week.untilDay}); loads and sets are deliberately reduced.`
    : `- Training week: they chose to repeat last week's targets in their Weekly Review (until ${week.untilDay}).`;
}

export function formatCoachSnapshot(input: CoachSnapshotInput): string {
  const lines = [
    nutritionLine(input),
    weightLine(input.weightChange),
    workoutLine(input.workout),
    trainingWeekLine(input.trainingWeek),
  ].filter((line): line is string => line != null);

  return lines.length > 0 ? [COACH_SNAPSHOT_HEADING, ...lines].join('\n') : '';
}
