import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { Units } from '@/constants/settings';
import type { Gender } from '@/database/models/User';
import { asBirthday, isUnderMinimumAppAge } from '@/utils/ageGate';
import { isPlausibleBodyValue } from '@/utils/bodyLimits';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { type NutritionRules, nutritionRules } from '@/utils/rules/nutrition';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';

export type HealthPrefillRules = NutritionRules['healthPrefill'];

export type BodyReading = { value: number; date: number; externalId?: string };

export interface HealthProfile {
  weight?: BodyReading;
  height?: BodyReading;
  bodyFat?: BodyReading;
  dateOfBirthMs?: number;
  gender?: Gender;
}

export type HealthProfileAccess = {
  /** At least one read permission is now in place (iOS cannot tell, so it reports true after asking). */
  grantedAny: boolean;
};

export const EMPTY_HEALTH_PROFILE: HealthProfile = {};

export type HealthPrefillText = { weight: string; height: string; bodyFat: number | null };

const ageInDays = (date: number, nowMs: number): number => (nowMs - date) / MS_PER_SOLAR_DAY;

const usableWeight = (profile: HealthProfile): BodyReading | undefined =>
  profile.weight && isPlausibleBodyValue('weight', profile.weight.value)
    ? profile.weight
    : undefined;

const usableHeight = (profile: HealthProfile): BodyReading | undefined =>
  profile.height && isPlausibleBodyValue('height', profile.height.value)
    ? profile.height
    : undefined;

export function usableHealthProfile(profile: HealthProfile): HealthProfile {
  const { weight: _weight, height: _height, ...rest } = profile;
  const weight = usableWeight(profile);
  const height = usableHeight(profile);

  return { ...rest, ...(weight ? { weight } : {}), ...(height ? { height } : {}) };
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

  return weight !== undefined && ageInDays(weight.date, nowMs) <= rules.skipMaxWeightAgeDays;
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
  return profile.bodyFat && ageInDays(profile.bodyFat.date, nowMs) <= rules.bodyFatMaxAgeDays
    ? profile.bodyFat
    : undefined;
}

export function toDisplayPrefill(profile: HealthProfile, units: Units): HealthPrefillText {
  const weight = usableWeight(profile);
  const height = usableHeight(profile);

  return {
    weight: weight ? String(roundToDecimalPlaces(kgToDisplay(weight.value, units), 1)) : '',
    height: height ? String(roundToDecimalPlaces(cmToDisplay(height.value, units), 1)) : '',
    bodyFat: profile.bodyFat ? roundToDecimalPlaces(profile.bodyFat.value, 1) : null,
  };
}

export type FieldOrigin = 'typed' | 'stored' | BodyReading;

export type SourcedValue<T> = { value: T; origin: FieldOrigin };

export const typedValue = <T>(value: T): SourcedValue<T> => ({ value, origin: 'typed' });

export function enteredReading(origin: FieldOrigin, entered: number, nowMs: number): BodyReading {
  return typeof origin === 'object' ? origin : { value: entered, date: nowMs };
}
