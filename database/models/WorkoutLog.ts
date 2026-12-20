import type { Relation } from '@nozbe/watermelondb';
import { Model, Q, Query } from '@nozbe/watermelondb';
import { children, field, relation, writer } from '@nozbe/watermelondb/decorators';

import type { WorkoutSessionVariant } from '@/utils/comeback/timeBudget';
import { normalizeNote } from '@/utils/noteText';
import { writeSetEffort } from '@/utils/setEffort';
import { calculateWorkoutVolume, type ExerciseWithSets } from '@/utils/workoutCalculator';
import {
  assertValidWorkoutSetDifficultyLevel,
  isPlannedWorkoutSet,
  isWorkingSet,
  type WorkoutSetCompletionStatus,
} from '@/utils/workoutSetCompletion';

import Exercise from './Exercise';
import WorkoutLogExercise from './WorkoutLogExercise';
import WorkoutLogSet from './WorkoutLogSet';
import WorkoutPlan from './WorkoutPlan';
import WorkoutTemplate from './WorkoutTemplate';

export default class WorkoutLog extends Model {
  static table = 'workout_logs';

  static associations = {
    workout_log_exercises: { type: 'has_many' as const, foreignKey: 'workout_log_id' },
    workout_templates: { type: 'belongs_to' as const, key: 'template_id' },
    workout_plans: { type: 'belongs_to' as const, key: 'plan_id' },
  };

  @field('template_id') templateId?: string;
  @field('plan_id') planId?: string;
  @field('external_id') externalId?: string;
  @field('workout_name') declare workoutName: string;
  @field('session_variant') sessionVariant?: WorkoutSessionVariant;
  @field('started_at') declare startedAt: number;
  @field('completed_at') completedAt?: number;
  @field('timezone') timezone?: string;
  @field('total_volume') totalVolume?: number;
  @field('calories_burned') caloriesBurned?: number;
  @field('icon') icon?: string;
  @field('type') type?: string;
  @field('exhaustion_level') exhaustionLevel?: number;
  @field('workout_score') workoutScore?: number;
  @field('notes') notes?: string;
  @field('distance_m') distanceM?: number;
  @field('activity') activity?: string;
  @field('import_source') importSource?: string;
  @field('import_key') importKey?: string;
  @field('import_batch_id') importBatchId?: string;
  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @children('workout_log_exercises') declare logExercises: Query<WorkoutLogExercise>;
  @relation('workout_templates', 'template_id') template?: Relation<WorkoutTemplate>;
  @relation('workout_plans', 'plan_id') plan?: Relation<WorkoutPlan>;

  @writer
  async markAsDeleted(): Promise<void> {
    const now = Date.now();
    await this.update((record) => {
      record.deletedAt = now;
      record.updatedAt = now;
    });
  }

  async getAllSets(): Promise<WorkoutLogSet[]> {
    const logExercises = await this.logExercises.fetch();
    const activeExercises = logExercises.filter((le) => !le.deletedAt);
    const exerciseIds = activeExercises.map((le) => le.id);

    if (exerciseIds.length === 0) {
      return [];
    }

    return await this.collections
      .get<WorkoutLogSet>('workout_log_sets')
      .query(Q.where('log_exercise_id', Q.oneOf(exerciseIds)), Q.where('deleted_at', Q.eq(null)))
      .fetch();
  }

  async calculateVolume(bodyWeightKg: number): Promise<number> {
    const logExercises = await this.logExercises.fetch();
    const active = logExercises.filter((le) => !le.deletedAt);
    if (active.length === 0) {
      return 0;
    }

    const exerciseIds = [...new Set(active.map((le) => le.exerciseId))];
    const exercises =
      exerciseIds.length > 0
        ? await this.collections
            .get<Exercise>('exercises')
            .query(Q.where('id', Q.oneOf(exerciseIds as string[])))
            .fetch()
        : [];
    const exerciseById = new Map(exercises.map((e) => [e.id, e]));

    const allSets = (await this.getAllSets()).filter(isWorkingSet);
    const setsByLogExId = new Map<string, WorkoutLogSet[]>();
    for (const set of allSets) {
      const id = set.logExerciseId;
      if (!setsByLogExId.has(id)) {
        setsByLogExId.set(id, []);
      }

      setsByLogExId.get(id)!.push(set);
    }

    const parts: ExerciseWithSets[] = active.map((le) => {
      const ex = exerciseById.get(le.exerciseId);
      const sets = setsByLogExId.get(le.id) ?? [];
      return {
        exercise: { equipmentType: ex?.equipmentType },
        sets: sets.map((s: WorkoutLogSet) => ({
          weight: s.weight,
          reps: s.reps,
          repsInReserve: s.repsInReserve,
        })),
      };
    });

    return calculateWorkoutVolume(parts, bodyWeightKg);
  }

