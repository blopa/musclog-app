import { type Model, Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import type { SubstitutionReason } from '@/utils/exerciseSubstitution';
import { normalizeNote } from '@/utils/noteText';
import { writeSetEffort } from '@/utils/setEffort';
import { parseSetPrescription, serializeSetPrescription } from '@/utils/setPrescription';
import { isPlannedWorkoutSet, isWarmupSet, WARMUP_SET_TYPE } from '@/utils/workoutSetCompletion';

export class WorkoutLogExerciseService {
  static async replaceLogExercise(
    logExerciseId: string,
    newExerciseId: string,
    options: { reason: SubstitutionReason; plannedWeightKg?: number }
  ): Promise<string> {
    return database.write(async () => {
      const collection = database.get<WorkoutLogExercise>('workout_log_exercises');
      const original = await collection.find(logExerciseId);
      if (original.exerciseId === newExerciseId) {
        return original.id;
      }

      const sets = await database
        .get<WorkoutLogSet>('workout_log_sets')
        .query(Q.where('log_exercise_id', logExerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const planned = sets.filter(isPlannedWorkoutSet);
      const hasHistory = sets.some((set) => !isPlannedWorkoutSet(set));
      if (hasHistory && !planned.length) {
        return original.id;
      }

      const siblings = hasHistory
        ? await collection
            .query(
              Q.where('workout_log_id', original.workoutLogId),
              Q.where('deleted_at', Q.eq(null)),
              Q.where('exercise_order', Q.gt(original.exerciseOrder))
            )
            .fetch()
        : [];
      const now = Date.now();
      let replacementId = original.id;
      await commitPrepared(database, [original, ...sets, ...siblings], () => {
        const operations: Model[] = [];
        const replace = (record: WorkoutLogExercise) => {
          record.exerciseId = newExerciseId;
          record.replacedExerciseId = original.replacedExerciseId ?? original.exerciseId;
          record.substitutionReason = options.reason;
          record.progressionJson = undefined;
          record.updatedAt = now;
        };

        if (hasHistory) {
          const workingSetCount = sets.filter((set) => !isWarmupSet(set)).length;
          for (const set of sets.filter((row) => !isPlannedWorkoutSet(row) && !isWarmupSet(row))) {
            const prescription = parseSetPrescription(set.prescriptionJson);
            if ((prescription?.workingSetCount ?? 0) >= workingSetCount) {
              continue;
            }

            operations.push(
              set.prepareUpdate((record) => {
                record.prescriptionJson = serializeSetPrescription({
                  ...(prescription ?? {
                    established: true,
                    plan: { weightKg: set.weight, reps: set.reps },
                    recommendation: { weightKg: set.weight, reps: set.reps },
                  }),
                  workingSetCount,
                });
                record.updatedAt = now;
              })
            );
          }

          const replacement = collection.prepareCreate((record) => {
            record.workoutLogId = original.workoutLogId;
            record.templateExerciseId = original.templateExerciseId;
            record.exerciseOrder = original.exerciseOrder + 1;
            record.groupId = original.groupId;
            record.supersetSlotId = original.supersetSlotId ?? original.id;
            record.notes = original.notes;
            record.createdAt = now;
            replace(record);
          });
          replacementId = replacement.id;
          operations.push(
            replacement,
            ...siblings.map((row) =>
              row.prepareUpdate((record) => {
                record.exerciseOrder = row.exerciseOrder + 1;
                record.updatedAt = now;
              })
            )
          );
        } else {
          // Capture the original ID before prepareUpdate mutates the cached model.
          const replacedId = original.replacedExerciseId ?? original.exerciseId;
          operations.push(
            original.prepareUpdate((record) => {
              replace(record);
              record.replacedExerciseId = replacedId;
            })
          );
        }

        operations.push(
          ...planned.map((set) =>
            set.prepareUpdate((record) => {
              record.logExerciseId = replacementId;
              if (options.plannedWeightKg !== undefined) {
                record.weight = Math.max(0, options.plannedWeightKg);
              }

              record.prescriptionJson = undefined;
              record.adjustmentJson = undefined;
              record.updatedAt = now;
            })
          )
        );
        return operations;
      });
      return replacementId;
    });
  }

  static async saveLogExerciseNote(
    logExerciseId: string,
    note: string | null,
    options: { alsoSaveToTemplate?: boolean } = {}
  ): Promise<{ savedToTemplate: boolean }> {
    return await database.write(async () => {
      const logExercise = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .find(logExerciseId);
      const normalized = normalizeNote(note);
      const now = Date.now();

      let templateExercise: WorkoutTemplateExercise | null = null;
      if (options.alsoSaveToTemplate && logExercise.templateExerciseId) {
        const found = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .find(logExercise.templateExerciseId)
          .catch(() => null);
        templateExercise = found && !found.deletedAt ? found : null;
      }

      await database.batch(
        logExercise.prepareUpdate((record) => {
          record.notes = normalized;
          record.updatedAt = now;
        }),
        ...(templateExercise
          ? [
              templateExercise.prepareUpdate((record) => {
                record.notes = normalized;
                record.updatedAt = now;
              }),
            ]
          : [])
      );

      return { savedToTemplate: templateExercise !== null };
    });
  }

  static async addWarmupSets(
    logExerciseId: string,
    warmups: readonly { weightKg: number; reps: number }[],
    options: { restTimeAfter?: number } = {}
  ): Promise<number> {
    if (warmups.length === 0) {
      return 0;
    }

    return await database.write(async () => {
      const logExercise = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .find(logExerciseId);
      const siblingExercises = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .query(
          Q.where('workout_log_id', logExercise.workoutLogId),
          Q.where('deleted_at', Q.eq(null))
        )
        .fetch();
      const siblingIds = siblingExercises.map((exercise) => exercise.id);
      const allSets = await fetchByIds<WorkoutLogSet>(
        'workout_log_sets',
        'log_exercise_id',
        siblingIds,
        Q.where('deleted_at', Q.eq(null))
      );

      const own = allSets.filter((set) => set.logExerciseId === logExerciseId);
      if (own.some(isWarmupSet)) {
        return 0;
      }

      const anchor = own
        .filter((set) => isPlannedWorkoutSet(set) && !isWarmupSet(set))
        .sort((a, b) => a.setOrder - b.setOrder)[0];
      if (!anchor) {
        return 0;
      }

      const now = Date.now();
      const count = warmups.length;
      // `prepareUpdate` applies its change to the record immediately, so the anchor's own order is
      // already shifted by the time the warm-ups are placed — read it once, before building anything.
      const anchorOrder = anchor.setOrder;
      const anchorRestTimeAfter = anchor.restTimeAfter;
      const collection = database.get<WorkoutLogSet>('workout_log_sets');
      const operations: Model[] = [
        ...allSets
          .filter((set) => set.setOrder >= anchorOrder)
          .map((set) =>
            set.prepareUpdate((record) => {
              record.setOrder = set.setOrder + count;
              record.updatedAt = now;
            })
          ),
        ...warmups.map((warmup, index) =>
          collection.prepareCreate((record) => {
            record.logExerciseId = logExerciseId;
            record.reps = warmup.reps;
            record.weight = warmup.weightKg;
            record.partials = 0;
            record.restTimeAfter = options.restTimeAfter ?? anchorRestTimeAfter;
            writeSetEffort(record, null);
            record.completionStatus = 'planned';
            record.setType = WARMUP_SET_TYPE;
            record.setOrder = anchorOrder + index;
            record.createdAt = now;
            record.updatedAt = now;
          })
        ),
      ];

      for (let start = 0; start < operations.length; start += MAX_BATCH_OPERATIONS) {
        await database.batch(...operations.slice(start, start + MAX_BATCH_OPERATIONS));
      }

      return count;
    });
  }

  static async removePlannedWarmupSets(logExerciseId: string): Promise<number> {
    return await database.write(async () => {
      const sets = await database
        .get<WorkoutLogSet>('workout_log_sets')
        .query(Q.where('log_exercise_id', logExerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const planned = sets.filter((set) => isWarmupSet(set) && isPlannedWorkoutSet(set));
      if (planned.length === 0) {
        return 0;
      }

      const now = Date.now();
      await database.batch(...planned.map((set) => prepareSoftDelete(set, now)));
      return planned.length;
    });
  }
}
