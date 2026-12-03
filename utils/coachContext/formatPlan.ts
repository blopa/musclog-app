import type { Units } from '@/constants/settings';
import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextBlock } from '@/utils/coachContext/types';
import type { CoachSnapshotInput } from '@/utils/coachSnapshot';
import { trainingWeekLine } from '@/utils/coachSnapshot';
import { coachRules } from '@/utils/rules/coach';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';

export const PLAN_EXERCISE_LIMIT = coachRules.retrieval.planExercises;

export type PlanStatus = 'planned' | 'done' | 'next' | 'suggested';

export type PlanExercise = {
  name: string;
  sets: number;
  repsMin: number | null;
  repsMax: number | null;
  weightKg: number | null;
};

export type PlanWorkout = {
  name: string;
  status: PlanStatus;
  planName: string | null;
  exercises: PlanExercise[];
};

export type PlanInput = {
  day: Date;
  units: Units;
  workout: PlanWorkout | null;
  trainingWeek: CoachSnapshotInput['trainingWeek'];
};

export type PlanText = Pick<ContextBlock, 'short' | 'long'>;

function heading(day: Date): string {
  return `Workout plan for ${coachDayLabel(day)}, from the app (facts only):`;
}

function statusLine(workout: PlanWorkout, day: Date): string {
  const label = coachDayLabel(day);
  switch (workout.status) {
    case 'planned':
      return `- Scheduled workout on ${label}: "${workout.name}", not done yet.`;
    case 'done':
      return `- Scheduled workout on ${label}: "${workout.name}", already done.`;
    case 'next':
      return `- Next workout in their plan: "${workout.name}" (not tied to a day).`;
    case 'suggested':
      return `- Suggested by rotation, not in their plan: "${workout.name}".`;
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function repsText(min: number | null, max: number | null): string {
  if (min === null || max === null) {
    return '';
  }

  return min === max ? ` of ${min}` : ` of ${min}-${max}`;
}

function exerciseLine(exercise: PlanExercise, units: Units): string {
  const sets = exercise.sets === 1 ? '1 set' : `${exercise.sets} sets`;
  const reps = repsText(exercise.repsMin, exercise.repsMax);
  const load =
    exercise.weightKg === null
      ? ''
      : ` at ${round1(kgToDisplay(exercise.weightKg, units))} ${getWeightUnit(units)}`;

  return `- Planned exercise: ${exercise.name}, ${sets}${reps}${load}.`;
}

function longLines(workout: PlanWorkout, units: Units): string[] {
  const exercises = workout.exercises.slice(0, PLAN_EXERCISE_LIMIT);
  const hidden = workout.exercises.length - exercises.length;
  const lines = workout.planName ? [`- Plan: "${workout.planName}".`] : [];
  lines.push(...exercises.map((exercise) => exerciseLine(exercise, units)));
  if (hidden > 0) {
    lines.push(`- ${hidden} more planned exercises not listed.`);
  }

  return lines;
}

export function formatPlan(input: PlanInput): PlanText | null {
  const { workout } = input;
  if (!workout) {
    return null;
  }

  const head = heading(input.day);
  const status = statusLine(workout, input.day);
  const short = [head, status].join('\n');

  const trainingWeek = trainingWeekLine({
    targets: null,
    eatenToday: null,
    loggedFoodToday: false,
    weightChange: null,
    workout: null,
    trainingWeek: input.trainingWeek,
  });

  const long = [
    head,
    status,
    ...longLines(workout, input.units),
    ...(trainingWeek ? [trainingWeek] : []),
  ].join('\n');

  return { short, long };
}