  @writer
  async updateSet(
    setId: string,
    data: {
      reps?: number;
      weight?: number;
      partials?: number;
      restTimeAfter?: number;
      repsInReserve?: number;
      difficultyLevel?: number | null;
      completionStatus?: WorkoutSetCompletionStatus;
      setType?: string;
    }
  ): Promise<void> {
    const isOnlyRestTimeAfter = Object.keys(data).length === 1 && data.restTimeAfter !== undefined;
    if (this.completedAt && !isOnlyRestTimeAfter) {
      throw new Error('Cannot update sets in a completed workout');
    }

    const set = await this.collections.get<WorkoutLogSet>('workout_log_sets').find(setId);

    if (!set) {
      throw new Error(`Set with id ${setId} not found`);
    }

    const now = Date.now();

    await set.update((updatedSet: WorkoutLogSet) => {
      if (data.reps !== undefined) {
        updatedSet.reps = data.reps;
      }

      if (data.weight !== undefined) {
        updatedSet.weight = data.weight;
      }

      if (data.reps !== undefined || data.weight !== undefined) {
        updatedSet.adjustmentJson = undefined;
      }

      if (data.partials !== undefined) {
        updatedSet.partials = data.partials;
      }

      if (data.restTimeAfter !== undefined) {
        updatedSet.restTimeAfter = data.restTimeAfter;
      }

      if (data.repsInReserve !== undefined) {
        writeSetEffort(updatedSet, data.repsInReserve);
      }

      if (data.difficultyLevel !== undefined) {
        assertValidWorkoutSetDifficultyLevel(data.difficultyLevel);
        updatedSet.difficultyLevel = data.difficultyLevel ?? undefined;
      }

      if (data.completionStatus !== undefined) {
        updatedSet.completionStatus = data.completionStatus;
      }

      if (data.setType !== undefined) {
        updatedSet.setType = data.setType;
      }

      updatedSet.updatedAt = now;
    });

    await this.update((log) => {
      log.updatedAt = now;
    });
  }

  @writer
  async addAdHocExercise(
    exerciseId: string,
    reps: number,
    weight: number,
    setOrder?: number,
    partials?: number
  ): Promise<WorkoutLogSet> {
    if (this.completedAt) {
      throw new Error('Cannot add exercises to a completed workout');
    }

    const now = Date.now();
    const allSets = await this.getAllSets();
    const maxSetOrder =
      allSets.length > 0 ? Math.max(...allSets.map((s: WorkoutLogSet) => s.setOrder ?? 0)) : 0;
    const newSetOrder = setOrder ?? maxSetOrder + 1;

    const logExercises = await this.logExercises.fetch();
    const maxExerciseOrder =
      logExercises.length > 0 ? Math.max(...logExercises.map((le) => le.exerciseOrder ?? 0)) : 0;

    const logExercisesCollection =
      this.collections.get<WorkoutLogExercise>('workout_log_exercises');
    const logSetsCollection = this.collections.get<WorkoutLogSet>('workout_log_sets');

    const logExercise = await logExercisesCollection.create((le) => {
      le.workoutLogId = this.id;
      le.exerciseId = exerciseId;
      le.exerciseOrder = maxExerciseOrder + 1;
      le.createdAt = now;
      le.updatedAt = now;
    });

    const newSet = await logSetsCollection.create((logSet) => {
      logSet.logExerciseId = logExercise.id;
      logSet.reps = reps;
      logSet.weight = weight;
      logSet.partials = partials ?? 0;
      logSet.restTimeAfter = 0;
      writeSetEffort(logSet, null);
      logSet.difficultyLevel = undefined;
      logSet.completionStatus = 'planned';
      logSet.setType = 'normal';
      logSet.setOrder = newSetOrder;
      logSet.createdAt = now;
      logSet.updatedAt = now;
    });

    await this.update((log) => {
      log.updatedAt = now;
    });

    return newSet;
  }

