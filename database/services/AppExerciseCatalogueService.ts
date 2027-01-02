import { type Model, Q } from '@nozbe/watermelondb';

import { type ExerciseCatalogueEntry, getExerciseCatalogue } from '@/data/exerciseCatalogue';
import { MAX_BATCH_OPERATIONS } from '@/database/chunkedQuery';
import { database } from '@/database/database-instance';
import {
  isExerciseCatalogueSynced,
  recordExerciseCatalogueSync,
} from '@/database/exerciseCatalogueSyncState';
import { computeExerciseSearchText } from '@/database/exerciseSearchText';
import Exercise, {
  type EquipmentType,
  type MechanicType,
  type MuscleGroup,
} from '@/database/models/Exercise';
import type ExerciseAlias from '@/database/models/ExerciseAlias';
import ExerciseMuscle, { type MuscleRole } from '@/database/models/ExerciseMuscle';
import Muscle from '@/database/models/Muscle';
import { fetchByIds } from '@/database/queryByIds';
import { appExerciseId, buildExerciseCloudUrl } from '@/utils/exerciseImage';

import { MuscleService } from './MuscleService';

interface CatalogueExerciseFields {
  muscleGroup: MuscleGroup;
  equipmentType: EquipmentType;
  mechanicType: MechanicType;
  loadMultiplier: number;
  orderIndex: number;
  imageUrl: string;
}

type CatalogueExerciseChanges = Partial<CatalogueExerciseFields> & { searchText?: string };

function catalogueExerciseFields(entry: ExerciseCatalogueEntry): CatalogueExerciseFields {
  return {
    muscleGroup: entry.muscleGroup,
    equipmentType: entry.equipmentType,
    mechanicType: entry.mechanicType,
    loadMultiplier: entry.loadMultiplier,
    orderIndex: entry.exerciseIndex - 1,
    imageUrl: buildExerciseCloudUrl(entry.exerciseSlug),
  };
}

export interface AppExerciseCatalogueSyncReport {
  exercisesCreated: number;
  exercisesUpdated: number;
  linksCreated: number;
  linksUpdated: number;
  linksDestroyed: number;
  conflicts: string[];
}

async function fetchExerciseMuscles(exerciseIds: string[]): Promise<ExerciseMuscle[]> {
  return fetchByIds<ExerciseMuscle>('exercise_muscles', 'exercise_id', exerciseIds);
}

function desiredLinks(
  entry: ExerciseCatalogueEntry,
  muscleNameToId: ReadonlyMap<string, string>
): Map<string, MuscleRole> | null {
  const secondaryNames = new Set(entry.secondaryMuscles ?? []);
  const links = new Map<string, MuscleRole>();
  for (const muscleName of entry.targetMuscles) {
    const muscleId = muscleNameToId.get(muscleName);
    if (!muscleId) {
      return null;
    }

    links.set(muscleId, secondaryNames.has(muscleName) ? 'secondary' : 'primary');
  }

  return links;
}

/**
 * `loadMultiplier` is the one field a strict comparison gets wrong: it round-trips through
 * SQLite as a float, so an exact check would rewrite every catalogue row on every boot.
 */
function fieldMatches<TKey extends keyof CatalogueExerciseFields>(
  key: TKey,
  stored: CatalogueExerciseFields[TKey] | undefined,
  desired: CatalogueExerciseFields[TKey]
): boolean {
  if (key === 'loadMultiplier') {
    return Math.abs((stored as number) - (desired as number)) <= 0.001;
  }

  return stored === desired;
}

function exerciseChanges(
  exercise: Exercise,
  entry: ExerciseCatalogueEntry
): CatalogueExerciseChanges {
  const desired = catalogueExerciseFields(entry);
  const changes: CatalogueExerciseChanges = {};

  for (const key of Object.keys(desired) as (keyof CatalogueExerciseFields)[]) {
    if (!fieldMatches(key, exercise[key], desired[key])) {
      Object.assign(changes, { [key]: desired[key] });
    }
  }

  return changes;
}

