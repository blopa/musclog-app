import { calculateSetVolume } from '@/utils/workoutCalculator';
import type { YearPersonalRecordInput } from '@/utils/yearInReview/types';

export interface PersonalRecordSession {
  achievedAt: number;
  sets: PersonalRecordSet[];
}

export interface PersonalRecordSet {
  exerciseId: string;
  equipmentType: string | undefined;
  weightKg: number;
  reps: number;
  repsInReserve: number | undefined;
}

export function findPersonalRecords(
  sessions: readonly PersonalRecordSession[]
): YearPersonalRecordInput[] {
  const ordered = [...sessions].sort((a, b) => a.achievedAt - b.achievedAt);
  const bestSoFar = new Map<string, number>();
  const records: YearPersonalRecordInput[] = [];

  for (const session of ordered) {
    const sessionBest = new Map<string, number>();
    for (const set of session.sets) {
      if (set.reps <= 0) {
        continue;
      }

      const volume = calculateSetVolume(
        set.weightKg,
        set.reps,
        set.repsInReserve,
        set.equipmentType,
        0
      );
      sessionBest.set(
        set.exerciseId,
        Math.max(sessionBest.get(set.exerciseId) ?? -Infinity, volume)
      );
    }

    for (const [exerciseId, volume] of sessionBest) {
      const previous = bestSoFar.get(exerciseId);
      if (previous !== undefined && volume > previous) {
        records.push({ exerciseId, achievedAt: session.achievedAt });
      }

      bestSoFar.set(exerciseId, Math.max(previous ?? -Infinity, volume));
    }
  }

  return records;
}

export function countYearPersonalRecords(
  sessions: readonly PersonalRecordSession[],
  year: number
): number {
  return findPersonalRecords(sessions).filter(
    (record) => new Date(record.achievedAt).getFullYear() === year
  ).length;
}
