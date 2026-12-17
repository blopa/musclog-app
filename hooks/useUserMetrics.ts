import { Q } from '@nozbe/watermelondb';
import convert from 'convert';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import type { Units } from '@/constants/settings';
import { database } from '@/database';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import type { DecryptedUserMetricFields } from '@/database/models';
import UserMetric from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';
import { MetricType } from '@/services/healthDataTransform';
import { dayKeyRange, utcNormalizedDayKey } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';

import { useSettings } from './useSettings';

export interface UserMetrics {
  weight?: number;
  height?: number;
  bodyFat?: number;
  bmi?: number;
}

export interface UseUserMetricsParams {
  mode?: 'latest' | 'history';
  metricType?: MetricType;
  dateRange?: { startDate: number; endDate: number };
  initialLimit?: number;
  batchSize?: number;
  getAll?: boolean;
  enableReactivity?: boolean;
  visible?: boolean;
}

export type UseUserMetricsResultLatest = {
  metrics: UserMetrics | null;
  isLoading: boolean;
};

export type UserMetricWithDecrypted = {
  metric: UserMetric;
  decrypted: DecryptedUserMetricFields;
};

export type UseUserMetricsResultHistory = {
  metrics: UserMetricWithDecrypted[];
  latest: UserMetrics | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
};

export type UseUserMetricsResult = UseUserMetricsResultLatest | UseUserMetricsResultHistory;

function calculateBMIFromMetric(weightKg: number, heightCm: number): number {
  if (heightCm <= 0) {
    return 0;
  }

  const heightM = convert(heightCm, 'cm').to('m') as number;
  return weightKg / (heightM * heightM);
}

function normalizeWeightToKg(value: number, unit?: string | null): number {
  if (unit === 'lbs') {
    return convert(value, 'lb').to('kg') as number;
  }

  return value;
}

function normalizeHeightToCm(value: number, unit?: string | null): number {
  if (unit === 'in') {
    return convert(value, 'in').to('cm') as number;
  }

  return value;
}

function convertDecryptedToUserMetrics(
  weightDec: DecryptedUserMetricFields | null,
  heightDec: DecryptedUserMetricFields | null,
  bodyFatDec: DecryptedUserMetricFields | null,
  units: Units
): UserMetrics | null {
  const bodyFat = bodyFatDec?.value;

  let weightKg: number | undefined;
  let heightCm: number | undefined;
  if (weightDec?.value != null) {
    weightKg = normalizeWeightToKg(weightDec.value, weightDec.unit);
  }

  if (heightDec?.value != null) {
    heightCm = normalizeHeightToCm(heightDec.value, heightDec.unit);
  }

  const weightDisplay = weightKg != null ? kgToDisplay(weightKg, units) : undefined;
  const heightDisplay = heightCm != null ? cmToDisplay(heightCm, units) : undefined;

  let bmi: number | undefined;
  if (weightKg != null && heightCm != null) {
    bmi = calculateBMIFromMetric(weightKg, heightCm);
  }

  if (weightDisplay === undefined && heightDisplay === undefined && bodyFat === undefined) {
    return null;
  }

  return {
    weight: weightDisplay,
    height: heightDisplay,
    bodyFat,
    bmi: bmi != null && bmi > 0 ? bmi : undefined,
  };
}

const USER_METRIC_OBSERVED_COLUMNS = ['value', 'unit', 'date', 'updated_at', 'deleted_at'];

export function useUserMetrics(
  params?: UseUserMetricsParams & { mode?: 'latest' }
): UseUserMetricsResultLatest;

export function useUserMetrics(
  params: UseUserMetricsParams & { mode: 'history' }
): UseUserMetricsResultHistory;

