import type { Units } from '@/constants/settings';
import { WorkoutService } from '@/database/services/WorkoutService';
import { DEFAULT_LANG } from '@/lang/lang';
import { attempt } from '@/utils/attempt';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { kgToDisplay } from '@/utils/unitConversion';
import { isWorkingSet, type WorkoutSetCompletionStatus } from '@/utils/workoutSetCompletion';

export function buildWorkoutSummaryFromDetails(
  details: {
    workoutLog: {
      workoutName: string;
      startedAt: number;
      completedAt?: number;
      totalVolume?: number;
      exhaustionLevel?: number;
      workoutScore?: number;
    };
    sets: {
      exerciseId?: string;
      reps?: number;
      weight?: number;
      partials?: number;
      repsInReserve?: number;
      rirRecorded?: boolean;
      completionStatus?: WorkoutSetCompletionStatus;
    }[];
    exercises: { id: string; name?: string; muscleGroup?: string }[];
  },
  units?: Units,
  locale: string = DEFAULT_LANG
): string {
  const { workoutLog, sets, exercises } = details;
  const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));
  const exercisesByName = new Map<string, { sets: typeof sets; exercise: (typeof exercises)[0] }>();
  for (const set of sets.filter(isWorkingSet)) {
    const exercise = exerciseMap.get(set.exerciseId ?? '');
    if (!exercise) {
      continue;
    }

    const name = exercise.name ?? 'Unknown';
    if (!exercisesByName.has(name)) {
      exercisesByName.set(name, { sets: [], exercise });
    }

    exercisesByName.get(name)!.sets.push(set);
  }

  const totalVolumeKg = workoutLog.totalVolume ?? 0;
  const totalVolumeWithUnit =
    units !== undefined
      ? `${formatDisplayWeightKg(locale, units, totalVolumeKg)} ${units === 'imperial' ? 'lbs' : 'kg'}`
      : totalVolumeKg;

  const workoutData = {
    title: workoutLog.workoutName,
    date: new Date(workoutLog.startedAt).toISOString(),
    duration: workoutLog.completedAt
      ? Math.round((workoutLog.completedAt - workoutLog.startedAt) / 60000)
      : 0,
    totalVolume: totalVolumeWithUnit,
    exhaustionLevel: workoutLog.exhaustionLevel,
    workoutScore: workoutLog.workoutScore,
    exercises: Array.from(exercisesByName.entries()).map(([name, data]) => {
      const base = {
        name,
        sets: data.sets.map((set) => ({
          reps: set.reps,
          weight:
            units !== undefined && set.weight != null
              ? roundToDecimalPlaces(kgToDisplay(set.weight, units), 1)
              : set.weight,
          partials: set.partials ?? 0,
          repsInReserve: set.rirRecorded === false ? undefined : set.repsInReserve,
        })),
      };

      if (units === undefined) {
        return { ...base, muscleGroup: data.exercise.muscleGroup };
      }

      return base;
    }),
  };
  return JSON.stringify(workoutData);
}

async function buildWorkoutSummaryJson(
  workoutLogId: string,
  units: Units,
  locale: string
): Promise<string | null> {
  return attempt(
    'workoutSummaryJson',
    async () => {
      const details = await WorkoutService.getWorkoutWithDetails(workoutLogId);

      return buildWorkoutSummaryFromDetails(details, units, locale);
    },
    null
  );
}

export async function buildWorkoutSummariesJson(
  logs: readonly { id: string }[],
  units: Units,
  locale: string
): Promise<string> {
  const summaries: string[] = [];
  for (const log of logs) {
    const json = await buildWorkoutSummaryJson(log.id, units, locale);
    if (json) {
      summaries.push(json);
    }
  }

  return `[${summaries.join(',\n')}]`;
}
