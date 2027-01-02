import { Q } from '@nozbe/watermelondb';

import { MUSCLE_SEED_DATA } from '@/data/muscleSeed';
import { chunked, MAX_BATCH_OPERATIONS, MAX_QUERY_IDS } from '@/database/chunkedQuery';
import { database } from '@/database/database-instance';
import { forgetExerciseCatalogueSync } from '@/database/exerciseCatalogueSyncState';
import { exerciseSearchCondition } from '@/database/exerciseSearchCondition';
import { computeExerciseSearchText, missingSearchTextClause } from '@/database/exerciseSearchText';
import Exercise, {
  type EquipmentType,
  type ExerciseSource,
  type MechanicType,
  type MuscleGroup,
} from '@/database/models/Exercise';
import type ExerciseAlias from '@/database/models/ExerciseAlias';
import type ExerciseMuscle from '@/database/models/ExerciseMuscle';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import type WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { ExerciseUsageRepository } from '@/database/repositories/ExerciseUsageRepository';
import { MuscleService } from '@/database/services/MuscleService';
import i18n from '@/lang/lang';

const SECONDARY_MUSCLE_KEY_MAP: Readonly<Record<string, string>> = {
  abs: 'rectus_abdominis',
  triceps: 'triceps',
  biceps: 'biceps',
  forearms: 'forearms',
  traps: 'traps',
  glutes: 'glutes',
};

const SEEDED_MUSCLE_NAMES = new Set(MUSCLE_SEED_DATA.map((muscle) => muscle.name));

/** Maps a secondary muscle UI key or seeded muscle name to its canonical seeded muscle name, or `null` if unknown. */
export function mapSecondaryMuscleName(key: string): string | null {
  const mapped = SECONDARY_MUSCLE_KEY_MAP[key] ?? key;
  return SEEDED_MUSCLE_NAMES.has(mapped) ? mapped : null;
}

export interface ExerciseListFilters {
  muscleGroup?: string;
  muscleGroups?: readonly string[];
  equipmentTypes?: readonly string[];
  /**
   * Exercises to leave out. Capped at `MAX_QUERY_IDS` by SQLite's bound-parameter limit, which is
   * why `ExerciseRestrictionService` refuses to hold more restrictions than that.
   */
  excludeIds?: readonly string[];
  searchTerm?: string;
  sources?: readonly string[];
  order?: 'catalogue' | 'newest';
}

async function fetchAliasTexts(exerciseId: string): Promise<string[]> {
  const aliases = await database
    .get<ExerciseAlias>('exercise_aliases')
    .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  return aliases.map(({ alias }) => alias);
}

