import { utf8ByteLength } from '@/utils/aiOnboarding/contractParse';

import {
  MusclogShareError,
  validateShareEnvelope,
  type WorkoutShareEnvelope,
} from './shareEnvelope';

// Includes room for the optical format's 4 MiB asset budget after base64 encoding.
export const MAX_WORKOUT_SHARE_FILE_BYTES = 6 * 1024 * 1024;

/** Returns null for a legacy file so its existing parser can handle it. */
export function parseWorkoutShareFile(text: string): WorkoutShareEnvelope | null {
  if (utf8ByteLength(text) > MAX_WORKOUT_SHARE_FILE_BYTES) {
    throw new MusclogShareError('too-large', 'Workout file is too large');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null || !Object.hasOwn(parsed, '_musclogShare')) {
    return null;
  }

  const envelope = validateShareEnvelope(parsed);
  if (envelope.kind !== 'workout' && envelope.kind !== 'workoutPlan') {
    throw new MusclogShareError('unsupported-kind', 'This file does not contain a workout');
  }

  return envelope;
}
