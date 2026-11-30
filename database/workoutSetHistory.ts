import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { fetchByIds } from '@/database/queryByIds';

export type CompletedSetHistoryRange = {
  startedFrom?: number;
  startedTo?: number;
  exerciseIds?: ReadonlySet<string>;
  oldestFirst?: boolean;
};

export type CompletedSetHistory = {
  logs: WorkoutLog[];
  logExercises: WorkoutLogExercise[];
  sets: WorkoutLogSet[];
};

export async function fetchCompletedSetHistory({
  startedFrom,
  startedTo,
  exerciseIds,
  oldestFirst = false,
}: CompletedSetHistoryRange = {}): Promise<CompletedSetHistory> {
  const logs = await database
    .get<WorkoutLog>('workout_logs')
    .query(
      Q.where('completed_at', Q.notEq(null)),
      Q.where('deleted_at', Q.eq(null)),
      ...(startedFrom === undefined ? [] : [Q.where('started_at', Q.gte(startedFrom))]),
      ...(startedTo === undefined ? [] : [Q.where('started_at', Q.lte(startedTo))]),
      ...(oldestFirst ? [Q.sortBy('started_at', Q.asc)] : [])
    )
    .fetch();

  const allLogExercises = await fetchByIds<WorkoutLogExercise>(
    'workout_log_exercises',
    'workout_log_id',
    logs.map((log) => log.id),
    Q.where('deleted_at', Q.eq(null))
  );
  const logExercises = exerciseIds
    ? allLogExercises.filter((logExercise) => exerciseIds.has(logExercise.exerciseId))
    : allLogExercises;

  const sets = await fetchByIds<WorkoutLogSet>(
    'workout_log_sets',
    'log_exercise_id',
    logExercises.map((logExercise) => logExercise.id),
    Q.where('deleted_at', Q.eq(null))
  );

  return { logs, logExercises, sets };
}
