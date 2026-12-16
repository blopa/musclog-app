import AsyncStorage from '@react-native-async-storage/async-storage';

import { QUICK_SETUP_DATA, TEMP_NUTRITION_PLAN } from '@/constants/misc';
import type { Units } from '@/constants/settings';
import type { FitnessGoal, Gender, WeightGoal } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { initialUsername } from '@/services/guestUsername';
import { ageForCalculations } from '@/utils/ageGate';
import { localDayStartMs } from '@/utils/calendarDate';
import { upsertMetricWithSource } from '@/utils/fitnessProfilePersistence';
import { type BodyMetricSource } from '@/utils/healthProfilePrefill';
import { calculateNutritionPlan, type NutritionPlan } from '@/utils/nutritionCalculator';

export type QuickHealthSource = {
  weightKg: number;
  heightCm: number;
  weightMeasuredAtMs: number;
};

export type QuickSetupData = {
  gender?: Gender;
  genderAssumed?: boolean;
  units?: Units;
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

export type QuickBodyProfileInput = {
  weight?: BodyMetricSource;
  height?: BodyMetricSource;
  bodyFat?: BodyMetricSource;
  gender?: Gender;
  dateOfBirthMs?: number;
  healthSource?: QuickHealthSource;
};

const ASSUMED_GENDER: Gender = 'other';
const QUICK_ACTIVITY_LEVEL = 2;
const DEFAULT_QUICK_EXPERIENCE = 'beginner';

export async function buildQuickNutritionPlan(): Promise<NutritionPlan | null> {
  const [user, weightKg, heightCm, bodyFatMetric, setup, useBf] = await Promise.all([
    UserService.getCurrentUser(),
    UserMetricService.getLatestWeightKg(),
    UserMetricService.getLatestHeightCm(),
    UserMetricService.getLatest('body_fat'),
    readQuickSetupData(),
    SettingsService.getUseBfForCalculations(),
  ]);
  if (!user || weightKg === null || heightCm === null) {
    return null;
  }

  const bodyFat = await bodyFatMetric?.getDecrypted();
  const plan = calculateNutritionPlan({
    gender: user.gender,
    weightKg,
    heightCm,
    age: ageForCalculations(user.dateOfBirth),
    activityLevel: QUICK_ACTIVITY_LEVEL,
    weightGoal: setup.weightGoal ?? 'maintain',
    fitnessGoal: setup.fitnessGoal ?? 'general',
    liftingExperience: user.liftingExperience,
    bodyFatPercent: useBf && bodyFat ? bodyFat.value : undefined,
  });
  await AsyncStorage.setItem(TEMP_NUTRITION_PLAN, JSON.stringify(plan));

  return plan;
}

export async function saveQuickBodyProfile(
  input: QuickBodyProfileInput,
  { buildPlan }: { buildPlan: boolean }
): Promise<NutritionPlan | null> {
  const measurements = [
    // TODO: use i18n, no?
    ['weight', 'kg', input.weight],
    ['height', 'cm', input.height],
    ['body_fat', '%', input.bodyFat],
  ] as const;
  for (const [type, unit, source] of measurements) {
    if (source) {
      await upsertMetricWithSource(type, source.value, unit, source);
    }
  }

  const setup = await readQuickSetupData();
  const gender = input.gender ?? setup.gender ?? ASSUMED_GENDER;
  const genderAssumed =
    input.gender === undefined && (setup.gender === undefined || setup.genderAssumed === true);
  const fitnessGoal = setup.fitnessGoal ?? 'general';
  const weightGoal = setup.weightGoal ?? 'maintain';
  const dateOfBirthMs =
    input.dateOfBirthMs === undefined ? undefined : localDayStartMs(new Date(input.dateOfBirthMs));

  if (await UserService.getCurrentUser()) {
    await UserService.updateUserProfile({
      gender,
      fitnessGoal,
      weightGoal,
      activityLevel: QUICK_ACTIVITY_LEVEL,
      ...(dateOfBirthMs === undefined ? {} : { dateOfBirth: dateOfBirthMs }),
    });
  } else {
    await UserService.initializeUser({
      fullName: await initialUsername(gender),
      dateOfBirth: dateOfBirthMs ?? null,
      gender,
      fitnessGoal,
      weightGoal,
      activityLevel: QUICK_ACTIVITY_LEVEL,
      liftingExperience: DEFAULT_QUICK_EXPERIENCE,
    });
  }

  const measurementsChanged = Boolean(input.weight || input.height);
  await mergeQuickSetupData({
    gender,
    genderAssumed,
    healthSource: input.healthSource ?? (measurementsChanged ? undefined : setup.healthSource),
  });

  return buildPlan ? buildQuickNutritionPlan() : null;
}

export async function changeQuickGender(gender: Gender): Promise<NutritionPlan | null> {
  await UserService.updateUserProfile({ gender });
  await mergeQuickSetupData({ gender, genderAssumed: false });

  return buildQuickNutritionPlan();
}
