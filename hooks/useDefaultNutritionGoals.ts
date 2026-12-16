import { useMemo } from 'react';

import { NutritionGoals } from '@/components/NutritionGoalsBody';
import { EatingPhase, FitnessGoal, Gender, LiftingExperience } from '@/database/models';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import { calculationProfile } from '@/utils/calculationProfile';
import {
  calculateNutritionPlan,
  eatingPhaseToWeightGoal,
  fiberFromCalories,
} from '@/utils/nutritionCalculator';
import { storedHeightToCm } from '@/utils/unitConversion';

import { useUser } from './useUser';

type RequiredMacroFields = {
  totalCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  eatingPhase: EatingPhase;
};

export type PlanData = {
  tdee: number;
  bmr: number;
  currentWeightKg: number;
  heightCm: number;
  bodyFatPercent?: number;
  gender: Gender;
  fitnessGoal: FitnessGoal;
  liftingExperience: LiftingExperience;
};

type Defaults = Partial<NutritionGoals> & RequiredMacroFields;

type Loaded = { defaults: Defaults; planData: PlanData | null };

type User = ReturnType<typeof useUser>['user'];

type LoadInput = {
  user: User;
  eatingPhase: EatingPhase;
  disableMinimumCalories: boolean;
  useBfForCalculations: boolean;
  bodyMetricsKey: string;
};

function getEmptyDefaults(eatingPhase: EatingPhase): Defaults {
  return {
    totalCalories: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    fiber: 0,
    eatingPhase,
    targetWeight: null,
    targetBodyFat: null,
    targetBMI: null,
    targetFFMI: null,
    targetDate: null,
    goalStartDate: null,
  };
}

function emptyLoaded(eatingPhase: EatingPhase): Loaded {
  return { defaults: getEmptyDefaults(eatingPhase), planData: null };
}

async function loadDefaults(input: LoadInput): Promise<Loaded> {
  const { user, eatingPhase, disableMinimumCalories, useBfForCalculations } = input;

  const [weightMetric, heightMetric, bodyFatMetric] = await Promise.all([
    UserMetricService.getLatest('weight'),
    UserMetricService.getLatest('height'),
    UserMetricService.getLatest('body_fat'),
  ]);

  const weightDecrypted = weightMetric ? await weightMetric.getDecrypted() : null;
  const heightDecrypted = heightMetric ? await heightMetric.getDecrypted() : null;
  const bodyFatDecrypted = bodyFatMetric ? await bodyFatMetric.getDecrypted() : null;

  if (!weightDecrypted || !heightDecrypted) {
    return emptyLoaded(eatingPhase);
  }

  const weightKg = weightDecrypted.value;
  const heightCm = storedHeightToCm(heightDecrypted.value, heightDecrypted.unit);
  const profile = calculationProfile(user);
  const bodyFatPercent = bodyFatDecrypted?.value ?? undefined;

  try {
    const plan = calculateNutritionPlan({
      gender: profile.gender,
      weightKg,
      heightCm,
      age: profile.age,
      activityLevel: profile.activityLevel,
      weightGoal: eatingPhaseToWeightGoal(eatingPhase),
      fitnessGoal: profile.fitnessGoal,
      liftingExperience: profile.liftingExperience,
      bodyFatPercent: useBfForCalculations ? bodyFatPercent : undefined,
      disableMinimumCalories,
    });

    return {
      defaults: {
        totalCalories: plan.targetCalories,
        protein: plan.protein,
        carbs: plan.carbs,
        fats: plan.fats,
        fiber: fiberFromCalories(plan.targetCalories),
        eatingPhase,
        targetWeight: plan.projectedWeightKg,
        targetBodyFat: plan.targetBodyFat ?? null,
        targetBMI: plan.targetBMI ?? null,
        targetFFMI: plan.targetFFMI ?? null,
        targetDate: null,
        goalStartDate: null,
      },
      planData: {
        tdee: plan.tdee,
        bmr: plan.bmr,
        currentWeightKg: weightKg,
        heightCm,
        bodyFatPercent,
        gender: profile.gender,
        fitnessGoal: profile.fitnessGoal,
        liftingExperience: profile.liftingExperience,
      },
    };
  } catch {
    return emptyLoaded(eatingPhase);
  }
}

export function useDefaultNutritionGoals(eatingPhase: EatingPhase = 'maintain') {
  const { user, isLoading: isLoadingUser } = useUser();
  const { metrics, isLoading: isLoadingMetrics } = useUserMetrics();
  const { disableMinimumCalories, useBfForCalculations } = useSettings();

  const bodyMetricsKey = `${metrics?.weight ?? ''}/${metrics?.height ?? ''}/${metrics?.bodyFat ?? ''}`;

  const isLoadingInput = isLoadingUser || isLoadingMetrics;

  const input = useMemo<LoadInput | null>(
    () =>
      isLoadingInput
        ? null
        : { user, eatingPhase, disableMinimumCalories, useBfForCalculations, bodyMetricsKey },
    [
      user,
      eatingPhase,
      disableMinimumCalories,
      useBfForCalculations,
      bodyMetricsKey,
      isLoadingInput,
    ]
  );

  const initial = useMemo(() => emptyLoaded(eatingPhase), [eatingPhase]);

  const { value, isLoading: isComputing } = useKeyedAsync(input, loadDefaults, initial, {
    scope: 'useDefaultNutritionGoals.compute',
  });

  const isLoading = isLoadingInput || isComputing;
  const needsBodyData = !isLoading && value.planData === null;

  return { defaults: value.defaults, isLoading, planData: value.planData, needsBodyData };
}
