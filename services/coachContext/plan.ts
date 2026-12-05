import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import type WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { fetchByIds } from '@/database/queryByIds';
import {
  type TodayWorkout,
  WorkoutTodayRepository,
} from '@/database/repositories/WorkoutTodayRepository';
import { readTrainingWeek } from '@/services/coachSnapshot';
import { attempt } from '@/utils/attempt';
import { formatLocalCalendarDayIso, localDayStartMs } from '@/utils/calendarDate';
import { bothForms } from '@/utils/coachContext/contextSources';
import {
  formatPlan,
  PLAN_EXERCISE_LIMIT,
  type PlanExercise,
  type PlanStatus,
  type PlanWorkout,
} from '@/utils/coachContext/formatPlan';
import type { Retriever, RetrieveRequest } from '@/utils/coachContext/types';
import { WARMUP_SET_TYPE } from '@/utils/workoutSetCompletion';

function statusOf(item: TodayWorkout): PlanStatus {
  if (item.scheduled) {
    return item.completedToday ? 'done' : 'planned';
  }

  if (item.completedToday) {
    return 'done';
  }

  return item.planId ? 'next' : 'suggested';
}

function chooseWorkout(items: TodayWorkout[]): TodayWorkout | null {
  return (
    items.find((item) => statusOf(item) === 'planned') ??
    items.find((item) => statusOf(item) !== 'done') ??
    items[0] ??
    null
  );
}

function repRange(sets: WorkoutTemplateSet[]): { repsMin: number | null; repsMax: number | null } {
  if (sets.length === 0) {
    return { repsMin: null, repsMax: null };
  }

  const reps = sets.map((set) => set.targetReps);
  return { repsMin: Math.min(...reps), repsMax: Math.max(...reps) };
}

function sharedWeightKg(sets: WorkoutTemplateSet[]): number | null {
  const weights = sets.map((set) => set.targetWeight);
  const first = weights[0];
  if (first === undefined || !(first > 0) || weights.some((weight) => weight !== first)) {
    return null;
  }

  return first;
}

async function plannedExercises(templateId: string): Promise<PlanExercise[]> {
  const rows = await database
    .get<WorkoutTemplateExercise>('workout_template_exercises')
    .query(
      Q.where('template_id', templateId),
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('exercise_order', Q.asc)
    )
    .fetch();
  const picked = rows.slice(0, PLAN_EXERCISE_LIMIT);
  const sets = await fetchByIds<WorkoutTemplateSet>(
    'workout_template_sets',
    'template_exercise_id',
    picked.map((row) => row.id),
    Q.where('deleted_at', Q.eq(null))
  );
  const names = new Map(
    (
      await fetchByIds<Exercise>(
        'exercises',
        'id',
        picked.map((row) => row.exerciseId)
      )
    ).map((exercise) => [exercise.id, exercise.name])
  );

  return picked.flatMap((row) => {
    const name = names.get(row.exerciseId);
    if (!name) {
      return [];
    }

    const working = sets
      .filter((set) => set.templateExerciseId === row.id && set.setType !== WARMUP_SET_TYPE)
      .sort((a, b) => a.setOrder - b.setOrder);

    return [
      {
        name,
        sets: working.length,
        ...repRange(working),
        weightKg: sharedWeightKg(working),
      },
    ];
  });
}

async function readPlanWorkout(day: Date): Promise<PlanWorkout | null> {
  const items = await WorkoutTodayRepository.upcoming(day);
  const item = chooseWorkout(items);
  if (!item) {
    return null;
  }

  return {
    name: item.template.name,
    status: statusOf(item),
    planName: item.planName ?? null,
    exercises: await attempt('plan.exercises', () => plannedExercises(item.template.id), []),
  };
}

function planDay({ date, now }: RetrieveRequest): Date | null {
  if (!date) {
    return now;
  }

  if (date.kind === 'day') {
    return date.day;
  }

  const today = localDayStartMs(now);
  if (date.to.getTime() < today) {
    return null;
  }

  return date.from.getTime() > today ? date.from : now;
}

export const retrievePlan: Retriever = async (request) => {
  const day = planDay(request);
  if (!day) {
    return null;
  }

  const [workout, trainingWeek] = await Promise.all([
    attempt('plan.workout', () => readPlanWorkout(day), null),
    attempt('plan.trainingWeek', () => readTrainingWeek(request.now), null),
  ]);

  const text = formatPlan({ day, units: request.units, workout, trainingWeek });

  return text
    ? { ...text, sources: bothForms({ kind: 'plan', day: formatLocalCalendarDayIso(day) }) }
    : null;
};
