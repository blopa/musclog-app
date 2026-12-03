import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import type Exercise from '@/database/models/Exercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { handleError } from '@/utils/handleError';

export interface UseExercisesParams {
  mode?: 'list' | 'search' | 'by-muscle' | 'by-equipment' | 'by-mechanic' | 'frequent';
  searchTerm?: string;
  muscleGroup?: string;
  muscleGroups?: readonly string[];
  equipmentTypes?: readonly string[];
  excludeIds?: readonly string[];
  equipmentType?: string;
  mechanicType?: string;
  initialLimit?: number;
  batchSize?: number;
  getAll?: boolean;
  enableReactivity?: boolean;
  visible?: boolean;
}

export type UseExercisesResult = {
  exercises: Exercise[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

function compareForDisplay(a: Exercise, b: Exercise): number {
  const sourceCompare = (a.source ?? 'user').localeCompare(b.source ?? 'user');
  if (sourceCompare !== 0) {
    return sourceCompare;
  }

  if (a.source === 'app' && b.source === 'app') {
    const orderCompare = (a.orderIndex ?? 0) - (b.orderIndex ?? 0);
    if (orderCompare !== 0) {
      return orderCompare;
    }
  }

  return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
}

export function useExercises({
  mode = 'list',
  searchTerm,
  muscleGroup,
  muscleGroups,
  equipmentTypes,
  excludeIds,
  equipmentType,
  mechanicType,
  initialLimit = 20,
  batchSize = DEFAULT_BATCH_SIZE,
  getAll = false,
  enableReactivity = true,
  visible = true,
}: UseExercisesParams = {}): UseExercisesResult {
  const listFilterKey = JSON.stringify([
    muscleGroups ?? null,
    equipmentTypes ?? null,
    excludeIds ?? null,
  ]);
  const listArrayFilters = useMemo(() => {
    const [groups, equipment, excluded] = JSON.parse(listFilterKey) as (string[] | null)[];
    return {
      muscleGroups: groups ?? undefined,
      equipmentTypes: equipment ?? undefined,
      excludeIds: excluded ?? undefined,
    };
  }, [listFilterKey]);

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);

  const loadInitialExercises = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);

    // Wait for the next animation frame so React commits the loading state to screen
    // before the heavy DB work starts (React 18 automatic batching would otherwise
    // coalesce setIsLoading(true) + setIsLoading(false) into a single no-op render)
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    try {
      let exercisesList: Exercise[];

      if (mode === 'search' && searchTerm) {
        exercisesList = await ExerciseService.searchExercises(searchTerm);
        setHasMore(false);
        setCurrentOffset(exercisesList.length);
      } else if (mode === 'by-muscle' && muscleGroup) {
        exercisesList = await ExerciseService.getExercisesByMuscleGroup(muscleGroup);
        setHasMore(false);
        setCurrentOffset(exercisesList.length);
      } else if (mode === 'by-equipment' && equipmentType) {
        exercisesList = await ExerciseService.getExercisesByEquipmentType(equipmentType);
        setHasMore(false);
        setCurrentOffset(exercisesList.length);
      } else if (mode === 'by-mechanic' && mechanicType) {
        exercisesList = await ExerciseService.getExercisesByMechanicType(mechanicType);
        setHasMore(false);
        setCurrentOffset(exercisesList.length);
      } else if (mode === 'frequent') {
        exercisesList = await ExerciseService.getFrequentlyUsedExercises(initialLimit);
        setHasMore(false);
        setCurrentOffset(exercisesList.length);
      } else {
        if (getAll) {
          exercisesList = await ExerciseService.getAllExercises();
          setHasMore(false);
          setCurrentOffset(exercisesList.length);
        } else {
          const filters = {
            muscleGroup: muscleGroup || undefined,
            searchTerm: searchTerm?.trim() || undefined,
            ...listArrayFilters,
          };
          const page = await ExerciseService.getExercisesPaginatedFiltered(
            initialLimit + 1,
            0,
            filters
          );
          exercisesList = page.slice(0, initialLimit);
          setHasMore(page.length > initialLimit);
          setCurrentOffset(exercisesList.length);
        }
      }

      if (mode !== 'list' || getAll) {
        exercisesList = exercisesList.sort(compareForDisplay);
      }

      setExercises(exercisesList);
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useExercises.loadExercises');
      console.error('Error loading exercises:', err);
      setExercises([]);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [
    visible,
    mode,
    searchTerm,
    muscleGroup,
    listArrayFilters,
    equipmentType,
    mechanicType,
    initialLimit,
    getAll,
  ]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore || !visible || getAll || mode !== 'list') {
      return;
    }

    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const filters = {
        muscleGroup: muscleGroup || undefined,
        searchTerm: searchTerm?.trim() || undefined,
        ...listArrayFilters,
      };
      const page = await ExerciseService.getExercisesPaginatedFiltered(
        batchSize + 1,
        currentOffset,
        filters
      );
      const moreExercises = page.slice(0, batchSize);

      if (moreExercises.length === 0) {
        setHasMore(false);
        return;
      }

      setExercises((prev) => [...prev, ...moreExercises]);
      setCurrentOffset((prev) => prev + moreExercises.length);
      setHasMore(page.length > batchSize);
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useExercises.loadMoreExercises');
      console.error('Error loading more exercises:', err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [
    isLoadingMore,
    hasMore,
    visible,
    currentOffset,
    batchSize,
    mode,
    getAll,
    muscleGroup,
    listArrayFilters,
    searchTerm,
  ]);

  const refresh = useCallback(async () => {
    await loadInitialExercises();
  }, [loadInitialExercises]);

  useEffect(() => {
    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialExercises();
        };

        run();
      }

      return;
    }

    let query = database
      .get<Exercise>('exercises')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('updated_at', Q.desc), Q.take(1));

    if (mode === 'by-muscle' && muscleGroup) {
      query = query.extend(Q.where('muscle_group', muscleGroup));
    } else if (mode === 'by-equipment' && equipmentType) {
      query = query.extend(Q.where('equipment_type', equipmentType));
    } else if (mode === 'by-mechanic' && mechanicType) {
      query = query.extend(Q.where('mechanic_type', mechanicType));
    }

    const subscription = query.observe().subscribe({
      next: () => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        loadInitialExercises();
      },
      error: (err) => {
        console.error('Error observing exercises:', err);
      },
    });

    const runInit = () => {
      void loadInitialExercises();
    };

    runInit();

    return () => subscription.unsubscribe();
  }, [
    enableReactivity,
    visible,
    mode,
    muscleGroup,
    equipmentType,
    mechanicType,
    loadInitialExercises,
  ]);

  const result = useMemo(
    () => ({
      exercises,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh,
    }),
    [exercises, isLoading, isLoadingMore, hasMore, loadMore, refresh]
  );

  return result;
}

export default useExercises;
