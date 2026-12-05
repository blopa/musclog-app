import type { Units } from '@/constants/settings';
import { WorkoutService } from '@/database/services/WorkoutService';
import { historyReach } from '@/services/coachContext/sharedHistory';
import { attempt } from '@/utils/attempt';
import {
  formatRecentTraining,
  type RecentWorkout,
  type RecentWorkoutExercise,
} from '@/utils/coachContext/formatRecentTraining';
import type { Retriever } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

const MS_PER_MINUTE = 60 * 1000;

async function readWorkout(workoutLogId: string, units: Units): Promise<RecentWorkout | null> {
  const details = await WorkoutService.getWorkoutWithDetails(workoutLogId);
  const { workoutLog, sets, exercises, logExercises } = details;
  const names = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));
  const working = sets.filter(isWorkingSet);

  const volumeKg = working.reduce((sum, set) => sum + set.weight * set.reps, 0);
  const exerciseLines: RecentWorkoutExercise[] = logExercises.map((logExercise) => {
    const own = working.filter((set) => set.logExerciseId === logExercise.id);
    const top = own.reduce<(typeof own)[number] | null>(
      (best, set) =>
        best === null ||
        set.weight > best.weight ||
        (set.weight === best.weight && set.reps > best.reps)
          ? set
          : best,
      null
    );

    return {
      name: names.get(logExercise.exerciseId) ?? '',
      loaded: top !== null && top.weight > 0,
      topSet: top === null ? null : { weight: kgToDisplay(top.weight, units), reps: top.reps },
    };
  });

  return {
    day: new Date(workoutLog.startedAt),
    name: workoutLog.workoutName,
    durationMinutes:
      workoutLog.completedAt == null
        ? null
        : Math.round((workoutLog.completedAt - workoutLog.startedAt) / MS_PER_MINUTE),
    volume: kgToDisplay(volumeKg, units),
    exercises: exerciseLines.filter((exercise) => exercise.name !== ''),
  };
}

export const retrieveRecentTraining: Retriever = async (request) => {
  const { recentTrainingLong, recentTrainingShort } = coachRules.retrieval;
  const reach = await historyReach(request, 'workout');
  if (reach.kind === 'none') {
    return null;
  }

  const logs = await WorkoutService.getWorkoutHistory(undefined, recentTrainingLong);
  const inReach = logs.filter(
    (log) => reach.kind === 'all' || log.startedAt >= reach.earliest.getTime()
  );
  if (inReach.length === 0) {
    return null;
  }

  const ordered = [...inReach].sort((a, b) => b.startedAt - a.startedAt);
  const workouts = await Promise.all(
    ordered.map((log) =>
      attempt('recentTraining.workout', () => readWorkout(log.id, request.units), null)
    )
  );

  const kept = workouts.filter((workout): workout is RecentWorkout => workout !== null);
  const text = formatRecentTraining({
    unit: getWeightUnit(request.units),
    workouts: kept,
    shortCount: recentTrainingShort,
  });

  return text
    ? {
        ...text,
        sources: {
          short: {
            kind: 'recentWorkouts',
            count: Math.min(recentTrainingShort, kept.length),
          },
          long: { kind: 'recentWorkouts', count: kept.length },
        },
      }
    : null;
};