function exerciseMatchesCatalogue(exercise: Exercise, entry: ExerciseCatalogueEntry): boolean {
  return (
    exercise.source === 'app' &&
    !exercise.deletedAt &&
    Object.keys(exerciseChanges(exercise, entry)).length === 0
  );
}

function operationBatches(groups: Model[][]): Model[][] {
  const batches: Model[][] = [];
  let batch: Model[] = [];

  for (const group of groups) {
    if (group.length > MAX_BATCH_OPERATIONS) {
      throw new Error(`Exercise catalogue operation group exceeds ${MAX_BATCH_OPERATIONS} rows`);
    }

    if (batch.length > 0 && batch.length + group.length > MAX_BATCH_OPERATIONS) {
      batches.push(batch);
      batch = [];
    }

    batch.push(...group);
  }

  if (batch.length > 0) {
    batches.push(batch);
  }

  return batches;
}

interface CatalogueDatabaseState {
  exerciseById: Map<string, Exercise>;
  linksByExerciseId: Map<string, ExerciseMuscle[]>;
}

async function loadCatalogueDatabaseState(catalogueIds: string[]): Promise<CatalogueDatabaseState> {
  const [allExercises, links] = await Promise.all([
    database.get<Exercise>('exercises').query().fetch(),
    fetchExerciseMuscles(catalogueIds),
  ]);

  const linksByExerciseId = new Map<string, ExerciseMuscle[]>();
  for (const link of links) {
    const exerciseLinks = linksByExerciseId.get(link.exerciseId) ?? [];
    exerciseLinks.push(link);
    linksByExerciseId.set(link.exerciseId, exerciseLinks);
  }

  return {
    exerciseById: new Map(allExercises.map((exercise) => [exercise.id, exercise])),
    linksByExerciseId,
  };
}

async function liveAliasesByExerciseId(): Promise<Map<string, string[]>> {
  const aliases = await database
    .get<ExerciseAlias>('exercise_aliases')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();

  const byExerciseId = new Map<string, string[]>();
  for (const { exerciseId, alias } of aliases) {
    byExerciseId.set(exerciseId, [...(byExerciseId.get(exerciseId) ?? []), alias]);
  }

  return byExerciseId;
}

async function activeMuscleIdsByName(): Promise<Map<string, string>> {
  const muscles = await database
    .get<Muscle>('muscles')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();
  return new Map(muscles.map((muscle) => [muscle.name, muscle.id]));
}

export class AppExerciseCatalogueService {
  static async syncIfStale(): Promise<void> {
    if (__DEV__ || !(await isExerciseCatalogueSynced())) {
      await this.sync();
    }
  }

