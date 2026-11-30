import { differenceInYears, startOfDay } from 'date-fns';

export const MINIMUM_APP_AGE = 16;

export const MINIMUM_CLOUD_AI_AGE = 18;

export const ASSUMED_AGE = 30;

export const MINIMUM_PLAUSIBLE_AGE = 5;

export function ageInYears(birthDate: Date | number, now: Date = new Date()): number {
  return differenceInYears(now, new Date(birthDate));
}

export function isUnderMinimumAppAge(birthDate: Date | number, now: Date = new Date()): boolean {
  return ageInYears(birthDate, now) < MINIMUM_APP_AGE;
}

export function asBirthday<T extends Date | number>(
  date: T | null | undefined,
  now: Date = new Date()
): T | null {
  if (date === null || date === undefined || !(ageInYears(date, now) >= MINIMUM_PLAUSIBLE_AGE)) {
    return null;
  }

  return date;
}

export function ageForCalculations(
  birthDate: Date | number | null | undefined,
  now: Date = new Date()
): number {
  const birthday = asBirthday(birthDate, now);

  return birthday === null ? ASSUMED_AGE : ageInYears(birthday, now);
}

export function birthdayPickerDate(birthday: Date | null, now: Date = new Date()): Date {
  return birthday ?? startOfDay(now);
}

export function isUnderCloudAiAge(
  birthDate: Date | number | null | undefined,
  now: Date = new Date()
): boolean {
  if (birthDate === null || birthDate === undefined) {
    return false;
  }

  const age = ageInYears(birthDate, now);

  return Number.isFinite(age) && age < MINIMUM_CLOUD_AI_AGE;
}
