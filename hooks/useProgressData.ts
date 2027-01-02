import { subYears } from 'date-fns';
import { useCallback, useEffect, useState } from 'react';

import { ProgressData, ProgressService } from '@/database/services/ProgressService';
import { useFoodDay } from '@/hooks/useFoodDay';
import { localDayClosedRangeMaxMs, localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import {
  DEFAULT_HISTORY_PERIOD,
  type HistoryPeriod,
  historyPeriodRange,
} from '@/utils/historyPeriod';

export type DateRangePreset = HistoryPeriod | 'custom';

export interface UseProgressDataParams {
  initialPreset?: DateRangePreset;
}

function progressRange(
  preset: DateRangePreset,
  appliedCustomRange: { startDate: Date; endDate: Date } | null
): { start: number; end: number } {
  if (preset === 'custom' && appliedCustomRange) {
    return {
      start: localDayStartMs(appliedCustomRange.startDate),
      end: localDayClosedRangeMaxMs(appliedCustomRange.endDate),
    };
  }

  const today = new Date();
  const historyPreset: HistoryPeriod = preset === 'custom' ? DEFAULT_HISTORY_PERIOD : preset;
  const range = historyPeriodRange(historyPreset, today);

  return range
    ? { start: range.startDate, end: range.endDate }
    : { start: localDayStartMs(subYears(today, 10)), end: localDayClosedRangeMaxMs(today) };
}

export function useProgressData({
  initialPreset = DEFAULT_HISTORY_PERIOD,
}: UseProgressDataParams = {}) {
  const [preset, setPreset] = useState<DateRangePreset>(initialPreset);
  const [appliedCustomRange, setAppliedCustomRange] = useState<{
    startDate: Date;
    endDate: Date;
  } | null>(null);
  const [useWeeklyAverages, setUseWeeklyAverages] = useState(false);
  const [data, setData] = useState<ProgressData | null>(null);
  const [allAggregationData, setAllAggregationData] = useState<{
    daily: ProgressData | null;
    weekly: ProgressData | null;
    monthly: ProgressData | null;
  }>({ daily: null, weekly: null, monthly: null });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { key: foodDayKey } = useFoodDay();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { start, end } = progressRange(preset, appliedCustomRange);

      const [dailyData, weeklyData, monthlyData] = await Promise.all([
        ProgressService.getProgressData(start, end, useWeeklyAverages, 'daily'),
        ProgressService.getProgressData(start, end, useWeeklyAverages, 'weekly'),
        ProgressService.getProgressData(start, end, useWeeklyAverages, 'monthly'),
      ]);

      const fetched = { daily: dailyData, weekly: weeklyData, monthly: monthlyData };
      setAllAggregationData(fetched);
      setData(dailyData);
    } catch (err) {
      handleError(err, 'useProgressData.fetchProgressData');
      console.error('Error fetching progress data:', err);
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setIsLoading(false);
    }
  }, [preset, appliedCustomRange, useWeeklyAverages]);

  useEffect(() => {
    const run = () => {
      void fetchData();
    };

    run();
  }, [fetchData, foodDayKey]);

  const changePreset = (newPreset: DateRangePreset) => {
    if (newPreset !== 'custom') {
      setPreset(newPreset);
    }
  };

  const applyCustomRange = (start: Date, end: Date) => {
    setAppliedCustomRange({ startDate: start, endDate: end });
    setPreset('custom');
  };

  const hasAnyAggregationData = useCallback(
    (getData: (data: ProgressData) => unknown[]): boolean => {
      if (!allAggregationData.daily || !allAggregationData.weekly || !allAggregationData.monthly) {
        return false;
      }

      return (
        getData(allAggregationData.daily).length > 0 ||
        getData(allAggregationData.weekly).length > 0 ||
        getData(allAggregationData.monthly).length > 0
      );
    },
    [allAggregationData]
  );

  return {
    data,
    range: progressRange(preset, appliedCustomRange),
    allAggregationData,
    isLoading,
    error,
    preset,
    changePreset,
    appliedCustomRange,
    applyCustomRange,
    useWeeklyAverages,
    setUseWeeklyAverages,
    refresh: fetchData,
    hasAnyAggregationData,
  };
}