  @writer
  async addAdHocExerciseSets(
    exerciseId: string,
    numberOfSets: number,
    options?: { suggestedWeightKg?: number; suggestedReps?: number }
  ): Promise<WorkoutLogSet[]> {
    if (this.completedAt) {
      throw new Error('Cannot add exercises to a completed workout');
    }

    if (numberOfSets < 1) {
      throw new Error('numberOfSets must be at least 1');
    }

    const weight = options?.suggestedWeightKg !== undefined ? options.suggestedWeightKg : 30;
    const reps = options?.suggestedReps !== undefined ? options.suggestedReps : 10;

    const now = Date.now();
    const allSets = await this.getAllSets();
    const maxSetOrder =
      allSets.length > 0 ? Math.max(...allSets.map((s: WorkoutLogSet) => s.setOrder ?? 0)) : 0;

    const logExercises = await this.logExercises.fetch();
    const maxExerciseOrder =
      logExercises.length > 0 ? Math.max(...logExercises.map((le) => le.exerciseOrder ?? 0)) : 0;

    const logExercisesCollection =
      this.collections.get<WorkoutLogExercise>('workout_log_exercises');
    const logSetsCollection = this.collections.get<WorkoutLogSet>('workout_log_sets');

    const logExercise = logExercisesCollection.prepareCreate((le) => {
      le.workoutLogId = this.id;
      le.exerciseId = exerciseId;
      le.exerciseOrder = maxExerciseOrder + 1;
      le.createdAt = now;
      le.updatedAt = now;
    });

    const preparedSets = Array.from({ length: numberOfSets }, (_, i) =>
      logSetsCollection.prepareCreate((logSet) => {
        logSet.logExerciseId = logExercise.id;
        logSet.reps = reps;
        logSet.weight = weight;
        logSet.partials = 0;
        logSet.restTimeAfter = 60;
        writeSetEffort(logSet, null);
        logSet.difficultyLevel = undefined;
        logSet.completionStatus = 'planned';
        logSet.setType = 'normal';
        logSet.setOrder = maxSetOrder + i + 1;
        logSet.createdAt = now;
        logSet.updatedAt = now;
      })
    );

    await this.collection.database.batch(logExercise, ...preparedSets);

    await this.update((log) => {
      log.updatedAt = now;
    });

    const newOrderStart = maxSetOrder + 1;
    const refreshedSets = await this.getAllSets();
    return refreshedSets.filter(
      (s: WorkoutLogSet) => (s.setOrder ?? 0) >= newOrderStart && s.logExerciseId === logExercise.id
    );
  }

  @writer
  async removeSet(setId: string): Promise<void> {
    if (this.completedAt) {
      throw new Error('Cannot remove sets from a completed workout');
    }

    const set = await this.collections.get<WorkoutLogSet>('workout_log_sets').find(setId);

    if (!set) {
      throw new Error(`Set with id ${setId} not found`);
    }

    await this.callWriter(() => set.markAsDeleted());

    await this.update((log) => {
      log.updatedAt = Date.now();
    });
  }

  @writer
  async completeWorkout(bodyWeightKg: number, completedAt?: number): Promise<void> {
    if (this.completedAt) {
      throw new Error('Workout is already completed');
    }

    const totalVolume = await this.calculateVolume(bodyWeightKg);
    const now = Date.now();
    const sets = await this.getAllSets();

    const skippedSetUpdates = sets.filter(isPlannedWorkoutSet).map((set) =>
      set.prepareUpdate((record) => {
        record.completionStatus = 'skipped';
        record.updatedAt = now;
      })
    );
    const completedLog = this.prepareUpdate((log) => {
      log.completedAt = completedAt ?? now;
      log.totalVolume = totalVolume;
      log.updatedAt = now;
    });

    await this.collection.database.batch(...skippedSetUpdates, completedLog);
  }

  @writer
  async updateFeedback(feedback: {
    exhaustionLevel?: number;
    workoutScore?: number;
    notes?: string | null;
  }): Promise<void> {
    const now = Date.now();
    await this.update((log) => {
      if (feedback.exhaustionLevel !== undefined) {
        log.exhaustionLevel = feedback.exhaustionLevel;
      }

      if (feedback.workoutScore !== undefined) {
        log.workoutScore = feedback.workoutScore;
      }

      if (feedback.notes !== undefined) {
        log.notes = normalizeNote(feedback.notes);
      }

      log.updatedAt = now;
    });
  }
}
