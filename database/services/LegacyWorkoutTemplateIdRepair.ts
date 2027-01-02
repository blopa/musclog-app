import { Q } from '@nozbe/watermelondb';

import { chunked, MAX_BATCH_OPERATIONS } from '@/database/chunkedQuery';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutTemplate from '@/database/models/WorkoutTemplate';

export class LegacyWorkoutTemplateIdRepair {
  static async run(): Promise<number> {
    return database.write(async () => {
      const templates = await database.get<WorkoutTemplate>('workout_templates').query().fetch();
      const knownIds = new Set(templates.map((template) => template.id));
      const liveIdsByName = new Map<string, string[]>();
      for (const template of templates.filter((t) => t.deletedAt == null && t.name)) {
        liveIdsByName.set(template.name, [
          ...(liveIdsByName.get(template.name) ?? []),
          template.id,
        ]);
      }

      const logs = await database
        .get<WorkoutLog>('workout_logs')
        .query(
          Q.where('deleted_at', Q.eq(null)),
          Q.where('template_id', Q.notEq(null)),
          Q.where('template_id', Q.notEq(''))
        )
        .fetch();

      const repairs = new Map<WorkoutLog, string>();
      for (const log of logs) {
        const candidates = liveIdsByName.get(log.workoutName ?? '');
        if (!knownIds.has(log.templateId!) && candidates?.length === 1) {
          repairs.set(log, candidates[0]);
        }
      }

      for (const chunk of chunked([...repairs.keys()], MAX_BATCH_OPERATIONS)) {
        await commitPrepared(database, chunk, () =>
          chunk.map((log) =>
            log.prepareUpdate((record) => {
              record.templateId = repairs.get(log);
            })
          )
        );
      }

      return repairs.size;
    });
  }
}
