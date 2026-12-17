import { useMemo } from 'react';

import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { calculationProfile } from '@/utils/calculationProfile';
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
}

export interface UseEmpiricalTDEEResult {
  tdee: number | null;
  planDefaults: ReturnType<typeof useDefaultNutritionGoals>['defaults'];
  isLoading: boolean;
  usedEmpiricalData: boolean;
  historicalData: HistoricalNutritionParams | null;
  historicalWindow: Omit<HistoricalNutritionWindow, 'params'> | null;
  error: string | null;
}

type HistoricalLoad = { window: HistoricalNutritionWindow | null; error: string | null };

type HistoricalRequest = {
  lookbackDays: number;
  minNutritionDays: number;
  useWeeklyFatAverages: boolean;
};

const NO_HISTORICAL_LOAD: HistoricalLoad = { window: null, error: null };

async function readHistorical(request: HistoricalRequest): Promise<HistoricalLoad> {
  return {
    window: await getLatestHistoricalNutritionWindow(request),
    error: null,
  };
}

export function useEmpiricalTDEE(config: UseEmpiricalTDEEConfig = {}): UseEmpiricalTDEEResult {
  const { lookbackDays = 30, minNutritionDays = 7, useWeeklyFatAverages = true } = config;

  const { user, isLoading: userLoading } = useUser();
  const { metrics, isLoading: metricsLoading } = useUserMetrics();
  const { useBfForCalculations } = useSettings();
  const { defaults: planDefaults, planData, isLoading: planLoading } = useDefaultNutritionGoals();
  const planTdee = planData?.tdee ?? null;

  const request = useMemo<HistoricalRequest>(
    () => ({ lookbackDays, minNutritionDays, useWeeklyFatAverages }),
    [lookbackDays, minNutritionDays, useWeeklyFatAverages]
  );
  const { value: historical, isLoading: historicalLoading } = useKeyedAsync<
    HistoricalRequest,
    HistoricalLoad
  >(request, readHistorical, NO_HISTORICAL_LOAD, {
    scope: 'useEmpiricalTDEE.load',
    onError: (error) => ({
      window: null,
      error: error instanceof Error ? error.message : 'Failed to fetch historical data',
    }),
  });
  const historicalWindow = historical.window;
  const historicalError = historical.error;
  const historicalData = historicalWindow?.params ?? null;

  const { tdee, usedEmpiricalData, calculationError } = useMemo(() => {
    const result = {
      tdee: planTdee,
      usedEmpiricalData: false,
      calculationError: null as string | null,
    };

    if (!metrics?.weight || !metrics?.height) {
      return result;
    }

    if (userLoading || metricsLoading || historicalLoading) {
      return result;
    }

    try {
      const profile = calculationProfile(user);
      const tdeeParams: TDEEParams = {
        activityLevel: profile.activityLevel,
        liftingExperience: profile.liftingExperience,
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
      result.tdee = calculatedTdee || planTdee;
    } catch (err) {
      console.error('Error calculating TDEE:', err);
      result.calculationError = err instanceof Error ? err.message : 'Failed to calculate TDEE';
      result.tdee = planTdee;
    }

    return result;
  }, [
    user,
    metrics,
    historicalData,
    userLoading,
    metricsLoading,
    historicalLoading,
    planTdee,
    useBfForCalculations,
  ]);

  const isLoading =
    userLoading || metricsLoading || historicalLoading || (tdee === null && planLoading);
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
    planDefaults,
    isLoading,
    usedEmpiricalData,
    historicalData,
    historicalWindow: windowInfo,
    error,
  };
}