  static async sync(
    seededMuscleNameToId?: Map<string, string>
  ): Promise<AppExerciseCatalogueSyncReport> {
    const catalogue = getExerciseCatalogue();
    const muscleNameToId = seededMuscleNameToId ?? (await MuscleService.seedMuscles());
    const report: AppExerciseCatalogueSyncReport = {
      exercisesCreated: 0,
      exercisesUpdated: 0,
      linksCreated: 0,
      linksUpdated: 0,
      linksDestroyed: 0,
      conflicts: [],
    };

    await database.write(async () => {
      const catalogueIds = catalogue.map(({ exerciseSlug }) => appExerciseId(exerciseSlug));
      const { exerciseById, linksByExerciseId } = await loadCatalogueDatabaseState(catalogueIds);
      const aliasesByExerciseId = await liveAliasesByExerciseId();

      const now = Date.now();
      const groups: Model[][] = [];

      for (const entry of catalogue) {
        const exerciseId = appExerciseId(entry.exerciseSlug);
        const existing = exerciseById.get(exerciseId);
        const desiredMuscles = desiredLinks(entry, muscleNameToId);
        if (!desiredMuscles) {
          report.conflicts.push(`${exerciseId}: target muscle is not seeded`);
          continue;
        }

        if (existing && (existing.source !== 'app' || existing.deletedAt)) {
          report.conflicts.push(`${exerciseId}: id is occupied by a non-catalogue exercise`);
          continue;
        }

        const searchText = computeExerciseSearchText(
          { id: exerciseId, name: existing?.name ?? entry.name },
          aliasesByExerciseId.get(exerciseId) ?? []
        );

        const operations: Model[] = [];
        if (!existing) {
          operations.push(
            database.get<Exercise>('exercises').prepareCreate((exercise) => {
              exercise._raw.id = exerciseId;
              exercise.name = entry.name;
              exercise.description = entry.description;
              exercise.source = 'app';
              Object.assign(exercise, catalogueExerciseFields(entry));
              exercise.searchText = searchText;
              exercise.createdAt = now;
              exercise.updatedAt = now;
              exercise.deletedAt = undefined;
            })
          );
          report.exercisesCreated += 1;
        } else {
          const changes: CatalogueExerciseChanges = exerciseChanges(existing, entry);
          if (existing.searchText !== searchText) {
            changes.searchText = searchText;
          }

          if (Object.keys(changes).length > 0) {
            operations.push(
              existing.prepareUpdate((exercise) => {
                Object.assign(exercise, changes);
                exercise.updatedAt = now;
              })
            );
            report.exercisesUpdated += 1;
          }
        }

        const retainedMuscleIds = new Set<string>();
        for (const link of linksByExerciseId.get(exerciseId) ?? []) {
          const shouldRetain =
            !link.deletedAt &&
            desiredMuscles.has(link.muscleId) &&
            !retainedMuscleIds.has(link.muscleId);
          if (!shouldRetain) {
            operations.push(link.prepareDestroyPermanently());
            report.linksDestroyed += 1;
            continue;
          }

          retainedMuscleIds.add(link.muscleId);
          const desiredRole = desiredMuscles.get(link.muscleId) ?? 'primary';
          if (link.role !== desiredRole) {
            operations.push(
              link.prepareUpdate((record) => {
                record.role = desiredRole;
                record.updatedAt = now;
              })
            );
            report.linksUpdated += 1;
          }
        }

        for (const [muscleId, role] of desiredMuscles) {
          if (retainedMuscleIds.has(muscleId)) {
            continue;
          }

          operations.push(
            database.get<ExerciseMuscle>('exercise_muscles').prepareCreate((link) => {
              link.exerciseId = exerciseId;
              link.muscleId = muscleId;
              link.role = role;
              link.createdAt = now;
              link.updatedAt = now;
              link.deletedAt = undefined;
            })
          );
          report.linksCreated += 1;
        }

        if (operations.length > 0) {
          groups.push(operations);
        }
      }

      for (const batch of operationBatches(groups)) {
        await database.batch(...batch);
      }
    });

    await recordExerciseCatalogueSync();

    if (report.conflicts.length > 0) {
      throw new Error(`Exercise catalogue conflicts: ${report.conflicts.join('; ')}`);
    }

    return report;
  }

  static async isComplete(): Promise<boolean> {
    const catalogue = getExerciseCatalogue();
    const catalogueIds = catalogue.map(({ exerciseSlug }) => appExerciseId(exerciseSlug));
    const [muscleNameToId, { exerciseById, linksByExerciseId }] = await Promise.all([
      activeMuscleIdsByName(),
      loadCatalogueDatabaseState(catalogueIds),
    ]);

    return catalogue.every((entry) => {
      const exerciseId = appExerciseId(entry.exerciseSlug);
      const exercise = exerciseById.get(exerciseId);
      const expectedMuscles = desiredLinks(entry, muscleNameToId);
      if (!exercise || !expectedMuscles || !exerciseMatchesCatalogue(exercise, entry)) {
        return false;
      }

      const exerciseLinks = (linksByExerciseId.get(exerciseId) ?? []).filter(
        (link) => !link.deletedAt
      );
      return (
        exerciseLinks.length === expectedMuscles.size &&
        exerciseLinks.every((link) => expectedMuscles.get(link.muscleId) === link.role)
      );
    });
  }
}
