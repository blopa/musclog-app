import { useEffect, useMemo } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import {
  emptyNutritionLogs,
  type NutritionLogsData,
  type NutritionLogsRequest,
  observedNutritionLogsQuery,
  readNutritionLogs,
} from '@/database/nutritionLogsRead';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

export interface UseNutritionLogsParams {
  mode?: NutritionLogsRequest['mode'];
  date?: Date;
  startDate?: Date;
  endDate?: Date;
  mealType?: MealType;
  initialLimit?: number;
  enableReactivity?: boolean;
  visible?: boolean;
}

type Shown<D extends NutritionLogsData['mode']> = Extract<NutritionLogsData, { mode: D }> & {
  isLoading: boolean;
  refresh: () => Promise<void>;
};

export type UseNutritionLogsResultDaily = Shown<'daily'>;
export type UseNutritionLogsResultRange = Shown<'range'>;
export type UseNutritionLogsResultRecent = Shown<'recent'>;
export type UseNutritionLogsResultRecentLogs = Shown<'recent-logs'>;

export type UseNutritionLogsResult =
  | UseNutritionLogsResultDaily
  | UseNutritionLogsResultRange
  | UseNutritionLogsResultRecent
  | UseNutritionLogsResultRecentLogs;

const DEFAULT_RECENT_LIMIT = 20;

function requestFrom({
  mode = 'daily',
  date,
  startDate,
  endDate,
  mealType,
  initialLimit = DEFAULT_RECENT_LIMIT,
}: UseNutritionLogsParams): NutritionLogsRequest {
  switch (mode) {
    case 'daily':
      if (!date) {
        throw new Error('useNutritionLogs: the daily mode needs a date');
      }

      return { mode, date };
    case 'range':
      if (!startDate || !endDate) {
        throw new Error('useNutritionLogs: the range mode needs a start and an end date');
      }

      return { mode, startDate, endDate };
    case 'recent':
      return { mode, limit: initialLimit, date, mealType };
    case 'recent-logs':
      return { mode, limit: initialLimit, date };
  }
}

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode?: 'daily'; date: Date }
): UseNutritionLogsResultDaily;

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode: 'range'; startDate: Date; endDate: Date }
): UseNutritionLogsResultRange;

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode: 'recent' }
): UseNutritionLogsResultRecent;

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode: 'recent-logs' }
): UseNutritionLogsResultRecentLogs;

export function useNutritionLogs(params: UseNutritionLogsParams): UseNutritionLogsResult {
  const { mode = 'daily', date, startDate, endDate, mealType, initialLimit } = params;
  const { enableReactivity = true, visible = true } = params;

  const request = useMemo(
    () => requestFrom({ mode, date, startDate, endDate, mealType, initialLimit }),
    [mode, date, startDate, endDate, mealType, initialLimit]
  );

  const {
    value: loaded,
    isLoading,
    reload,
  } = useKeyedAsync(visible ? request : null, readNutritionLogs, emptyNutritionLogs(mode), {
    scope: 'useNutritionLogs.loadLogs',
    keepPrevious: true,
    onError: (_error, failed) => emptyNutritionLogs(failed.mode),
  });

  useEffect(() => {
    if (!visible || !enableReactivity) {
      return;
    }

    let isInitialEmission = true;
    const subscription = observedNutritionLogsQuery(request)
      .observe()
      .subscribe({
        next: () => {
          if (isInitialEmission) {
            isInitialEmission = false;
            return;
          }

          inBackground(reload(), 'useNutritionLogs.refresh');
        },
        error: (err) => {
          handleError(err, 'useNutritionLogs.observe', { showSnackbar: false });
        },
      });

    return () => subscription.unsubscribe();
  }, [visible, enableReactivity, request, reload]);

  const data = loaded.mode === mode ? loaded : emptyNutritionLogs(mode);

  switch (data.mode) {
    case 'daily':
      return { ...data, isLoading, refresh: reload };
    case 'range':
      return { ...data, isLoading, refresh: reload };
    case 'recent':
      return { ...data, isLoading, refresh: reload };
    case 'recent-logs':
      return { ...data, isLoading, refresh: reload };
  }
}
