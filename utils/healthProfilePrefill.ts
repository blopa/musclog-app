import type { Units } from '@/constants/settings';
import type { Gender } from '@/database/models/User';
import { asBirthday, isUnderMinimumAppAge } from '@/utils/ageGate';
import { isPlausibleBodyValue } from '@/utils/bodyLimits';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { type NutritionRules, nutritionRules } from '@/utils/rules/nutrition';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';

export type HealthPrefillRules = NutritionRules['healthPrefill'];

export type HealthReading = { measuredAtMs: number; externalId?: string };

export interface HealthProfile {
  weight?: HealthReading & { kg: number };
  height?: HealthReading & { cm: number };
  bodyFat?: HealthReading & { pct: number };
  dateOfBirthMs?: number;
  gender?: Gender;
}

export type HealthProfileAccess = {
  /** At least one read permission is now in place (iOS cannot tell, so it reports true after asking). */
  grantedAny: boolean;
};

export const EMPTY_HEALTH_PROFILE: HealthProfile = {};

export type HealthPrefillText = { weight: string; height: string; bodyFat: number | null };

const ageInDays = (measuredAtMs: number, nowMs: number): number =>
  (nowMs - measuredAtMs) / MS_PER_SOLAR_DAY;

const usableWeight = (profile: HealthProfile): HealthProfile['weight'] =>
  profile.weight && isPlausibleBodyValue('weight', profile.weight.kg) ? profile.weight : undefined;

const usableHeight = (profile: HealthProfile): HealthProfile['height'] =>
  profile.height && isPlausibleBodyValue('height', profile.height.cm) ? profile.height : undefined;

export function usableHealthProfile(profile: HealthProfile): HealthProfile {
  const { weight: _weight, height: _height, ...rest } = profile;
  const weight = usableWeight(profile);
  const height = usableHeight(profile);

  return { ...rest, ...(weight ? { weight } : {}), ...(height ? { height } : {}) };
}

export function isHealthProfileEmpty(profile: HealthProfile): boolean {
  return (
    profile.weight === undefined &&
    profile.height === undefined &&
    profile.bodyFat === undefined &&
    profile.dateOfBirthMs === undefined &&
    profile.gender === undefined
  );
}

export function usableDateOfBirthMs(profile: HealthProfile, nowMs: number): number | undefined {
  if (profile.dateOfBirthMs === undefined) {
    return undefined;
  }

  return asBirthday(profile.dateOfBirthMs, new Date(nowMs)) ?? undefined;
}

export function isWeightFreshEnoughToSkip(
  profile: HealthProfile,
  nowMs: number,
  rules: HealthPrefillRules = nutritionRules.healthPrefill
): boolean {
  const weight = usableWeight(profile);

  return (
    weight !== undefined && ageInDays(weight.measuredAtMs, nowMs) <= rules.skipMaxWeightAgeDays
  );
}

export function canSkipBodyScreen(
  profile: HealthProfile,
  nowMs: number,
  rules: HealthPrefillRules = nutritionRules.healthPrefill
): boolean {
  if (!usableHeight(profile) || !isWeightFreshEnoughToSkip(profile, nowMs, rules)) {
    return false;
  }

  const dateOfBirthMs = usableDateOfBirthMs(profile, nowMs);

  return dateOfBirthMs === undefined || !isUnderMinimumAppAge(dateOfBirthMs, new Date(nowMs));
}

export function freshBodyFat(
  profile: HealthProfile,
  nowMs: number,
  rules: HealthPrefillRules = nutritionRules.healthPrefill
): HealthProfile['bodyFat'] {
  return profile.bodyFat &&
    ageInDays(profile.bodyFat.measuredAtMs, nowMs) <= rules.bodyFatMaxAgeDays
    ? profile.bodyFat
    : undefined;
}

export function toDisplayPrefill(profile: HealthProfile, units: Units): HealthPrefillText {
  const weight = usableWeight(profile);
  const height = usableHeight(profile);

  return {
    weight: weight ? String(roundToDecimalPlaces(kgToDisplay(weight.kg, units), 1)) : '',
    height: height ? String(roundToDecimalPlaces(cmToDisplay(height.cm, units), 1)) : '',
    bodyFat: profile.bodyFat ? roundToDecimalPlaces(profile.bodyFat.pct, 1) : null,
  };
}

export type BodyMetricSource = { value: number; date: number; externalId?: string };

export function bodyMetricSource({
  entered,
  reading,
  readingValue,
  touched,
  nowMs,
}: {
  entered: number;
  reading: HealthReading | undefined;
  readingValue: number | undefined;
  touched: boolean;
  nowMs: number;
}): BodyMetricSource {
  if (touched || !reading || readingValue === undefined) {
    return { value: entered, date: nowMs };
  }

  return {
    value: readingValue,
    date: reading.measuredAtMs,
    ...(reading.externalId ? { externalId: reading.externalId } : {}),
  };
}
