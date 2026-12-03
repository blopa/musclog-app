import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { WorkoutTemplateRepository } from '@/database';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';

export type WorkoutTemplateWithMetadata = {
  id: string;
  name: string;
  description?: string;
  type?: string;
  icon?: string;
  exerciseCount: number;
  lastCompleted?: string;
  lastCompletedTimestamp?: number;
  duration?: string;
};

export interface UseWorkoutTemplatesParams {
  mode?: 'all' | 'paginated';
  initialLimit?: number;
  batchSize?: number;
  getAll?: boolean;
  enableReactivity?: boolean;
  visible?: boolean;
  scope?: 'active' | 'archived';
}

export type UseWorkoutTemplatesResultAll = {
  templates: WorkoutTemplateWithMetadata[];
  isLoading: boolean;
  error: string | null;
};

export type UseWorkoutTemplatesResultPaginated = {
  templates: WorkoutTemplateWithMetadata[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  error: string | null;
};

export type UseWorkoutTemplatesResult =
  UseWorkoutTemplatesResultAll | UseWorkoutTemplatesResultPaginated;

export function useWorkoutTemplates(
  params?: UseWorkoutTemplatesParams & { mode?: 'all' }
): UseWorkoutTemplatesResultAll;

export function useWorkoutTemplates(
  params: UseWorkoutTemplatesParams & { mode: 'paginated' }
): UseWorkoutTemplatesResultPaginated;

export function useWorkoutTemplates({
  mode = 'all',
  initialLimit = 5,
  batchSize = DEFAULT_BATCH_SIZE,
  getAll = false,
  enableReactivity = true,
  visible = true,
  scope = 'active',
}: UseWorkoutTemplatesParams = {}): UseWorkoutTemplatesResult {
  const [allTemplates, setAllTemplates] = useState<WorkoutTemplateWithMetadata[]>([]);
  const [isLoadingAll, setIsLoadingAll] = useState(true);
  const [errorAll, setErrorAll] = useState<string | null>(null);

  const [templates, setTemplates] = useState<WorkoutTemplateWithMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadInitialTemplates = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);
    setError(null);

    try {
      let templatesHistory: WorkoutTemplateWithMetadata[];

      if (getAll) {
        templatesHistory = await WorkoutTemplateService.getTemplatesWithMetadataPaginated(
          undefined,
          undefined,
          scope
        );
        setHasMore(false);
      } else {
        setHasMore(true);
        templatesHistory = await WorkoutTemplateService.getTemplatesWithMetadataPaginated(
          initialLimit,
          undefined,
          scope
        );

        if (templatesHistory.length === 0) {
          setTemplates([]);
          setHasMore(false);
          setIsLoading(false);
          return;
        }

        setCurrentOffset(initialLimit);

        if (templatesHistory.length < initialLimit) {
          setHasMore(false);
        } else {
          const nextBatch = await WorkoutTemplateService.getTemplatesWithMetadataPaginated(
            1,
            initialLimit,
            scope
          );
          setHasMore(nextBatch.length > 0);
        }
      }

      if (templatesHistory.length === 0) {
        setTemplates([]);
        setIsLoading(false);
        return;
      }

      setTemplates(templatesHistory);
    } catch (err) {
      console.error('Error loading workout templates history:', err);
      setTemplates([]);
      setHasMore(false);
      setError(err instanceof Error ? err.message : 'Failed to load workout templates');
    } finally {
      setIsLoading(false);
    }
  }, [visible, initialLimit, getAll, scope]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore || !visible || getAll) {
      return;
    }

    setIsLoadingMore(true);
    setError(null);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const templatesHistory = await WorkoutTemplateService.getTemplatesWithMetadataPaginated(
        batchSize,
        currentOffset,
        scope
      );

      if (templatesHistory.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      setTemplates((prev) => [...prev, ...templatesHistory]);

      const newOffset = currentOffset + templatesHistory.length;
      setCurrentOffset(newOffset);

      if (templatesHistory.length < batchSize) {
        setHasMore(false);
      } else {
        const nextBatch = await WorkoutTemplateService.getTemplatesWithMetadataPaginated(
          1,
          newOffset,
          scope
        );
        setHasMore(nextBatch.length > 0);
      }
    } catch (err) {
      console.error('Error loading more workout templates:', err);
      setHasMore(false);
      setError(err instanceof Error ? err.message : 'Failed to load more workout templates');
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, visible, currentOffset, batchSize, getAll, scope]);

  useEffect(() => {
    if (mode !== 'all') {
      return;
    }

    const query =
      scope === 'archived'
        ? WorkoutTemplateRepository.getArchived()
        : WorkoutTemplateRepository.getActive();

    const subscription = query.observe().subscribe({
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      next: async (_templatesList) => {
        try {
          setErrorAll(null);
          const templatesWithMetadata =
            await WorkoutTemplateService.getAllTemplatesWithMetadata(scope);
          setAllTemplates(templatesWithMetadata);
          setIsLoadingAll(false);
        } catch (err) {
          console.error('Error processing workout templates:', err);
          setErrorAll(err instanceof Error ? err.message : 'Failed to load workout templates');
          setAllTemplates([]);
          setIsLoadingAll(false);
        }
      },
      error: (err) => {
        console.error('Error observing workout templates:', err);
        setErrorAll(err instanceof Error ? err.message : 'Failed to load workout templates');
        setAllTemplates([]);
        setIsLoadingAll(false);
      },
    });

    return () => subscription.unsubscribe();
  }, [mode, scope]);

  useEffect(() => {
    if (mode !== 'paginated') {
      return;
    }

    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialTemplates();
        };

        run();
      }

      return;
    }

    const query =
      scope === 'archived'
        ? WorkoutTemplateRepository.getArchived()
        : WorkoutTemplateRepository.getActive();
    const observeQuery = query.extend(Q.take(1));

    const subscription = observeQuery.observe().subscribe({
      next: () => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        loadInitialTemplates();
      },
      error: (err) => {
        console.error('Error observing workout templates:', err);
      },
    });

    const runInit = () => {
      void loadInitialTemplates();
    };

    runInit();

    return () => subscription.unsubscribe();
  }, [mode, enableReactivity, visible, getAll, scope, loadInitialTemplates]);

  const allResult = useMemo(
    () => ({
      templates: allTemplates,
      isLoading: isLoadingAll,
      error: errorAll,
    }),
    [allTemplates, isLoadingAll, errorAll]
  );

  const paginatedResult = useMemo(
    () => ({
      templates,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      error,
    }),
    [templates, isLoading, isLoadingMore, hasMore, loadMore, error]
  );

  return (mode === 'paginated' ? paginatedResult : allResult) as UseWorkoutTemplatesResult;
}
