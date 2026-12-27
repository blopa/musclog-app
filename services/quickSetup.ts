import AsyncStorage from '@react-native-async-storage/async-storage';

import { QUICK_SETUP_DATA, TEMP_NUTRITION_PLAN } from '@/constants/misc';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { FitnessGoal, Gender, WeightGoal } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { calculationProfile } from '@/utils/calculationProfile';
import { localDayStartMs } from '@/utils/calendarDate';
import { persistFitnessProfile } from '@/utils/fitnessProfilePersistence';
import { calculateNutritionPlan, type NutritionPlan } from '@/utils/nutritionCalculator';
import type { QuickBodyProfileInput, QuickHealthSource } from '@/utils/quickBodyForm';
import { trainingRules } from '@/utils/rules/training';

export type QuickSetupData = {
  gender?: Gender;
  fitnessGoal?: FitnessGoal;
  weightGoal?: WeightGoal;
  healthSource?: QuickHealthSource;
};

export async function readQuickSetupData(): Promise<QuickSetupData> {
  try {
    const raw = await AsyncStorage.getItem(QUICK_SETUP_DATA);

    return raw ? (JSON.parse(raw) as QuickSetupData) : {};
  } catch {
    return {};
  }
}

export async function mergeQuickSetupData(patch: Partial<QuickSetupData>): Promise<QuickSetupData> {
  const merged = { ...(await readQuickSetupData()), ...patch };
  await AsyncStorage.setItem(QUICK_SETUP_DATA, JSON.stringify(merged));

  return merged;
}

export async function buildQuickNutritionPlan(): Promise<NutritionPlan | null> {
  const [user, weightKg, heightCm, bodyFatMetric, setup, useBf] = await Promise.all([
    UserService.getCurrentUser(),
    UserMetricService.getLatestWeightKg(),
    UserMetricService.getLatestHeightCm(),
    UserMetricService.getLatest('body_fat'),
    readQuickSetupData(),
    SettingsService.get(SETTINGS.useBfForCalculations),
  ]);
  if (!user || weightKg === null || heightCm === null) {
    return null;
  }

  const profile = calculationProfile(user);
  const bodyFat = await bodyFatMetric?.getDecrypted();
  const plan = calculateNutritionPlan({
    gender: profile.gender,
    weightKg,
    heightCm,
    age: profile.age,
    activityLevel: trainingRules.assumedProfile.activityLevel,
    weightGoal: setup.weightGoal ?? 'maintain',
    fitnessGoal: setup.fitnessGoal ?? profile.fitnessGoal,
    liftingExperience: profile.liftingExperience,
    bodyFatPercent: useBf && bodyFat ? bodyFat.value : undefined,
  });
  await AsyncStorage.setItem(TEMP_NUTRITION_PLAN, JSON.stringify(plan));

  return plan;
}

export async function saveQuickBodyProfile(
  input: QuickBodyProfileInput,
  { buildPlan }: { buildPlan: boolean }
): Promise<NutritionPlan | null> {
  const [setup, user] = await Promise.all([readQuickSetupData(), UserService.getCurrentUser()]);
  const assumed = trainingRules.assumedProfile;
  const gender = input.gender ?? setup.gender;

  await persistFitnessProfile({
    gender: gender ?? assumed.gender,
    fitnessGoal: setup.fitnessGoal ?? assumed.fitnessGoal,
    weightGoal: setup.weightGoal ?? 'maintain',
    activityLevel: assumed.activityLevel,
    liftingExperience: calculationProfile(user).liftingExperience,
    dateOfBirthMs:
      input.dateOfBirthMs === undefined
        ? undefined
        : localDayStartMs(new Date(input.dateOfBirthMs)),
    weightReading: input.weight,
    heightReading: input.height,
    bodyFatReading: input.bodyFat,
  });

  const measurementsChanged = Boolean(input.weight || input.height);
  await mergeQuickSetupData({
    gender,
    healthSource: input.healthSource ?? (measurementsChanged ? undefined : setup.healthSource),
  });

  return buildPlan ? buildQuickNutritionPlan() : null;
}

export async function changeQuickGender(gender: Gender): Promise<NutritionPlan | null> {
  await UserService.updateUserProfile({ gender });
  await mergeQuickSetupData({ gender });

  return buildQuickNutritionPlan();
}