export function useUserMetrics({
  mode = 'latest',
  metricType,
  dateRange,
  initialLimit = 5,
  batchSize = DEFAULT_BATCH_SIZE,
  getAll = false,
  enableReactivity = true,
  visible = true,
}: UseUserMetricsParams = {}): UseUserMetricsResult {
  const { units } = useSettings();

  const [latestMetrics, setLatestMetrics] = useState<UserMetrics | null>(null);
  const [isLoadingLatest, setIsLoadingLatest] = useState(true);

  const [metrics, setMetrics] = useState<UserMetricWithDecrypted[]>([]);
  const [latestValues, setLatestValues] = useState<UserMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);

  const loadInitialMetrics = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);

    try {
      let metricsHistory: UserMetric[];

      const dbMetricType = metricType;

      if (getAll) {
        metricsHistory = await UserMetricService.getMetricsHistory(dbMetricType, dateRange);
        setHasMore(false);
      } else {
        setHasMore(true);
        metricsHistory = await UserMetricService.getMetricsHistory(
          dbMetricType,
          dateRange,
          initialLimit
        );

        if (metricsHistory.length === 0) {
          setMetrics([]);
          setLatestValues(null);
          setHasMore(false);
          setIsLoading(false);
          return;
        }

        setCurrentOffset(initialLimit);

        if (metricsHistory.length < initialLimit) {
          setHasMore(false);
        } else {
          const nextBatch = await UserMetricService.getMetricsHistory(
            dbMetricType,
            dateRange,
            1,
            initialLimit
          );
          setHasMore(nextBatch.length > 0);
        }
      }

      if (metricsHistory.length === 0) {
        setMetrics([]);
        setLatestValues(null);
        setIsLoading(false);
        return;
      }

      const withDecrypted: UserMetricWithDecrypted[] = await Promise.all(
        metricsHistory.map(async (m) => ({ metric: m, decrypted: await m.getDecrypted() }))
      );
      setMetrics(withDecrypted);

      const weightMetric = await UserMetricService.getLatest('weight');
      const heightMetric = await UserMetricService.getLatest('height');
      const bodyFatMetric = await UserMetricService.getLatest('body_fat');
      const [wDec, hDec, bDec] = await Promise.all([
        weightMetric?.getDecrypted() ?? null,
        heightMetric?.getDecrypted() ?? null,
        bodyFatMetric?.getDecrypted() ?? null,
      ]);
      setLatestValues(
        convertDecryptedToUserMetrics(wDec ?? null, hDec ?? null, bDec ?? null, units)
      );
    } catch (err) {
      console.error('Error loading user metrics history:', err);
      setMetrics([]);
      setLatestValues(null);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [visible, initialLimit, metricType, dateRange, getAll, units]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore || !visible || getAll) {
      return;
    }

    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const metricsHistory = await UserMetricService.getMetricsHistory(
        metricType,
        dateRange,
        batchSize,
        currentOffset
      );

      if (metricsHistory.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      const withDecrypted: UserMetricWithDecrypted[] = await Promise.all(
        metricsHistory.map(async (m) => ({ metric: m, decrypted: await m.getDecrypted() }))
      );
      setMetrics((prev) => [...prev, ...withDecrypted]);

      const newOffset = currentOffset + metricsHistory.length;
      setCurrentOffset(newOffset);

      if (metricsHistory.length < batchSize) {
        setHasMore(false);
      } else {
        const nextBatch = await UserMetricService.getMetricsHistory(
          metricType,
          dateRange,
          1,
          newOffset
        );
        setHasMore(nextBatch.length > 0);
      }
    } catch (err) {
      console.error('Error loading more user metrics:', err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, visible, currentOffset, batchSize, metricType, dateRange, getAll]);

  useEffect(() => {
    if (mode !== 'latest') {
      return;
    }

    const metricsQuery = database
      .get<UserMetric>('user_metrics')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('type', Q.oneOf(['weight', 'height', 'body_fat']))
      );

    const refreshLatest = () => {
      void Promise.all([
        UserMetricService.getLatest('weight'),
        UserMetricService.getLatest('height'),
        UserMetricService.getLatest('body_fat'),
      ])
        .then(([w, h, b]) => Promise.all([w?.getDecrypted(), h?.getDecrypted(), b?.getDecrypted()]))
        .then(([wDec, hDec, bDec]) => {
          setLatestMetrics(
            convertDecryptedToUserMetrics(wDec ?? null, hDec ?? null, bDec ?? null, units)
          );
        })
        .catch((error) => {
          handleError(error, 'useUserMetrics.refreshLatest', { showSnackbar: false });
        })
        .finally(() => setIsLoadingLatest(false));
    };

    const subscription = metricsQuery.observeWithColumns(USER_METRIC_OBSERVED_COLUMNS).subscribe({
      next: refreshLatest,
      error: () => {
        refreshLatest();
      },
    });

    // eslint-disable-next-line react-you-might-not-need-an-effect/no-external-store-subscription -- subscribes to a WatermelonDB observable and decrypts values asynchronously, which useSyncExternalStore cannot take
    refreshLatest();

    return () => subscription.unsubscribe();
  }, [mode, units]);

  useEffect(() => {
    if (mode !== 'history') {
      return;
    }

    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialMetrics();
        };

        run();
      }

      return;
    }

    let query = database.get<UserMetric>('user_metrics').query(Q.where('deleted_at', Q.eq(null)));

    if (metricType) {
      query = query.extend(Q.where('type', metricType));
    }

    if (dateRange) {
      const range = dayKeyRange(
        utcNormalizedDayKey(dateRange.startDate, null),
        utcNormalizedDayKey(dateRange.endDate, null)
      );
      query = query.extend(...dayRangeClauses(range));
    }

    const subscription = query.observeWithColumns(USER_METRIC_OBSERVED_COLUMNS).subscribe({
      next: () => {
        void loadInitialMetrics();
      },
      error: (err) => {
        console.error('Error observing user metrics:', err);
      },
    });

    const runInit = () => {
      void loadInitialMetrics();
    };

    runInit();

    return () => subscription.unsubscribe();
  }, [mode, enableReactivity, visible, metricType, dateRange, loadInitialMetrics]);

  const latestResult = useMemo(
    () => ({
      metrics: latestMetrics,
      isLoading: isLoadingLatest,
    }),
    [latestMetrics, isLoadingLatest]
  );

  const historyResult = useMemo(
    () => ({
      metrics,
      latest: latestValues,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
    }),
    [metrics, latestValues, isLoading, isLoadingMore, hasMore, loadMore]
  );

  return (mode === 'history' ? historyResult : latestResult) as UseUserMetricsResult;
}
