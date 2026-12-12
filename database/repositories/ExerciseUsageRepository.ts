import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { fetchRawByIds } from '@/database/queryByIds';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { type ExerciseSession, type ExerciseUsage, rankExerciseUsage } from '@/utils/exerciseUsage';
import { trainingRules } from '@/utils/rules/training';

type LogRow = { id: string; started_at: number };
type BlockRow = { id: string; workout_log_id: string; exercise_id: string };
type SetRow = { log_exercise_id: string };

export class ExerciseUsageRepository {
  static async ranked(): Promise<ExerciseUsage[]> {
    const { lookbackDays, halfLifeDays } = trainingRules.frequentExercises;
    const logs = database.get('workout_logs');
    const finished = [Q.where('completed_at', Q.notEq(null)), Q.where('deleted_at', Q.eq(null))];

    const [latest]: LogRow[] = await logs
      .query(...finished, Q.sortBy('started_at', Q.desc), Q.take(1))
      .unsafeFetchRaw();
    if (!latest) {
      return [];
    }

    const anchor = latest.started_at;
    const logRows: LogRow[] = await logs
      .query(...finished, Q.where('started_at', Q.gte(anchor - lookbackDays * MS_PER_SOLAR_DAY)))
      .unsafeFetchRaw();
    const startedAtByLogId = new Map(logRows.map((row) => [row.id, row.started_at]));

    const blocks = await fetchRawByIds<BlockRow>(
      'workout_log_exercises',
      'workout_log_id',
      [...startedAtByLogId.keys()],
      Q.where('deleted_at', Q.eq(null))
    );
    const performedSets = await fetchRawByIds<SetRow>(
      'workout_log_sets',
      'log_exercise_id',
      blocks.map((block) => block.id),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('completion_status', 'performed')
    );
    const performedBlockIds = new Set(performedSets.map((set) => set.log_exercise_id));

    const sessions: ExerciseSession[] = [];
    for (const block of blocks) {
      const startedAt = startedAtByLogId.get(block.workout_log_id);
      if (startedAt !== undefined && performedBlockIds.has(block.id)) {
        sessions.push({
          exerciseId: block.exercise_id,
          logId: block.workout_log_id,
          startedAt,
        });
      }
    }

    return rankExerciseUsage(sessions, anchor, halfLifeDays);
  }
}
