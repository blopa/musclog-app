import { SETTINGS } from '@/constants/settingDefinitions';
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
import type { BodyReading } from './healthProfilePrefill';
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
  weightReading?: BodyReading;
  heightReading?: BodyReading;
  bodyFatReading?: BodyReading;
  units?: Units;
};

async function upsertReading(
  type: 'weight' | 'height' | 'body_fat',
  unit: 'kg' | 'cm' | '%',
  { value, date, externalId }: BodyReading
): Promise<void> {
  if (!externalId) {
    await upsertTodayMetric(type, value, unit);
  } else if (!(await UserMetricService.findByExternalId(externalId))) {
    await UserMetricService.createMetric({
      type,
      value,
      unit,
      date,
      timezone: getCurrentTimezone(),
      externalId,
    });
  }
}

async function upsertTodayMetric(
  type: 'weight' | 'height' | 'body_fat',
  value: number,
  unit: 'kg' | 'cm' | '%'
): Promise<void> {
  const dayStart = localDayStartMs(new Date());
  const dayEnd = localDayClosedRangeMaxMs(new Date());
  const existing = await UserMetricService.getMetricsHistory(
    type,
    { startDate: dayStart, endDate: dayEnd },
    1
  );
  if (existing.length > 0) {
    await UserMetricService.updateMetric(existing[0].id, { value, unit, date: dayStart });
  } else {
    await UserMetricService.createMetric({
      type,
      value,
      unit,
      date: dayStart,
      timezone: getCurrentTimezone(),
    });
  }
}

function toReading(
  typed: number | null | undefined,
  reading: BodyReading | undefined
): BodyReading | undefined {
  return reading ?? (typed != null && typed > 0 ? { value: typed, date: Date.now() } : undefined);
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

  const weight = toReading(data.weightKg, data.weightReading);
  const height = toReading(data.heightCm, data.heightReading);
  const bodyFat = toReading(data.bodyFatPercent, data.bodyFatReading);

  await Promise.all([
    weight ? upsertReading('weight', 'kg', weight) : undefined,
    height ? upsertReading('height', 'cm', height) : undefined,
    bodyFat ? upsertReading('body_fat', '%', bodyFat) : undefined,
  ]);

  if (data.units) {
    await SettingsService.set(SETTINGS.units, data.units);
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