export class ExerciseService {
  static async getAllExercises(): Promise<Exercise[]> {
    return await database
      .get<Exercise>('exercises')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('source', Q.asc),
        Q.sortBy('order_index', Q.asc),
        Q.sortBy('name', Q.asc)
      )
      .fetch();
  }

  static async getExercisesByMuscleGroup(muscleGroup: MuscleGroup | string): Promise<Exercise[]> {
    return await database
      .get<Exercise>('exercises')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('muscle_group', muscleGroup),
        Q.sortBy('source', Q.asc),
        Q.sortBy('order_index', Q.asc),
        Q.sortBy('name', Q.asc)
      )
      .fetch();
  }

  static async getExercisesByEquipmentType(
    equipmentType: EquipmentType | string
  ): Promise<Exercise[]> {
    return await database
      .get<Exercise>('exercises')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('equipment_type', equipmentType),
        Q.sortBy('source', Q.asc),
        Q.sortBy('order_index', Q.asc),
        Q.sortBy('name', Q.asc)
      )
      .fetch();
  }

  static async getExercisesByMechanicType(
    mechanicType: MechanicType | string
  ): Promise<Exercise[]> {
    return await database
      .get<Exercise>('exercises')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('mechanic_type', mechanicType),
        Q.sortBy('source', Q.asc),
        Q.sortBy('order_index', Q.asc),
        Q.sortBy('name', Q.asc)
      )
      .fetch();
  }

  static async searchExercises(searchTerm: string): Promise<Exercise[]> {
    const searchCondition = exerciseSearchCondition(searchTerm);

    return await database
      .get<Exercise>('exercises')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        ...(searchCondition ? [searchCondition] : []),
        Q.sortBy('source', Q.asc),
        Q.sortBy('order_index', Q.asc),
        Q.sortBy('name', Q.asc)
      )
      .fetch();
  }

  static async getExerciseById(id: string): Promise<Exercise | null> {
    try {
      const exercise = await database.get<Exercise>('exercises').find(id);
      return exercise.deletedAt ? null : exercise;
    } catch {
      return null;
    }
  }

  static async createExercise(
    name: string,
    description: string,
    muscleGroup: MuscleGroup | string,
    equipmentType: EquipmentType | string,
    mechanicType: MechanicType | string,
    loadMultiplier: number = 1.0,
    imageUrl?: string,
    source: ExerciseSource = 'user',
    secondaryMuscles?: readonly string[]
  ): Promise<Exercise> {
    const mappedSecondaryNames = secondaryMuscles?.length
      ? [
          ...new Set(
            secondaryMuscles
              .map(mapSecondaryMuscleName)
              .filter((muscleName): muscleName is string => muscleName !== null)
          ),
        ]
      : [];

    const muscleNameToId =
      mappedSecondaryNames.length > 0 ? await MuscleService.seedMuscles() : null;
    const secondaryMuscleIds = muscleNameToId
      ? [
          ...new Set(
            mappedSecondaryNames
              .map((muscleName) => muscleNameToId.get(muscleName))
              .filter((id): id is string => !!id)
          ),
        ]
      : [];

    const populateExercise = (exercise: Exercise, now: number) => {
      exercise.name = name;
      exercise.description = description;
      exercise.imageUrl = imageUrl;
      exercise.muscleGroup = muscleGroup as MuscleGroup;
      exercise.equipmentType = equipmentType as EquipmentType;
      exercise.mechanicType = mechanicType as MechanicType;
      exercise.source = source;
      exercise.loadMultiplier = loadMultiplier;
      exercise.searchText = computeExerciseSearchText(exercise, []);
      exercise.createdAt = now;
      exercise.updatedAt = now;
    };

    if (secondaryMuscleIds.length === 0) {
      return await database.write(async () => {
        const now = Date.now();

        return await database.get<Exercise>('exercises').create((exercise) => {
          populateExercise(exercise, now);
        });
      });
    }

    return await database.write(async () => {
      const now = Date.now();
      const exerciseRecord = database.get<Exercise>('exercises').prepareCreate((exercise) => {
        populateExercise(exercise, now);
      });
      const muscleLinks = secondaryMuscleIds.map((muscleId) =>
        database.get<ExerciseMuscle>('exercise_muscles').prepareCreate((link) => {
          link.exerciseId = exerciseRecord.id;
          link.muscleId = muscleId;
          link.role = 'secondary';
          link.createdAt = now;
          link.updatedAt = now;
          link.deletedAt = undefined;
        })
      );

      await database.batch(exerciseRecord, ...muscleLinks);
      return exerciseRecord;
    });
  }

  static async updateExercise(
    id: string,
    updates: {
      name?: string;
      description?: string;
      imageUrl?: string;
      muscleGroup?: MuscleGroup | string;
      equipmentType?: EquipmentType | string;
      mechanicType?: MechanicType | string;
      loadMultiplier?: number;
    }
  ): Promise<Exercise> {
    return await database.write(async () => {
      const exercise = await database.get<Exercise>('exercises').find(id);

      if (exercise.deletedAt) {
        throw new Error('Cannot update deleted exercise');
      }

      const aliases = updates.name !== undefined ? await fetchAliasTexts(id) : [];

      if (exercise.source === 'app') {
        await forgetExerciseCatalogueSync();
      }

      await exercise.update((record) => {
        if (updates.name !== undefined) {
          record.name = updates.name;
          record.searchText = computeExerciseSearchText(record, aliases);
        }

        if (updates.description !== undefined) {
          record.description = updates.description;
        }

        if (updates.imageUrl !== undefined) {
          record.imageUrl = updates.imageUrl;
        }

        if (updates.muscleGroup !== undefined) {
          record.muscleGroup = updates.muscleGroup as MuscleGroup;
        }

        if (updates.equipmentType !== undefined) {
          record.equipmentType = updates.equipmentType as EquipmentType;
        }

        if (updates.mechanicType !== undefined) {
          record.mechanicType = updates.mechanicType as MechanicType;
        }

        if (updates.loadMultiplier !== undefined) {
          record.loadMultiplier = updates.loadMultiplier;
        }

        record.updatedAt = Date.now();
      });

      return exercise;
    });
  }

  static async deleteExercise(id: string): Promise<void> {
    await database.write(async (writer) => {
      const exercise = await database.get<Exercise>('exercises').find(id);
      await writer.callWriter(() => exercise.markAsDeleted());

      const templateExercises = await database
        .get<WorkoutTemplateExercise>('workout_template_exercises')
        .query(Q.where('exercise_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      if (templateExercises.length === 0) {
        return;
      }

      const templateSets = await fetchByIds<WorkoutTemplateSet>(
        'workout_template_sets',
        'template_exercise_id',
        templateExercises.map((te) => te.id),
        Q.where('deleted_at', Q.eq(null))
      );

      const now = Date.now();
      const operations = [...templateExercises, ...templateSets].map((record) =>
        prepareSoftDelete(record, now)
      );
      for (const batch of chunked(operations, MAX_BATCH_OPERATIONS)) {
        await database.batch(...batch);
      }
    });
  }

  static async getExercisesPaginated(limit: number, offset: number): Promise<Exercise[]> {
    let query = database
      .get<Exercise>('exercises')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.desc));

    if (limit > 0) {
      if (offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async getExercisesPaginatedFiltered(
    limit: number,
    offset: number,
    filters?: ExerciseListFilters
  ): Promise<Exercise[]> {
    let query = database.get<Exercise>('exercises').query(Q.where('deleted_at', Q.eq(null)));

    if (filters?.muscleGroup) {
      query = query.extend(Q.where('muscle_group', filters.muscleGroup));
    }

    if (filters?.muscleGroups?.length) {
      query = query.extend(Q.where('muscle_group', Q.oneOf([...filters.muscleGroups])));
    }

    if (filters?.equipmentTypes?.length) {
      query = query.extend(Q.where('equipment_type', Q.oneOf([...filters.equipmentTypes])));
    }

    if (filters?.excludeIds?.length) {
      query = query.extend(Q.where('id', Q.notIn(filters.excludeIds.slice(0, MAX_QUERY_IDS))));
    }

    const searchCondition = filters?.searchTerm
      ? exerciseSearchCondition(filters.searchTerm)
      : null;
    if (searchCondition) {
      query = query.extend(searchCondition);
    }

    if (filters?.sources?.length) {
      query = query.extend(Q.where('source', Q.oneOf([...filters.sources])));
    }

    query =
      filters?.order === 'newest'
        ? query.extend(Q.sortBy('created_at', Q.desc), Q.sortBy('id', Q.asc))
        : query.extend(
            Q.sortBy('source', Q.asc),
            Q.sortBy('order_index', Q.asc),
            Q.sortBy('name', Q.asc),
            Q.sortBy('id', Q.asc)
          );
    if (limit > 0) {
      if (offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async backfillSearchText(): Promise<number> {
    const preflight = await database
      .get<Exercise>('exercises')
      .query(missingSearchTextClause(), Q.take(1))
      .fetch();
    if (preflight.length === 0) {
      return 0;
    }

    return await database.write(async () => {
      const missing = await database
        .get<Exercise>('exercises')
        .query(missingSearchTextClause())
        .fetch();
      if (missing.length === 0) {
        return 0;
      }

      await ExerciseService.writeSearchText(missing);

      return missing.length;
    });
  }

  static async refreshSearchText(exerciseIds: readonly string[]): Promise<void> {
    await database.write(async () => {
      await ExerciseService.writeSearchText(
        await fetchByIds<Exercise>('exercises', 'id', exerciseIds)
      );
    });
  }

  private static async writeSearchText(exercises: readonly Exercise[]): Promise<void> {
    const aliases = await fetchByIds<ExerciseAlias>(
      'exercise_aliases',
      'exercise_id',
      exercises.map(({ id }) => id),
      Q.where('deleted_at', Q.eq(null))
    );
    const aliasesByExerciseId = new Map<string, string[]>();

    for (const { exerciseId, alias } of aliases) {
      aliasesByExerciseId.set(exerciseId, [...(aliasesByExerciseId.get(exerciseId) ?? []), alias]);
    }

    for (const slice of chunked(exercises, MAX_BATCH_OPERATIONS)) {
      await database.batch(
        ...slice.map((exercise) =>
          exercise.prepareUpdate((record) => {
            record.searchText = computeExerciseSearchText(
              record,
              aliasesByExerciseId.get(record.id) ?? []
            );
          })
        )
      );
    }
  }

  static async getFrequentlyUsedExercises(limit: number = 10): Promise<Exercise[]> {
    if (limit <= 0) {
      return [];
    }

    const ranked = await ExerciseUsageRepository.ranked();
    const results: Exercise[] = [];
    for (let start = 0; start < ranked.length && results.length < limit; start += limit) {
      const batch = ranked.slice(start, start + limit);
      const live = await fetchMapByIds<Exercise>(
        'exercises',
        'id',
        batch.map(({ exerciseId }) => exerciseId),
        Q.where('deleted_at', Q.eq(null))
      );

      for (const { exerciseId } of batch) {
        const exercise = live.get(exerciseId);
        if (exercise && results.length < limit) {
          results.push(exercise);
        }
      }
    }

    return results;
  }

  static async duplicateExercise(id: string): Promise<Exercise> {
    return await database.write(async () => {
      const originalExercise = await database.get<Exercise>('exercises').find(id);

      if (originalExercise.deletedAt) {
        throw new Error('Cannot duplicate deleted exercise');
      }

      const now = Date.now();

      return await database.get<Exercise>('exercises').create((exercise) => {
        exercise.name = i18n.t('common.copyName', { name: originalExercise.name });
        exercise.description = originalExercise.description;
        exercise.imageUrl = originalExercise.imageUrl;
        exercise.muscleGroup = originalExercise.muscleGroup;
        exercise.equipmentType = originalExercise.equipmentType;
        exercise.mechanicType = originalExercise.mechanicType;
        exercise.source = 'user';
        exercise.loadMultiplier = originalExercise.loadMultiplier;
        exercise.searchText = computeExerciseSearchText(exercise, []);
        exercise.createdAt = now;
        exercise.updatedAt = now;
      });
    });
  }

  static async backfillExerciseSources(appExerciseCount: number = 183): Promise<void> {
    const unsourced = await database
      .get<Exercise>('exercises')
      .query(
        Q.or(Q.where('source', Q.eq(null)), Q.where('source', Q.eq(''))),
        Q.sortBy('created_at', Q.asc)
      )
      .fetch();

    if (unsourced.length === 0) {
      return;
    }

    await database.write(async () => {
      for (let i = 0; i < unsourced.length; i++) {
        const exercise = unsourced[i];
        const source: ExerciseSource = i < appExerciseCount ? 'app' : 'user';
        await exercise.update((e) => {
          e.source = source;
        });
      }
    });

    console.log(`Backfilled source for ${unsourced.length} exercise(s)`);
  }
}
