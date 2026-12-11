import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';

export type ExerciseSession = {
  exerciseId: string;
  logId: string;
  startedAt: number;
};

export type ExerciseUsage = {
  exerciseId: string;
  sessions: number;
  score: number;
  lastUsedAt: number;
};

export function rankExerciseUsage(
  sessions: readonly ExerciseSession[],
  anchorMs: number,
  halfLifeDays: number
): ExerciseUsage[] {
  const halfLifeMs = halfLifeDays * MS_PER_SOLAR_DAY;
  const seen = new Set<string>();
  const usage = new Map<string, ExerciseUsage>();

  for (const { exerciseId, logId, startedAt } of sessions) {
    const sessionKey = `${exerciseId}\u0000${logId}`;
    if (seen.has(sessionKey)) {
      continue;
    }

    seen.add(sessionKey);
    const ageMs = Math.max(0, anchorMs - startedAt);
    const weight = 0.5 ** (ageMs / halfLifeMs);
    const entry = usage.get(exerciseId) ?? { exerciseId, sessions: 0, score: 0, lastUsedAt: 0 };
    entry.sessions += 1;
    entry.score += weight;
    entry.lastUsedAt = Math.max(entry.lastUsedAt, startedAt);
    usage.set(exerciseId, entry);
  }

  return [...usage.values()].sort(
    (a, b) =>
      b.score - a.score || b.lastUsedAt - a.lastUsedAt || a.exerciseId.localeCompare(b.exerciseId)
  );
}
