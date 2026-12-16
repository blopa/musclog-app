import AsyncStorage from '@react-native-async-storage/async-storage';

import { QUICK_SETUP_DATA, TEMP_NUTRITION_PLAN } from '@/constants/misc';
import type { Units } from '@/constants/settings';
import type { FitnessGoal, Gender, WeightGoal } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { type NewMetric, UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { initialUsername } from '@/services/guestUsername';
import { ageForCalculations } from '@/utils/ageGate';
import { localDayStartMs } from '@/utils/calendarDate';
import { type BodyMetricSource } from '@/utils/healthProfilePrefill';
import { calculateNutritionPlan, type NutritionPlan } from '@/utils/nutritionCalculator';
import { getCurrentTimezone } from '@/utils/timezone';

/** What the quick setup shows on its results screen about values that came from Health. */
export type QuickHealthSource = {
  weightKg: number;
  heightCm: number;
  weightMeasuredAtMs: number;
};

export type QuickSetupData = {
  gender?: Gender;
  /** The gender was never answered: the plan assumes `other` until the results screen changes it. */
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
  weight: BodyMetricSource;
  height: BodyMetricSource;
  bodyFat?: BodyMetricSource;
  /** Undefined when nobody answered; the plan then assumes `other`. */
  gender?: Gender;
  dateOfBirthMs?: number;
  healthSource?: QuickHealthSource;
};

const ASSUMED_GENDER: Gender = 'other';
const QUICK_ACTIVITY_LEVEL = 2;
const DEFAULT_QUICK_EXPERIENCE = 'beginner';

async function createMetricsOnce(metrics: NewMetric[]): Promise<void> {
  const fresh: NewMetric[] = [];
  for (const metric of metrics) {
    if (metric.externalId && (await UserMetricService.findByExternalId(metric.externalId))) {
      continue;
    }

    fresh.push(metric);
  }

  await UserMetricService.createMetrics(fresh);
}

/**
 * Re-runs the nutrition plan from what is stored (latest weight, height and body fat, the profile
 * and the quick answers) and leaves it where the results screen reads it. Both the body screen and
 * the results screen's "change gender" use it, so the two always agree. Null when a measurement
 * or the profile is missing.
 */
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

/**
 * Stores what the quick body screen collected: the body measurements (a Health value the person
 * did not touch keeps its Health id and date, see `bodyMetricSource`), the profile, and the
 * answers the results screen needs. Returns the nutrition plan when asked for one.
 */
export async function saveQuickBodyProfile(
  input: QuickBodyProfileInput,
  { buildPlan }: { buildPlan: boolean }
): Promise<NutritionPlan | null> {
  const timezone = getCurrentTimezone();
  const metric = (type: string, unit: string, source: BodyMetricSource | undefined): NewMetric[] =>
    source
      ? [
          {
            type,
            unit,
            value: source.value,
            date: source.date,
            timezone,
            ...(source.externalId ? { externalId: source.externalId } : {}),
          },
        ]
      : [];

  await createMetricsOnce([
    ...metric('weight', 'kg', input.weight),
    ...metric('height', 'cm', input.height),
    ...metric('body_fat', '%', input.bodyFat),
  ]);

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

  await mergeQuickSetupData({ gender, genderAssumed, healthSource: input.healthSource });

  return buildPlan ? buildQuickNutritionPlan() : null;
}

/** The results screen's "calculated as: other, change": the answer is now real, so redo the plan. */
export async function changeQuickGender(gender: Gender): Promise<NutritionPlan | null> {
  await UserService.updateUserProfile({ gender });
  await mergeQuickSetupData({ gender, genderAssumed: false });

  return buildQuickNutritionPlan();
}
