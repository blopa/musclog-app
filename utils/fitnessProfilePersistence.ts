import type { Units } from '@/constants/settings';
import type User from '@/database/models/User';
import type { FitnessGoal, Gender, LiftingExperience, WeightGoal } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { DEFAULT_LANG } from '@/lang/lang';
import { initialUsername } from '@/services/guestUsername';
import type { FitnessDetails } from '@/types/fitnessDetails';

import { parseBodyText } from './bodyLimits';
import {
  formatLocalCalendarDayNumericIntl,
  localCalendarDayDate,
  localDayClosedRangeMaxMs,
  localDayStartMs,
  localDayStartMsFromIsoDateOnly,
  parseLocalCalendarDate,
} from './calendarDate';
import type { BodyMetricSource } from './healthProfilePrefill';
import { getCurrentTimezone } from './timezone';
import { displayToCm, displayToKg } from './unitConversion';

export function formatDateOfBirthFromTimestamp(
  timestamp: number,
  localeTag: string = DEFAULT_LANG
): string {
  return formatLocalCalendarDayNumericIntl(timestamp, localeTag);
}

export function parseMmDdYyyyDateOfBirthToLocalDayStartMs(dob: string): number {
  const parts = dob.trim().split('/');
  if (parts.length !== 3) {
    throw new Error('Invalid date format. Please use MM/DD/YYYY');
  }

  const month = parseInt(parts[0], 10) - 1;
  const day = parseInt(parts[1], 10);
  const year = parseInt(parts[2], 10);
  return localDayStartMs(new Date(year, month, day));
}

export function parseDobStringToLocalDayStartMs(dob: string): number {
  const s = dob.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return localDayStartMsFromIsoDateOnly(s);
  }

  return parseMmDdYyyyDateOfBirthToLocalDayStartMs(s);
}

export function parseDobDisplayStringToPickerDate(dobString: string): Date {
  const s = dobString.trim();
  if (!s) {
    return localCalendarDayDate(new Date());
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return localCalendarDayDate(parseLocalCalendarDate(s));
  }

  const parts = s.split('/');
  if (parts.length === 3) {
    return localCalendarDayDate(
      new Date(parseInt(parts[2], 10), parseInt(parts[0], 10) - 1, parseInt(parts[1], 10))
    );
  }

  return localCalendarDayDate(new Date());
}

export type FitnessProfileWrite = {
  fullName?: string;
  dateOfBirthMs?: number | null;
  gender?: Gender;
  fitnessGoal?: FitnessGoal;
  weightGoal?: WeightGoal;
  activityLevel?: 1 | 2 | 3 | 4 | 5;
  liftingExperience?: LiftingExperience;
  weightKg?: number;
  heightCm?: number;
  bodyFatPercent?: number | null;
  weightSource?: BodyMetricSource;
  heightSource?: BodyMetricSource;
  bodyFatSource?: BodyMetricSource;
  units?: Units;
};

export async function upsertMetricWithSource(
  type: 'weight' | 'height' | 'body_fat',
  value: number,
  unit: 'kg' | 'cm' | '%',
  source?: BodyMetricSource
): Promise<void> {
  if (source?.externalId) {
    if (await UserMetricService.findByExternalId(source.externalId)) {
      return;
    }

    await UserMetricService.createMetric({
      type,
      value: source.value,
      unit,
      date: source.date,
      timezone: getCurrentTimezone(),
      externalId: source.externalId,
    });
    return;
  }

  await upsertTodayMetric(type, value, unit);
}

async function upsertTodayMetric(
  type: 'weight' | 'height' | 'body_fat',
  value: number,
  unit: 'kg' | 'cm' | '%'
): Promise<void> {
  const dayStart = localDayStartMs(new Date());
  const dayEnd = localDayClosedRangeMaxMs(new Date());
  const now = Date.now();
  const existing = await UserMetricService.getMetricsHistory(
    type,
    { startDate: dayStart, endDate: dayEnd },
    1
  );
  if (existing.length > 0) {
    await UserMetricService.updateMetric(existing[0].id, { value, unit, date: now });
  } else {
    await UserMetricService.createMetric({
      type,
      value,
      unit,
      date: now,
      timezone: getCurrentTimezone(),
    });
  }
}

export async function persistFitnessProfile(data: FitnessProfileWrite): Promise<User> {
  const fullName = data.fullName?.trim() || undefined;
  let user = await UserService.getCurrentUser();
  if (!user) {
    if (!data.gender || !data.fitnessGoal || !data.activityLevel || !data.liftingExperience) {
      throw new Error(
        'Cannot create a profile without gender, goal, activity level and experience'
      );
    }

    user = await UserService.initializeUser({
      fullName: fullName ?? (await initialUsername(data.gender)),
      dateOfBirth: data.dateOfBirthMs ?? null,
      gender: data.gender,
      fitnessGoal: data.fitnessGoal,
      weightGoal: data.weightGoal,
      activityLevel: data.activityLevel,
      liftingExperience: data.liftingExperience,
    });
  } else {
    await user.updateProfile({
      ...(fullName ? { fullName } : {}),
      ...(data.dateOfBirthMs !== undefined ? { dateOfBirth: data.dateOfBirthMs } : {}),
      ...(data.gender ? { gender: data.gender } : {}),
      ...(data.fitnessGoal ? { fitnessGoal: data.fitnessGoal } : {}),
      ...(data.weightGoal ? { weightGoal: data.weightGoal } : {}),
      ...(data.activityLevel ? { activityLevel: data.activityLevel } : {}),
      ...(data.liftingExperience ? { liftingExperience: data.liftingExperience } : {}),
    });
  }

  await Promise.all([
    data.weightKg !== undefined && data.weightKg > 0
      ? upsertMetricWithSource('weight', data.weightKg, 'kg', data.weightSource)
      : undefined,
    data.heightCm !== undefined && data.heightCm > 0
      ? upsertMetricWithSource('height', data.heightCm, 'cm', data.heightSource)
      : undefined,
    data.bodyFatPercent != null && data.bodyFatPercent > 0
      ? upsertMetricWithSource('body_fat', data.bodyFatPercent, '%', data.bodyFatSource)
      : undefined,
  ]);

  if (data.units) {
    await SettingsService.setUnits(data.units);
  }

  return user;
}

export async function persistFitnessDetails(data: FitnessDetails): Promise<void> {
  const weightDisplay = parseBodyText(data.weight) ?? 0;
  const heightDisplay = parseBodyText(data.height) ?? 0;

  await persistFitnessProfile({
    dateOfBirthMs: data.dob?.trim() ? parseDobStringToLocalDayStartMs(data.dob) : null,
    gender: data.gender,
    fitnessGoal: data.fitnessGoal,
    weightGoal: data.weightGoal,
    activityLevel: data.activityLevel as FitnessProfileWrite['activityLevel'],
    liftingExperience: data.experience,
    weightKg: weightDisplay > 0 ? displayToKg(weightDisplay, data.units) : undefined,
    heightCm: heightDisplay > 0 ? displayToCm(heightDisplay, data.units) : undefined,
    bodyFatPercent: data.fatPercentage,
    units: data.units,
  });
}
