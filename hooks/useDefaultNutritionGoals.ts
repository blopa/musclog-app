import { useEffect, useState } from 'react';

import { NutritionGoals } from '@/components/NutritionGoalsBody';
import { EatingPhase, FitnessGoal, Gender, LiftingExperience } from '@/database/models';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { handleError } from '@/utils/handleError';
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

function getFallbackDefaults(
  eatingPhase: EatingPhase
): Partial<NutritionGoals> & RequiredMacroFields {
  return {
    totalCalories: 2000,
    protein: 150,
    carbs: 200,
    fats: 65,
    fiber: 25,
    eatingPhase,
    targetWeight: null,
    targetBodyFat: null,
    targetBMI: null,
    targetFFMI: null,
    targetDate: null,
    goalStartDate: null,
  };
}

export function useDefaultNutritionGoals(eatingPhase: EatingPhase = 'maintain') {
  const { user } = useUser();
  const { disableMinimumCalories, useBfForCalculations } = useSettings();
  const [defaults, setDefaults] = useState<Partial<NutritionGoals> & RequiredMacroFields>(() =>
    getFallbackDefaults(eatingPhase)
  );
  const [planData, setPlanData] = useState<PlanData | null>(null);
  const [isLoading, setIsLoading] = useKeyedState(
    () => true,
    [user, eatingPhase, disableMinimumCalories, useBfForCalculations]
  );

  useEffect(() => {
    let isMounted = true;

    const compute = async () => {
      if (!user) {
        if (isMounted) {
          setDefaults(getFallbackDefaults(eatingPhase));
          setPlanData(null);
          setIsLoading(false);
        }

        return;
      }

      const [weightMetric, heightMetric, bodyFatMetric] = await Promise.all([
        UserMetricService.getLatest('weight'),
        UserMetricService.getLatest('height'),
        UserMetricService.getLatest('body_fat'),
      ]);

      const weightDecrypted = weightMetric ? await weightMetric.getDecrypted() : null;
      const heightDecrypted = heightMetric ? await heightMetric.getDecrypted() : null;
      const bodyFatDecrypted = bodyFatMetric ? await bodyFatMetric.getDecrypted() : null;

      if (!weightDecrypted || !heightDecrypted) {
        if (isMounted) {
          setDefaults(getFallbackDefaults(eatingPhase));
          setPlanData(null);
          setIsLoading(false);
        }

        return;
      }

      const weightKg = weightDecrypted.value;
      const heightCm = storedHeightToCm(heightDecrypted.value, heightDecrypted.unit);
      const age = user.getAge();
      const fitnessGoal = user.fitnessGoal ?? 'general';
      const activityLevel = Math.max(1, Math.min(5, user.activityLevel ?? 2)) as 1 | 2 | 3 | 4 | 5;
      const liftingExperience = user.liftingExperience ?? 'intermediate';
      const gender = user.gender ?? 'other';
      const bodyFatPercent = bodyFatDecrypted?.value ?? undefined;

      try {
        const plan = calculateNutritionPlan({
          gender,
          weightKg,
          heightCm,
          age,
          activityLevel,
          weightGoal: eatingPhaseToWeightGoal(eatingPhase),
          fitnessGoal,
          liftingExperience,
          bodyFatPercent: useBfForCalculations ? bodyFatPercent : undefined,
          disableMinimumCalories,
        });

        const fiberValue = fiberFromCalories(plan.targetCalories);

        if (isMounted) {
          setDefaults({
            totalCalories: plan.targetCalories,
            protein: plan.protein,
            carbs: plan.carbs,
            fats: plan.fats,
            fiber: fiberValue,
            eatingPhase,
            targetWeight: plan.projectedWeightKg,
            targetBodyFat: plan.targetBodyFat ?? null,
            targetBMI: plan.targetBMI ?? null,
            targetFFMI: plan.targetFFMI ?? null,
            targetDate: null,
            goalStartDate: null,
          });
          setPlanData({
            tdee: plan.tdee,
            bmr: plan.bmr,
            currentWeightKg: weightKg,
            heightCm,
            bodyFatPercent,
            gender,
            fitnessGoal,
            liftingExperience,
          });
          setIsLoading(false);
        }
      } catch {
        if (isMounted) {
          setDefaults(getFallbackDefaults(eatingPhase));
          setPlanData(null);
          setIsLoading(false);
        }
      }
    };

    void compute().catch((error) => {
      void handleError(error, 'useDefaultNutritionGoals.compute', { showSnackbar: false });
      if (isMounted) {
        setDefaults(getFallbackDefaults(eatingPhase));
        setPlanData(null);
        setIsLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [user, eatingPhase, disableMinimumCalories, useBfForCalculations, setIsLoading]);

  return { defaults, isLoading, planData };
}
