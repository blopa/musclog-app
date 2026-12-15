import AsyncStorage from '@react-native-async-storage/async-storage';
import convert from 'convert';

import { CURRENT_ONBOARDING_VERSION, TEMP_NUTRITION_PLAN } from '@/constants/misc';
import {
  DEFAULT_TRACKING_FOCUS,
  type TrackingFocus,
  tracksNutrition,
  tracksWorkouts,
} from '@/constants/trackingFocus';
import { type EatingPhase } from '@/database/models';
import { NutritionCheckinService } from '@/database/services/NutritionCheckinService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { applyTrainingSetup } from '@/utils/applyTrainingSetup';
import { localDayKeyPlusCalendarDays, localDayStartMs } from '@/utils/calendarDate';
import {
  fiberFromCalories,
  generateWeeklyCheckins,
  inchesToCm,
  type NutritionPlan,
} from '@/utils/nutritionCalculator';
import {
  type OnboardingMethod,
  resolveResultsCompletion,
  type ResultsContext,
} from '@/utils/onboardingRoutes';
import { setOnboardingCompleted } from '@/utils/onboardingService';
import { type TrainingSetupData } from '@/utils/onboardingTraining';

export type FinishOnboardingParams = {
  focus?: TrackingFocus;
  context?: ResultsContext;
  training?: TrainingSetupData | null;
  plan?: NutritionPlan | null;
  saveNutritionGoal?: boolean;
  eatingPhase?: EatingPhase;
  useBfForCalculations?: boolean;
  isWeb?: boolean;
  mode?: OnboardingMethod;
  total?: number;
};

export type FinishOnboardingResult = {
  route: string;
};

async function saveNutritionGoalWithCheckins(
  plan: NutritionPlan,
  eatingPhase: EatingPhase,
  useBfForCalculations: boolean
): Promise<void> {
  let heightM = 0;
  let currentBodyFatPercent: number | null = null;

  try {
    const [latestHeight, latestBodyFat] = await Promise.all([
      UserMetricService.getLatest('height'),
      UserMetricService.getLatest('body_fat'),
    ]);
    const heightDec = await latestHeight?.getDecrypted();
    const bodyFatDec = await latestBodyFat?.getDecrypted();

    if (heightDec) {
      const rawHeight = heightDec.value;
      const heightUnit = heightDec.unit;
      const heightCm = heightUnit === 'in' ? inchesToCm(rawHeight) : rawHeight;
      heightM = convert(heightCm, 'cm').to('m') as number;
    }

    if (useBfForCalculations && bodyFatDec && bodyFatDec.value >= 1 && bodyFatDec.value <= 99) {
      currentBodyFatPercent = bodyFatDec.value;
    }
  } catch (e) {
    console.warn('Could not fetch height/bodyFat for target metrics:', e);
  }

  const fiber = fiberFromCalories(plan.targetCalories);
  const startDate = Date.now();
  const targetDate = localDayKeyPlusCalendarDays(
    localDayStartMs(new Date(startDate)),
    plan.projectionDays
  );

  const savedGoal = await NutritionGoalService.saveGoals({
    totalCalories: plan.targetCalories,
    protein: plan.protein,
    carbs: plan.carbs,
    fats: plan.fats,
    fiber,
    eatingPhase,
    targetWeight: plan.projectedWeightKg,
    targetBodyFat: plan.targetBodyFat,
    targetBMI: plan.targetBMI,
    targetFFMI: plan.targetFFMI,
    targetDate,
  });

  if (plan.projectionDays > 7) {
    const weeklyData = generateWeeklyCheckins(
      plan,
      startDate,
      targetDate,
      heightM,
      currentBodyFatPercent
    );

    if (weeklyData.length > 0) {
      await NutritionCheckinService.createBatch(savedGoal.id, weeklyData);
    }
  }
}

/**
 * Persists final onboarding state (nutrition goal, training setup, completion flag) according to
 * the chosen tracking focus and returns the next route.
 */
export async function finishOnboarding({
  focus = DEFAULT_TRACKING_FOCUS,
  context = 'onboarding',
  training = null,
  plan = null,
  saveNutritionGoal = true,
  eatingPhase = 'maintain',
  useBfForCalculations = false,
  isWeb = false,
  mode = 'quick',
  total,
}: FinishOnboardingParams): Promise<FinishOnboardingResult> {
  if (tracksNutrition(focus) && saveNutritionGoal && plan) {
    await saveNutritionGoalWithCheckins(plan, eatingPhase, useBfForCalculations);
  }

  const completion = resolveResultsCompletion({
    context,
    hasTraining: training !== null,
    focus,
    isWeb,
    mode,
    total,
  });

  if (context === 'onboarding') {
    if (training !== null && tracksWorkouts(focus)) {
      await applyTrainingSetup(training, focus);
    }

    if (completion.completeOnboarding) {
      await setOnboardingCompleted(CURRENT_ONBOARDING_VERSION);
    }
  } else {
    await AsyncStorage.removeItem(TEMP_NUTRITION_PLAN);
  }

  return { route: completion.route };
}
