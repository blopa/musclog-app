import type { Units } from '@/constants/settings';
import type { Gender } from '@/database/models/User';
import { readBodyText } from '@/utils/bodyLimits';
import {
  type BodyReading,
  enteredReading,
  freshBodyFat,
  type HealthProfile,
  isWeightFreshEnoughToSkip,
  type SourcedValue,
  toDisplayPrefill,
  typedValue,
  usableDateOfBirthMs,
} from '@/utils/healthProfilePrefill';

export type QuickHealthSource = {
  weightKg: number;
  heightCm: number;
  weightMeasuredAtMs: number;
};

export type QuickBodyProfileInput = {
  weight?: BodyReading;
  height?: BodyReading;
  bodyFat?: BodyReading;
  gender?: Gender;
  dateOfBirthMs?: number;
  healthSource?: QuickHealthSource;
};

export type QuickBodyForm = {
  weight: SourcedValue<string>;
  height: SourcedValue<string>;
  bodyFat?: BodyReading;
  gender: Gender | null;
  genderFromHealth: boolean;
  birthday: Date | null;
};

export const EMPTY_QUICK_BODY_FORM: QuickBodyForm = {
  weight: typedValue(''),
  height: typedValue(''),
  gender: null,
  genderFromHealth: false,
  birthday: null,
};

export function withHealthProfile(
  form: QuickBodyForm,
  profile: HealthProfile,
  units: Units,
  nowMs: number
): QuickBodyForm {
  const display = toDisplayPrefill(profile, units);
  const dateOfBirthMs = usableDateOfBirthMs(profile, nowMs);

  return {
    weight: profile.weight ? { value: display.weight, origin: profile.weight } : form.weight,
    height: profile.height ? { value: display.height, origin: profile.height } : form.height,
    bodyFat: freshBodyFat(profile, nowMs),
    gender: profile.gender ?? form.gender,
    genderFromHealth: profile.gender !== undefined,
    birthday: dateOfBirthMs === undefined ? form.birthday : new Date(dateOfBirthMs),
  };
}

export function toQuickBodyProfileInput(
  { weight, height, bodyFat, gender, birthday }: QuickBodyForm,
  units: Units,
  nowMs: number
): QuickBodyProfileInput | null {
  const weightKg = readBodyText('weight', weight.value, units);
  const heightCm = readBodyText('height', height.value, units);
  if (weightKg === null || heightCm === null) {
    return null;
  }

  const toSave = ({ origin }: SourcedValue<string>, entered: number) =>
    origin === 'stored' ? undefined : enteredReading(origin, entered, nowMs);

  return {
    weight: toSave(weight, weightKg),
    height: toSave(height, heightCm),
    bodyFat,
    gender: gender ?? undefined,
    dateOfBirthMs: birthday?.getTime(),
    healthSource:
      typeof weight.origin === 'object' && typeof height.origin === 'object'
        ? {
            weightKg: weight.origin.value,
            heightCm: height.origin.value,
            weightMeasuredAtMs: weight.origin.date,
          }
        : undefined,
  };
}

export type HealthNote = 'staleWeight' | 'foundHeightOnly' | 'foundWeightOnly' | 'noData';

export function healthNoteFor(profile: HealthProfile, nowMs: number): HealthNote | null {
  if (!profile.weight) {
    return profile.height ? 'foundHeightOnly' : 'noData';
  }

  if (!profile.height) {
    return 'foundWeightOnly';
  }

  return isWeightFreshEnoughToSkip(profile, nowMs) ? null : 'staleWeight';
}
