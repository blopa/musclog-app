import {
  getBiologicalSex,
  getDateOfBirth,
  queryQuantitySamples,
} from '@kingstinct/react-native-healthkit';

import type { Gender } from '@/database/models/User';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import {
  EMPTY_HEALTH_PROFILE,
  type HealthProfile,
  type HealthProfileAccess,
} from '@/utils/healthProfilePrefill';
import { nutritionRules } from '@/utils/rules/nutrition';

import { healthConnectService } from './healthConnect.ios';
import { HeightConverter } from './healthDataTransform';

export async function isHealthProfileAvailable(): Promise<boolean> {
  try {
    await healthConnectService.initializeHealthConnect();

    return true;
  } catch {
    return false;
  }
}

/**
 * Apple tells an app nothing about what was granted, so a finished request counts as granted and
 * the reads below simply come back empty for whatever the person refused.
 */
export async function requestHealthProfileAccess(): Promise<HealthProfileAccess> {
  try {
    return { grantedAny: await healthConnectService.requestProfileAccess() };
  } catch {
    return { grantedAny: false };
  }
}

// HealthKit's `BiologicalSex` enum values; `notSet` (0) and anything unknown map to undefined.
const BIOLOGICAL_SEX_GENDERS: Record<number, Gender> = { 1: 'female', 2: 'male', 3: 'other' };

const genderFromBiologicalSex = (sex: number): Gender | undefined => BIOLOGICAL_SEX_GENDERS[sex];

async function newestSample(
  identifier:
    | 'HKQuantityTypeIdentifierBodyMass'
    | 'HKQuantityTypeIdentifierHeight'
    | 'HKQuantityTypeIdentifierBodyFatPercentage',
  unit: 'kg' | 'm' | '%',
  lookbackDays: number,
  nowMs: number
) {
  const samples = await queryQuantitySamples(identifier, {
    limit: 1,
    ascending: false,
    unit,
    filter: {
      date: {
        startDate: new Date(nowMs - lookbackDays * MS_PER_SOLAR_DAY),
        endDate: new Date(nowMs),
      },
    },
  });

  return samples[0];
}

const settledValue = <T>(result: PromiseSettledResult<T>): T | undefined =>
  result.status === 'fulfilled' ? result.value : undefined;

/**
 * The newest weight, height and body fat inside their own windows, with the sample uuid the Health
 * sync matches on, plus the date of birth and biological sex Apple keeps on the profile.
 */
export async function fetchHealthProfile(nowMs: number = Date.now()): Promise<HealthProfile> {
  const { weightLookbackDays, heightLookbackDays, bodyFatMaxAgeDays } =
    nutritionRules.healthPrefill;

  try {
    const [weightResult, heightResult, bodyFatResult, birthResult, sexResult] =
      await Promise.allSettled([
        newestSample('HKQuantityTypeIdentifierBodyMass', 'kg', weightLookbackDays, nowMs),
        newestSample('HKQuantityTypeIdentifierHeight', 'm', heightLookbackDays, nowMs),
        newestSample('HKQuantityTypeIdentifierBodyFatPercentage', '%', bodyFatMaxAgeDays, nowMs),
        Promise.resolve().then(() => getDateOfBirth()),
        Promise.resolve().then(() => getBiologicalSex()),
      ]);
    const weight = settledValue(weightResult);
    const height = settledValue(heightResult);
    const bodyFat = settledValue(bodyFatResult);
    const dateOfBirth = settledValue(birthResult);
    const sex = settledValue(sexResult);
    const gender = sex === undefined ? undefined : genderFromBiologicalSex(sex);

    return {
      ...(weight
        ? {
            weight: {
              kg: weight.quantity,
              measuredAtMs: weight.startDate.getTime(),
              externalId: weight.uuid,
            },
          }
        : {}),
      ...(height
        ? {
            height: {
              cm: HeightConverter.metersToCm(height.quantity),
              measuredAtMs: height.startDate.getTime(),
              externalId: height.uuid,
            },
          }
        : {}),
      ...(bodyFat
        ? {
            bodyFat: {
              pct: bodyFat.quantity,
              measuredAtMs: bodyFat.startDate.getTime(),
              externalId: bodyFat.uuid,
            },
          }
        : {}),
      ...(dateOfBirth ? { dateOfBirthMs: dateOfBirth.getTime() } : {}),
      ...(gender ? { gender } : {}),
    };
  } catch {
    return EMPTY_HEALTH_PROFILE;
  }
}
