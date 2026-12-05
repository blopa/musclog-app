import { COACH_CONTEXT_LABELS, type LabelScores } from '@/utils/coachContext/labels';

export type CoachContextHead = {
  format: 'musclog-coach-context';
  version: 1;
  smoke: false;
  encoderSha256: string;
  trainedOn: { sentences: number; perLabel: Record<string, number> };
  labels: string[];
  dimension: number;
  threshold: number;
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

function sameLabels(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === COACH_CONTEXT_LABELS.length &&
    COACH_CONTEXT_LABELS.every((label, index) => value[index] === label)
  );
}

function isTrainedOn(value: unknown): value is CoachContextHead['trainedOn'] {
  return (
    isRecord(value) &&
    isFiniteNumber(value.sentences) &&
    isRecord(value.perLabel) &&
    Object.values(value.perLabel).every(isFiniteNumber)
  );
}

export function parseCoachContextHead(
  file: unknown,
  encoderSha256: string
): CoachContextHead | null {
  if (!isRecord(file)) {
    return null;
  }

  if (file.untrained === true) {
    return null;
  }

  if (
    file.format !== 'musclog-coach-context' ||
    file.version !== 1 ||
    file.smoke !== false ||
    file.encoderSha256 !== encoderSha256 ||
    !sameLabels(file.labels) ||
    !isTrainedOn(file.trainedOn) ||
    !isFiniteNumber(file.threshold)
  ) {
    return null;
  }

  const { dimension, weights, bias } = file;
  if (!Number.isInteger(dimension) || (dimension as number) <= 0) {
    return null;
  }

  const size = dimension as number;
  if (
    !Array.isArray(weights) ||
    weights.length !== COACH_CONTEXT_LABELS.length ||
    !weights.every((row) => isFiniteRow(row, size)) ||
    !isFiniteRow(bias, COACH_CONTEXT_LABELS.length)
  ) {
    return null;
  }

  return {
    format: 'musclog-coach-context',
    version: 1,
    smoke: false,
    encoderSha256,
    trainedOn: file.trainedOn,
    labels: [...COACH_CONTEXT_LABELS],
    dimension: size,
    threshold: file.threshold,
    weights: weights as number[][],
    bias: bias as number[],
  };
}

export function scoreCoachContext(
  embedding: readonly number[],
  head: CoachContextHead
): LabelScores | null {
  if (embedding.length !== head.dimension || !embedding.every(isFiniteNumber)) {
    return null;
  }

  const length = Math.sqrt(embedding.reduce((sum, value) => sum + value * value, 0));
  if (!Number.isFinite(length) || length === 0) {
    return null;
  }

  const x = embedding.map((value) => value / length);
  const scores: LabelScores = {};
  COACH_CONTEXT_LABELS.forEach((label, index) => {
    const row = head.weights[index];
    const z = row.reduce((sum, weight, column) => sum + weight * x[column], 0) + head.bias[index];
    scores[label] = 1 / (1 + Math.exp(-z));
  });

  return scores;
}
