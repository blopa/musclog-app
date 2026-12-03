import { useEffect, useMemo, useState } from 'react';

import {
  getLatestHistoricalNutritionWindow,
  type HistoricalNutritionParams,
  type HistoricalNutritionWindow,
} from '@/utils/historicalNutritionParams';
import { calculateTDEE, type TDEEParams } from '@/utils/nutritionCalculator';

import { useSettings } from './useSettings';
import { useUser } from './useUser';
import { useUserMetrics } from './useUserMetrics';

export interface UseEmpiricalTDEEConfig {
  lookbackDays?: number;
  minNutritionDays?: number;
  useWeeklyFatAverages?: boolean;
  fallbackValue?: number;
}

export interface UseEmpiricalTDEEResult {
  tdee: number;
  isLoading: boolean;
  usedEmpiricalData: boolean;
  historicalData: HistoricalNutritionParams | null;
  historicalWindow: Omit<HistoricalNutritionWindow, 'params'> | null;
  error: string | null;
}

export function useEmpiricalTDEE(config: UseEmpiricalTDEEConfig = {}): UseEmpiricalTDEEResult {
  const {
    lookbackDays = 30,
    minNutritionDays = 7,
    useWeeklyFatAverages = true,
    fallbackValue = 2850,
  } = config;

  const { user, isLoading: userLoading } = useUser();
  const { metrics, isLoading: metricsLoading } = useUserMetrics();
  const { useBfForCalculations } = useSettings();
  const [historicalWindow, setHistoricalWindow] = useState<HistoricalNutritionWindow | null>(null);
  const historicalData = historicalWindow?.params ?? null;
  const [historicalLoading, setHistoricalLoading] = useState(true);
  const [historicalError, setHistoricalError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHistoricalData = async () => {
      try {
        setHistoricalLoading(true);
        setHistoricalError(null);

        const window = await getLatestHistoricalNutritionWindow({
          lookbackDays,
          minNutritionDays,
          useWeeklyFatAverages,
        });

        setHistoricalWindow(window);
      } catch (err) {
        console.error('Error fetching historical nutrition data:', err);
        setHistoricalError(err instanceof Error ? err.message : 'Failed to fetch historical data');
        setHistoricalWindow(null);
      } finally {
        setHistoricalLoading(false);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    fetchHistoricalData();
  }, [lookbackDays, minNutritionDays, useWeeklyFatAverages]);

  const { tdee, usedEmpiricalData, calculationError } = useMemo(() => {
    const result = {
      tdee: fallbackValue,
      usedEmpiricalData: false,
      calculationError: null as string | null,
    };

    if (!user || !metrics?.weight || !metrics?.height) {
      return result;
    }

    if (userLoading || metricsLoading || historicalLoading) {
      return result;
    }

    try {
      const tdeeParams: TDEEParams = {
        activityLevel: user.activityLevel,
        liftingExperience: user.liftingExperience,
      };

      if (historicalData) {
        tdeeParams.totalCalories = historicalData.historicalTotalCalories;
        tdeeParams.totalDays = historicalData.historicalTotalDays;
        tdeeParams.weightChangeDays = historicalData.historicalWeightChangeDays;
        tdeeParams.initialWeight = historicalData.historicalInitialWeightKg;
        tdeeParams.finalWeight = historicalData.historicalFinalWeightKg;

        if (useBfForCalculations && historicalData.historicalInitialFatPercent !== undefined) {
          tdeeParams.initialFatPercentage = historicalData.historicalInitialFatPercent;
        }

        if (useBfForCalculations && historicalData.historicalFinalFatPercent !== undefined) {
          tdeeParams.finalFatPercentage = historicalData.historicalFinalFatPercent;
        }

        result.usedEmpiricalData = true;
      }

      const calculatedTdee = calculateTDEE(tdeeParams);
      result.tdee = calculatedTdee || fallbackValue;
    } catch (err) {
      console.error('Error calculating TDEE:', err);
      result.calculationError = err instanceof Error ? err.message : 'Failed to calculate TDEE';
      result.tdee = fallbackValue;
    }

    return result;
  }, [
    user,
    metrics,
    historicalData,
    userLoading,
    metricsLoading,
    historicalLoading,
    fallbackValue,
    useBfForCalculations,
  ]);

  const isLoading = userLoading || metricsLoading || historicalLoading;
  const windowInfo = useMemo(
    () =>
      historicalWindow
        ? {
            startMs: historicalWindow.startMs,
            endMs: historicalWindow.endMs,
            fromPastWindow: historicalWindow.fromPastWindow,
          }
        : null,
    [historicalWindow]
  );
  const error = historicalError ?? calculationError;

  return {
    tdee,
    isLoading,
    usedEmpiricalData,
    historicalData,
    historicalWindow: windowInfo,
    error,
  };
}
