import { useEffect, useMemo, useState } from 'react';

import { WorkoutLogRepository } from '@/database/repositories/WorkoutLogRepository';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import {
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  MS_PER_SOLAR_DAY,
} from '@/utils/calendarDate';
import { computeWeightChangeFromCalorieDelta } from '@/utils/nutritionCalculator';
import { storedHeightToCm, storedWeightToKg } from '@/utils/unitConversion';
import { calculateCaloriesBurnedBySteps } from '@/utils/workoutCalculator';

import { useDefaultNutritionGoals } from './useDefaultNutritionGoals';
import { useEmpiricalTDEE } from './useEmpiricalTDEE';
import { useSettings } from './useSettings';
import { useUser } from './useUser';
import { useUserMetrics } from './useUserMetrics';

const MIN_DAYS_SINCE_WEIGHT = 4;

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getAverageStepCalories(
  stepCounts: number[],
  gender: 'male' | 'female' | 'other',
  weightKg: number,
  heightCm: number
): number | null {
  const dailyCalories = stepCounts
    .map((steps) => calculateCaloriesBurnedBySteps(steps, gender, weightKg, heightCm))
    .filter((calories) => calories > 0);

  return average(dailyCalories);
}

export interface UseWeightPredictionResult {
  shouldShow: boolean;
  predictedWeightKg: number | null;
  hadWorkouts: boolean;
  avgDailySteps: number | null;
  isLoading: boolean;
}

