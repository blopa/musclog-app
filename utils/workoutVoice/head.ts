import { trainingRules } from '@/utils/rules/training';
import {
  WORKOUT_VOICE_CLASSES,
  type WorkoutVoiceClass,
  type WorkoutVoiceCommandClass,
  type WorkoutVoiceRoute,
} from '@/utils/workoutVoice/types';

export type WorkoutVoiceHead = {
  format: 'musclog-workout-voice';
  version: 1;
  smoke: false;
  encoderSha256: string;
  trainedOn: { sentences: number; perClass: Record<string, number> };
  classes: WorkoutVoiceClass[];
  dimension: number;
  weights: number[][];
  bias: number[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isFiniteRow(value: unknown, size: number): value is number[] {
  return Array.isArray(value) && value.length === size && value.every(isFiniteNumber);
}

function isWorkoutVoiceClass(value: unknown): value is WorkoutVoiceClass {
  return (
    typeof value === 'string' && WORKOUT_VOICE_CLASSES.some((candidate) => candidate === value)
  );
}

function hasExactClasses(value: unknown): value is WorkoutVoiceClass[] {
  if (!Array.isArray(value) || value.length !== WORKOUT_VOICE_CLASSES.length) {
    return false;
  }

  if (!value.every(isWorkoutVoiceClass)) {
    return false;
  }

  return new Set(value).size === WORKOUT_VOICE_CLASSES.length;
}

function isTrainedOn(value: unknown): value is WorkoutVoiceHead['trainedOn'] {
  return (
    isRecord(value) &&
    isFiniteNumber(value.sentences) &&
    value.sentences > 0 &&
    isRecord(value.perClass) &&
    Object.values(value.perClass).every(isFiniteNumber)
  );
}

export function parseWorkoutVoiceHead(
  file: unknown,
  encoderSha256: string
): WorkoutVoiceHead | null {
  if (!isRecord(file) || file.untrained === true) {
    return null;
  }

  if (
    file.format !== 'musclog-workout-voice' ||
    file.version !== 1 ||
    file.smoke !== false ||
    file.encoderSha256 !== encoderSha256 ||
    !hasExactClasses(file.classes) ||
    !isTrainedOn(file.trainedOn)
  ) {
    return null;
  }

  const { dimension, weights, bias } = file;
  if (!Number.isInteger(dimension) || (dimension as number) <= 0) {
    return null;
  }

  const size = dimension as number;
  const classCount = file.classes.length;
  if (
    !Array.isArray(weights) ||
    weights.length !== classCount ||
    !weights.every((row) => isFiniteRow(row, size)) ||
    !isFiniteRow(bias, classCount)
  ) {
    return null;
  }

  return {
    format: 'musclog-workout-voice',
    version: 1,
    smoke: false,
    encoderSha256,
    trainedOn: file.trainedOn,
    classes: [...file.classes],
    dimension: size,
    weights: weights as number[][],
    bias: bias as number[],
  };
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, value, index) => sum + value * b[index], 0);
}

function unit(vector: readonly number[], size: number): number[] | null {
  if (vector.length !== size || !vector.every(isFiniteNumber)) {
    return null;
  }

  const length = Math.sqrt(dot(vector, vector));

  return Number.isFinite(length) && length > 0 ? vector.map((value) => value / length) : null;
}

export function classifyWorkoutVoice(
  embedding: readonly number[],
  head: WorkoutVoiceHead
): WorkoutVoiceRoute | null {
  const x = unit(embedding, head.dimension);
  if (!x) {
    return null;
  }

  const scores = head.weights.map((row, index) => dot(row, x) + head.bias[index]);
  const highest = Math.max(...scores);
  const shares = scores.map((score) => Math.exp(score - highest));
  const best = scores.indexOf(highest);
  const label = head.classes[best];
  if (label === undefined) {
    return null;
  }

  const total = shares.reduce((sum, share) => sum + share, 0);

  return { label, probability: shares[best] / total };
}

export function decideWorkoutVoice(
  route: WorkoutVoiceRoute | null,
  threshold: number = trainingRules.workoutVoice.confidenceThreshold
): WorkoutVoiceCommandClass | null {
  if (!route || route.label === 'none' || route.probability < threshold) {
    return null;
  }

  return route.label;
}
