import catalogue from '@/data/exercisesData.json';
import programs from '@/data/workoutTemplatesData.json';
import type { TrainingBalanceSet } from '@/utils/trainingBalance/types';

export const NOW = new Date(2026, 9, 28, 20).getTime();

const exercises = new Map(catalogue.map((entry) => [entry.__freeExerciseDbId, entry]));

export type ProgramEntry = { exerciseSlug: string; day: number; sets: number; reps: number };

export function programEntries(title: string): ProgramEntry[] {
  const program = programs.find((candidate) => candidate.__title === title);
  if (!program) {
    throw new Error(`program ${title} is missing`);
  }

  return program.exercises;
}

export function daysAgo(days: number, hour = 18): number {
  const date = new Date(NOW);
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.getTime();
}

export function setsFor(
  entry: ProgramEntry,
  at: number,
  sessionId: string,
  weightKg = 50
): TrainingBalanceSet[] {
  const exercise = exercises.get(entry.exerciseSlug);
  if (!exercise) {
    throw new Error(`exercise ${entry.exerciseSlug} is missing`);
  }

  const secondary = new Set<string>(
    'secondaryMuscles' in exercise ? exercise.secondaryMuscles : []
  );

  return Array.from({ length: entry.sets }, () => ({
    exerciseId: entry.exerciseSlug,
    sessionId,
    startedAt: at,
    performedAt: at,
    isWorkingSet: true,
    mechanicType: exercise.mechanicType,
    equipmentType: exercise.equipmentType,
    muscleGroup: exercise.muscleGroup,
    muscles: exercise.targetMuscles.map((name) => ({
      name,
      role: secondary.has(name) ? ('secondary' as const) : ('primary' as const),
    })),
    reps: entry.reps,
    weightKg: exercise.equipmentType === 'bodyweight' ? 0 : weightKg,
    repsInReserve: 0,
    rirRecorded: false,
  }));
}

/** One week of a program, its first day `weeksBack` whole weeks before today. */
export function week(entries: readonly ProgramEntry[], weeksBack: number): TrainingBalanceSet[] {
  const days = [...new Set(entries.map((entry) => entry.day))].sort((a, b) => a - b);

  return days.flatMap((day, index) => {
    const at = daysAgo(weeksBack * 7 + (days.length - 1 - index));

    return entries
      .filter((entry) => entry.day === day)
      .flatMap((entry) => setsFor(entry, at, `w${weeksBack}d${day}`));
  });
}

export function weeks(
  entries: readonly ProgramEntry[],
  weeksBack: readonly number[]
): TrainingBalanceSet[] {
  return weeksBack.flatMap((back) => week(entries, back));
}
