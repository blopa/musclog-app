import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import type Exercise from '@/database/models/Exercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { isStaleRequest, useRequestSequence } from '@/hooks/useRequestSequence';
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

  const requests = useRequestSequence();

  const loadInitialExercises = useCallback(async () => {
    const ticket = requests.startInitial();
    setIsLoadingMore(false);

    if (!visible) {
      ticket.done();
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const unpaged = (list: Exercise[]) => {
      setHasMore(false);
      requests.setOffset(list.length);
      return list;
    };

    try {
      // React 18 batches the loading flag away unless a frame passes before the DB work.
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      ticket.check();
      let exercisesList: Exercise[];
      if (mode === 'search' && searchTerm) {
        exercisesList = unpaged(ticket.ensure(await ExerciseService.searchExercises(searchTerm)));
      } else if (mode === 'by-muscle' && muscleGroup) {
        exercisesList = unpaged(
          ticket.ensure(await ExerciseService.getExercisesByMuscleGroup(muscleGroup))
        );
      } else if (mode === 'by-equipment' && equipmentType) {
        exercisesList = unpaged(
          ticket.ensure(await ExerciseService.getExercisesByEquipmentType(equipmentType))
        );
      } else if (mode === 'by-mechanic' && mechanicType) {
        exercisesList = unpaged(
          ticket.ensure(await ExerciseService.getExercisesByMechanicType(mechanicType))
        );
      } else if (mode === 'frequent') {
        exercisesList = unpaged(
          ticket.ensure(await ExerciseService.getFrequentlyUsedExercises(initialLimit))
        );
      } else if (getAll) {
        exercisesList = unpaged(ticket.ensure(await ExerciseService.getAllExercises()));
      } else {
        const filters = {
          muscleGroup: muscleGroup || undefined,
          searchTerm: searchTerm?.trim() || undefined,
          ...listArrayFilters,
        };
        const page = ticket.ensure(
          await ExerciseService.getExercisesPaginatedFiltered(initialLimit + 1, 0, filters)
        );

        exercisesList = page.slice(0, initialLimit);
        setHasMore(page.length > initialLimit);
        requests.setOffset(exercisesList.length);
      }

      if (mode !== 'frequent' && (mode !== 'list' || getAll)) {
        exercisesList = exercisesList.sort(compareForDisplay);
      }

      setExercises(exercisesList);
    } catch (err) {
      if (isStaleRequest(err)) {
        return;
      }

      handleError(err, 'useExercises.loadExercises');
      console.error('Error loading exercises:', err);
      setExercises([]);
      setHasMore(false);
    } finally {
      if (ticket.isCurrent()) {
        ticket.done();
        setIsLoading(false);
      }
    }
  }, [
    requests,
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
    if (!hasMore || !visible || getAll || mode !== 'list') {
      return;
    }

    const ticket = requests.startMore();
    if (!ticket) {
      return;
    }

    setIsLoadingMore(true);

    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 1));
      ticket.check();

      const filters = {
        muscleGroup: muscleGroup || undefined,
        searchTerm: searchTerm?.trim() || undefined,
        ...listArrayFilters,
      };
      const requestOffset = requests.offset();
      const page = ticket.ensure(
        await ExerciseService.getExercisesPaginatedFiltered(batchSize + 1, requestOffset, filters)
      );

      const moreExercises = page.slice(0, batchSize);

      if (moreExercises.length === 0) {
        setHasMore(false);
        return;
      }

      setExercises((prev) => [...prev, ...moreExercises]);
      requests.setOffset(requestOffset + moreExercises.length);
      setHasMore(page.length > batchSize);
    } catch (err) {
      if (isStaleRequest(err)) {
        return;
      }

      handleError(err, 'useExercises.loadMoreExercises');
      console.error('Error loading more exercises:', err);
      setHasMore(false);
    } finally {
      if (ticket.isCurrent()) {
        ticket.done();
        setIsLoadingMore(false);
      }
    }
  }, [
    requests,
    hasMore,
    visible,
    batchSize,
    mode,
    getAll,
    muscleGroup,
    listArrayFilters,
    searchTerm,
  ]);

  const refresh = useCallback(() => loadInitialExercises(), [loadInitialExercises]);

  useEffect(() => {
    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialExercises();
        };

        run();
      }

      return () => requests.cancel();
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
        void loadInitialExercises();
      },
      error: (err) => {
        console.error('Error observing exercises:', err);
      },
    });

    const runInit = () => {
      void loadInitialExercises();
    };

    runInit();

    return () => {
      subscription.unsubscribe();
      requests.cancel();
    };
  }, [
    requests,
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