export function useWeightPrediction(): UseWeightPredictionResult {
  const [dataLoading, setDataLoading] = useState(true);
  const [conditionsMet, setConditionsMet] = useState(false);
  const [lastWeightKg, setLastWeightKg] = useState<number | null>(null);
  const [recentCalories, setRecentCalories] = useState<number[] | null>(null);
  const [hadWorkouts, setHadWorkouts] = useState(false);
  const [avgDailySteps, setAvgDailySteps] = useState<number | null>(null);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [baselineStepCounts, setBaselineStepCounts] = useState<number[] | null>(null);
  const [currentStepCounts, setCurrentStepCounts] = useState<number[] | null>(null);

  const { planData } = useDefaultNutritionGoals();
  const { tdee, isLoading: tdeeLoading } = useEmpiricalTDEE({
    lookbackDays: 30,
    minNutritionDays: 7,
    fallbackValue: planData?.tdee ?? null,
  });

  const { user, isLoading: userLoading } = useUser();
  const { metrics, isLoading: metricsLoading } = useUserMetrics();
  const { useBfForCalculations } = useSettings();

  useEffect(() => {
    const check = async () => {
      try {
        const today = new Date();
        const todayStart = localDayStartMs(today);
        const windowStart = localDayKeyPlusCalendarDays(todayStart, -MIN_DAYS_SINCE_WEIGHT);

        const latestWeight = await UserMetricService.getLatest('weight');
        if (!latestWeight) {
          setConditionsMet(false);
          return;
        }

        if (latestWeight.date >= windowStart) {
          setConditionsMet(false);
          return;
        }

        const daysSinceLastWeight = Math.round((todayStart - latestWeight.date) / MS_PER_SOLAR_DAY);
        const currentPeriodEnd = localDayKeyPlusCalendarDays(todayStart, -1);

        const caloriesPerDay: number[] = [];
        for (let i = 1; i <= daysSinceLastWeight; i++) {
          const dayStart = localDayKeyPlusCalendarDays(todayStart, -i);
          const nutrients = await NutritionService.getDailyNutrients(new Date(dayStart));
          if (nutrients.calories > 0) {
            caloriesPerDay.push(nutrients.calories);
          }
        }

        if (caloriesPerDay.length < MIN_DAYS_SINCE_WEIGHT) {
          setConditionsMet(false);
          return;
        }

        const decrypted = await latestWeight.getDecrypted();
        const weightKg = storedWeightToKg(decrypted.value, decrypted.unit);
        const latestHeight = await UserMetricService.getLatest('height');
        const heightDecrypted = latestHeight ? await latestHeight.getDecrypted() : null;
        const normalizedHeightCm = heightDecrypted
          ? storedHeightToCm(heightDecrypted.value, heightDecrypted.unit)
          : null;

        const sinceLastWeighIn = {
          startDate: latestWeight.date,
          endDate: currentPeriodEnd,
        };

        const baselineStepsRange = {
          startDate: localDayKeyPlusCalendarDays(latestWeight.date, -daysSinceLastWeight),
          endDate: localDayKeyPlusCalendarDays(latestWeight.date, -1),
        };

        const [completedWorkouts, stepsMetrics, baselineStepsMetrics] = await Promise.all([
          WorkoutLogRepository.getCompleted(sinceLastWeighIn).fetch(),
          UserMetricService.getMetricsHistory('daily_steps', sinceLastWeighIn),
          UserMetricService.getMetricsHistory('daily_steps', baselineStepsRange),
        ]);
        const workoutsPresent = completedWorkouts.length > 0;

        let averageSteps: number | null = null;
        let currentSteps: number[] = [];
        if (stepsMetrics.length > 0) {
          const decryptedSteps = await Promise.all(stepsMetrics.map((m) => m.getDecrypted()));
          currentSteps = decryptedSteps.map((step) => step.value);
          averageSteps = average(currentSteps);
        }

        let previousPeriodSteps: number[] = [];
        if (baselineStepsMetrics.length > 0) {
          const decryptedSteps = await Promise.all(
            baselineStepsMetrics.map((m) => m.getDecrypted())
          );
          previousPeriodSteps = decryptedSteps.map((step) => step.value);
        }

        setLastWeightKg(weightKg);
        setHeightCm(normalizedHeightCm);
        setRecentCalories(caloriesPerDay);
        setHadWorkouts(workoutsPresent);
        setAvgDailySteps(averageSteps);
        setCurrentStepCounts(currentSteps);
        setBaselineStepCounts(previousPeriodSteps);
        setConditionsMet(true);
      } catch {
        setConditionsMet(false);
      } finally {
        setDataLoading(false);
      }
    };

    void check();
  }, []);

  const stepCalorieAdjustmentKcal = useMemo(() => {
    if (
      !conditionsMet ||
      lastWeightKg === null ||
      heightCm === null ||
      recentCalories === null ||
      !user ||
      currentStepCounts === null ||
      baselineStepCounts === null
    ) {
      return 0;
    }

    const currentAverageStepCalories = getAverageStepCalories(
      currentStepCounts,
      user.gender,
      lastWeightKg,
      heightCm
    );

    const baselineAverageStepCalories = getAverageStepCalories(
      baselineStepCounts,
      user.gender,
      lastWeightKg,
      heightCm
    );

    if (currentAverageStepCalories === null || baselineAverageStepCalories === null) {
      return 0;
    }

    return (currentAverageStepCalories - baselineAverageStepCalories) * recentCalories.length;
  }, [
    conditionsMet,
    lastWeightKg,
    heightCm,
    recentCalories,
    user,
    currentStepCounts,
    baselineStepCounts,
  ]);

  const predictedWeightKg = useMemo(() => {
    if (
      !conditionsMet ||
      lastWeightKg === null ||
      recentCalories === null ||
      tdee === null ||
      tdeeLoading ||
      userLoading ||
      metricsLoading
    ) {
      return null;
    }

    const totalDeltaKcal =
      recentCalories.reduce((sum, dayCalories) => sum + (dayCalories - tdee), 0) -
      stepCalorieAdjustmentKcal;

    const inferredExperience =
      user?.liftingExperience ?? (hadWorkouts ? 'intermediate' : undefined);

    const weightChangeKg = computeWeightChangeFromCalorieDelta(totalDeltaKcal, lastWeightKg, {
      bodyFatPercent: useBfForCalculations ? (metrics?.bodyFat ?? undefined) : undefined,
      liftingExperience: inferredExperience,
    });

    return lastWeightKg + weightChangeKg;
  }, [
    conditionsMet,
    lastWeightKg,
    recentCalories,
    tdee,
    tdeeLoading,
    userLoading,
    metricsLoading,
    metrics?.bodyFat,
    user?.liftingExperience,
    hadWorkouts,
    stepCalorieAdjustmentKcal,
    useBfForCalculations,
  ]);

  const isLoading = dataLoading || tdeeLoading || userLoading || metricsLoading;

  return {
    shouldShow: !isLoading && conditionsMet && predictedWeightKg !== null,
    predictedWeightKg,
    hadWorkouts,
    avgDailySteps,
    isLoading,
  };
}
