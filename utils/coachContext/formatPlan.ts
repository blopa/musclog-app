import type { Units } from '@/constants/settings';
import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText } from '@/utils/coachContext/types';
import type { CoachSnapshotInput } from '@/utils/coachSnapshot';
import { trainingWeekLine } from '@/utils/coachSnapshot';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';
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

function heading(day: Date): string {
  return promptText(prompts.coachContext.plan.heading, { day: coachDayLabel(day) });
}

function statusLine(workout: PlanWorkout, day: Date): string {
  const values = { day: coachDayLabel(day), name: workout.name };
  switch (workout.status) {
    case 'planned':
      return promptText(prompts.coachContext.plan.scheduledNotDone, values);
    case 'done':
      return promptText(prompts.coachContext.plan.scheduledDone, values);
    case 'next':
      return promptText(prompts.coachContext.plan.nextInPlan, values);
    case 'suggested':
      return promptText(prompts.coachContext.plan.suggestedByRotation, values);
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function repsText(min: number | null, max: number | null): string {
  if (min === null || max === null) {
    return '';
  }

  return min === max
    ? promptText(prompts.coachContext.plan.exactReps, { reps: min })
    : promptText(prompts.coachContext.plan.repRange, { min, max });
}

function exerciseLine(exercise: PlanExercise, units: Units): string {
  const sets =
    exercise.sets === 1
      ? prompts.coachContext.plan.oneSet
      : promptText(prompts.coachContext.plan.manySets, { count: exercise.sets });
  const reps = repsText(exercise.repsMin, exercise.repsMax);
  const load =
    exercise.weightKg === null
      ? ''
      : promptText(prompts.coachContext.plan.load, {
          weight: round1(kgToDisplay(exercise.weightKg, units)),
          unit: promptUnit(getWeightUnit(units)),
        });

  return promptText(prompts.coachContext.plan.plannedExercise, {
    name: exercise.name,
    sets,
    reps,
    load,
  });
}

function longLines(workout: PlanWorkout, units: Units): string[] {
  const exercises = workout.exercises.slice(0, PLAN_EXERCISE_LIMIT);
  const hidden = workout.exercises.length - exercises.length;
  const lines = workout.planName
    ? [promptText(prompts.coachContext.plan.planName, { name: workout.planName })]
    : [];
  lines.push(...exercises.map((exercise) => exerciseLine(exercise, units)));
  if (hidden > 0) {
    lines.push(promptText(prompts.coachContext.plan.hiddenExercises, { count: hidden }));
  }

  return lines;
}

export function formatPlan(input: PlanInput): ContextText | null {
  const { workout } = input;
  if (!workout) {
    return null;
  }

  const head = heading(input.day);
  const status = statusLine(workout, input.day);
  const short = [head, status].join('\n');

  const trainingWeek = trainingWeekLine(input.trainingWeek);

  const long = [
    head,
    status,
    ...longLines(workout, input.units),
    ...(trainingWeek ? [trainingWeek] : []),
  ].join('\n');

  return { short, long };
}
