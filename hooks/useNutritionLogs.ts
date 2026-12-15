import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import {
  emptyNutritionLogs,
  type NutritionLogsData,
  type NutritionLogsRequest,
  observedNutritionLogsQuery,
  readNutritionLogs,
} from '@/database/nutritionLogsRead';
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

type LoadRequest = NutritionLogsRequest & { visible: boolean };

type Loaded = { request: LoadRequest; data: NutritionLogsData };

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

  const request = useMemo<LoadRequest>(
    () => ({
      ...requestFrom({ mode, date, startDate, endDate, mealType, initialLimit }),
      visible,
    }),
    [visible, mode, date, startDate, endDate, mealType, initialLimit]
  );

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [isReloading, setIsReloading] = useState(false);
  const latestLoadRef = useRef(0);

  const isLoading = visible && (isReloading || loaded?.request !== request);

  const load = useCallback(async (target: LoadRequest) => {
    const loadId = ++latestLoadRef.current;
    let data = emptyNutritionLogs(target.mode);

    try {
      data = await readNutritionLogs(target);
    } catch (err) {
      handleError(err, 'useNutritionLogs.loadLogs');
    }

    if (loadId !== latestLoadRef.current) {
      return;
    }

    setLoaded({ request: target, data });
    setIsReloading(false);
  }, []);

  const refresh = useCallback(async () => {
    if (!visible) {
      return;
    }

    setIsReloading(true);
    await load(request);
  }, [visible, load, request]);

  const onChange = useEffectEvent(refresh);

  useEffect(() => {
    if (!request.visible) {
      return;
    }

    if (!enableReactivity) {
      inBackground(load(request), 'useNutritionLogs.load');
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

          inBackground(onChange(), 'useNutritionLogs.refresh');
        },
        error: (err) => {
          handleError(err, 'useNutritionLogs.observe', { showSnackbar: false });
        },
      });

    inBackground(load(request), 'useNutritionLogs.load');

    return () => subscription.unsubscribe();
  }, [enableReactivity, request, load]);

  const data = loaded?.data.mode === mode ? loaded.data : emptyNutritionLogs(mode);

  switch (data.mode) {
    case 'daily':
      return { ...data, isLoading, refresh };
    case 'range':
      return { ...data, isLoading, refresh };
    case 'recent':
      return { ...data, isLoading, refresh };
    case 'recent-logs':
      return { ...data, isLoading, refresh };
  }
}

export default useNutritionLogs;
