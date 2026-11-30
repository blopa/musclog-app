import AsyncStorage from '@react-native-async-storage/async-storage';

import { PERSONALIZED_BODY_DRAFT, PERSONALIZED_SETUP_DATA } from '@/constants/misc';
import {
  type OnboardingAnswersDraft,
  pickAnswers,
  sanitizeDraft,
} from '@/utils/aiOnboarding/contract';
import { readEncryptedJson, writeEncryptedJson } from '@/utils/encryptedJsonStorage';
import { isRecord } from '@/utils/isRecord';

export const PERSONALIZED_SETUP_KEYS = [
  'fullName',
  'units',
  'gender',
  'liftingExperience',
  'activityLevel',
  'fitnessGoal',
  'weightGoal',
] as const;

export const BODY_STATS_KEYS = ['birthDate', 'heightCm', 'weightKg', 'bodyFatPercent'] as const;

export type PersonalizedSetupData = Pick<
  OnboardingAnswersDraft,
  (typeof PERSONALIZED_SETUP_KEYS)[number]
> & {
  skipMusclogApi?: boolean;
};

export type BodyStatsDraft = Pick<
  OnboardingAnswersDraft,
  (typeof BODY_STATS_KEYS)[number] | 'dobEstimated'
>;

export function pickBodyStats(draft: OnboardingAnswersDraft): BodyStatsDraft {
  return {
    ...pickAnswers(draft, BODY_STATS_KEYS),
    ...(draft.birthDate && draft.dobEstimated ? { dobEstimated: true } : {}),
  };
}

export function parsePersonalizedSetup(raw: string | null | undefined): PersonalizedSetupData {
  if (!raw) {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }

  if (!isRecord(parsed)) {
    return {};
  }

  return {
    ...pickAnswers(sanitizeDraft(parsed, new Date()), PERSONALIZED_SETUP_KEYS),
    ...(parsed.skipMusclogApi === true ? { skipMusclogApi: true } : {}),
  };
}

export async function readPersonalizedSetup(): Promise<PersonalizedSetupData> {
  return parsePersonalizedSetup(await AsyncStorage.getItem(PERSONALIZED_SETUP_DATA));
}

export async function mergePersonalizedSetup(
  patch: PersonalizedSetupData
): Promise<PersonalizedSetupData> {
  const merged = { ...(await readPersonalizedSetup()), ...patch };
  await AsyncStorage.setItem(PERSONALIZED_SETUP_DATA, JSON.stringify(merged));
  return merged;
}

export function parseBodyStatsDraft(raw: unknown): BodyStatsDraft {
  return pickBodyStats(sanitizeDraft(raw, new Date()));
}

export async function readBodyStatsDraft(): Promise<BodyStatsDraft> {
  return parseBodyStatsDraft(await readEncryptedJson(PERSONALIZED_BODY_DRAFT));
}

export async function writeBodyStatsDraft(draft: BodyStatsDraft): Promise<void> {
  await writeEncryptedJson(PERSONALIZED_BODY_DRAFT, parseBodyStatsDraft(draft));
}

export async function clearBodyStatsDraft(): Promise<void> {
  await AsyncStorage.removeItem(PERSONALIZED_BODY_DRAFT);
}
